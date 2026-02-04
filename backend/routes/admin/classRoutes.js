import express from "express";
import {
  getAllBatches,
  createBatch,
  deleteBatch,
  getCoursesByBatch,
  createCourse,
  deleteCourse,
  updateCourse,
  getAllCourses,
  updateBatch
} from "../../controllers/admin/classController.js";
import { protect, adminOnly } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, adminOnly);

// --- Batch Routes ---
router.get("/batches", getAllBatches);
router.post("/batches", createBatch);
router.put("/batches/:id", updateBatch);
router.delete("/batches/:id", deleteBatch);

// --- Course Routes ---
// Get courses for a specific batch
router.get("/courses/:batchId", getCoursesByBatch);
router.get("/courses", getAllCourses);
router.post("/courses", createCourse);
router.put("/courses/:id", updateCourse);
router.delete("/courses/:id", deleteCourse);

export default router;