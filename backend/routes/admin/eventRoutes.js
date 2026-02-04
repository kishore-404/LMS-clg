import express from "express";
import {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} from "../../controllers/admin/eventController.js";
import { protect } from "../../middleware/authMiddleware.js"; 
// ^ Ensure you import your actual auth middleware path

const router = express.Router();

// Public route (if you want students to see events without logging in)
// If students must login, add verifyToken to the GET request too.
router.get("/", getAllEvents);
router.get("/:id", getEventById);

// Protected routes (Only admins/staff can create/edit/delete)
router.post("/", protect, createEvent);
router.put("/:id", protect, updateEvent);
router.delete("/:id", protect, deleteEvent);

export default router;