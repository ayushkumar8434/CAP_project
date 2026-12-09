import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    // false only for accounts made after email verification existed. Older accounts have no value and count as verified.
    emailVerified: { type: Boolean },
    verifyTokenHash: { type: String, select: false },
    verifyExpires: { type: Date, select: false },
    // Password reset: only a hash of the emailed token is stored, and it works once.
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
  },
  { timestamps: true },
);

const User = mongoose.model("User", userSchema);

export default User;
