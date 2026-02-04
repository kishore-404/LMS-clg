import mongoose from "mongoose";
import Submission from "../../models/Submission.js";
import Assignment from "../../models/Assignment.js";

/* ======================================================
   TEACHER SUBMISSION & GRADING CONTROLLER
   ====================================================== */

// @desc    1. READ ALL: Get all submissions for a specific assignment
// @route   GET /api/teacher/assignments/:assignmentId/submissions
export const getAssignmentSubmissions = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const teacherId = req.user._id;

    // A. Verify Assignment Ownership
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" });
    }
    
    if (assignment.teacher.toString() !== teacherId.toString()) {
      return res.status(403).json({ message: "Not authorized to view these submissions" });
    }

    // B. Fetch Submissions
    const submissions = await Submission.find({ assignment: assignmentId })
      .populate('student', 'name user_id profile_image email')
      .sort({ submitted_at: -1 });

    res.json(submissions);
  } catch (error) {
    console.error("Get Submissions Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    2. READ ONE: Get a single submission detail
// @route   GET /api/teacher/submissions/:submissionId
export const getSingleSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const teacherId = req.user._id;

    const submission = await Submission.findById(submissionId)
      .populate('assignment')
      .populate('student', 'name user_id profile_image email');

    if (!submission) {
      return res.status(404).json({ message: "Submission not found" });
    }

    if (submission.assignment.teacher.toString() !== teacherId.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    res.json(submission);
  } catch (error) {
    console.error("Get Single Submission Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   ✅ NEW: POST METHOD
   =========================== */

// @desc    3. CREATE: Give a Grade (First time grading only)
// @route   POST /api/teacher/submissions/:submissionId/grade
export const createGrade = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { grade, feedback } = req.body;
    const teacherId = req.user._id;

    // A. Find Submission
    const submission = await Submission.findById(submissionId).populate('assignment');
    
    if (!submission) return res.status(404).json({ message: "Submission not found" });

    // B. Authorization
    if (submission.assignment.teacher.toString() !== teacherId.toString()) {
      return res.status(403).json({ message: "Not authorized to grade this." });
    }

    // C. Check if ALREADY GRADED (POST is for creation, use PUT for updates)
    if (submission.status === 'GRADED' || submission.grade != null) {
      return res.status(400).json({ message: "Submission is already graded. Use PUT to update." });
    }

    // D. Validation
    if (grade > submission.assignment.total_marks) {
      return res.status(400).json({ 
        message: `Grade cannot exceed total marks of ${submission.assignment.total_marks}` 
      });
    }

    // E. Save
    submission.grade = grade; 
    submission.feedback = feedback || "";
    submission.status = 'GRADED';
    
    await submission.save();

    res.status(201).json(submission); // 201 Created

  } catch (error) {
    console.error("Create Grade Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    4. UPDATE: Update an existing Grade
// @route   PUT /api/teacher/submissions/:submissionId/grade
export const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { grade, feedback } = req.body;
    const teacherId = req.user._id;

    const submission = await Submission.findById(submissionId).populate('assignment');
    
    if (!submission) return res.status(404).json({ message: "Submission not found" });

    if (submission.assignment.teacher.toString() !== teacherId.toString()) {
      return res.status(403).json({ message: "Not authorized to grade this." });
    }

    if (grade > submission.assignment.total_marks) {
      return res.status(400).json({ 
        message: `Grade cannot exceed total marks of ${submission.assignment.total_marks}` 
      });
    }

    submission.grade = grade; 
    submission.feedback = feedback || "";
    submission.status = 'GRADED';
    
    await submission.save();

    res.json(submission);

  } catch (error) {
    console.error("Grading Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    5. DELETE: Reset a Grade
// @route   DELETE /api/teacher/submissions/:submissionId/grade
export const deleteGrade = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const teacherId = req.user._id;

    const submission = await Submission.findById(submissionId).populate('assignment');

    if (!submission) return res.status(404).json({ message: "Submission not found" });

    if (submission.assignment.teacher.toString() !== teacherId.toString()) {
      return res.status(403).json({ message: "Unauthorized" });
    }

    submission.grade = null;
    submission.feedback = "";
    submission.status = 'SUBMITTED';
    
    await submission.save();

    res.json({ message: "Grade removed. Submission status reverted to SUBMITTED." });

  } catch (error) {
    console.error("Delete Grade Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};