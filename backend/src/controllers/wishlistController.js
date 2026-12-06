import mongoose from "mongoose";
import Phone from "../models/Phone.js";
import Wishlist from "../models/Wishlist.js";
import { recentDrop } from "../services/priceAlerts.js";

const MAX_SAVED = 100;

/** GET /api/wishlist: the saved phones (full details, newest save first). */
export const getWishlist = async (req, res) => {
  const list = await Wishlist.findOne({ user: req.user.id });
  const ids = list?.phones ?? [];
  const phones = await Phone.find({ _id: { $in: ids } }).populate("seller", "name");
  // keep the order they were saved in, and drop phones that no longer exist
  const byId = new Map(phones.map((p) => [String(p._id), p]));
  const ordered = [...ids]
    .reverse()
    .map((id) => byId.get(String(id)))
    .filter(Boolean)
    // A recent price cut is shown on the saved phone ("dropped by ₹X").
    .map((p) => ({ ...p.toObject(), priceHistory: undefined, recentDrop: recentDrop(p.priceHistory) }));
  res.json({ success: true, count: ordered.length, phones: ordered, ids: ordered.map((p) => p._id) });
};

/** GET /api/wishlist/ids: just the ids, used to fill the heart icons. */
export const getWishlistIds = async (req, res) => {
  const list = await Wishlist.findOne({ user: req.user.id });
  res.json({ success: true, ids: (list?.phones ?? []).map(String) });
};

/** PUT /api/wishlist/:phoneId: save a phone (safe to repeat). */
export const addToWishlist = async (req, res) => {
  const { phoneId } = req.params;
  if (!mongoose.isValidObjectId(phoneId)) return res.status(400).json({ success: false, message: "Invalid phone ID." });
  const phone = await Phone.findById(phoneId).select("_id");
  if (!phone) return res.status(404).json({ success: false, message: "Phone not found." });

  const list = (await Wishlist.findOne({ user: req.user.id })) ?? new Wishlist({ user: req.user.id, phones: [] });
  if (!list.phones.some((id) => String(id) === phoneId)) {
    if (list.phones.length >= MAX_SAVED) {
      return res.status(400).json({ success: false, message: `You can save up to ${MAX_SAVED} phones.` });
    }
    list.phones.push(phoneId);
    await list.save();
  }
  res.json({ success: true, saved: true, count: list.phones.length });
};

/** DELETE /api/wishlist/:phoneId: remove a phone (safe to repeat). */
export const removeFromWishlist = async (req, res) => {
  const { phoneId } = req.params;
  if (!mongoose.isValidObjectId(phoneId)) return res.status(400).json({ success: false, message: "Invalid phone ID." });
  const list = await Wishlist.findOneAndUpdate({ user: req.user.id }, { $pull: { phones: phoneId } }, { new: true });
  res.json({ success: true, saved: false, count: list?.phones.length ?? 0 });
};
