import mongoose from "mongoose";
import Offer from "../models/Offer.js";
import Order from "../models/Order.js";
import Phone from "../models/Phone.js";
import Review from "../models/Review.js";
import User from "../models/User.js";

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const isAdmin = (req, res) => {
  if (req.user.role !== "admin") {
    fail(res, 403, "Admins only.");
    return false;
  }
  return true;
};

/** GET /api/admin/stats: the numbers behind the overview charts. */
export const adminStats = async (req, res) => {
  if (!isAdmin(req, res)) return;
  const DAYS = 14;
  // Days are counted in UTC, the same way MongoDB groups them below.
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (DAYS - 1));

  const [users, phones, orders, offers, perDay, brands, reasons, refunds, acceptedOffers] = await Promise.all([
    User.countDocuments(),
    Phone.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    Order.aggregate([{ $group: { _id: "$status", n: { $sum: 1 }, value: { $sum: "$total" } } }]),
    Offer.countDocuments(),
    Order.aggregate([
      { $match: { createdAt: { $gte: since }, status: { $ne: "cancelled" } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, orders: { $sum: 1 }, revenue: { $sum: "$total" } } },
    ]),
    Order.aggregate([
      { $match: { status: { $ne: "cancelled" } } },
      { $unwind: "$items" },
      { $group: { _id: "$items.brand", n: { $sum: 1 }, value: { $sum: "$items.price" } } },
      { $sort: { n: -1, value: -1 } },
      { $limit: 5 },
    ]),
    Order.aggregate([
      { $match: { status: "cancelled", cancelReason: { $exists: true } } },
      { $group: { _id: "$cancelReason", n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]),
    Order.countDocuments({ "payment.status": "refunded" }),
    Offer.countDocuments({ status: { $in: ["accepted", "purchased"] } }),
  ]);

  // Every one of the last 14 days appears, also the quiet ones.
  const byDay = new Map(perDay.map((d) => [d._id, d]));
  const days = [];
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, orders: byDay.get(key)?.orders ?? 0, revenue: byDay.get(key)?.revenue ?? 0 });
  }

  const count = (list, id) => list.find((x) => x._id === id)?.n ?? 0;
  const live = orders.filter((o) => o._id !== "cancelled");
  res.json({
    success: true,
    totals: {
      users,
      phonesAvailable: count(phones, "available"),
      phonesSold: count(phones, "sold"),
      orders: orders.reduce((n, o) => n + o.n, 0),
      cancelled: count(orders, "cancelled"),
      revenue: live.reduce((n, o) => n + o.value, 0),
      refunds,
      offers,
      offersAccepted: acceptedOffers,
    },
    perDay: days,
    topBrands: brands.map((b) => ({ brand: b._id || "Other", count: b.n, value: b.value })),
    cancelReasons: reasons.map((r) => ({ reason: r._id, count: r.n })),
  });
};

/** GET /api/admin/reviews/reported: reviews someone reported, most reported first. */
export const reportedReviews = async (req, res) => {
  if (!isAdmin(req, res)) return;
  const reviews = await Review.find({ "reports.0": { $exists: true } })
    .sort({ updatedAt: -1 })
    .limit(100)
    .populate("buyer", "name email")
    .populate("seller", "name email");
  const rows = reviews.map((r) => ({ ...r.toObject(), reportCount: r.reports.length })).sort((a, b) => b.reportCount - a.reportCount);
  res.json({ success: true, count: rows.length, reviews: rows });
};

/** PATCH /api/admin/reviews/:id { hidden: boolean } */
export const setReviewHidden = async (req, res) => {
  if (!isAdmin(req, res)) return;
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid review.");
  if (typeof req.body?.hidden !== "boolean") return fail(res, 400, "Send hidden as true or false.");
  const review = await Review.findByIdAndUpdate(req.params.id, { $set: { hidden: req.body.hidden } }, { returnDocument: "after" });
  if (!review) return fail(res, 404, "Review not found.");
  res.json({ success: true, review });
};
