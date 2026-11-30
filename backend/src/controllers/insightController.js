import mongoose from "mongoose";
import Phone from "../models/Phone.js";
import { MODELS } from "../data/phoneCatalog.js";

// Share of the flawless-condition reference value a phone in this condition typically sells for.
const CONDITION_FACTOR = { Excellent: 0.95, Good: 0.85, Fair: 0.72, Poor: 0.55 };

const median = (nums) => {
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Compares one phone's price with similar phones.
 * 1) Prefer real listings of the same model. 2) Otherwise use our reference value for that model.
 * Returns null when there is nothing fair to compare with.
 */
export async function computeInsight(phone) {
  const comparables = await Phone.find({
    _id: { $ne: phone._id },
    status: "available",
    model: new RegExp(`^${escapeRegex(phone.model)}$`, "i"),
  }).select("price");

  let mid;
  let low;
  let high;
  let basis;
  let count = 0;

  if (comparables.length >= 2) {
    const prices = comparables.map((p) => p.price);
    mid = median(prices);
    low = Math.min(...prices);
    high = Math.max(...prices);
    count = prices.length;
    basis = "listings";
  } else {
    const ref = MODELS.find((m) => m.name.toLowerCase() === phone.model.trim().toLowerCase());
    const refPrice = ref?.prices[phone.storage];
    if (!refPrice) return null;
    mid = Math.round((refPrice * (CONDITION_FACTOR[phone.condition] ?? 0.85)) / 50) * 50;
    low = Math.round((mid * 0.92) / 50) * 50;
    high = Math.round((mid * 1.08) / 50) * 50;
    basis = "reference";
  }

  const ratio = phone.price / mid;
  return {
    verdict: ratio < 0.9 ? "great" : ratio <= 1.1 ? "fair" : "high",
    basis,
    count,
    median: mid,
    low,
    high,
    diffPercent: Math.round((ratio - 1) * 100),
  };
}

/** GET /api/phones/:id/insights (public) */
export const getPhoneInsights = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid phone ID." });
  }
  const phone = await Phone.findById(req.params.id);
  if (!phone) return res.status(404).json({ success: false, message: "Phone not found." });
  res.json({ success: true, insight: await computeInsight(phone) });
};

/** GET /api/phones/insights?ids=a,b,c (public). Short verdicts for a grid of cards. */
export const getBatchInsights = async (req, res) => {
  const ids = String(req.query.ids || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length === 0 || ids.length > 40 || !ids.every((id) => mongoose.isValidObjectId(id))) {
    return res.status(400).json({ success: false, message: "Send 1 to 40 valid phone IDs." });
  }
  const phones = await Phone.find({ _id: { $in: ids } });
  const insights = {};
  for (const phone of phones) {
    const i = await computeInsight(phone);
    if (i) insights[phone._id] = { verdict: i.verdict, diffPercent: i.diffPercent };
  }
  res.json({ success: true, insights });
};

/**
 * GET /api/phones/:id/similar (public).
 * Other available phones that are close in price, preferring the same brand.
 */
export const getSimilarPhones = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid phone ID." });
  }
  const phone = await Phone.findById(req.params.id);
  if (!phone) return res.status(404).json({ success: false, message: "Phone not found." });

  const base = { _id: { $ne: phone._id }, status: "available" };
  const near = { $gte: Math.round(phone.price * 0.6), $lte: Math.round(phone.price * 1.5) };

  // Same brand and a similar price first, then fill up with any similar-priced phone.
  const sameBrand = await Phone.find({ ...base, brand: phone.brand, price: near })
    .sort({ createdAt: -1 })
    .limit(6)
    .populate("seller", "name");
  let phones = sameBrand;
  if (phones.length < 4) {
    const taken = new Set([String(phone._id), ...phones.map((p) => String(p._id))]);
    const others = await Phone.find({ ...base, price: near, _id: { $nin: [...taken] } })
      .sort({ createdAt: -1 })
      .limit(6 - phones.length)
      .populate("seller", "name");
    phones = [...phones, ...others];
  }
  res.json({ success: true, count: phones.length, phones });
};
