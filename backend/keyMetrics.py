from flask import jsonify, Blueprint
from dotenv import load_dotenv
import os
import requests
from sec_fund_holdings import get_fund_holdings_by_symbol
from yahooquery import Ticker
import time

load_dotenv()

API_KEY= os.getenv('FINNHUB_API_KEY', "").strip()
BUSINESS_QUANT_API_KEY= os.getenv('BUSINESS_QUANT_API_KEY', "").strip()


key_metrics_bp = Blueprint("key_metrics", __name__)

key_metrics_cache = {}

@key_metrics_bp.route("/api/metrics/<symbol>", methods=['GET'])
def key_metrics(symbol):
    symbol = symbol.strip().upper()

    if not symbol:
        return jsonify({"error": "A stock symbol is required"}), 400
    
    headers = {
        "X-Finnhub-Token": API_KEY
    }

    key_metrics_symbol_url = (f"https://finnhub.io/api/v1/stock/metric?symbol={symbol}&metric=all")
    if symbol in key_metrics_cache:
        return jsonify(key_metrics_cache[symbol])
    try:
        key_metrics_symbol_response = requests.get(key_metrics_symbol_url, headers=headers, timeout=10)
    except requests.exceptions.ReadTimeout:
        return jsonify ({
            "error": "Metrics provider timed out"
        }), 504
    
    except requests.exceptions.ConnectionError:
        return jsonify ({
            "error": "Metrics provider unavailable"
        }), 503
    
    key_metrics_symbol_data = (
        key_metrics_symbol_response.json()
        if key_metrics_symbol_response.status_code == 200
        else {}
    )

    # Check the returned symbol before using its metrics.

    returned_symbol = (
        key_metrics_symbol_data.get("symbol") or ""
    ).strip().upper()

    ticker_mismatch = bool(returned_symbol) and returned_symbol != symbol


    if key_metrics_symbol_response.status_code == 403 or ticker_mismatch:
        # Use Yahoo when Finnhub denies access to this symbol.
        yahoo_symbol = {
            "BRK.A": "BRK-A",
            "BRK.B": "BRK-B"
        }.get(symbol, symbol)

        try:
            stock = Ticker(yahoo_symbol)
            modules = stock.get_modules([
                "price",
                "summaryDetail",
                "defaultKeyStatistics"
            ])

            yahoo_data = modules.get(yahoo_symbol, {})

            if not isinstance(yahoo_data, dict):
                raise ValueError("Yahoo returned no metrics")
            
            # Missing or failed modules should produce missing fields.

            def get_module(name):
                value = yahoo_data.get(name, {})
                return value if isinstance(value, dict) else {}
            
            price = get_module("price")
            summary = get_module("summaryDetail")
            stats = get_module("defaultKeyStatistics")

            market_cap = price.get("marketCap")
            dividend_yield = summary.get("dividendYield")
            high = summary.get("fiftyTwoWeekHigh")
            low = summary.get("fiftyTwoWeekLow")

            # Match the field names and units expected by the frontend.

            metrics = {
                "marketCapitalization": (
                    market_cap / 1_000_000
                    if market_cap is not None else None
                ),
                "currentDividendYieldTTM": (
                    dividend_yield * 100
                    if dividend_yield is not None else None
                ),
                "peTTM": summary.get("trailingPE"),
                "forwardPE": stats.get("forwardPE"),
                "epsTTM": stats.get("trailingEps"),
                "beta": summary.get("beta"),
                "psTTM": summary.get("priceToSalesTrailing12Months"),
                "pb": stats.get("priceToBook"),
                "52WeekHigh": high if high is not None and high > 0 else None,
                "52WeekLow": low if low is not None and low > 0 else None
            }

            if symbol == "TSM":
                # Avoid using the inconsistent ratios from the quote modules.

                metrics['psTTM'] = None
                metrics['pb'] = None

                try:
                    valuations = stock.valuation_measures

                    for field, column, date_field in [
                        ("psTTM", "PsRatio", "ps_as_of"),
                        ("pb", "PbRatio", "pb_as_of")
                    ]:
                        if (
                            hasattr(valuations, "columns")
                            and column in valuations.columns
                            and "asOfDate" in valuations.columns
                        ):
                            # Each ratio may have a different latest available date.

                            available = valuations.dropna(
                                subset=['asOfDate', column]
                            ).sort_values("asOfDate")

                            if not available.empty:
                                latest = available.iloc[-1]
                                metrics[field] = float(latest[column])
                                metrics[date_field] = str(latest['asOfDate'])[:10]

                except Exception as error:
                    # Keep the other metrics available if valuation history fails.

                    print(
                        f"Valuation history failed for {symbol}: "
                        f"{type(error).__name__}"
                    )

            if all(value is None for value in metrics.values()):
                raise ValueError("Yahoo returned no usable metrics")
            
        except Exception as error:
            print(f"Yahoo metrics failed for {symbol}: "
                  f"{type(error).__name__}"
                  )
            
            return jsonify({
                "error": f"Metrics unavailable for {symbol}"
            }), 502
        
    elif key_metrics_symbol_response.status_code != 200:
        return jsonify({
            "error": "Finnhub request failed",
            "status": key_metrics_symbol_response.status_code,
            "details": key_metrics_symbol_response.text
        }), key_metrics_symbol_response.status_code
    
    else:
        metrics = key_metrics_symbol_data.get("metric", {})

    if not metrics:
        return jsonify ({
            "error": f"No metrics found for {symbol}"
        }), 404
    key_metrics_cache[symbol] = metrics

    return jsonify(metrics)

fund_holdings_bp = Blueprint("fund_holdings", __name__)

fund_holdings_cache = {}

@fund_holdings_bp.route("/api/fund/holdings-count/<symbol>", methods=["GET"])
def fund_holdings_count(symbol):
    symbol = symbol.strip().upper()

    try:
        # Keep the slower SEC lookup separate from Yahoo's holdings list.
        data = get_fund_holdings_by_symbol(symbol)

        return jsonify({
            "total_holdings": data.get("total_holdings"),
            "reporting_date": data.get("reporting_date")
        })
    
    except (requests.RequestException, ValueError) as error:
        print(
            f"SEC holdings count failed for {symbol}: "
            f"{type(error).__name__}"
        )
        return jsonify({
            "error": "Unable to retrieve total holdings count"
        }), 502

@fund_holdings_bp.route("/api/fund/holdings/<symbol>", methods=['GET'])
def fund_holdings(symbol):
    symbol = symbol.strip().upper()

    if not symbol:
        return jsonify({"error": "A fund symbol is required"}), 400
        
    if symbol in fund_holdings_cache:
        return jsonify(fund_holdings_cache[symbol])
    try:
         start = time.perf_counter()
         # Get top 10 holdings from Yahoo Finance
         fund = Ticker(symbol)
         yahoo_data = fund.fund_holding_info.get(symbol, {})
         if not isinstance(yahoo_data, dict):
             print(f"YAHOO HOLDINGS ERROR for {symbol}: {yahoo_data}")
             return jsonify({
                 "error": "Yahoo Finance holdings data unavailable"
             }), 502
         print("YAHOO HOLDING TIME:", time.perf_counter() - start)

         allocation_fields = {
            "stocks": "stockPosition",
            "bonds": "bondPosition",
            "cash": "cashPosition",
            "other": "otherPosition",
            "preferred": "preferredPosition",
            "convertible": "convertiblePosition",
         }

         asset_allocation = {
             label: yahoo_data[field] * 100
             if yahoo_data.get(field) is not None else None
             for label, field in allocation_fields.items()
         }

         yahoo_holdings = yahoo_data.get("holdings", [])

         stock_position = yahoo_data.get("stockPosition")

         symbol_corrections = {
         "005930.KQ": "005930.KS",
         "000660.KQ": "000660.KS"
         }

         # Look up the holdings' types together, using corrected symbols.

         holdings_symbols = list({
             symbol_corrections.get(
                 holding.get("symbol"), holding.get("symbol")
             )

             for holding in yahoo_holdings
             if holding.get("symbol")
             and holding['symbol'].lower() != "n/a"
         })

         holding_quote_types = {}

         if holdings_symbols:
             holding_quote_types = Ticker(holdings_symbols).quote_type



         asset_types = {
          "EQUITY": "Common Stock",
          "ETF": "ETP",
          "MUTUALFUND": "Mutual Fund"
        }

         formatted_holdings = []

         for holding in yahoo_holdings:
              
              holdings_symbol = symbol_corrections.get(
                  holding.get("symbol"), holding.get("symbol")
              )

              quote = holding_quote_types.get(holdings_symbol, {})
              quote = quote if isinstance(quote, dict) else {}
              formatted_holdings.append({
                   "issuer_ticker": holdings_symbol,
                   "issuer_name": holding.get("holdingName"),
                   "weight_pct": holding.get("holdingPercent", 0) * 100,
                   "type": asset_types.get(quote.get("quoteType"))
              })

         fund_holdings_data = {
              "data": formatted_holdings,
              "stock_allocation_pct": stock_position * 100 if stock_position is not None else None,
              "asset_allocation": asset_allocation
         }

    except requests.exceptions.ReadTimeout:
        return jsonify ({
            "error": "Fund Holdings provider timed out"
        }), 504
    
    except requests.exceptions.ConnectionError:
        return jsonify ({
            "error": "Fund Holdings provider unavailable"
        }), 503
    
    has_allocation = any(
        value is not None for value in asset_allocation.values()
    )
    if not fund_holdings_data.get("data") and not has_allocation:
        return jsonify({
            "error": f"No portfolio data found for {symbol}",
        }), 404
    
    fund_holdings_cache[symbol] = fund_holdings_data

    return jsonify(fund_holdings_data)


fund_calculate_dividend_yield_bp = Blueprint("calculate_dividend_yield", __name__)

fund_calculate_dividend_yield_cache = {}

@fund_calculate_dividend_yield_bp.route("/api/dividends/<symbol>", methods=['GET'])
def fund_calculate_dividend_yield(symbol):
    symbol = symbol.strip().upper()

    if not symbol:
        return jsonify({"error": "A fund symbol is required"}), 400
        
    if symbol in fund_calculate_dividend_yield_cache:
        return jsonify(fund_calculate_dividend_yield_cache[symbol])

    try:
        fund = Ticker(symbol)
        yahoo_key_stats = fund.key_stats.get(symbol, {})
        if not isinstance(yahoo_key_stats, dict):
            print(f"YAHOO Dividend error for {symbol}: {yahoo_key_stats}")
            return jsonify({
                "error": "Yahoo finance dividend data unavailable"
            }), 502
        dividend_yield = yahoo_key_stats.get("yield")

        if dividend_yield is None:
            return jsonify({
                "error": f"No Dividend yield found for {symbol}"
            }), 404
        # Yahoo returns a decimal

        dividend_yield = dividend_yield * 100

        fund_calculate_dividend_yield_cache[symbol] = dividend_yield

        return jsonify(dividend_yield)
    
    except Exception as e:
        print("YAHOO DIVIDEND ERROR:", repr(e))
        return jsonify({
            "error": "Yahoo Finance dividend request failed",
            "details": str(e)
        }), 502



mutual_fund_expense_ratio_bp = Blueprint("mutual_fund_expense_ratio", __name__)

mutual_fund_expense_ratio_cache = {}


@mutual_fund_expense_ratio_bp.route("/api/mutual-fund/expense-ratio/<symbol>", methods=['GET'])
def mutual_fund_expense_ratio(symbol):
    symbol = symbol.strip().upper()

    if not symbol:
        return jsonify({"error": "A stock symbol is required"}), 400
    
    if symbol in mutual_fund_expense_ratio_cache:
        return jsonify(mutual_fund_expense_ratio_cache[symbol])
    
    try:

        fund = Ticker(symbol)

        # Safely retrieve each Yahoo Finance module.

        def get_yahoo_module(module_name):
            try:
                response = getattr(fund, module_name)

                data = (
                    response.get(symbol, {})
                    if isinstance(response, dict)
                    else {}
                )
                if isinstance(data, dict) and data:
                    return data 
                
                print(f"Yahoo {module_name} unavailable for {symbol}")

            except Exception as error:
                print(
                    f"Yahoo {module_name} failed for {symbol}: "
                    f"{type(error).__name__}"
                )
            return {}

        yahoo_profile = get_yahoo_module("fund_profile")
        yahoo_performance = get_yahoo_module("fund_performance")
        yahoo_summary = get_yahoo_module("summary_detail")
        yahoo_key_stats = get_yahoo_module("key_stats")

    # Expense Ratio

        fees = yahoo_profile.get("feesExpensesInvestment", {})

        if not isinstance(fees, dict):
            fees = {}

        expense_ratio = fees.get("netExpRatio")

        # Net Assets

        net_assets = yahoo_summary.get("totalAssets")

        # Dividend Yield

        dividend_yield = yahoo_summary.get("yield")

        # Morningstar Ratings

        morningstar_overall_rating = yahoo_key_stats.get("morningStarOverallRating")

        morningstar_risk_rating = yahoo_key_stats.get("morningStarRiskRating")

        # Portfolio Turnover

        portfolio_turnover = yahoo_key_stats.get("annualHoldingsTurnover")

        # Beta (5Y)

        risk_overview = yahoo_performance.get("riskOverviewStatistics", {})

        if not isinstance(risk_overview, dict):
            risk_overview = {}

        risk_statistics = risk_overview.get("riskStatistics", [])

        if not isinstance(risk_statistics, list):
            risk_statistics = []

        beta_5y = next((risk.get("beta") for risk in risk_statistics if isinstance(risk, dict) and risk.get("year") == "5y"),None)

        # Safely convert decimal values to percentages.

        def to_percentage(value):
            return (
                value * 100
                if isinstance(value, (int, float))
                and not isinstance(value, bool)
                else None
            )
        
        expense_ratio_pct = to_percentage(expense_ratio)
        portfolio_turnover_pct = to_percentage(portfolio_turnover)
        dividend_yield_pct = to_percentage(dividend_yield)

        # Return an error if no metrics are available.

        if all(value is None for value in (
            net_assets,
            expense_ratio_pct,
            portfolio_turnover_pct,
            dividend_yield_pct,
            morningstar_overall_rating,
            morningstar_risk_rating,
            beta_5y
        )):
            return jsonify({
                "error": f"Mutual fund metrics unavailable for {symbol}"
            }), 502

        key_metrics_expense_ratio_data = {
            "summary": {
                "assets": {
                    "net_assets_usd": net_assets
                },
                "fees": {
                    "net_expense_ratio_pct": expense_ratio_pct,
                    "portfolio_turnover_pct": portfolio_turnover_pct
                },
                "risk_ratio": {
                    "beta_5y": beta_5y
                },
                "dividend_yield_pct": dividend_yield_pct,
                "morningstar_overall_rating": morningstar_overall_rating,
                "morningstar_risk_rating": morningstar_risk_rating
            }
        }

        # Only cache when all four modules were retrieved successfully

        if all((
            yahoo_profile,
            yahoo_performance,
            yahoo_summary,
            yahoo_key_stats
        )):
            

            mutual_fund_expense_ratio_cache[symbol] = key_metrics_expense_ratio_data

        return jsonify(key_metrics_expense_ratio_data)

    except Exception as error:
        print(
            f"Yahoo mutual fund metrics failed for {symbol}: "
            f"{type(error).__name__}"
        )

        return jsonify({
            "error": f"Mutual fund metrics unavailable for {symbol}"
        }), 502