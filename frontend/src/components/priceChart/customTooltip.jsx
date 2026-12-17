import './customTooltip.css'

export const CustomTooltip = ({ active, payload, label, formatDate, currency = "" }) => {
    if (!active || !payload?.length) return null

    const closePrice = payload[0].value

    const currencyCode = currency?.trim().toUpperCase()

    const invalidCurrency = Boolean(currencyCode && !/^[A-Z]{3}$/.test(currencyCode))


    const formattedPrice = invalidCurrency ? "N/A" : !currencyCode ? closePrice.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }) : new Intl.NumberFormat("en-US", {
        style: 'currency',
        currency: currencyCode,
        currencyDisplay: 'symbol',
    }).format(closePrice)

    return (
        <div className="custom-tooltip">
            <p className='tooltip-date'>{formatDate(label)}</p>
            <strong className='tooltip-price'>{formattedPrice}</strong>
        </div>
    )
}