import { Router } from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import {
  createOrder,
  myOrders,
  cancelOrder,
  adminListOrders,
  adminSetOrderStatus,
  adminListSellRequests,
} from "../controllers/orderController.js";

// Express 4 does not catch rejected promises from async handlers.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const orderRouter = Router();
orderRouter.use(authMiddleware);
orderRouter.post("/", wrap(createOrder));
orderRouter.get("/mine", wrap(myOrders));
orderRouter.patch("/:id/cancel", wrap(cancelOrder));

export const adminRouter = Router();
adminRouter.use(authMiddleware);
adminRouter.get("/orders", wrap(adminListOrders));
adminRouter.patch("/orders/:id/status", wrap(adminSetOrderStatus));
adminRouter.get("/sell-requests", wrap(adminListSellRequests));
