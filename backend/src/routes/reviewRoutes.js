import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { createReview, replyToReview, reportReview, sellerReviews } from "../controllers/reviewController.js";

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = Router();
router.get("/seller/:sellerId", rateLimit({ max: 120 }), wrap(sellerReviews));
router.post("/", authMiddleware, rateLimit({ max: 20 }), wrap(createReview));
router.post("/:id/reply", authMiddleware, rateLimit({ max: 20 }), wrap(replyToReview));
router.post("/:id/report", authMiddleware, rateLimit({ max: 20 }), wrap(reportReview));
export default router;
