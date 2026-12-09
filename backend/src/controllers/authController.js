import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import User from "../models/User.js";
import { sendMail, siteUrl } from "../services/mailer.js";
import { notifyUser, verifyMail } from "../services/notify.js";

const invalidCredentialsResponse = {
  success: false,
  message: "Invalid email or password",
};

export async function registerUser(req, res) {
  const { name, email, password } = req.body ?? {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password.trim() ||
    password.length < 6
  ) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and a password of at least 6 characters are required",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      emailVerified: false,
    });
    sendVerification(user);

    const userResponse = user.toObject();
    delete userResponse.password;
    delete userResponse.verifyTokenHash;
    delete userResponse.verifyExpires;

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: userResponse,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
}

export async function loginUser(req, res) {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required",
    });
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json(invalidCredentialsResponse);
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const token = jwt.sign(
      { id: user._id.toString(), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    return res.status(200).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified !== false,
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
}

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

/** POST /api/auth/forgot { email }. Always answers the same, so nobody can find out which emails have accounts. */
export async function forgotPassword(req, res) {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const reply = { success: true, message: "If that email has an account, we have sent a link to reset the password." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ success: false, message: "Enter a valid email address." });
  try {
    const user = await User.findOne({ email });
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      user.resetTokenHash = hashToken(token);
      user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      sendMail({
        to: user.email,
        subject: "Reset your PocketPhone password",
        title: "Reset your password",
        lines: [`Hi ${user.name.split(" ")[0]}, we got a request to reset your password.`, "The link works for 1 hour and only once. If it was not you, ignore this email and your password stays the same."],
        button: { label: "Choose a new password", url: `${siteUrl()}/reset-password?token=${token}` },
      });
    }
  } catch (err) {
    console.error("Forgot password error:", err.message);
  }
  return res.status(200).json(reply);
}

/** POST /api/auth/reset { token, password } */
export async function resetPassword(req, res) {
  const { token, password } = req.body ?? {};
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(400).json({ success: false, message: "This reset link is not valid." });
  }
  if (typeof password !== "string" || password.length < 6 || password.length > 128) {
    return res.status(400).json({ success: false, message: "Choose a password of 6 to 128 characters." });
  }
  const user = await User.findOne({ resetTokenHash: hashToken(token), resetExpires: { $gt: new Date() } }).select("+resetTokenHash +resetExpires");
  if (!user) return res.status(400).json({ success: false, message: "This reset link has expired or was already used. Ask for a new one." });
  user.password = await bcrypt.hash(password, 10);
  user.resetTokenHash = undefined;
  user.resetExpires = undefined;
  await user.save();
  return res.status(200).json({ success: true, message: "Password changed. You can log in now." });
}

/** Makes a fresh confirm link (valid 24 hours) and emails it. */
async function sendVerification(user) {
  try {
    const token = crypto.randomBytes(32).toString("hex");
    user.verifyTokenHash = hashToken(token);
    user.verifyExpires = new Date(Date.now() + 24 * 3600 * 1000);
    await user.save();
    notifyUser(user._id, verifyMail(`${siteUrl()}/verify-email?token=${token}`));
  } catch (err) {
    console.error("Verification mail error:", err.message);
  }
}

/** POST /api/auth/verify { token } */
export async function verifyEmail(req, res) {
  const { token } = req.body ?? {};
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(400).json({ success: false, message: "This confirmation link is not valid." });
  }
  const user = await User.findOne({ verifyTokenHash: hashToken(token), verifyExpires: { $gt: new Date() } }).select("+verifyTokenHash +verifyExpires");
  if (!user) return res.status(400).json({ success: false, message: "This link has expired or was already used. Ask for a new one from your account." });
  user.emailVerified = true;
  user.verifyTokenHash = undefined;
  user.verifyExpires = undefined;
  await user.save();
  return res.status(200).json({ success: true, message: "Email confirmed. Thank you!" });
}

/** POST /api/auth/resend-verification (logged in) */
export async function resendVerification(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ success: false, message: "User not found." });
  if (user.emailVerified !== false) return res.status(200).json({ success: true, message: "Your email is already confirmed." });
  await sendVerification(user);
  return res.status(200).json({ success: true, message: "We sent a new link to your email." });
}
