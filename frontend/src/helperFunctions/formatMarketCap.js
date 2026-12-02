export const formatMarketCap = (cap, currency) => {

    if (!Number.isFinite(cap)) return "N/A"
    if (!currency) return "N/A"

    // The backend supplies market capitalization in millions.

    const divisor = cap >= 1_000_000 ? 1_000_000 : cap >= 1_000 ? 1_000 : 1
    const suffix = cap >= 1_000_000 ? "T" : cap >= 1_000 ? "B" : "M"

    // Keep the original currency and show two decimal places after scaling.
    const formatted = new Intl.NumberFormat("en-US", {
        style: 'currency',
        currency,
        currencyDisplay: 'symbol',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(cap / divisor)

    return `${formatted}${suffix}`

}