import express from "express";
import { getLogs } from "../../controllers/admin/activityLogController.js";
import { protect, authorize } from "../../middleware/authMiddleware.js"; // Your auth middleware

const router = express.Router();

// Only Admins can view the logs
router.get("/", protect, authorize("admin"), getLogs);

export default router;