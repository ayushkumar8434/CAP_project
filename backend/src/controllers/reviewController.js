import mongoose from "mongoose";
import Order from "../models/Order.js";
import Phone from "../models/Phone.js";
import Review from "../models/Review.js";

const fail = (res, status, message) => res.status(status).json({ success: false, message });

/** POST /api/reviews  { orderId, phoneId, rating, comment } */
export const createReview = async (req, res) => {
  const { orderId, phoneId, rating } = req.body;
  const comment = typeof req.body.comment === "string" ? req.body.comment.trim().slice(0, 500) : "";
  if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(phoneId)) return fail(res, 400, "Invalid order or phone.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(res, 400, "Rating must be a whole number from 1 to 5.");
  const order = await Order.findOne({ _id: orderId, user: req.user.id });
  if (!order) return fail(res, 404, "Order not found.");
  const item = order.items.find((i) => String(i.phone) === String(phoneId));
  if (!item) return fail(res, 404, "That phone is not in this order.");
  if (order.status !== "delivered") return fail(res, 400, "You can review a seller once the phone is delivered.");
  // Orders placed before sellers were stored on items fall back to the listing.
  const sellerId = item.seller ?? (await Phone.findById(phoneId).select("seller"))?.seller;
  if (!sellerId) return fail(res, 404, "Seller not found.");
  if (String(sellerId) === req.user.id) return fail(res, 400, "You cannot review yourself.");
  try {
    const review = await Review.create({
      order: order._id,
      phone: phoneId,
      buyer: req.user.id,
      seller: sellerId,
      phoneTitle: item.title,
      rating,
      comment,
    });
    return res.status(201).json({ success: true, review });
  } catch (err) {
    if (err?.code === 11000) return fail(res, 409, "You already reviewed this phone.");
    throw err;
  }
};

/** GET /api/reviews/seller/:sellerId (public): average, breakdown and the latest reviews. */
export const sellerReviews = async (req, res) => {
  const { sellerId } = req.params;
  if (!mongoose.isValidObjectId(sellerId)) return fail(res, 400, "Invalid seller.");
  const _id = new mongoose.Types.ObjectId(sellerId);
  const [stats, reviews] = await Promise.all([
    Review.aggregate([{ $match: { seller: _id } }, { $group: { _id: "$rating", n: { $sum: 1 } } }]),
    Review.find({ seller: _id }).sort({ createdAt: -1 }).limit(20).populate("buyer", "name"),
  ]);
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let count = 0;
  let sum = 0;
  for (const s of stats) {
    breakdown[s._id] = s.n;
    count += s.n;
    sum += s._id * s.n;
  }
  res.json({
    success: true,
    count,
    average: count ? Math.round((sum / count) * 10) / 10 : null,
    breakdown,
    // Show only the first name, so a review does not reveal a full name.
    reviews: reviews.map((r) => ({
      _id: r._id,
      rating: r.rating,
      comment: r.comment,
      phoneTitle: r.phoneTitle,
      buyerName: (r.buyer?.name || "Buyer").trim().split(/\s+/)[0],
      createdAt: r.createdAt,
    })),
  });
};
