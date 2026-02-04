import express from "express";
import { 
  getAdminDashboard, 
  updateAdminProfile, 
  changeAdminPassword ,
getClassPerformanceData

} from "../../controllers/admin/adminController.js";
import { protect, adminOnly } from "../../middleware/authMiddleware.js";
import { uploadProfileImage } from "../../middleware/uploadMiddleware.js";
import {
  getAllTeachers,
  createTeacher,
  updateTeacher,
  deleteTeacher
} from "../../controllers/admin/teacherController.js";
import { getCourseAnalyticsForAdmin , getBatchPerformanceStats } from '../../controllers/admin/analyticsController.js';
import { 
   getNotes, createNote, deleteNote, 
   createTask, getTasks, toggleTaskStatus, deleteTask
} from '../../controllers/admin/productivityController.js'; 

const router = express.Router();

// 1. APPLY SECURITY TO ALL ROUTES
router.use(protect, adminOnly);

// --- DASHBOARD & PROFILE ---
router.get("/dashboard", getAdminDashboard);
router.put("/profile", uploadProfileImage.single("image"), updateAdminProfile);
router.put("/change-password", changeAdminPassword);

// --- TEACHERS ---
router.get("/teachers", getAllTeachers);
router.post("/teachers", uploadProfileImage.single("image"), createTeacher);
router.put("/teachers/:id", uploadProfileImage.single("image"), updateTeacher);
router.delete("/teachers/:id", deleteTeacher);

// --- ANALYTICS (FIXED) ---
router.get('/analytics/batch-performance', protect, adminOnly, getBatchPerformanceStats);
router.get('/analytics/course/:courseId', protect, adminOnly, getCourseAnalyticsForAdmin);

// --- PRODUCTIVITY (FIXED) ---
router.get('/notes', getNotes);
router.post('/notes', createNote);
router.delete('/notes/:id', deleteNote);

router.get('/todos', getTasks);
router.post('/todos', createTask);
router.patch('/todos/:id', toggleTaskStatus);
router.delete('/todos/:id', deleteTask);
router.get('/analytics/class/:courseId', protect, adminOnly, getClassPerformanceData);
export default router;