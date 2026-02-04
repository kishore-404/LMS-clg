import express from "express";
// 1. IMPORT 'protect' along with 'authorize'
import { protect, authorize } from "../../middleware/authMiddleware.js"; 
import { 
  getStudentAssignments, 
  getAssignmentDetail, 
  submitAssignment,
  unsubmitAssignment
} from "../../controllers/student/AssignmentController.js";

const router = express.Router();

// 2. USE 'protect' FIRST to verify token and get user details
router.use(protect);

// 3. CHANGE role to 'student' (since these are student routes)
router.use(authorize('student'));

// Get All Assignments (Dashboard view)
router.get("/assignments", getStudentAssignments);

// Get Specific Assignment Details
router.get("/assignments/:id", getAssignmentDetail);

// Submit Work
router.post("/assignments/submit", submitAssignment);

// Undo Submission
router.delete("/assignments/submit/:assignmentId", unsubmitAssignment);

export default router;