import Wishlist from "../models/Wishlist.js";
import { notifyUser, priceDropMail } from "./notify.js";

const DAY = 24 * 3600 * 1000;

/** The latest price change if it was a cut made in the last 7 days, otherwise null. History is oldest first. */
export function recentDrop(history = [], now = Date.now()) {
  if (history.length < 2) return null;
  const to = history[history.length - 1];
  const from = history[history.length - 2];
  if (now - new Date(to.at).getTime() > 7 * DAY || to.price >= from.price) return null;
  return { from: from.price, to: to.price, at: to.at };
}

/** Tells everyone who saved this phone that its price went down. Fire and forget. */
export async function alertPriceDrop(phone, oldPrice) {
  try {
    const lists = await Wishlist.find({ phones: phone._id }).select("user");
    for (const l of lists) {
      if (String(l.user) !== String(phone.seller)) notifyUser(l.user, priceDropMail(phone, oldPrice));
    }
  } catch (err) {
    console.error("[alerts] failed:", err.message);
  }
}
