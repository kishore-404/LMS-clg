import express from "express"; 
import { protect, authorize } from "../../middleware/authMiddleware.js";
import { 
  getTeacherBatches, 
  getCoursesByBatchForTeacher 
} from "../../controllers/teacher/classController.js";
const router = express.Router();



// ✅ ADD THESE NEW ROUTES
router.get('/batches', protect, authorize('teacher'), getTeacherBatches);
router.get('/courses/:batchId', protect, authorize('teacher'), getCoursesByBatchForTeacher);

export default router;