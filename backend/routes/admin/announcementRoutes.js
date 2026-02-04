import express from "express";
import { 
  getAnnouncements, 
  createAnnouncement, 
  updateAnnouncement, 
  deleteAnnouncement,
  togglePinAnnouncement 
} from "../../controllers/admin/announcementController.js";
import { protect, authorize } from "../../middleware/authMiddleware.js"; 

const router = express.Router();

// Get (All Users can read, results filtered by controller)
router.get("/", protect, getAnnouncements);

// Create (Admin & Teachers only)
router.post("/", protect, authorize("admin", "teacher"), createAnnouncement);

// Update/Delete (Admin only, or Teacher if they own it - simplified here to Admin/Teacher)
router.put("/:id", protect, authorize("admin", "teacher"), updateAnnouncement);
router.delete("/:id", protect, authorize("admin"), deleteAnnouncement);

// Toggle Pin
router.patch("/:id/pin", protect, authorize("admin", "teacher"), togglePinAnnouncement);

export default router;