import mongoose from "mongoose";
import Offer from "../models/Offer.js";
import Order from "../models/Order.js";
import Phone from "../models/Phone.js";
import Review from "../models/Review.js";
import { expireOldOffers } from "../services/offers.js";

/** GET /api/seller/dashboard (auth): numbers about the logged-in user's own listings, offers and sales. */
export const dashboard = async (req, res) => {
  await expireOldOffers();
  const me = new mongoose.Types.ObjectId(req.user.id);

  const phones = await Phone.find({ seller: me }).select("status price title");
  const mine = phones.map((p) => p._id);
  const byStatus = { available: 0, sold: 0, reserved: 0 };
  let liveValue = 0;
  for (const p of phones) {
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
    if (p.status === "available") liveValue += p.price;
  }

  const [offerStats, sales, ratings, recent] = await Promise.all([
    Offer.aggregate([
      { $match: { seller: me } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "open"] }, { $eq: ["$turn", "seller"] }] }, 1, 0] } },
          // Offers that ended in a deal: how far below the asking price they landed.
          deals: { $sum: { $cond: [{ $in: ["$status", ["accepted", "purchased"]] }, 1, 0] } },
          discount: { $sum: { $cond: [{ $in: ["$status", ["accepted", "purchased"]] }, { $subtract: [1, { $divide: ["$amount", "$listPrice"] }] }, 0] } },
        },
      },
    ]),
    // Orders that are not cancelled, counting only the items that were this seller's phones.
    Order.aggregate([
      { $match: { status: { $ne: "cancelled" }, "items.phone": { $in: mine } } },
      { $unwind: "$items" },
      { $match: { "items.phone": { $in: mine } } },
      { $group: { _id: "$status", count: { $sum: 1 }, revenue: { $sum: "$items.price" } } },
    ]),
    Review.aggregate([{ $match: { seller: me, hidden: { $ne: true } } }, { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$rating" } } }]),
    Order.find({ status: { $ne: "cancelled" }, "items.phone": { $in: mine } })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("reference status createdAt items"),
  ]);

  const o = offerStats[0] || { total: 0, open: 0, deals: 0, discount: 0 };
  const soldCount = sales.reduce((n, s) => n + s.count, 0);
  const revenue = sales.reduce((n, s) => n + s.revenue, 0);
  const delivered = sales.find((s) => s._id === "delivered");
  const mineSet = new Set(mine.map(String));

  res.json({
    success: true,
    listings: { total: phones.length, ...byStatus, liveValue },
    offers: {
      total: o.total,
      needYou: o.open,
      deals: o.deals,
      avgDiscountPercent: o.deals ? Math.round((o.discount / o.deals) * 100) : null,
    },
    sales: { count: soldCount, revenue, delivered: delivered?.count ?? 0, deliveredRevenue: delivered?.revenue ?? 0 },
    rating: ratings[0] ? { count: ratings[0].count, average: Math.round(ratings[0].average * 10) / 10 } : { count: 0, average: null },
    recent: recent.map((order) => ({
      reference: order.reference,
      status: order.status,
      at: order.createdAt,
      items: order.items.filter((i) => mineSet.has(String(i.phone))).map((i) => ({ title: i.title, price: i.price })),
    })),
  });
};
