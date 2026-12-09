import mongoose from "mongoose";

export const ORDER_STATUSES = ["placed", "shipped", "delivered", "cancelled"];
export const PAYMENT_METHODS = ["card", "upi", "netbanking", "wallet", "cod"];

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    reference: { type: String, required: true, unique: true },
    // A snapshot of each phone at purchase time, so later edits to a listing do not change old orders.
    items: [
      {
        phone: { type: mongoose.Schema.Types.ObjectId, ref: "Phone", required: true },
        title: String,
        brand: String,
        storage: String,
        condition: String,
        image: String,
        price: Number,
        // Set when the buyer paid an agreed offer price instead of the asking price.
        listPrice: Number,
        seller: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        _id: false,
      },
    ],
    total: { type: Number, required: true },
    customer: {
      fullName: String,
      email: String,
      phone: String,
      address: String,
      city: String,
      pincode: String,
    },
    payment: {
      method: { type: String, enum: PAYMENT_METHODS, required: true },
      detail: String, // e.g. the UPI id or bank name the buyer chose
      // paid: money received. pending: chosen but not processed yet. pay_on_delivery: cash on delivery.
      status: { type: String, enum: ["paid", "pending", "pay_on_delivery", "refunded"], required: true },
      intentId: String,
    },
    status: { type: String, enum: ORDER_STATUSES, default: "placed" },
    cancelReason: String,
    // A random link token, so a buyer can share order progress without sharing an account.
    trackToken: { type: String, unique: true, sparse: true },
    history: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
  },
  { timestamps: true }
);

export default mongoose.model("Order", orderSchema);
