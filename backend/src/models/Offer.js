import mongoose from "mongoose";

export const OFFER_STATUSES = [
  "open", // waiting for someone to answer
  "accepted", // agreed price, the buyer has a limited time to buy
  "declined",
  "withdrawn", // the buyer took it back
  "expired", // nobody answered in time
  "closed", // the listing was sold, edited or deleted
  "purchased", // the buyer bought the phone at the agreed price
];

const offerSchema = new mongoose.Schema(
  {
    phone: { type: mongoose.Schema.Types.ObjectId, ref: "Phone", required: true, index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Snapshot, so the offer still reads well after the listing changes.
    phoneTitle: String,
    phoneImage: String,
    listPrice: { type: Number, required: true },
    // The price on the table right now.
    amount: { type: Number, required: true },
    // Who has to answer next. Only meaningful while the status is "open".
    turn: { type: String, enum: ["seller", "buyer"], default: "seller" },
    status: { type: String, enum: OFFER_STATUSES, default: "open" },
    // true while the offer is open or accepted. A partial unique index uses it to allow one live offer per buyer and phone.
    active: { type: Boolean, default: true },
    rounds: [
      {
        by: { type: String, enum: ["buyer", "seller"] },
        amount: Number,
        at: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    expiresAt: { type: Date, required: true },
    acceptedAt: Date,
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
  },
  { timestamps: true }
);

offerSchema.index({ phone: 1, buyer: 1 }, { unique: true, partialFilterExpression: { active: true } });
offerSchema.index({ active: 1, expiresAt: 1 });

export default mongoose.model("Offer", offerSchema);
