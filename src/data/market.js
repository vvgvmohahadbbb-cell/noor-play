// Player-to-player market: DATA AND CONTRACT ONLY. Nothing here runs offline and nothing pretends to.
// When the online stage lands, the server owns every listing and every transfer of gold, exactly as it
// owns combat and loot. The client only sends intent and renders what the server returns.
//
// Listing shape (server table market_listings):
//   id, seller_id (from the authenticated session, never the client payload), item_id, qty,
//   price_each (chosen by the seller, shown to buyers before they commit), created_at, expires_at,
//   status (open | sold | expired | cancelled).
//
// Rules the server enforces, written now so the client cannot invent them later:
//   1. Listing moves the items out of the seller's inventory immediately, so nothing is double-listed.
//   2. Buying is one transaction: gold leaves the buyer, items leave the listing, gold reaches the
//      seller minus a fixed fee. Either all of it happens or none of it does.
//   3. A player cannot buy their own listing.
//   4. The seller sets the price. No auction, no bid, no random outcome.
//   5. Expired listings return the items on the seller's next login, never by a permanent job.
//   6. Cancelling returns the items and is free; the fee is only taken on a completed sale.
export const MARKET_FEE_RATE = 0.05;

export const MARKET_RULES = [
  'listing holds the items out of the seller inventory',
  'buying is one all-or-nothing transaction',
  'no buying your own listing',
  'seller sets the price, no auction, no randomness',
  'expired listings return on next login, never a permanent job',
  'fee only on a completed sale'
];
