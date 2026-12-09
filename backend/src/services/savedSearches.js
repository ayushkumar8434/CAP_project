import SavedSearch from "../models/SavedSearch.js";
import { notifyUser, savedSearchMail } from "./notify.js";

export const MAX_SAVED_SEARCHES = 10;
const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

/** Only the keys we know, as clean strings or numbers. Returns {} when nothing was given. */
export function cleanParams(raw = {}) {
  const out = {};
  for (const key of ["q", "brand", "condition", "storage"]) {
    if (typeof raw[key] === "string" && raw[key].trim()) out[key] = raw[key].trim().slice(0, 60);
  }
  for (const key of ["minPrice", "maxPrice"]) {
    if (raw[key] !== undefined && raw[key] !== "" && raw[key] !== null) out[key] = Number(raw[key]);
  }
  return out;
}

/** "iPhone · Apple · 128GB · up to ₹30,000" */
export function describe(p) {
  const parts = [];
  if (p.q) parts.push(p.q);
  if (p.brand) parts.push(p.brand);
  if (p.storage) parts.push(p.storage);
  if (p.condition) parts.push(p.condition);
  if (p.minPrice && p.maxPrice) parts.push(`${inr(p.minPrice)} to ${inr(p.maxPrice)}`);
  else if (p.maxPrice) parts.push(`up to ${inr(p.maxPrice)}`);
  else if (p.minPrice) parts.push(`from ${inr(p.minPrice)}`);
  return parts.join(" · ") || "All phones";
}

/** Does a phone satisfy a saved search? Same rules as the browse page filters. */
export function matches(phone, p = {}) {
  const has = (s) => String(s ?? "").toLowerCase();
  if (p.q) {
    const q = has(p.q);
    if (![phone.title, phone.brand, phone.model].some((f) => has(f).includes(q))) return false;
  }
  if (p.brand && has(phone.brand) !== has(p.brand)) return false;
  if (p.condition && has(phone.condition) !== has(p.condition)) return false;
  if (p.storage && phone.storage !== p.storage) return false;
  if (p.minPrice != null && phone.price < p.minPrice) return false;
  if (p.maxPrice != null && phone.price > p.maxPrice) return false;
  return true;
}

/** A new listing: tell every user whose saved search it fits (once per user). Fire and forget. */
export async function alertSavedSearches(phone) {
  if (phone.status !== "available") return;
  try {
    const searches = await SavedSearch.find({ user: { $ne: phone.seller } });
    const told = new Set();
    for (const s of searches) {
      const uid = String(s.user);
      if (told.has(uid) || !matches(phone, s.params?.toObject?.() ?? s.params)) continue;
      told.add(uid);
      notifyUser(s.user, savedSearchMail(phone, s.label));
    }
  } catch (err) {
    console.error("[saved searches] alert failed:", err.message);
  }
}
