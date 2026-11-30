import mongoose from "mongoose";

export const SELL_STATUSES = ["requested", "pickup_scheduled", "picked_up", "paid", "cancelled"];

const sellRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    brand: { type: String, required: true },
    model: { type: String, required: true },
    modelId: { type: String, required: true },
    storage: { type: String, required: true },
    // The answers the seller gave, kept so the quote can be reproduced.
    answers: { type: mongoose.Schema.Types.Mixed, required: true },
    quote: {
      base: Number,
      amount: Number,
      min: Number,
      max: Number,
      breakdown: [{ label: String, amount: Number, kind: String, zone: String, _id: false }],
    },
    pickup: {
      name: String,
      phone: String,
      address: String,
      city: String,
      pincode: String,
      date: String,
      slot: String,
    },
    status: { type: String, enum: SELL_STATUSES, default: "requested" },
    history: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
  },
  { timestamps: true }
);

export default mongoose.model("SellRequest", sellRequestSchema);
