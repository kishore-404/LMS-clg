import express from "express";
import {
  getStudentsByCourse,
  createStudent,
  updateStudent,
  deleteStudent,
  getClassAnalytics
} from "../../controllers/admin/studentController.js";
import { protect, adminOnly } from "../../middleware/authMiddleware.js";
import { uploadProfileImage } from "../../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(protect, adminOnly);

// Get students for a specific class
router.get("/course/:courseId", getStudentsByCourse);

// Get analytics
router.get("/analytics/:courseId", getClassAnalytics);

// Create Student
router.post("/", uploadProfileImage.single("image"), createStudent);

// ✅ FIX: Change '/students/:id' to '/:id'
// The prefix '/api/admin/students' is already set in your server.js
router.put('/:id', uploadProfileImage.single('image'), updateStudent);

// Delete Student
router.delete("/:id", deleteStudent);

export default router;