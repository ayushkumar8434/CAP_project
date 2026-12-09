import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { createSavedSearch, deleteSavedSearch, listSavedSearches, markSeen } from "../controllers/savedSearchController.js";

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const router = Router();
router.use(authMiddleware);
router.post("/", wrap(createSavedSearch));
router.get("/", wrap(listSavedSearches));
router.patch("/:id/seen", wrap(markSeen));
router.delete("/:id", wrap(deleteSavedSearch));
export default router;
