export const formatLargePriceValue = (value, currency = "") => {
    if (!Number.isFinite(value)) return "N/A"

    const currencyCode = currency?.trim().toUpperCase()

    if (currencyCode && !/^[A-Z]{3}$/.test(currencyCode)) {
        return "N/A"
    }

    // Use distinct symbols such as NT$ for TWD; this does not convert the amount.
    const currencySymbol = !currencyCode ? "" : new Intl.NumberFormat("en-US", {
        style: 'currency',
        currency: currencyCode,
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