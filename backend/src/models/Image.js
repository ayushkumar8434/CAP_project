import mongoose from "mongoose";

// Uploaded photos live in the database, not on the server disk. Hosts like Render wipe the disk on every deploy.
const imageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true }, // random uuid + ".webp", used in the URL
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  },
  { timestamps: true }
);

export default mongoose.model("Image", imageSchema);
