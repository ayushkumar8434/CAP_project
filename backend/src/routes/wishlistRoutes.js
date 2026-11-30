import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { getWishlist, getWishlistIds, addToWishlist, removeFromWishlist } from "../controllers/wishlistController.js";

// Express 4 does not catch rejected promises from async handlers.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = Router();
router.use(authMiddleware);
router.get("/", wrap(getWishlist));
router.get("/ids", wrap(getWishlistIds));
router.put("/:phoneId", wrap(addToWishlist));
router.delete("/:phoneId", wrap(removeFromWishlist));

export default router;
