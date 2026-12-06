import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { dashboard } from "../controllers/sellerController.js";

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = Router();
router.get("/dashboard", authMiddleware, wrap(dashboard));
export default router;
