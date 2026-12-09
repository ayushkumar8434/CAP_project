import mongoose from "mongoose";

// A buyer's rating of a seller, written after the phone was delivered.
const reviewSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    phone: { type: mongoose.Schema.Types.ObjectId, ref: "Phone", required: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    phoneTitle: String,
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 500, default: "" },
    // The seller may answer once.
    reply: { text: { type: String, trim: true, maxlength: 300 }, at: Date },
    // Anyone who is not the reviewer can report a review. An admin decides whether to hide it.
    reports: [{ by: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, reason: String, at: { type: Date, default: Date.now }, _id: false }],
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// One review per phone in an order.
reviewSchema.index({ order: 1, phone: 1 }, { unique: true });

export default mongoose.model("Review", reviewSchema);
