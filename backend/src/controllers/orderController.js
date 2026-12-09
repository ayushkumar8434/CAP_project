import crypto from "crypto";
import mongoose from "mongoose";
import Stripe from "stripe";
import Order, { ORDER_STATUSES, PAYMENT_METHODS } from "../models/Order.js";
import Phone from "../models/Phone.js";
import Offer from "../models/Offer.js";
import Review from "../models/Review.js";
import { notifyUser, orderMails } from "../services/notify.js";
import { agreedPrices, closeOffersForPhones } from "../services/offers.js";

const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const newReference = () => `NP-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

function validateCustomer(c = {}) {
  const customer = {
    fullName: clean(c.fullName, 80),
    email: clean(c.email, 120),
    phone: clean(c.phone, 10),
    address: clean(c.address, 200),
    city: clean(c.city, 60),
    pincode: clean(c.pincode, 6),
  };
  if (!customer.fullName || !customer.address || !customer.city) return { error: "Name, address and city are required." };
  if (!/^\S+@\S+\.\S+$/.test(customer.email)) return { error: "Enter a valid email address." };
  if (!/^\d{10}$/.test(customer.phone)) return { error: "Enter a 10-digit mobile number." };
  if (!/^\d{6}$/.test(customer.pincode)) return { error: "Enter a 6-digit PIN code." };
  return { customer };
}

/** POST /api/orders (auth). The server decides the price; the client only sends phone ids. */
export const createOrder = async (req, res) => {
  const { phoneIds, customer: rawCustomer, payment: rawPayment = {} } = req.body;

  if (!Array.isArray(phoneIds) || phoneIds.length === 0 || phoneIds.length > 10) {
    return res.status(400).json({ success: false, message: "Your cart is empty or too large." });
  }
  const ids = [...new Set(phoneIds.map(String))];
  if (!ids.every((id) => mongoose.isValidObjectId(id))) {
    return res.status(400).json({ success: false, message: "Invalid phone in cart." });
  }
  const { customer, error } = validateCustomer(rawCustomer);
  if (error) return res.status(400).json({ success: false, message: error });

  const method = rawPayment.method;
  if (!PAYMENT_METHODS.includes(method)) {
    return res.status(400).json({ success: false, message: "Choose a payment method." });
  }

  // Reserve every phone first. A phone can only be bought once.
  const reserved = [];
  const release = () => Promise.all(reserved.map((p) => Phone.updateOne({ _id: p._id }, { $set: { status: "available" } })));

  for (const id of ids) {
    const phone = await Phone.findOneAndUpdate(
      { _id: id, status: "available", seller: { $ne: req.user.id } },
      { $set: { status: "sold" } },
      { new: true }
    );
    if (!phone) {
      await release();
      return res.status(409).json({
        success: false,
        message: "One of the phones in your cart is no longer available. Please review your cart.",
      });
    }
    reserved.push(phone);
  }

  // Where the buyer agreed a price with the seller, that price applies. Otherwise the asking price.
  const agreed = await agreedPrices(req.user.id, reserved.map((p) => p._id));
  const priceOf = (p) => agreed.get(String(p._id))?.amount ?? p.price;
  const total = reserved.reduce((sum, p) => sum + priceOf(p), 0);

  // Card payments: confirm with Stripe that this exact amount was really paid.
  let paymentStatus = method === "cod" ? "pay_on_delivery" : "pending";
  let intentId;
  if (method === "card") {
    try {
      intentId = clean(rawPayment.intentId, 100);
      const intent = await new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_dummy_key").paymentIntents.retrieve(intentId);
      if (intent.status !== "succeeded" || intent.amount !== total * 100) throw new Error("not paid");
      paymentStatus = "paid";
    } catch {
      await release();
      return res.status(402).json({ success: false, message: "Card payment could not be confirmed." });
    }
  }

  try {
    const order = await Order.create({
      user: req.user.id,
      reference: newReference(),
      trackToken: crypto.randomBytes(16).toString("hex"),
      items: reserved.map((p) => ({
        phone: p._id,
        seller: p.seller,
        title: p.title,
        brand: p.brand,
        storage: p.storage,
        condition: p.condition,
        image: p.images?.[0],
        price: priceOf(p),
        listPrice: agreed.has(String(p._id)) ? p.price : undefined,
      })),
      total,
      customer,
      payment: { method, detail: clean(rawPayment.detail, 80), status: paymentStatus, intentId },
      history: [{ status: "placed" }],
    });
    // The agreed offers are used up, and every other live offer on these phones is closed.
    await Offer.updateMany(
      { _id: { $in: [...agreed.values()].map((o) => o._id) }, status: "accepted" },
      { $set: { status: "purchased", active: false, order: order._id } }
    );
    await closeOffersForPhones(reserved.map((p) => p._id));
    notifyUser(req.user.id, orderMails.placed(order));
    for (const item of order.items) if (item.seller) notifyUser(item.seller, orderMails.sold(order, item));
    return res.status(201).json({ success: true, order });
  } catch (err) {
    await release();
    console.error("Create order error:", err);
    return res.status(500).json({ success: false, message: "Could not place the order. Please try again." });
  }
};

/** GET /api/orders/mine (auth) */
export const myOrders = async (req, res) => {
  const found = await Order.find({ user: req.user.id }).sort({ createdAt: -1 });
  // Orders from before tracking links existed get theirs the first time they are listed.
  for (const o of found) {
    if (!o.trackToken) {
      o.trackToken = crypto.randomBytes(16).toString("hex");
      await Order.updateOne({ _id: o._id, trackToken: { $exists: false } }, { $set: { trackToken: o.trackToken } });
    }
  }
  // Mark the items the buyer already rated, so the page can show the stars instead of a form.
  const reviews = await Review.find({ buyer: req.user.id, order: { $in: found.map((o) => o._id) } });
  const byKey = new Map(reviews.map((r) => [`${r.order}:${r.phone}`, { rating: r.rating, comment: r.comment }]));
  const orders = found.map((o) => {
    const obj = o.toObject();
    obj.items = obj.items.map((i) => ({ ...i, review: byKey.get(`${o._id}:${i.phone}`) ?? null }));
    return obj;
  });
  res.json({ success: true, count: orders.length, orders });
};

export const CANCEL_REASONS = ["Changed my mind", "Found a better price", "Ordered by mistake", "Wrong delivery address", "Other"];

/** PATCH /api/orders/:id/cancel  { reason? } (owner). Only before it ships. */
export const cancelOrder = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order ID." });
  const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
  if (!order) return res.status(404).json({ success: false, message: "Order not found." });
  if (order.status !== "placed") {
    return res.status(400).json({ success: false, message: "This order can no longer be cancelled." });
  }
  // A card payment is refunded in full before the order is cancelled. If the refund fails the order stays as it is.
  if (order.payment.method === "card" && order.payment.status === "paid" && order.payment.intentId) {
    try {
      await new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_dummy_key").refunds.create({ payment_intent: order.payment.intentId });
      order.payment.status = "refunded";
    } catch (err) {
      console.error("Refund error:", err.message);
      return res.status(502).json({ success: false, message: "We could not refund your card right now, so the order was not cancelled. Please try again in a few minutes." });
    }
  }
  order.status = "cancelled";
  const reason = typeof req.body?.reason === "string" ? req.body.reason : "";
  if (CANCEL_REASONS.includes(reason)) order.cancelReason = reason;
  order.history.push({ status: "cancelled" });
  await order.save();
  await Phone.updateMany({ _id: { $in: order.items.map((i) => i.phone) }, status: "sold" }, { $set: { status: "available" } });
  notifyUser(req.user.id, orderMails.cancelled(order));
  res.json({ success: true, order });
};

// ---- Admin ----
const adminOnly = (req, res) => {
  if (req.user.role !== "admin") {
    res.status(403).json({ success: false, message: "Admins only." });
    return false;
  }
  return true;
};

/** GET /api/admin/orders */
export const adminListOrders = async (req, res) => {
  if (!adminOnly(req, res)) return;
  const orders = await Order.find().sort({ createdAt: -1 }).limit(200).populate("user", "name email");
  res.json({ success: true, count: orders.length, orders });
};

/** PATCH /api/admin/orders/:id/status */
export const adminSetOrderStatus = async (req, res) => {
  if (!adminOnly(req, res)) return;
  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Invalid status." });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order ID." });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found." });

  const wasCancelled = order.status === "cancelled";
  order.status = status;
  order.history.push({ status });
  // Cash on delivery is collected on delivery.
  if (status === "delivered" && order.payment.status === "pay_on_delivery") order.payment.status = "paid";
  await order.save();

  const phoneIds = order.items.map((i) => i.phone);
  if (status === "cancelled") {
    await Phone.updateMany({ _id: { $in: phoneIds }, status: "sold" }, { $set: { status: "available" } });
  } else if (wasCancelled) {
    await Phone.updateMany({ _id: { $in: phoneIds }, status: "available" }, { $set: { status: "sold" } });
  }
  if (status === "shipped" || status === "delivered" || status === "cancelled") {
    notifyUser(order.user, status === "cancelled" ? orderMails.cancelled(order) : orderMails.status(order, status));
  }
  res.json({ success: true, order });
};

/** GET /api/admin/sell-requests */
export const adminListSellRequests = async (req, res) => {
  if (!adminOnly(req, res)) return;
  const { default: SellRequest } = await import("../models/SellRequest.js");
  const requests = await SellRequest.find().sort({ createdAt: -1 }).limit(200).populate("user", "name email");
  res.json({ success: true, count: requests.length, requests });
};

export const adminOnlyCheck = adminOnly;
