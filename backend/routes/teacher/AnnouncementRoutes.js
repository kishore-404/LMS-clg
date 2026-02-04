import express from "express";
import {
  getTeacherAnnouncements,
  createTeacherAnnouncement,
  updateTeacherAnnouncement,
  deleteTeacherAnnouncement,
  togglePinTeacherAnnouncement
} from "../../controllers/teacher/AnnouncementController.js";
import { protect, authorize } from "../../middleware/authMiddleware.js";

const router = express.Router();

// Apply protection and role check to all routes
router.use(protect);
router.use(authorize("teacher"));

// Routes
router.get("/announcements", getTeacherAnnouncements);
router.post("/announcements", createTeacherAnnouncement);
router.put("/announcements/:id", updateTeacherAnnouncement);
router.delete("/announcements/:id", deleteTeacherAnnouncement);
router.patch("/announcements/:id/pin", togglePinTeacherAnnouncement);

export default router;