import express from "express";
import { protect, authorize } from "../../middleware/authMiddleware.js";
import { getDashboardStats } from "../../controllers/student/DashboardController.js";
import { 
  getNotes, createNote, deleteNote,
  getTasks, createTask, toggleTaskStatus  , deleteTask
} from "../../controllers/ProductivityController.js";

const router = express.Router();

router.use(protect);
router.use(authorize('student'));

// 1. The Main Dashboard "Bird's Eye" View
router.get('/stats', getDashboardStats);

// 2. Quick Notes Routes
router.get('/notes', getNotes);
router.post('/notes', createNote);
router.delete('/notes/:id', deleteNote);

// 3. Personal To-Do Routes
router.get('/todos', getTasks);
router.post('/todos', createTask);
router.patch('/todos/:id/toggle', toggleTaskStatus);
router.delete('/todos/:id', deleteTask);
export default router;