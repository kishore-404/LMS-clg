import express from 'express';
import * as AssessmentController from '../../controllers/teacher/AssessmentController.js';

// Import your auth middleware (Adjust path if your middleware is in a different folder)
import { protect, authorize } from '../../middleware/authMiddleware.js'; 

const router = express.Router();

// --- Routes Definition ---

// POST: Create a new assessment (Protected + Teacher Only)
router.post(
  '/create', 
  protect, 
  authorize('teacher'), 
  AssessmentController.createAssessment
);

// GET: Get all assessments for a specific course (Protected + Teacher Only)
router.get(
  '/course/:courseId', 
  protect, 
  authorize('teacher'), 
  AssessmentController.getAssessmentsByCourse
);

// GET: Get a single assessment by ID (Protected + Teacher Only)
router.get(
  '/:id', 
  protect, 
  authorize('teacher'), 
  AssessmentController.getAssessmentById
);

// PUT: Update an existing assessment (Protected + Teacher Only)
router.put(
  '/:id', 
  protect, 
  authorize('teacher'), 
  AssessmentController.updateAssessment
);

// DELETE: Delete an assessment (Protected + Teacher Only)
router.delete(
  '/:id', 
  protect, 
  authorize('teacher'), 
  AssessmentController.deleteAssessment
);

router.get(
  '/:id/submissions', 
  protect, 
  authorize('teacher'), 
  AssessmentController.getSubmissionsByAssessment
);

// NEW: Manually grade a specific question
router.post(
  '/evaluate/manual', 
  protect, 
  authorize('teacher'), 
  AssessmentController.gradeDescriptiveQuestion
);

router.delete('/submissions/:submissionId/unlock',  protect, 
  authorize('teacher'),  AssessmentController.revokeSuspension);

export default router;