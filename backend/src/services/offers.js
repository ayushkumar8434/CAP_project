import Offer from "../models/Offer.js";

export const MIN_OFFER_RATIO = 0.7; // an offer must be at least 70% of the asking price
export const MAX_ROUNDS = 6; // buyer and seller messages together, then only accept or decline
export const OPEN_HOURS = 48; // time to answer an open offer
export const ACCEPTED_HOURS = 24; // time the buyer has to buy after an offer is accepted
export const MAX_ACTIVE_PER_BUYER = 10;

export const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);

export const minOffer = (listPrice) => Math.ceil(listPrice * MIN_OFFER_RATIO);

/** Offers nobody answered in time stop being active. Called before every read or write. */
export async function expireOldOffers() {
  await Offer.updateMany(
    { active: true, expiresAt: { $lt: new Date() } },
    { $set: { status: "expired", active: false } }
  );
}

/**
 * The prices a buyer has agreed with sellers: Map of phoneId -> amount.
 * Used at checkout so the server (not the browser) decides the price.
 */
export async function agreedPrices(buyerId, phoneIds) {
  await expireOldOffers();
  const offers = await Offer.find({ buyer: buyerId, phone: { $in: phoneIds }, status: "accepted", active: true });
  return new Map(offers.map((o) => [String(o.phone), o]));
}

/** A phone that is sold, edited or deleted cannot keep live offers. */
export async function closeOffersForPhones(phoneIds, { exceptBuyer } = {}) {
  const filter = { phone: { $in: phoneIds }, active: true };
  if (exceptBuyer) filter.buyer = { $ne: exceptBuyer };
  await Offer.updateMany(filter, { $set: { status: "closed", active: false } });
}
