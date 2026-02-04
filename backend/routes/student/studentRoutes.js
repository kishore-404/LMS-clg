import express from 'express';
import { getStudentProfile, changeStudentPassword , getMySubjectTeachers } from '../../controllers/student/studentController.js';
import { protect, authorize } from '../../middleware/authMiddleware.js'; // Adjust middleware imports
import { getStudentAnnouncements } from '../../controllers/student/announcementController.js';
const router = express.Router();

router.get('/profile', protect, authorize('student'), getStudentProfile);
router.put('/change-password', protect, authorize('student'), changeStudentPassword);
router.get('/my-teachers', protect, authorize('student'), getMySubjectTeachers);
router.get('/announcements', protect, authorize('student'), getStudentAnnouncements);
export default router;