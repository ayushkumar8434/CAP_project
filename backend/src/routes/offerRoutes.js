import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { requireVerifiedEmail } from "../middleware/requireVerified.js";
import {
  createOffer,
  listOffers,
  offerSummary,
  offerForPhone,
  respondToOffer,
  withdrawOffer,
} from "../controllers/offerController.js";

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = Router();
router.use(authMiddleware);
router.post("/", requireVerifiedEmail, rateLimit({ max: 30 }), wrap(createOffer));
router.get("/", wrap(listOffers));
router.get("/summary", wrap(offerSummary));
router.get("/phone/:phoneId", wrap(offerForPhone));
router.patch("/:id/respond", rateLimit({ max: 60 }), wrap(respondToOffer));
router.patch("/:id/withdraw", wrap(withdrawOffer));
export default router;
