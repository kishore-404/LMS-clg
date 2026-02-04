import express from "express";
import { 
  getTeacherDashboard, 
  updateTeacherProfile, 
  changeTeacherPassword 
} from "../../controllers/teacher/teacherController.js";
import { getAllSubjectsForTeacher } from "../../controllers/teacher/subjectController.js";

import { 
    getNotes, createNote, deleteNote, 
    getTasks, createTask, toggleTask, deleteTask
} from '../../controllers/teacher/ProductivityController.js';
// Import your middlewares
import { protect, authorize } from "../../middleware/authMiddleware.js";
import { uploadProfileImage } from "../../middleware/uploadMiddleware.js";

const router = express.Router();

// Apply protection to all routes below
router.use(protect);
// Ensure only teachers can access these routes
router.use(authorize("teacher")); 

// @route   GET /api/teacher/dashboard
// @desc    Get current teacher profile
router.get("/dashboard", getTeacherDashboard);

// @route   PUT /api/teacher/profile
// @desc    Update teacher profile (including profile image)
router.put("/profile", uploadProfileImage.single("profile_image"), updateTeacherProfile);

// @route   PUT /api/teacher/change-password
// @desc    Change teacher password
router.put("/change-password", changeTeacherPassword);
// @route   GET /api/teacher/subjects
// @desc    Get all subjects created by admin (Teacher View)
router.get("/subjects", getAllSubjectsForTeacher);


// --- PRODUCTIVITY ---
router.get('/notes', getNotes);
router.post('/notes', createNote);
router.delete('/notes/:id', deleteNote);

router.get('/todos', getTasks);
router.post('/todos', createTask);
router.patch('/todos/:id', toggleTask);
router.delete('/todos/:id', deleteTask);

router.get('/assessments/:id', async (req, res) => {
    try {
        const assessment = await Assessment.findById(req.params.id);
        res.json(assessment);
    } catch(e) { res.status(500).json({error: e.message}); }
});
export default router;