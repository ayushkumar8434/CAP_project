import User from "../models/User.js";
import { mailEnabled } from "../services/mailer.js";

/**
 * Listing, offering and buying need a confirmed email, so a throwaway address cannot be used to spam.
 * This only applies when email is really set up (SMTP_HOST), or when REQUIRE_VERIFIED_EMAIL=true.
 * Without email nobody could ever confirm, so new users would be locked out.
 * Accounts made before verification existed count as confirmed.
 */
export async function requireVerifiedEmail(req, res, next) {
  if (!mailEnabled() && process.env.REQUIRE_VERIFIED_EMAIL !== "true") return next();
  try {
    const user = await User.findById(req.user.id).select("emailVerified");
    if (user && user.emailVerified === false) {
      return res.status(403).json({
        success: false,
        code: "email_not_verified",
        message: "Please confirm your email first. We sent you a link when you signed up.",
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
}
