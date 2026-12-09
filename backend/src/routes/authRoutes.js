import { Router } from "express";
import { forgotPassword, loginUser, registerUser, resendVerification, resetPassword, verifyEmail } from "../controllers/authController.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot", rateLimit({ max: 5 }), forgotPassword);
router.post("/reset", rateLimit({ max: 10 }), resetPassword);
router.post("/verify", rateLimit({ max: 20 }), verifyEmail);
router.post("/resend-verification", authMiddleware, rateLimit({ max: 3 }), resendVerification);

export default router;
