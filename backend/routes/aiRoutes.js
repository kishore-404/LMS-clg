import express from "express";
import { getAIInsights } from "../controllers/aiController.js";
// Assuming you have auth middleware
import { protect, authorize } from "../middleware/authMiddleware.js"; 

const router = express.Router();

// Only admins can trigger AI costs
router.get("/insights", protect, authorize("admin"), getAIInsights);

export default router;