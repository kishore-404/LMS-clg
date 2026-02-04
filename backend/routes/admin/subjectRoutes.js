import express from "express";
import {
  getAllSubjects,
  createSubject,
  updateSubject,
  deleteSubject
} from "../../controllers/admin/subjectController.js";
import { protect, adminOnly } from "../../middleware/authMiddleware.js";

const router = express.Router();

// Apply protection to all routes (Admin only)
router.use(protect, adminOnly);

router.get("/", getAllSubjects);
router.post("/", createSubject);
router.put("/:id", updateSubject); // :id is the numeric subject_id
router.delete("/:id", deleteSubject);

export default router;