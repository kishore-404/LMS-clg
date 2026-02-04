import express from "express";
import { protect, authorize } from "../../middleware/authMiddleware.js";
import { 
  getTeacherStats,
  getTeacherBatches,
  getCoursesByBatch,
  getMyCourses,
  getEnrolledStudents,
  getStudentProfile,
  getTeacherSubjectsForCourse,
  getAcademicMappings,
  getTeacherClassesInBatch
} from "../../controllers/teacher/teacherAcademicController.js";
import { getAllBatches , getCourseAnalytics , getDashboardOverview } from '../../controllers/teacher/AnalyticsController.js';
const router = express.Router();

// Apply global protection
router.use(protect);
router.use(authorize('teacher'));

/* ==========================
   DASHBOARD
   ========================== */
router.get('/dashboard/stats', getTeacherStats);

/* ==========================
   ACADEMICS (Batches & Courses)
   ========================== */
router.get('/batches', getTeacherBatches);
router.get('/courses/batch/:batchId', getCoursesByBatch);
router.get('/courses/my-courses', getMyCourses);
router.get('/mappings', getAcademicMappings);
router.get('/my-classes/:batchId', getTeacherClassesInBatch);
/* ==========================
   ✅ SUBJECTS (New Route)
   ========================== */
// This allows the frontend to fetch subjects after selecting a course
router.get('/subjects/course/:courseId', getTeacherSubjectsForCourse);

/* ==========================
   STUDENTS
   ========================== */
router.get('/students/course/:courseId', getEnrolledStudents);
router.get('/students/profile/:id', getStudentProfile);
// --- ANALYTICS ---
router.get("/batches", getAllBatches);

// Route: Get courses by batch ID
// URL: /api/courses/batch/:batchId
router.get("/courses/batch/:batchId", getCoursesByBatch);

// Route: Get analytics (averages) for a specific course
// URL: /api/analytics/course/:courseId
router.get("/analytics/course/:courseId", getCourseAnalytics);

router.get("/dashboard/overview", getDashboardOverview);
export default router;