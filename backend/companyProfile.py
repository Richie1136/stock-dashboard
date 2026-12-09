from flask import jsonify, Blueprint
from dotenv import load_dotenv
import os
import requests
from wait_for_alpha_vantage import wait_for_alpha_vantage
from yahooquery import Ticker

load_dotenv()

API_KEY= os.getenv('FINNHUB_API_KEY', "").strip()

company_profile_cache = {}

company_profile_bp = Blueprint("company_profile", __name__)

@company_profile_bp.route("/api/company/<symbol>", methods=['GET'])
def company(symbol):
    symbol = symbol.strip().upper()

    if not symbol:
        return jsonify({"error": "A stock symbol is required"}), 400

    headers = {
        "X-Finnhub-Token": API_KEY
    }

  # Use that symbol to get profile data
    profile_url = (f"https://finnhub.io/api/v1/stock/profile2?symbol={symbol}")
    if symbol in company_profile_cache:
        print("FINNHUB COMPANY PROFILE CACHE HIT", symbol)
        return jsonify(company_profile_cache[symbol])
    profile_response = requests.get(profile_url, headers=headers, timeout=10)

    profile_data = (
        profile_response.json()
        if profile_response.status_code == 200
        else {}
    )

    # Check that finnhub returned the listing we requested

    returned_symbol = (profile_data.get("ticker") or "").strip().upper()
    ticker_mismatch = bool(returned_symbol) and returned_symbol != symbol

    if profile_response.status_code == 403 or ticker_mismatch:
        # Use Yahoo when finnhub denies access or returns another listing.

        yahoo_symbol = {
            "BRK.A": "BRK-A",
            "BRK.B": "BRK-B"
        }.get(symbol, symbol)

        try:
            stock = Ticker(yahoo_symbol)
            modules = stock.get_modules(["price", "assetProfile"])
            yahoo_data = modules.get(yahoo_symbol, {})

            if not isinstance(yahoo_data, dict):
                raise ValueError("Yahoo returned no company profile")
            
            price = yahoo_data.get("price", {})
            asset_profile = yahoo_data.get("assetProfile", {})

            if not isinstance(price, dict) or not price.get("longName"):
                raise ValueError("Yahoo returned no company name")
            
            if not isinstance(asset_profile, dict):
                asset_profile = {}

            # Match the field names already used by the company card.

            profile_data = {
                "name": price.get("longName"),
                "ticker": symbol,
                "exchange": price.get("exchangeName"),
                "currency": price.get("currency"),
                "finnhubIndustry": asset_profile.get("industry"),
                "weburl": asset_profile.get("website"),
                "ipo": None,
                "logo": None
            }

        except Exception as error:
            print(f"Yahoo company profile failed for {symbol}: "
                  f"{type(error).__name__}"
                  )
            return jsonify({
                "error": f"Company profile unavailable for {symbol}"
            }), 502
    elif profile_response.status_code != 200:
        return jsonify({
            "error": "Finnhub request failed",
            "status": profile_response.status_code,
            "details": profile_response.text
        }), profile_response.status_code
    
    if not profile_data:
        return jsonify({
            "error": f"No company profile found for {symbol}"
        }), 404
    company_profile_cache[symbol] = profile_data


    return jsonify(profile_data)



VANTAGE_API_KEY= os.getenv('ALPHAVANTAGE_API_KEY', "").strip()

fund_etf_profile_bp = Blueprint("fund_etf_profile", __name__)

etf_profile_cache = {}


@fund_etf_profile_bp.route("/api/etf/<symbol>", methods=["GET"])
def fund_etf_profile(symbol):
    symbol = symbol.strip().upper()
    if symbol in etf_profile_cache:
        return jsonify(etf_profile_cache[symbol])
    search_url = (f"https://www.alphavantage.co/query?function=ETF_PROFILE&symbol={symbol}&apikey={VANTAGE_API_KEY}")
    wait_for_alpha_vantage()
    search_response = requests.get(search_url, timeout=10)

    if not search_response.ok:
        return jsonify({
            "error": "Profile data request failed"
        }), search_response.status_code 


    profile_data = search_response.json()

    if "Information" in profile_data:
        return jsonify({
            "error": "ETF Profile rate limit has been hit"
        }), 429

    if not profile_data:
        print("ALPHA VANTAGE ETF PROFILE EMPTY, TRYING YAHOO:", symbol)

        fund = Ticker(symbol)
        yahoo_key_stats = fund.key_stats.get(symbol, {})
        yahoo_profile = fund.fund_profile.get(symbol, {})

        fees = yahoo_profile.get("feesExpensesInvestment", {})

        net_assets = yahoo_key_stats.get("totalAssets")
        inception_date = yahoo_key_stats.get("fundInceptionDate")
        expense_ratio = fees.get("annualReportExpenseRatio")
        portfolio_turnover = fees.get("annualHoldingsTurnover")

        if all(value is None for value in (
            net_assets, expense_ratio, portfolio_turnover, inception_date
        )):
            
            return jsonify({
                "error": "No ETF profile data returned"
            }),404
        
        profile_data = {
            "net_assets": net_assets,
            "net_expense_ratio": expense_ratio,
            "portfolio_turnover": portfolio_turnover,
            "inception_date": inception_date,
        }
    try:
        fund = Ticker(symbol)
        # Fill a missing Alpha Vantage expense ratio using Yahoo.
        if profile_data.get("net_expense_ratio") in (None, "", "n/a", "N/A"):
            yahoo_profile = fund.fund_profile.get(symbol, {})
            fees = yahoo_profile.get("feesExpensesInvestment", {})
            expense_ratio = fees.get("netExpRatio")

            if expense_ratio is None:
                expense_ratio = fees.get("annualReportExpenseRatio")

            profile_data['net_expense_ratio'] = expense_ratio
        summary = fund.summary_detail.get(symbol)
        price_data = fund.price.get(symbol, {})
        profile_data["trailing_pe"] = summary.get("trailingPE") if isinstance(summary, dict) else None
        profile_data["exchange"] = price_data.get("exchangeName")
        # Return the fund currency so charts do not reuse a previous stock profile.
        profile_data['currency'] = price_data.get("currency")

    except Exception as e:
        print(f"Unable to retrieve exchange for {symbol}: {e}")
        profile_data["exchange"] = None
    etf_profile_cache[symbol] = profile_data
    return jsonify(profile_data)

fund_mutual_fund_profile_bp = Blueprint("fund_mutual_fund_profile", __name__)

mutual_fund_profile_cache = {}

@fund_mutual_fund_profile_bp.route("/api/mutual-fund/<symbol>", methods=["GET"])
def fund_mutual_fund_profile_(symbol):
    symbol = symbol.strip().upper()
    if symbol in mutual_fund_profile_cache:
        return jsonify(mutual_fund_profile_cache[symbol])
    
    try:
        fund = Ticker(symbol)

        quote_response = fund.quote_type

        yahoo_quote_type = (
            quote_response.get(symbol, {})
            if isinstance(quote_response, dict)
            else {}
        )

        if not isinstance(yahoo_quote_type, dict) or not yahoo_quote_type:
            print(f"Yahoo quote type unavailable for {symbol}")
            return jsonify({
                "error": f"Mutual fund profile unavailable for {symbol}"
            }), 502
        
        inception_date = yahoo_quote_type.get("firstTradeDateEpochUtc")

        price_response = fund.price

        price_data = (
            price_response.get(symbol, {})
            if isinstance(price_response, dict)
            else {}
        )

        if not isinstance(price_data, dict) or not price_data:
            print(f"Yahoo price data unavailable for {symbol}")
            return jsonify({
                "error": f"Mutual fund price data unavailable for {symbol}"
            }), 502


        if inception_date:
            inception_date = str(inception_date).split(" ")[0]
    
        profile_data = {
            "firstpricedate": inception_date,
            "currency": price_data.get("currency")
        }
        mutual_fund_profile_cache[symbol] = profile_data
        return jsonify(profile_data)

    except Exception as error:
        print(
            f"Yahoo mutual fund profile failed for {symbol}:"
            f"{type(error).__name__}"
        )

        return jsonify({
            "error": f"Mutual fund profile unavailable for {symbol}"
        }), 502
