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
  },
  { timestamps: true }
);

// One review per phone in an order.
reviewSchema.index({ order: 1, phone: 1 }, { unique: true });

export default mongoose.model("Review", reviewSchema);
