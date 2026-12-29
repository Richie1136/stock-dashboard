import './App.css'
// import AISummaryCard from './components/aiSummaryCard/AISummaryCard'
import PriceChart from './components/priceChart/PriceChart'
import CompanyCard from './components/companyCard/CompanyCard'
import Header from './components/header/Header'
import KeyMetrics from './components/keyMetrics/KeyMetrics'
import NewsCard from './components/newsCard/NewsCard'
import { useState, useEffect } from 'react'
import WatchList from './components/watchlist/WatchList'
import { formatFundName } from './helperFunctions/formatFundName'
import { apiBaseUrl } from './utils/apiConfig'
import { ASSET_TYPES, isStockAssetType } from './constants/assetTypes'
import TopHoldings from './components/topHoldings/TopHoldings'
import EarningsCard from './components/earningsCard/EarningsCard'

function App() {

  const [symbol, setSymbol] = useState("")
  const [assetType, setAssetType] = useState(ASSET_TYPES.COMMON_STOCK)
  const [fundName, setFundName] = useState("")
  const [etfProfile, setEtfProfile] = useState(null)
  const [mutualFundProfile, setMutualFundProfile] = useState(null)
  const [fundHoldings, setFundHoldings] = useState(null)
  // Fetch the SEC count independently from Yahoo's holding list.
  const [fundHoldingsCount, setFundHoldingsCount] = useState(null)
  const [fundHoldingsCountError, setFundHoldingsCountError] = useState("")
  const [fundHoldingsCountLoading, setFundHoldingsCountLoading] = useState(false)

  const [fundHoldingsError, setFundHoldingsError] = useState("")
  const [fundHoldingsLoading, setFundHoldingsLoading] = useState(false)
  const [companyLoading, setCompanyLoading] = useState(false)
  const [companyError, setCompanyError] = useState("")

  const [priceLoading, setPriceLoading] = useState(false)
  const [priceError, setPriceError] = useState("")
  const [priceMetadata, setPriceMetadata] = useState(null)

  const [finishedPriceChartSymbol, setFinishedPriceChartSymbol] = useState("")
  const [finishedKeyMetricsSymbol, setFinishedKeyMetricsSymbol] = useState("")
  const [finishedKeyMetricsDividend, setFinishedKeyMetricsDividend] = useState("")
  const [finishedMutualFundExpenseRatioSymbol, setFinishedMutualFundExpenseRatioSymbol] = useState("")
  const [finishedOverviewSymbol, setFinishedOverviewSymbol] = useState("")
  const [finishedNewsSymbol, setFinishedNewsSymbol] = useState("")

  const [finishedFundHoldingsSymbol, setFinishedFundHoldingsSymbol] = useState("")

  const [mutualFundLoading, setMutualFundLoading] = useState(false)
  const [mutualFundError, setMutualFundError] = useState("")

  const [etfLoading, setEtfLoading] = useState(false)
  const [etfError, setEtfError] = useState("")
  const [fundWatchList, setFundWatchList] = useState([])
  const [hasLoadedWatchlist, setHasLoadedWatchlist] = useState(false)
  const [company, setCompany] = useState(null)
  const [companyDailyPrice, setCompanyDailyPrice] = useState(null)

  const [distributionYield, setDistributionYield] = useState(null)
  const [distributionYieldLoading, setDistributionYieldLoading] = useState(false)


  const isStock = isStockAssetType(assetType)

  const isItemInWatchlist = fundWatchList.some((item) => item.symbol === symbol)

  const isWatchlistFull = fundWatchList.length >= 10

  useEffect(() => {
    if (!symbol || !isStock) return


    // The signal is checked below before marking this request as finished.
    const controller = new AbortController()

    const getCompanyCard = async () => {
      try {
        setFinishedOverviewSymbol("")
        setCompanyLoading(true)
        setCompanyError("")
        const companyCardResponse = await fetch(`${apiBaseUrl}/company/${encodeURIComponent(symbol)}`,
          { signal: controller.signal }
        )
        const companyCarddata = await companyCardResponse.json()

        if (!companyCardResponse.ok) {
          if (companyCarddata.error && companyCardResponse.status === 404) {
            setCompany(companyCarddata)
            return
          }
          throw new Error(`Request failed with status ${companyCardResponse.status}`)
        }
        setCompany(companyCarddata)
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error(error)
          setCompanyError("Unable to load company information")
        }
      } finally {
        if (!controller.signal.aborted) {
          setCompanyLoading(false)
          setFinishedOverviewSymbol(symbol)
        }
      }
    }
    getCompanyCard()
    return () => {
      controller.abort()
    }
  }, [symbol, isStock])

  // ETF profile data must finish loading before dependent cards request their data.
  useEffect(() => {
    if (!symbol || assetType !== ASSET_TYPES.ETP) {
      setEtfProfile(null)
      return
    }

    const controller = new AbortController()

    const fetchEtfProfile = async () => {
      try {
        setFinishedOverviewSymbol("")
        setEtfProfile(null)
        setEtfLoading(true)
        setEtfError("")
        const fundFetchEtfResponse = await fetch(`${apiBaseUrl}/etf/${encodeURIComponent(symbol)}`,
          { signal: controller.signal }
        )
        if (!fundFetchEtfResponse.ok) {
          throw new Error(`Fund request failed with status ${fundFetchEtfResponse.status}`)
        }
        const fundEtfProfileData = await fundFetchEtfResponse.json()

        setEtfProfile(fundEtfProfileData)
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error(err)
          setEtfError("Unable to load company metrics")
          setEtfProfile(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setEtfLoading(false)
          setFinishedOverviewSymbol(symbol)
        }
      }
    }
    fetchEtfProfile()

    return () => {
      controller.abort()
    }
  }, [symbol, assetType])

  useEffect(() => {
    if (!symbol || (assetType !== ASSET_TYPES.ETP && assetType !== ASSET_TYPES.MUTUAL_FUND)) {
      setDistributionYield(null)
      return
    }

    const controller = new AbortController()

    const fetchDistributionYield = async () => {
      try {
        setDistributionYield(null)
        setDistributionYieldLoading(true)
        const FetchEtfDistributionYieldResponse = await fetch(`${apiBaseUrl}/distribution-yield/${encodeURIComponent(symbol)}`,
          { signal: controller.signal }
        )
        if (!FetchEtfDistributionYieldResponse.ok) {
          throw new Error(
            `Distribution yield request failed: ${FetchEtfDistributionYieldResponse.status}`
          )
        }
        const data = await FetchEtfDistributionYieldResponse.json()
        if (!controller.signal.aborted) {
          setDistributionYield(data.distribution_yield)
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Distribution yield error:", err)
          setDistributionYield(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setDistributionYieldLoading(false)
        }
      }
    }
    fetchDistributionYield()
    return () => {
      controller.abort()
    }
  }, [symbol, assetType])

  // Mutual Fund profile data must finish loading before dependent cards request their data.
  useEffect(() => {
    if (!symbol || assetType !== ASSET_TYPES.MUTUAL_FUND) {
      setMutualFundProfile(null)
      return
    }

    const controller = new AbortController()

    const fetchMutualFundProfile = async () => {
      try {
        setFinishedOverviewSymbol("")
        setMutualFundProfile(null)
        setMutualFundLoading(true)
        setMutualFundError("")
        const mutualFundProfileResponse = await fetch(`${apiBaseUrl}/mutual-fund/${encodeURIComponent(symbol)}`,
          { signal: controller.signal }
        )

        if (!mutualFundProfileResponse.ok) {
          throw new Error(`Fund request failed with status ${mutualFundProfileResponse.status}`)
        }
        const mutualFundProfileData = await mutualFundProfileResponse.json()

        setMutualFundProfile(mutualFundProfileData)
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error(err)
          setMutualFundError("Unable to load company metrics")
          setMutualFundProfile(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setMutualFundLoading(false)
          setFinishedOverviewSymbol(symbol)
        }
      }
    }
    fetchMutualFundProfile()

    return () => {
      controller.abort()
    }
  }, [symbol, assetType])


  useEffect(() => {
    // Do not overwrite a saved list with the initial empty state before hydration finishes.
    if (hasLoadedWatchlist) {
      localStorage.setItem("WatchList", JSON.stringify(fundWatchList))
    }
  }, [fundWatchList, hasLoadedWatchlist])

  useEffect(() => {
    // Hydrate once on startup; subsequent watchlist changes are persisted above.
    const storedValue = JSON.parse(localStorage.getItem("WatchList"))
    const storedFund = JSON.parse(localStorage.getItem("fundData"))
    if (storedValue !== null) {
      setFundWatchList(storedValue)
    }
    if (storedFund !== null) {
      selectStock(storedFund)
    }
    setHasLoadedWatchlist(true)
  }, [])

  const updateFundWatchList = () => {
    // Prevent empty and duplicate entries from being added to the watchlist.
    if (!symbol) return

    if (isItemInWatchlist) {
      const updatedWatchlist = fundWatchList?.filter((item) => item.symbol !== symbol)
      setFundWatchList(updatedWatchlist)
      return

    }

    // Prevent adding more than 10 investments.

    if (fundWatchList.length >= 10) return

    setFundWatchList([
      ...fundWatchList,
      {
        symbol: symbol,
        type: assetType,
        description: formatFundName(fundName)
      }
    ])

  }

  const selectStock = (selectedStock) => {
    const nextSymbol = selectedStock.symbol.toUpperCase()

    // Reset previous investment data when the selection changes.
    if (nextSymbol !== symbol || selectedStock.type !== assetType) {
      setCompany(null)
      setEtfProfile(null)
      setMutualFundProfile(null)
      setCompanyDailyPrice(null)
      setPriceMetadata(null)
      setFundHoldings(null)
      setFundHoldingsCount(null)
      setDistributionYield(null)

      // Reset request completion tracking.
      setFinishedOverviewSymbol("")
      setFinishedPriceChartSymbol("")
      setFinishedFundHoldingsSymbol("")
      setFinishedKeyMetricsSymbol("")
      setFinishedKeyMetricsDividend("")
      setFinishedMutualFundExpenseRatioSymbol("")
      setFinishedNewsSymbol("")

      // Clear previous request errors.

      setCompanyError("")
      setEtfError("")
      setMutualFundError("")
      setPriceError("")
      setFundHoldingsError("")
      setFundHoldingsCountError("")
    }
    setSymbol(nextSymbol)
    setAssetType(selectedStock.type)
    setFundName(selectedStock.description)
    localStorage.setItem("fundData", JSON.stringify(selectedStock))
  }


  const isReady = Boolean(symbol);

  useEffect(() => {

    if (!isReady) return

    const controller = new AbortController()

    const fetchPriceCard = async () => {
      try {
        setFinishedPriceChartSymbol("")
        setPriceError("")
        setPriceLoading(true)
        setPriceMetadata(null)
        const response = await fetch(`${apiBaseUrl}/price-history/${encodeURIComponent(symbol)}?include_metadata=true`, {
          signal: controller.signal
        })

        if (!response.ok) {
          const errorData = await response.json()
          console.log("Price History failed", {
            symbol,
            status: response.status,
            errorData
          });
          throw new Error(`Request failed with status ${response.status}`)
        }
        const data = await response.json()
        setCompanyDailyPrice(Array.isArray(data) ? data : data.data)
        setPriceMetadata(Array.isArray(data) ? null : data.metadata)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setCompanyDailyPrice(null)
          setPriceMetadata(null)
          setPriceError("Unable to load chart")
          console.error(err)
        }
      } finally {
        if (!controller.signal.aborted) {
          setPriceLoading(false)
          setFinishedPriceChartSymbol(symbol)
        }
      }
    }
    fetchPriceCard()

    return () => {
      controller.abort()
    }

  }, [symbol, assetType, isReady])

  useEffect(() => {
    if (!symbol || isStock) return
    const controller = new AbortController()

    const getFundHoldings = async () => {
      try {
        setFinishedFundHoldingsSymbol("")
        setFundHoldingsError("")
        setFundHoldingsLoading(true)
        const response = await fetch(`${apiBaseUrl}/fund/holdings/${encodeURIComponent(symbol)}`, { signal: controller.signal })
        if (!response.ok) {
          throw new Error(`Holdings request failed with status ${response.status}`)
        }
        const data = await response.json()
        setFundHoldings(data)
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error(err)
          setFundHoldingsError("Unable to load Fund holdings")
          setFundHoldings(null)
        }
      } finally {
        if (!controller.signal.aborted) {
          setFinishedFundHoldingsSymbol(symbol)
          setFundHoldingsLoading(false)
        }
      }
    }
    getFundHoldings()
    return () => {
      controller.abort()
    }
  }, [symbol, assetType])

  useEffect(() => {
    // Clear the previous selection's count before loading another fund.
    setFundHoldingsCount(null)
    setFundHoldingsCountError("")
    setFundHoldingsCountLoading(false)

    const isFund = assetType === ASSET_TYPES.ETP || assetType === ASSET_TYPES.MUTUAL_FUND

    if (!symbol || !isFund) return

    const controller = new AbortController()

    const getFundHoldingsCount = async () => {
      setFundHoldingsCountLoading(true)

      try {
        const response = await fetch(`${apiBaseUrl}/fund/holdings-count/${encodeURIComponent(symbol)}`, {
          signal: controller.signal
        })

        if (!response.ok) {
          throw new Error(
            `Holding count request failed: ${response.status}`
          )
        }
        const data = await response.json()

        if (!controller.signal.aborted) {
          setFundHoldingsCount(data)
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(error)
          setFundHoldingsCountError("Unable to load holdings count")
        }
      } finally {
        if (!controller.signal.aborted) {
          setFundHoldingsCountLoading(false)
        }
      }
    }
    getFundHoldingsCount()
    // Prevent a previous fund's request from updating the current selection.
    return () => {
      controller.abort()
    }
  }, [symbol, assetType])


  const companyLoader = isStock ? companyLoading : assetType === ASSET_TYPES.MUTUAL_FUND ? mutualFundLoading : etfLoading
  const errorLoader = isStock ? companyError : assetType === ASSET_TYPES.MUTUAL_FUND ? mutualFundError : etfError

  const overviewLoading = Boolean(symbol) && (companyLoader || finishedOverviewSymbol !== symbol)

  const priceChartLoading = Boolean(symbol) && (priceLoading || finishedPriceChartSymbol !== symbol || overviewLoading)

  const holdingsLoading = Boolean(symbol) && (fundHoldingsLoading || finishedFundHoldingsSymbol !== symbol)

  const keyMetricsLoading = Boolean(symbol) && (
    overviewLoading || (assetType === ASSET_TYPES.MUTUAL_FUND ? finishedMutualFundExpenseRatioSymbol !== symbol
      : finishedKeyMetricsSymbol !== symbol
    )
  )

  const assetTypeHoldings = fundHoldings

  // Use the ETF provider's holdings list when the SEC count is unavailable

  const etfHoldingsCount = Array.isArray(etfProfile?.holdings) && etfProfile.holdings.length > 0
    ? etfProfile.holdings.length : null

  const totalAmountOfHoldings = fundHoldingsCount?.total_holdings ?? (assetType === ASSET_TYPES.ETP ? etfHoldingsCount : null)

  const stockAllocationPercentage = fundHoldings?.stock_allocation_pct

  const assetAllocation = fundHoldings?.asset_allocation

  // This SEC reporting date describes the count, not Yahoo's top-holdings list.
  const reportingDate = fundHoldingsCount?.total_holdings != null ? fundHoldingsCount?.reporting_date : null

  return (
    <section className="app">
      <Header selectStock={selectStock} symbol={symbol} />
      <div className='dashboard'>
        <WatchList setFundWatchList={setFundWatchList} symbol={symbol} fundWatchList={fundWatchList} selectStock={selectStock} />
        <div className='dashboard-content'>
          <main className="dashboard-main">
            <div className='top-row'>
              <CompanyCard isWatchlistFull={isWatchlistFull} isItemInWatchlist={isItemInWatchlist} company={company} isLoading={overviewLoading} error={errorLoader} updateWatchList={updateFundWatchList} symbol={symbol} assetType={assetType} fundName={fundName} etfProfile={etfProfile} mutualFundProfile={mutualFundProfile} />
              <KeyMetrics isLoading={keyMetricsLoading} stockAllocationPercentage={stockAllocationPercentage} distributionYieldLoading={distributionYieldLoading} distributionYield={distributionYield} setFinishedKeyMetricsDividend={setFinishedKeyMetricsDividend} setFinishedMutualFundExpenseRatioSymbol={setFinishedMutualFundExpenseRatioSymbol} setFinishedKeyMetricsSymbol={setFinishedKeyMetricsSymbol} totalAmountOfHoldings={totalAmountOfHoldings} reportingDate={reportingDate} currency={company?.currency} symbol={symbol} assetType={assetType} etfProfile={etfProfile} />
            </div>
            {/* Use the selected asset's profile so a fund cannot inherit the previous stock's currency. */}
            <div className='bottom-row'>
              <PriceChart currency={(assetType === ASSET_TYPES.ETP ? etfProfile?.currency : assetType === ASSET_TYPES.MUTUAL_FUND ? mutualFundProfile?.currency : company?.currency) || ""} metadata={priceMetadata} isLoading={priceChartLoading} error={priceError} setCompanyDailyPrice={setCompanyDailyPrice} companyDailyPrice={companyDailyPrice} symbol={symbol} assetType={assetType} />
              {assetType === ASSET_TYPES.MUTUAL_FUND || assetType === ASSET_TYPES.ETP ? <TopHoldings isLoading={holdingsLoading} error={fundHoldingsError} symbol={symbol} selectStock={selectStock} fundName={fundName} assetAllocation={assetAllocation} holdings={assetTypeHoldings} assetType={assetType} totalAmountOfHoldings={totalAmountOfHoldings} /> : <NewsCard symbol={symbol} setFinishedNewsSymbol={setFinishedNewsSymbol} />}
            </div>
            {symbol && isStock && <EarningsCard symbol={symbol} currency={(assetType === ASSET_TYPES.ETP ? etfProfile?.currency : assetType === ASSET_TYPES.MUTUAL_FUND ? mutualFundProfile?.currency : company?.currency) || ""} />}
            {/* <AISummaryCard /> */}
          </main>
        </div>
      </div>
    </section>
  )
}

export default App
