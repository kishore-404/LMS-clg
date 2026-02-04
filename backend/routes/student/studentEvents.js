import express from "express";
import { getStudentEvents, getEventDetails } from "../../controllers/student/eventController.js";
import { protect } from "../../middleware/authMiddleware.js"; // Your auth middleware

const router = express.Router();

// Base path: /api/student/events

// Apply 'protect' to ensure we have req.user data for filtering
router.get("/", protect, getStudentEvents);
router.get("/:id", protect, getEventDetails);

export default router;