import express from "express";
import { protect, authorize } from "../../middleware/authMiddleware.js";
import { 
  createAssignment, 
  getTeacherAssignments, 
  getAssignmentById, 
  updateAssignment, 
  deleteAssignment,
  createGroup,
  getGroupsByCourse,
  deleteGroup,
  updateGroup,
  getGroupById
} from "../../controllers/teacher/assignmentController.js";
import {
  getAssignmentSubmissions,
  gradeSubmission,
  deleteGrade,
  getSingleSubmission
} from "../../controllers/teacher/submissionController.js";

const router = express.Router();

// Apply global protection
router.use(protect);
router.use(authorize('teacher'));

/* ==========================
   ASSIGNMENTS
   ========================== */
router.post('/assignments', createAssignment);
router.get('/assignments', getTeacherAssignments);
router.get('/assignments/:id', getAssignmentById);
router.put('/assignments/:id', updateAssignment);
router.delete('/assignments/:id', deleteAssignment);

/* ==========================
   GROUPS
   ========================== */
router.post('/groups', createGroup);
router.get('/groups/course/:courseId', getGroupsByCourse);
router.get('/groups/:id', getGroupById); // Detail View
router.put('/groups/:id', updateGroup);  // Update
router.delete('/groups/:id', deleteGroup); // Delete


// Marks
router.get('/assignments/:assignmentId/submissions', getAssignmentSubmissions);
router.put('/submissions/:submissionId/grade', gradeSubmission);
router.delete('/submissions/:submissionId/grade',  deleteGrade);
export default router;