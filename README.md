# Stock Dashboard

A full-stack financial research dashboard built with React, JavaScript, Python, and Flask. The application allows users to research stocks, ETFs, and mutual funds through interactive price charts, financial metrics, fund holdings, company news, and earnings data.

## Live Demo 

[View Live Stock Dashboard](https://stock-dashboard-eight-psi.vercel.app/)

## Tech Stack

### Frontend
- React
- JavaScript
- Vite
- CSS
- Recharts

### Backend
- Python
- Flask
- Flask-CORS
- Gunicorn
- Pandas

### APIs & Data Sources
- Finnhub API
- Alpha Vantage API
- Yahoo Finance (yfinance and yahooquery)
- SEC EDGAR

### Deployment
- Vercel - Frontend
- Railway - Backend
- GitHub - Version Control

## Current Features

### Search & Watchlist
- Stock, ETF, and mutual fund search
- Dynamic search suggestions
- Persistent watchlist
- Asset-specific dashboard rendering

### Stock Research
- Company profiles and logos
- Key financial and valuation metrics
- Company news
- Historical earnings comparisons
- Upcoming earnings dates and estimates

### ETF & Mutual Fund Research
- Fund profiles
- Top 10 holdings and portfolio weights
- Total holdings count and reporting dates
- Net assets
- Expense ratios
- Portfolio turnover
- Dividend and distribution yields
- Asset allocation data
- Mutual fund Morningstar ratings

### Data Visualization
- Interactive historical price charts
- Multiple timeframes: 5D, 1M, 3M, 6M, YTD, 1Y, 5Y, All
- Historical price performance
- Actual vs, estimated earnings charts
- Price chart tooltips

### Backend & Reliability
- REST API endpoints
- Integration with multiple financial data providers
- Data normalization
- Backend API caching
- Historical price cache metadata
- API fallback mechanisms
- Error handling and loading states
- Environments-based API configuration

## Screenshots

### Landing Page

![Landing Page](assets/landing_page.png)

### Search Suggestions

![Search Suggestions](assets/search_suggestions.png)

### Individual Stock Dashboard

![Dashboard](assets/dashboard_with_stock_selected.png)

## Planned Features

- AI-powered stock and fund summaries
- AI-powered investment comparisons
- Portfolio Insights
- Improved company news filtering
- User interface and responsive design improvements

## Status

🚧 Live and Operational - Active Development

The React frontend is deployed on Vercel, and the Python/Flask backend is deployed on Railway.

This project is intended for educational and financial research purposes.
