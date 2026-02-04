import User from "../models/User.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";
import passport from "passport";
import { generateCaptcha, verifyCaptcha } from "../utils/captcha.js";
import jwt from "jsonwebtoken";
// ✅ Import the logger helper
import { logActivity } from "../controllers/admin/activityLogController.js";

export const login = async (req, res) => {
  const { user_id, password } = req.body;

  try {
    const user = await User.findOne({ user_id });
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

    const token = generateToken(user);

    // ✅ LOG ACTIVITY: LOGIN SUCCESS
    // We pass 'user._id' because req.user isn't set yet in this manual login flow
    await logActivity(
      user._id, 
      "LOGIN", 
      `User logged in: ${user.name} (${user.role})`, 
      null, 
      "User", 
      req
    );

    res.json({
      token,
      user: {
        user_id: user.user_id,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// GET captcha (plain text)
// GET /api/auth/captcha
export const getCaptcha = (req, res) => {
  const text = generateCaptcha(req);

  res.set({
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    Pragma: "no-cache",
    Expires: "0",
  });

  res.type("text/plain").send(text);
};

// Normal login with captcha
// POST /api/auth/login
export const loginWithCaptcha = async (req, res, next) => {
  const { captchaInput } = req.body;

  if (!verifyCaptcha(req, captchaInput)) {
    return res.status(400).json({ message: "Captcha incorrect" });
  }

  // login logic (The logging happens inside the login function above)
  const response = await login(req, res, next);

  // clear captcha after success
  req.session.captcha = null;

  return response;
};

// Google auth start
export const googleAuth = passport.authenticate("google", {
  scope: ["profile", "email"],
});

// Google auth callback
export const googleAuthCallback = async (req, res) => {
  try {
    const googleUser = req.user;

    const user = await User.findOne({ email: googleUser.email });

    if (!user) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/login?error=User not registered`
      );
    }

    if (!user.googleId) {
      user.googleId = googleUser.id; // save googleId if not present
      await user.save();
    }

    // Sign JWT with role
    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
        user_id: user.user_id
      },
      process.env.JWT_SECRET,
      { expiresIn: "4h" }
    );

    // ✅ LOG ACTIVITY: GOOGLE LOGIN
    await logActivity(
      user._id, 
      "LOGIN_GOOGLE", 
      `User logged in via Google: ${user.name}`, 
      null, 
      "User", 
      req
    );

    // Redirect to frontend
    res.redirect(
      `${process.env.FRONTEND_URL}/google-success?token=${token}&role=${user.role}`
    );
  } catch (error) {
    console.error(error);
    res.redirect(
      `${process.env.FRONTEND_URL}/login?error=Google login failed`
    );
  }
};