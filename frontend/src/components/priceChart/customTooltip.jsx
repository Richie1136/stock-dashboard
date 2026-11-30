import './customTooltip.css'

export const CustomTooltip = ({ active, payload, label, formatDate, currency = "USD" }) => {
    if (!active || !payload?.length) return null

    const closePrice = payload[0].value

    const formattedPrice = new Intl.NumberFormat("en-US", {
        style: 'currency',
        currency,
        currencyDisplay: 'narrowSymbol',
    }).format(closePrice)

    return (
        <div className="custom-tooltip">
            <p className='tooltip-date'>{formatDate(label)}</p>
            <strong className='tooltip-price'>{formattedPrice}</strong>
        </div>
    )
}