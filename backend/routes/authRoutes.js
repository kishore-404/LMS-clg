import express from "express";
import passport from "passport";
import {
  getCaptcha,
  loginWithCaptcha,
  
} from "../controllers/authController.js";

const router = express.Router();

// Captcha
router.get("/captcha", getCaptcha);

// Login
router.post("/login", loginWithCaptcha);


export default router;
