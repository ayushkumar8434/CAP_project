import mongoose from "mongoose";

// "iPhone, Apple, under 30000, 128GB": a search the user wants to be told about when a new phone matches.
const savedSearchSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    label: { type: String, required: true },
    params: {
      q: String,
      brand: String,
      minPrice: Number,
      maxPrice: Number,
      condition: String,
      storage: String,
    },
    // New matches are counted from here. It moves forward when the user opens the search.
    lastCheckedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("SavedSearch", savedSearchSchema);
