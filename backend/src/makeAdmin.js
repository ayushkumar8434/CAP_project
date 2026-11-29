/**
 * Gives an existing user the admin role.
 *   node src/makeAdmin.js user@example.com
 * The user must log in again afterwards to get a token with the new role.
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import User from "./models/User.js";

dotenv.config();

const email = (process.argv[2] || "").toLowerCase().trim();
if (!email) {
  console.error("Usage: node src/makeAdmin.js user@example.com");
  process.exit(1);
}

await connectDB();
const user = await User.findOneAndUpdate({ email }, { $set: { role: "admin" } }, { new: true });
console.log(user ? `${user.email} is now an admin. Ask them to log in again.` : `No user found with email ${email}`);
await mongoose.disconnect();
