/** The stock photos every dream got on saving until 28 Dec 2026. Dreams and posts saved before then still name one. */
const STOCK = /(^|\/)photos\/dream\d+\.jpg$/i

/** A picture's address, unless it is one of the old stock photos: those don't count as the dream's picture. */
export const ownPicture = (url: string | undefined): string | undefined => url && !STOCK.test(url) ? url : undefined
