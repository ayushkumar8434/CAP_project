import mongoose from "mongoose";
import Phone from "../models/Phone.js";
import SavedSearch from "../models/SavedSearch.js";
import { buildFilterObject } from "./searchController.js";
import { MAX_SAVED_SEARCHES, cleanParams, describe } from "../services/savedSearches.js";

const fail = (res, status, message) => res.status(status).json({ success: false, message });

/** POST /api/saved-searches { q, brand, minPrice, maxPrice, condition, storage } */
export const createSavedSearch = async (req, res) => {
  const params = cleanParams(req.body);
  if (Object.keys(params).length === 0) return fail(res, 400, "Choose at least one filter or a search word first.");
  // The same checks the browse page uses, so a saved search can always be run.
  const { errors } = buildFilterObject(params);
  if (errors.length) return fail(res, 400, errors[0]);
  const same = await SavedSearch.findOne({ user: req.user.id, params });
  if (same) return res.status(200).json({ success: true, search: same, existed: true });
  if ((await SavedSearch.countDocuments({ user: req.user.id })) >= MAX_SAVED_SEARCHES) {
    return fail(res, 400, `You can save up to ${MAX_SAVED_SEARCHES} searches. Delete one first.`);
  }
  const search = await SavedSearch.create({ user: req.user.id, label: describe(params), params });
  return res.status(201).json({ success: true, search });
};

/** GET /api/saved-searches: with the number of phones listed since the user last looked. */
export const listSavedSearches = async (req, res) => {
  const searches = await SavedSearch.find({ user: req.user.id }).sort({ createdAt: -1 });
  const out = [];
  for (const s of searches) {
    const { filter } = buildFilterObject(s.params.toObject());
    const newCount = filter
      ? await Phone.countDocuments({ ...filter, seller: { $ne: req.user.id }, createdAt: { $gt: s.lastCheckedAt } })
      : 0;
    out.push({ ...s.toObject(), newCount });
  }
  res.json({ success: true, count: out.length, searches: out });
};

/** PATCH /api/saved-searches/:id/seen: the user opened it, so the "new" count restarts. */
export const markSeen = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid saved search.");
  const s = await SavedSearch.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, { $set: { lastCheckedAt: new Date() } }, { returnDocument: "after" });
  if (!s) return fail(res, 404, "Saved search not found.");
  res.json({ success: true });
};

/** DELETE /api/saved-searches/:id */
export const deleteSavedSearch = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid saved search.");
  const r = await SavedSearch.deleteOne({ _id: req.params.id, user: req.user.id });
  if (!r.deletedCount) return fail(res, 404, "Saved search not found.");
  res.json({ success: true });
};
