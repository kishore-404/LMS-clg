import express from "express";
import {
  getStudentsByCourse,
  createStudent,
  updateStudent,
  deleteStudent,
  getClassAnalytics,
  bulkUploadStudents
} from "../../controllers/admin/studentController.js";
import { protect, adminOnly } from "../../middleware/authMiddleware.js";
import { uploadProfileImage } from "../../middleware/uploadMiddleware.js";
import multer from "multer";
const upload = multer({ dest: 'uploads/' });
const router = express.Router();

router.use(protect, adminOnly);
// Route for bulk upload. 'file' matches the field name in your FormData
router.post(
  '/bulk-upload', 
  // protectAdmin, // <-- Un-comment if using auth
  upload.single('file'), 
  bulkUploadStudents
);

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