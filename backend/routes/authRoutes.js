import express from "express";
import passport from "passport";
import {
  getCaptcha,
  loginWithCaptcha,
  googleAuth,
  googleAuthCallback,
} from "../controllers/authController.js";

const router = express.Router();

// Captcha
router.get("/captcha", getCaptcha);

// Login
router.post("/login", loginWithCaptcha);

// Google login
router.get("/google", googleAuth);

router.get(
  "/google/callback",
  passport.authenticate("google", { session: false }),
  googleAuthCallback
);

export default router;
