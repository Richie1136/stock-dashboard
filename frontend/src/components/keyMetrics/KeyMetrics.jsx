import { useState, useEffect } from 'react'
import './KeyMetrics.css'
import Loading from '../loading/Loading'

import { formatLargePriceValue, formatMetrics, formatMarketCap, formatNetAssets, convertDecimalToPercentage, getSymbol } from '../../helperFunctions'
import { apiBaseUrl } from '../../utils/apiConfig'
import { ASSET_TYPES, isStockAssetType } from '../../constants/assetTypes'
import { StarRating } from '../../helperFunctions/StarRating'

const KeyMetrics = ({ symbol, isLoading, assetType, etfProfile, distributionYieldLoading, reportingDate, stockAllocationPercentage, distributionYield, currency, totalAmountOfHoldings, setFinishedMutualFundExpenseRatioSymbol, setFinishedKeyMetricsSymbol, setFinishedKeyMetricsDividend }) => {

    const [companyKeyMetrics, setCompanyKeyMetrics] = useState(null)
    const [companyMetricsLoading, setCompanyMetricsLoading] = useState(false)
    const [companyMetricsError, setCompanyMetricsError] = useState("")
    const [fundDividendYield, setFundDividendYield] = useState(null)
    const [fundDividendYieldLoading, setFundDividendYieldLoading] = useState(false)
    const [fundDividendYieldError, setFundDividendYieldError] = useState("")
    const [mutualFundExpenseRatio, setMutualFundExpenseRatio] = useState(null)
    const [mutualFundExpenseRatioLoading, setMutualFundExpenseRatioLoading] = useState(false)
    const [mutualFundExpenseRatioError, setMutualFundExpenseRatioError] = useState("")

    const isStock = isStockAssetType(assetType)

    useEffect(() => {
        if (!symbol || (assetType !== ASSET_TYPES.ETP && !isStock)) return

        const controller = new AbortController()

        const getCompanyKeyMetrics = async () => {
            try {
                setFinishedKeyMetricsSymbol("")
                setCompanyMetricsLoading(true)
                setCompanyMetricsError("")
                const response = await fetch(`${apiBaseUrl}/metrics/${encodeURIComponent(symbol)}`,
                    { signal: controller.signal }
                )
                if (!response.ok) {
                    throw new Error(`Metrics request failed with status ${response.status}`
                    )
                }
                const data = await response.json()
                setCompanyKeyMetrics(data)
            } catch (err) {
                if (err.name !== "AbortError") {
                    console.error(err)
                    setCompanyMetricsError("Unable to load company metrics")
                    setCompanyKeyMetrics(null)
                }
            } finally {
                if (!controller.signal.aborted) {
                    setCompanyMetricsLoading(false)
                    setFinishedKeyMetricsSymbol(symbol)
                }
            }
        }
        getCompanyKeyMetrics()

        return () => {
            controller.abort()
        }
    }, [symbol, assetType, setFinishedKeyMetricsSymbol])

    useEffect(() => {
        if (!symbol || assetType !== ASSET_TYPES.MUTUAL_FUND) return

        const controller = new AbortController()

        const getMutualFundsExpenseRatio = async () => {
            try {
                setFinishedMutualFundExpenseRatioSymbol("")
                setMutualFundExpenseRatioLoading(true)
                setMutualFundExpenseRatioError("")

                const response = await fetch(`${apiBaseUrl}/mutual-fund/expense-ratio/${encodeURIComponent(symbol)}`, { signal: controller.signal })

                if (!response.ok) {
                    throw new Error(`Metrics request failed with status ${response.status}`
                    )
                }
                const expenseRatioRate = await response.json()
                setMutualFundExpenseRatio(expenseRatioRate)
            } catch (err) {
                if (err.name !== "AbortError") {
                    console.error(err)
                    setMutualFundExpenseRatioError("Unable to load Mutual Fund key metrics data")
                }
            } finally {
                if (!controller.signal.aborted) {
                    setFinishedMutualFundExpenseRatioSymbol(symbol)
                    setMutualFundExpenseRatioLoading(false)
                }
            }
        }
        getMutualFundsExpenseRatio()

        return () => {
            controller.abort()
        }
    }, [symbol, assetType, setFinishedMutualFundExpenseRatioSymbol])

    useEffect(() => {
        if (!symbol || assetType !== ASSET_TYPES.ETP) return

        const controller = new AbortController()

        const getFundsDividendYield = async () => {
            try {
                setFundDividendYield(null)
                setFundDividendYieldLoading(true)
                setFinishedKeyMetricsDividend("")
                setFundDividendYieldError("")
                const response = await fetch(`${apiBaseUrl}/dividends/${encodeURIComponent(symbol)}`,
                    { signal: controller.signal }
                )
                if (!response.ok) {
                    throw new Error(`Metrics request failed with status ${response.status}`
                    )
                }
                const data = await response.json()
                setFundDividendYield(data)
            } catch (err) {
                if (err.name !== "AbortError") {
                    console.error(err)
                    setFundDividendYieldError("Unable to load fund dividend yield data")
                    setFundDividendYield(null)
                }
            } finally {
                if (!controller.signal.aborted) {
                    setFinishedKeyMetricsDividend(symbol)
                    setFundDividendYieldLoading(false)
                }
            }
        }
        getFundsDividendYield()

        return () => {
            controller.abort()
        }
    }, [symbol, assetType, setFinishedKeyMetricsDividend])

    const metrics = companyKeyMetrics ?? {}
    // Fund-specific fields comes from the profile request owned by App; price fields
    // such as beta and 52-week range still come from this component's metrics request.
    const fundMetrics = etfProfile ?? {}

    const mutualFundKeyMetricsData = mutualFundExpenseRatio ?? {}

    const { assets, fees, risk_ratio, morningstar_overall_rating, morningstar_risk_rating, dividend_yield_pct } = mutualFundKeyMetricsData?.summary ?? {}


    const { ['52WeekHigh']: week52High, ['52WeekLow']: week52Low, marketCapitalization, peTTM, forwardPE, epsTTM, currentDividendYieldTTM, beta, psTTM, pb, ps_as_of, pb_as_of } = metrics ?? {}

    const { net_assets, net_expense_ratio, portfolio_turnover, trailing_pe } = fundMetrics ?? {}

    // The ETF provider serializes net assets as a numeric string.
    const convertNetAssetToNumber = net_assets !== undefined && net_assets !== null && assetType === ASSET_TYPES.ETP ? Number(net_assets) : assetType === ASSET_TYPES.MUTUAL_FUND ? Number(assets?.net_assets_usd) : "N/A"

    // Stocks data.
    const keyMetricsStockData = [
        { label: "Market Cap: ", value: formatMarketCap(marketCapitalization, currency) },
        { label: "Dividend Yield: ", value: `${formatMetrics(currentDividendYieldTTM)}`, suffix: getSymbol("%", currentDividendYieldTTM) },
        { label: "Price-to-Earnings Ratio (TTM): ", value: formatMetrics(peTTM) },
        { label: "Forward Price-to-Earnings Ratio: ", value: formatMetrics(forwardPE) },
        { label: "Price-to-Sales Ratio", value: psTTM != null ? psTTM?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A", as_of: ps_as_of },
        { label: "Price-to-Book Ratio", value: pb != null ? pb?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A", as_of: pb_as_of },
        { label: "Earnings Per Share (TTM): ", twoLineLabel: true, value: formatLargePriceValue(epsTTM, currency) },
        { label: "Beta: ", twoLineLabel: true, value: formatMetrics(beta) },
        {
            label: "52 Week High: ", value: formatLargePriceValue(week52High, currency)
        },
        { label: "52 Week Low: ", value: formatLargePriceValue(week52Low, currency) },
    ]

    // Mutual Fund Data

    const keyMetricsMutualFund = [
        { label: "Dividend Yield: ", value: dividend_yield_pct !== null ? dividend_yield_pct?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A", suffix: getSymbol("%", dividend_yield_pct) },
        { label: "Distribution Yield (TTM): ", value: distributionYieldLoading ? "Loading..." : distributionYield === null || Number.isNaN(distributionYield) ? "N/A" : distributionYield?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), suffix: !distributionYieldLoading && distributionYield != null && Number.isFinite(distributionYield) ? "%" : '' },
        { label: "Beta: ", value: formatMetrics(risk_ratio?.beta_5y) },
        { label: "Stock Allocation: ", value: Number.isFinite(stockAllocationPercentage) ? stockAllocationPercentage.toFixed(2) : "N/A", suffix: getSymbol("%", stockAllocationPercentage) },
        { label: "Net Assets: ", value: formatNetAssets(convertNetAssetToNumber) },
        { label: "Expense Ratio: ", value: fees?.net_expense_ratio_pct != null ? fees?.net_expense_ratio_pct?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A", suffix: getSymbol("%", fees?.net_expense_ratio_pct) },
        { label: "Holdings: ", value: totalAmountOfHoldings != null ? totalAmountOfHoldings.toLocaleString("en-US") : "N/A", as_of: reportingDate },
        { label: "Portfolio Turnover: ", value: `${formatMetrics(fees?.portfolio_turnover_pct)}`, suffix: getSymbol("%", fees?.portfolio_turnover_pct) },
        { label: "Morningstar Overall Rating", twoLineLabel: true, value: <StarRating rating={morningstar_overall_rating} /> },
        { label: "Morningstar Risk Rating", twoLineLabel: true, value: <StarRating rating={morningstar_risk_rating} /> }
    ]

    // ETF Data

    const keyMetricsEtf = [
        { label: "Dividend Yield: ", value: fundDividendYieldLoading ? "Loading..." : fundDividendYieldError ? "Unavailable" : fundDividendYield === null || Number.isNaN(fundDividendYield) ? "N/A" : `${(fundDividendYield.toFixed(2))}`, suffix: !fundDividendYieldLoading ? getSymbol("%", fundDividendYield) : "" },
        { label: "Distribution Yield (TTM): ", value: distributionYieldLoading ? "Loading..." : distributionYield === null || Number.isNaN(distributionYield) ? "N/A" : distributionYield?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), suffix: !distributionYieldLoading && distributionYield != null && Number.isFinite(distributionYield) ? "%" : '' },
        { label: "Beta: ", value: formatMetrics(beta) },
        { label: "Trailing P/E Ratio: ", value: Number.isFinite(trailing_pe) ? trailing_pe?.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A" },
        { label: "Net Assets: ", value: formatNetAssets(convertNetAssetToNumber) },
        { label: "Expense Ratio: ", value: `${formatMetrics(convertDecimalToPercentage(net_expense_ratio))}`, suffix: getSymbol("%", net_expense_ratio) },
        { label: "52 Week High: ", value: formatMetrics(week52High), prefix: getSymbol("$", week52High) },
        { label: "52 Week Low: ", value: formatMetrics(week52Low), prefix: getSymbol("$", week52Low) },
        { label: "Holdings: ", value: totalAmountOfHoldings != null ? totalAmountOfHoldings.toLocaleString("en-US") : "N/A", as_of: reportingDate },
        { label: "Portfolio Turnover: ", value: `${formatMetrics(convertDecimalToPercentage(portfolio_turnover))}`, suffix: getSymbol("%", portfolio_turnover) }
    ]

    const metricsToDisplay = isStock ? keyMetricsStockData : assetType === ASSET_TYPES.ETP ? keyMetricsEtf : keyMetricsMutualFund
    const metricLoader = assetType === ASSET_TYPES.MUTUAL_FUND ? mutualFundExpenseRatioLoading : companyMetricsLoading
    const metricError = assetType === ASSET_TYPES.MUTUAL_FUND ? mutualFundExpenseRatioError : companyMetricsError

    if (metricLoader || isLoading) {
        return (
            <div className="card metrics-card">
                <h2>Key Metrics</h2>
                <Loading />
            </div>
        )
    }

    if (metricError) {
        return (
            <div className="card metrics-card">
                <h2>Key Metrics</h2>
                <p>{metricError}</p>
            </div>
        )
    }

    return (
        <div className='card metrics-card'>
            <h2>Key Metrics</h2>
            {!symbol && isStock && <p>{"Select an investment to view its key financial performance."}</p>}
            {symbol && (
                <div className='metrics-grid'>
                    {metricsToDisplay?.map(({ label, value, prefix = "", suffix = "", as_of, twoLineLabel }) => {
                        return (
                            <div className='metric-item' key={label}>
                                <span className='metric-label' style={{ minHeight: twoLineLabel && "2lh" }}>
                                    {label}
                                </span>
                                <span className='metric-value'>
                                    {prefix}{value}{suffix}
                                </span>
                                {as_of && (
                                    <span className='metric-as-of'>
                                        As of {new Date(`${as_of}T00:00:00`).toLocaleDateString("en-US", {
                                            month: 'short',
                                            day: "numeric",
                                            year: 'numeric'
                                        })}
                                    </span>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

export default KeyMetrics
