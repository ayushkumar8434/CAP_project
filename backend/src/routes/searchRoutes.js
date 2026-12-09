import { Router } from "express";
import {
  searchPhones,
  getAllPhones,
  getPhoneById,
  createPhone,
  updatePhone,
  deletePhone,
  getMyPhones,
  getAvailability,
  getPriceHistory,
  getSuggestions,
} from "../controllers/searchController.js";
import { getPhoneInsights, getBatchInsights, getSimilarPhones } from "../controllers/insightController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { requireVerifiedEmail } from "../middleware/requireVerified.js";

const router = Router();

// IMPORTANT: Route order matters!
// /search must come BEFORE /:id routes
// Otherwise "search" would be treated as an ID parameter

// Search route must come before /:id routes to prevent "search" being treated as an ID
router.get("/search", searchPhones);

// Logged-in seller's own listings (must be before /:id)
router.get("/mine", authMiddleware, getMyPhones);

router.get("/suggest", rateLimit({ max: 120 }), (req, res, next) => getSuggestions(req, res).catch(next));
router.get("/availability", (req, res, next) => getAvailability(req, res).catch(next));
// Get all phones with filtering, sorting and pagination
router.get("/", getAllPhones);

// CRUD routes for individual phones
// GET single phone by ID (public - no auth required)
// Must come before /:id so "insights" is not treated as an ID
router.get("/insights", (req, res, next) => getBatchInsights(req, res).catch(next));
router.get("/:id/price-history", (req, res, next) => getPriceHistory(req, res).catch(next));
router.get("/:id/similar", (req, res, next) => getSimilarPhones(req, res).catch(next));
router.get("/:id/insights", (req, res, next) => getPhoneInsights(req, res).catch(next));
router.get("/:id", getPhoneById);

// POST create new phone (requires authentication)
router.post("/", authMiddleware, requireVerifiedEmail, createPhone);

// PUT update phone by ID (requires authentication + ownership check in controller)
router.put("/:id", authMiddleware, updatePhone);

// DELETE phone by ID (requires authentication + ownership check in controller)
router.delete("/:id", authMiddleware, deletePhone);

export default router;
