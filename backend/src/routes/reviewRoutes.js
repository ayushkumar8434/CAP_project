import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { createReview, sellerReviews } from "../controllers/reviewController.js";

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = Router();
router.get("/seller/:sellerId", rateLimit({ max: 120 }), wrap(sellerReviews));
router.post("/", authMiddleware, rateLimit({ max: 20 }), wrap(createReview));
export default router;
