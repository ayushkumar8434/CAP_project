import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";
import {
  getCatalog,
  getTicker,
  estimate,
  createSellRequest,
  mySellRequests,
  cancelSellRequest,
  setSellRequestStatus,
} from "../controllers/quoteController.js";

// Express 4 does not catch rejected promises from async handlers.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const quoteRouter = Router();
quoteRouter.get("/catalog", getCatalog);
quoteRouter.get("/ticker", getTicker);
quoteRouter.post("/estimate", rateLimit({ max: 60 }), wrap(estimate));

export const sellRequestRouter = Router();
sellRequestRouter.use(authMiddleware);
sellRequestRouter.post("/", wrap(createSellRequest));
sellRequestRouter.get("/mine", wrap(mySellRequests));
sellRequestRouter.patch("/:id/cancel", wrap(cancelSellRequest));
sellRequestRouter.patch("/:id/status", wrap(setSellRequestStatus));
