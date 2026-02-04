import express from 'express';
import { 
  getStudentSubjects, 
  getSubjectDetails 
} from '../../controllers/student/subjectController.js';
import { protect, authorize } from '../../middleware/authMiddleware.js'; 

const router = express.Router();

// Apply middleware to all routes in this file
// 1. protect: Ensures user is logged in
// 2. authorize('student'): Ensures user has role 'student'
router.use(protect);
router.use(authorize('student'));

// Route: /api/student/subjects
router.get('/', getStudentSubjects);

// Route: /api/student/subjects/:id (where :id is the numeric subject_id)
router.get('/:id', getSubjectDetails);

export default router;