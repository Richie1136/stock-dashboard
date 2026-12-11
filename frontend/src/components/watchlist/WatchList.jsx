import './WatchList.css'
import { formatDisplayName } from '../../helperFunctions/formatDisplayName'

const WatchList = ({ fundWatchList, selectStock, symbol, setFundWatchList }) => {

    const removeItemFromList = (e, item) => {
        // The remove button sits inside a selectable card, so it must not select the item too.
        e.stopPropagation()
        const filteredWatchList = fundWatchList.filter((watchListItem) => watchListItem.symbol !== item.symbol)
        setFundWatchList(filteredWatchList)
    }

    return (
        <div className='card watch-list'>
            <h2>Watchlist ({fundWatchList?.length}/10)</h2>

            {fundWatchList.length >= 10 && (
                <p className='watchlist-full-message'>Your watchlist is full. Remove an investment to add another.</p>
            )}

            {fundWatchList.length === 0 ? (
                <div className='watchlist-empty'>
                    <p className='watchlist-empty-title'>{"Your watchlist is empty."}</p>
                    <p className='watchlist-empty-text'>{"Search for an investment to add to your watchlist."}</p>
                </div>
            )
                : (
                    fundWatchList?.map((item) => {
                        return (
                            <div className={`fund-card ${symbol === item.symbol ? 'active' : ''}`} key={item.symbol} onClick={() => selectStock(item)}>
                                <div className='fund-info'>
                                    <p className='fund-name'>{formatDisplayName(item.description, item.type)}</p>
                                    <p className='fund-symbol'>{item.symbol}</p>
                                </div>
                                <button className='remove-button' onClick={(e) => removeItemFromList(e, item)}>×</button>
                            </div>
                        )
                    })
                )}
        </div>
    )
}

export default WatchList