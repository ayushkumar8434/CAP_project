import Phone from "../models/Phone.js";
import SellRequest, { SELL_STATUSES } from "../models/SellRequest.js";
import { publicCatalog, getModel, MODELS } from "../data/phoneCatalog.js";
import { computeQuote, RULES, FAULTS, ACCESSORIES } from "../services/quoteEngine.js";

const SLOTS = ["10am-1pm", "1pm-4pm", "4pm-7pm"];
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const median = (nums) => {
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};

const optionList = (group) =>
  Object.entries(group).map(([value, o]) => ({ value, text: o.text }));

/** GET /api/quotes/catalog */
export const getCatalog = (req, res) => {
  res.json({
    success: true,
    brands: publicCatalog(),
    questions: {
      screen: { label: RULES.screen.label, options: optionList(RULES.screen.options) },
      body: { label: RULES.body.label, options: optionList(RULES.body.options) },
      battery: { label: RULES.battery.label, options: optionList(RULES.battery.options) },
      warranty: { label: RULES.warranty.label, options: optionList(RULES.warranty.options) },
      age: { label: RULES.age.label, options: optionList(RULES.age.options) },
    },
    faults: optionList(FAULTS),
    accessories: optionList(ACCESSORIES),
    slots: SLOTS,
  });
};

// What similar phones are listed for on PocketPhone right now.
async function marketFor(model) {
  const listings = await Phone.find({
    status: "available",
    model: new RegExp(`^${escapeRegex(model.name)}$`, "i"),
  }).select("price");
  if (listings.length < 2) return null;
  const prices = listings.map((p) => p.price);
  return { count: prices.length, median: median(prices), low: Math.min(...prices), high: Math.max(...prices) };
}

/** GET /api/quotes/ticker (public): reference sell values, used for the scrolling strip. */
export const getTicker = (req, res) => {
  const items = MODELS.map((m) => {
    const storage = Object.keys(m.prices)[0];
    return { id: m.id, name: m.name, brand: m.brand, storage, upTo: m.prices[storage] };
  });
  res.json({ success: true, note: "Reference values for a phone in flawless condition. Your price depends on your answers.", items });
};

/** POST /api/quotes/estimate (public) */
export const estimate = async (req, res) => {
  const result = computeQuote({ ...req.body, modelId: req.body.modelId });
  if (result.error) return res.status(400).json({ success: false, message: result.error });
  const market = await marketFor(getModel(req.body.modelId));
  res.json({ success: true, quote: result, market });
};

const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function validatePickup(p = {}) {
  const pickup = {
    name: clean(p.name, 80),
    phone: clean(p.phone, 10),
    address: clean(p.address, 200),
    city: clean(p.city, 60),
    pincode: clean(p.pincode, 6),
    date: clean(p.date, 10),
    slot: clean(p.slot, 12),
  };
  if (!pickup.name || !pickup.address || !pickup.city) return { error: "Name, address and city are required." };
  if (!/^\d{10}$/.test(pickup.phone)) return { error: "Enter a 10-digit mobile number." };
  if (!/^\d{6}$/.test(pickup.pincode)) return { error: "Enter a 6-digit PIN code." };
  if (!SLOTS.includes(pickup.slot)) return { error: "Choose a pickup time slot." };
  const when = new Date(`${pickup.date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((when - today) / 86_400_000);
  if (Number.isNaN(days) || days < 1 || days > 14) return { error: "Pick a date between tomorrow and the next 14 days." };
  return { pickup };
}

/** POST /api/sell-requests (auth) */
export const createSellRequest = async (req, res) => {
  const { pickup: rawPickup, ...answers } = req.body;
  const quote = computeQuote(answers); // recomputed here, the client price is never trusted
  if (quote.error) return res.status(400).json({ success: false, message: quote.error });
  const { pickup, error } = validatePickup(rawPickup);
  if (error) return res.status(400).json({ success: false, message: error });

  const doc = await SellRequest.create({
    user: req.user.id,
    brand: quote.model.brand,
    model: quote.model.name,
    modelId: quote.model.id,
    storage: quote.storage,
    answers,
    quote: { base: quote.base, amount: quote.amount, min: quote.min, max: quote.max, breakdown: quote.breakdown },
    pickup,
    history: [{ status: "requested" }],
  });
  res.status(201).json({ success: true, request: doc });
};

/** GET /api/sell-requests/mine (auth) */
export const mySellRequests = async (req, res) => {
  const requests = await SellRequest.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json({ success: true, count: requests.length, requests });
};

/** PATCH /api/sell-requests/:id/cancel (owner) */
export const cancelSellRequest = async (req, res) => {
  const doc = await SellRequest.findOne({ _id: req.params.id, user: req.user.id });
  if (!doc) return res.status(404).json({ success: false, message: "Request not found." });
  if (!["requested", "pickup_scheduled"].includes(doc.status)) {
    return res.status(400).json({ success: false, message: "This request can no longer be cancelled." });
  }
  doc.status = "cancelled";
  doc.history.push({ status: "cancelled" });
  await doc.save();
  res.json({ success: true, request: doc });
};

/** PATCH /api/sell-requests/:id/status (admin only) */
export const setSellRequestStatus = async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ success: false, message: "Admins only." });
  const { status } = req.body;
  if (!SELL_STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Invalid status." });
  const doc = await SellRequest.findById(req.params.id);
  if (!doc) return res.status(404).json({ success: false, message: "Request not found." });
  doc.status = status;
  doc.history.push({ status });
  await doc.save();
  res.json({ success: true, request: doc });
};
