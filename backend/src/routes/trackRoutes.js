import { Router } from "express";
import { rateLimit } from "../middleware/rateLimit.js";
import { trackOrder } from "../controllers/trackController.js";

const router = Router();
router.get("/:token", rateLimit({ max: 60 }), (req, res, next) => trackOrder(req, res).catch(next));
export default router;
