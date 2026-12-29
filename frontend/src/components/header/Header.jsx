import { useState, useEffect, useRef } from "react"
import './Header.css'
import { apiBaseUrl } from "../../utils/apiConfig"
import { isSupportedAssetType } from "../../constants/assetTypes"

const Header = ({ selectStock, symbol }) => {

    const [searchStock, setSearchStock] = useState("")
    const [suggestions, setSuggestions] = useState([])
    // -1 means that nothing is highlighted
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1)
    const [searchError, setSearchError] = useState("")
    const [showSuggestions, setShowSuggestions] = useState(false)
    const [suggestionsLoading, setSuggestionsLoading] = useState(false)
    const inputClickAway = useRef(null)

    // Track the current request so an older search cannot replace its results.
    const searchControllerRef = useRef(null)

    // Map common former company names to terms supported by the search API.
    const stockAliases = {
        google: "alphabet",
        facebook: "meta"
    }

    const handleKeyDown = (e) => {
        if (e.key === "ArrowDown" && showSuggestions && suggestions.length > 0) {
            e.preventDefault()
            setActiveSuggestionIndex((prev) => Math.min(prev + 1, suggestions.length - 1))
        }
        if (e.key === "ArrowUp" && showSuggestions && suggestions.length > 0) {
            e.preventDefault()
            setActiveSuggestionIndex((prev) => Math.max(prev - 1, 0))
        }
        if (e.key === "Enter") {
            if (suggestions.length > 0 && activeSuggestionIndex >= 0 && showSuggestions && activeSuggestionIndex < suggestions.length) {
                handleSuggestionClick(suggestions[activeSuggestionIndex])
            } else {
                handleSearch()
            }
        }
        if (e.key === "Escape") {
            setShowSuggestions(false)
            setActiveSuggestionIndex(-1)
        }
    }

    const searchSuggestions = (suggestions, resolvedQuery, normalizedQuery) => {

        // Prefer an exact ticker match, then fall back to the start of a company name.
        const exactSymbolMatch = suggestions.find((stock) => {
            return stock?.symbol?.toLowerCase() === resolvedQuery
        })

        const companyNameMatch = suggestions.find((stock) => {
            return stock?.description?.trim().toLowerCase().startsWith(normalizedQuery)
        })

        const selectedStock = exactSymbolMatch || companyNameMatch

        // Preserve the input so the user can edit a search that has no matching result.
        if (!selectedStock?.symbol) {
            setSearchError("No results found for this search")
            return
        }
        selectStock(selectedStock)
        setSearchError("")
        setSearchStock("")
        setSuggestions([])
        setShowSuggestions(false)
    }


    const getStockSuggestions = async (query, signal, explicitSearch = false) => {

        try {
            const response = await fetch(`${apiBaseUrl}/search?query=${encodeURIComponent(query)}&explicit=${explicitSearch}`,
                { signal }

            )
            if (!response.ok) {
                throw new Error(`Search failed with status ${response.status}`)
            }
            const data = await response.json()

            // Filter by supported asset type; dots are valid in international tickers.
            const supportedAssets = data?.result?.filter((stock) => {
                return isSupportedAssetType(stock.type)
            }) || []
            return supportedAssets
        } catch (error) {
            if (error.name !== "AbortError") {
                console.error("Error fetching search suggestions:", error)
            }
            // Let callers show a request failure separately from an empty successful result.
            throw error
        }
    }

    useEffect(() => {
        // Cleanup marks this effect outdated or no longer needed when the input changes or the component unmounts.
        let ignore = false
        searchControllerRef.current = new AbortController()
        const controller = searchControllerRef.current
        const signal = controller.signal
        const query = searchStock.trim()

        if (!query) {
            setSuggestionsLoading(false)
            setSuggestions([])
            return
        }

        setSuggestionsLoading(true)

        const loadStockSuggestions = async () => {
            const normalizedQuery = query.toLowerCase()
            const resolvedQuery = stockAliases[normalizedQuery] || normalizedQuery

            try {
                const stockSuggestions = await getStockSuggestions(resolvedQuery, signal)
                if (!ignore && !signal.aborted) {
                    if (inputClickAway.current?.contains(document.activeElement)) {
                        setShowSuggestions(true)
                    }
                    setSuggestions(stockSuggestions)
                }
            } catch (error) {
                // Cancelled searches should not clear suggestions or display an error.
                if (ignore || signal.aborted) return
                setSuggestions([])
                setShowSuggestions(false)
                setSearchError("Unable to search. Please try again.")
            } finally {
                // Only the current request can stop the loading indicator.
                if (!signal.aborted && searchControllerRef.current === controller) {
                    setSuggestionsLoading(false)
                }
            }
        }
        // Debounce requests so typing does not trigger a search on every keystroke.
        const timeoutId = setTimeout(() => {
            loadStockSuggestions()
        }, 250)

        return () => {
            ignore = true
            clearTimeout(timeoutId)
            controller.abort()

        }
    }, [searchStock])


    const handleSearch = async () => {
        const query = searchStock.trim()

        if (!query) return

        const normalizedQuery = query.toLowerCase()

        const resolvedQuery = stockAliases[normalizedQuery] || normalizedQuery
        setSearchError("")
        setSuggestionsLoading(true)
        // An explicit search replaces any pending suggestion or earlier explicit request.
        if (searchControllerRef.current) {
            searchControllerRef.current.abort()
        }

        searchControllerRef.current = new AbortController()
        const controller = searchControllerRef.current
        const signal = controller.signal
        try {
            // Enter/Search always performs an explicit search for the current input,
            // allowing the backend to use its fallback when needed.
            const result = await getStockSuggestions(resolvedQuery, signal, true)
            // The user may have changed the input or started another search while awaiting results.
            if (signal.aborted || searchControllerRef.current !== controller) return
            searchSuggestions(result, resolvedQuery, normalizedQuery)
        } catch (err) {
            if (signal.aborted || searchControllerRef.current !== controller) return
            setSuggestions([])
            setShowSuggestions(false)
            setSearchError("Unable to search. Please try again.")
        } finally {
            if (!signal.aborted && searchControllerRef.current === controller) {
                setSuggestionsLoading(false)
            }
        }
    }

    const handleClear = (e) => {
        e.stopPropagation()
        setSearchStock("")
        setSuggestions([])
        setSearchError("")
        setShowSuggestions(false)
    }

    const handleSuggestionClick = (stock) => {
        if (!stock.symbol) return
        selectStock(stock)
        setSearchStock("")
        setSuggestions([])
        setSearchError("")
        setShowSuggestions(false)
    }

    // Close the suggestions dropdown when the user clicks outside the search container.
    useEffect(() => {
        const handleInputClickAway = (e) => {
            if (!inputClickAway.current) return;

            if (!inputClickAway.current.contains(e.target)) {
                setShowSuggestions(false)
            }
        }
        document.addEventListener('click', handleInputClickAway)
        return () => document.removeEventListener('click', handleInputClickAway)
    }, [])


    const handleInputChange = (e) => {
        setSearchStock(e.target.value)
        setSearchError("")
        setActiveSuggestionIndex(-1)
    }

    // Clear stale search results and errors when a stock is selected elsewhere.

    useEffect(() => {
        if (!symbol) return
        setSearchStock("")
        setSearchError("")
        setSuggestions([])
        setShowSuggestions(false)
    }, [symbol])

    const handleSearchBlur = (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
            setShowSuggestions(false)
            setActiveSuggestionIndex(-1)
        }
    }

    return (
        <div className="header">
            <h1>Stock Dashboard</h1>
            <div className='search-bar-container'>
                <div className="search-input-container" ref={inputClickAway} onBlur={handleSearchBlur}>
                    <input aria-activedescendant={activeSuggestionIndex < suggestions.length && activeSuggestionIndex >= 0 && showSuggestions ? `search-suggestions-${activeSuggestionIndex}` : undefined} aria-controls="search-suggestions" aria-expanded={showSuggestions} role="combobox" aria-label="Search for stocks, ETFs, or mutual funds..." className={searchError ? "error" : ""} value={searchStock} placeholder="Search for stocks, ETFs, or mutual funds..." onChange={handleInputChange}
                        onKeyDown={handleKeyDown} aria-autocomplete="list"
                    />
                    {searchError && <p className="search-error">
                        {searchError}
                    </p>}
                    <button aria-label="Clear search." className="clear-button" onClick={handleClear}>x</button>
                    <div hidden={!showSuggestions} aria-label="Search Suggestions" id="search-suggestions" role="listbox" className="suggestions">
                        {showSuggestions && suggestions?.map((stock, index) => {
                            const { description, symbol } = stock
                            return (
                                <div id={`search-suggestions-${index}`} aria-selected={index === activeSuggestionIndex} role="option" onMouseDown={(e) => e.preventDefault()} className={`${index === activeSuggestionIndex ? "suggestion-item active" : "suggestion-item"}`} key={`${symbol}-${index}`}
                                    onClick={() => handleSuggestionClick(stock)}
                                >
                                    <span className="suggestion-name">
                                        {description}
                                    </span>
                                    <span className="suggestion-symbol">
                                        ({symbol})
                                    </span>
                                </div>
                            )
                        })}
                    </div>
                </div>
                <button disabled={suggestionsLoading || !searchStock?.trim()} className="search-button" onClick={handleSearch}>Search</button>
            </div>
        </div>
    )
}

export default Header
