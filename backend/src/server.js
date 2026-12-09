
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import { quoteRouter, sellRequestRouter } from "./routes/quoteRoutes.js";
import { orderRouter, adminRouter } from "./routes/orderRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import offerRoutes from "./routes/offerRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import sellerRoutes from "./routes/sellerRoutes.js";
import savedSearchRoutes from "./routes/savedSearchRoutes.js";
import trackRoutes from "./routes/trackRoutes.js";
import uploadRoutes, { UPLOAD_DIR, serveUpload } from "./routes/uploadRoutes.js";

dotenv.config();

const app = express();

// Middlewares
// In production set CLIENT_URL to the frontend origin(s), comma separated.
const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
app.use(
  cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined)
);
app.set("trust proxy", 1); // behind Render/Vercel proxies, so req.ip is the real client
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/phones", searchRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/orders", orderRouter);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/offers", offerRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/seller", sellerRoutes);
app.use("/api/saved-searches", savedSearchRoutes);
app.use("/api/track", trackRoutes);
app.use("/api/admin", adminRouter);
app.use("/api/quotes", quoteRouter);
app.use("/api/sell-requests", sellRequestRouter);
app.get("/uploads/:name", serveUpload);
app.use("/uploads", express.static(UPLOAD_DIR));

// Test route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PocketPhone Backend is running!",
  });
});

// Last-resort error handler: always answer with JSON, never leak stack traces.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON body." });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request is too large." });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Something went wrong." });
});

// Server
const PORT = process.env.PORT || 5000;

// Connect to DB and start server (proper async pattern)
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
