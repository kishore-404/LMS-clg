// routes/student/assessmentRoutes.js
import express from 'express';
import * as StudentAssessmentController from '../../controllers/student/StudentAssessmentController.js';
import { protect, authorize } from '../../middleware/authMiddleware.js';

const router = express.Router();

// 1. Get ALL Assessments (Dynamic based on logged-in student)
// ❌ REMOVED: /course/:courseId 
// ✅ ADDED: / (Root of this route group)
router.get(
    '/', 
    protect, 
    authorize('student'), 
    StudentAssessmentController.getStudentAssessments
);

// 2. Start Assessment
router.get(
    '/:id/take', 
    protect, 
    authorize('student'), 
    StudentAssessmentController.getAssessmentForAttempt
);

// 3. Submit Assessment
router.post(
    '/submit', 
    protect, 
    authorize('student'), 
    StudentAssessmentController.submitAssessment
);

// 4. Result
router.get(
    '/:assessmentId/result',
    protect,
    authorize('student'),
    StudentAssessmentController.getStudentResult
);

export default router;