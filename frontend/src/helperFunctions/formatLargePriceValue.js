export const formatLargePriceValue = (value, currency = "USD") => {
    if (!Number.isFinite(value)) return "N/A"

    // Use distinct symbols such as NT$ for TWD; this does not convert the amount.
    const currencySymbol = new Intl.NumberFormat("en-US", {
        style: 'currency',
        currency,
        currencyDisplay: "symbol"
    }).formatToParts(0).find((part) => part.type === "currency").value

    if (value > 99_000) {
        return `${currencySymbol}${(value / 1_000).toFixed(2)}K`
    }
    return `${currencySymbol}${value.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`
}