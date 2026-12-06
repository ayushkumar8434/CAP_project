import { Router } from "express";
import { forgotPassword, loginUser, registerUser, resetPassword } from "../controllers/authController.js";
import { rateLimit } from "../middleware/rateLimit.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot", rateLimit({ max: 5 }), forgotPassword);
router.post("/reset", rateLimit({ max: 10 }), resetPassword);

export default router;
