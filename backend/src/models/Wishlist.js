import mongoose from "mongoose";

// One document per user, holding the phones they saved.
const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    phones: [{ type: mongoose.Schema.Types.ObjectId, ref: "Phone" }],
  },
  { timestamps: true }
);

export default mongoose.model("Wishlist", wishlistSchema);
