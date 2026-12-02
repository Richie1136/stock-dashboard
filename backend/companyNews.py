from flask import jsonify, Blueprint
from dotenv import load_dotenv
import os
import requests
from datetime import date, datetime, timedelta, timezone
from yahooquery import search as yahoo_search

load_dotenv()

API_KEY= os.getenv('FINNHUB_API_KEY', "").strip()

company_news_cache = {}

company_news_bp = Blueprint("company_news", __name__)

@company_news_bp.route("/api/company-news/<symbol>", methods=['GET'])
def company_news(symbol):
    symbol = symbol.strip().upper()
    today = date.today()
    thirtyDaysBefore = today - timedelta(days=30)

    if not symbol:
        return jsonify({"error": "A stock symbol is required"}), 400
    
    if symbol in company_news_cache:
        print("COMPANY NEWS CACHE", symbol)
        return jsonify(company_news_cache[symbol])

    headers = {
        "X-Finnhub-Token": API_KEY
    }

    # Cache news by symbol for this process; the date window is applied on cache misses.
    try:

        company_news_url = (f"https://finnhub.io/api/v1/company-news?symbol={symbol}&from={thirtyDaysBefore.isoformat()}&to={today.isoformat()}")
        company_news_response = requests.get(company_news_url, headers=headers, timeout=20)
    except requests.exceptions.Timeout:
        return jsonify({
            "error": "Finnhub news request timed out"
        }), 504
    
    except requests.exceptions.ConnectionError:
        return jsonify({
            "error": "Finnhub news provider unavailable"
        }), 503
    
    # These aliases apply only to news, not prices or financial metrics.
    news_fallbacks = {
    "005930.KS": ("Samsung Electronics", {"005930.KS"}),
    "2330.TW": ("Taiwan Semiconductor", {"2330.TW", "TSM"}),
    }

    
    if company_news_response.status_code == 403 and symbol in news_fallbacks:
        try:
            search_name, related_symbols = news_fallbacks[symbol]
            # Yahoo returns articles for the company name but not this symbol
            yahoo_data = yahoo_search(
                 search_name,
                 quotes_count=0,
                 news_count=10,
            )

            company_news_data = []

            for article in yahoo_data.get("news", []):
                # A shared ticker keeps the article; an empty intersection skips it.
                if not related_symbols.intersection(article.get("relatedTickers") or []):
                    continue

                published_at = article.get("providerPublishTime")
                if not published_at:
                    continue

                published_date = datetime.fromtimestamp(published_at, timezone.utc).date()

                # Keep the same date window as the Finnhub request.
                if not thirtyDaysBefore <= published_date <= today:
                    continue

                # Skip articles without a headline or link.
                if not article.get("title") or not article.get("link"):
                    continue

                # Match the fields used by the existing news card.
                company_news_data.append({
                    "id": article.get("uuid") or article['link'],
                    "headline": article['title'],
                    "url": article['link'],
                    "source": article.get("publisher") or "Yahoo Finance",
                    "datetime": published_at,
                    "summary": ''
                })

            company_news_data.sort(
                key=lambda article: article['datetime'],
                reverse=True
            )
        except Exception as error:
            print(f"Yahoo news failed for {symbol}: {type(error).__name__}")
            return jsonify({
                "error": f"News unavailable for {symbol}"
            }), 502
    elif company_news_response.status_code != 200:
        return jsonify({
            "error": "Finnhub request failed",
            "status": company_news_response.status_code,
            "details": company_news_response.text
        }), company_news_response.status_code
    else:
        company_news_data = company_news_response.json()
    if not company_news_data:
        return jsonify([])
    company_news_cache[symbol] = company_news_data

    return jsonify(company_news_data)