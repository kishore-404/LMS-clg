/* ==========================================================================
   TEACHER CONTROLLER
   - Profile Management (Dashboard, Update, Password)
   - Assessment Management (Create, Read, Update, Delete)
   - Grading System (View Submissions, Manual Grading)
   ========================================================================== */

import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";

// ✅ Models
import User from "../../models/User.js";
import Assessment from "../../models/Assessment.js";
import Submission from "../../models/TestSubmission.js"; // Using your filename

// ✅ Helpers
import { logActivity } from "../../controllers/admin/activityLogController.js";

/* ==========================================================
   SECTION 1: PROFILE MANAGEMENT
   ========================================================== */

// @desc    Get Teacher Profile Dashboard
// @route   GET /api/teacher/dashboard
export const getTeacherDashboard = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password_hash");
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({ success: true, profile: user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Update Teacher Profile
// @route   PUT /api/teacher/profile
export const updateTeacherProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    // 1. Update Basic Fields
    if (req.body.name) user.name = req.body.name;
    if (req.body.phone_number) user.phone_number = req.body.phone_number;
    if (req.body.date_of_birth) {
      user.date_of_birth = req.body.date_of_birth ? new Date(req.body.date_of_birth) : null;
    }

    // 2. Email Check (Prevent duplicates if email changes)
    if (req.body.email && req.body.email !== user.email) {
      const emailExists = await User.findOne({ email: req.body.email });
      if (emailExists) return res.status(400).json({ message: "Email already in use" });
      user.email = req.body.email;
    }

    // 3. Profile Image Upload
    if (req.file) {
      if (user.profile_image) {
        const oldImagePath = path.join(process.cwd(), user.profile_image);
        if (fs.existsSync(oldImagePath)) fs.unlinkSync(oldImagePath);
      }
      user.profile_image = `/uploads/profile/${req.file.filename}`;
    }

    const updatedUser = await user.save();

    // Log Activity
    await logActivity(req.user.id, "UPDATE_PROFILE", "Teacher updated profile", updatedUser._id, "User", req);

    res.json({ success: true, message: "Profile updated successfully", profile: updatedUser });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error updating profile" });
  }
};

// @desc    Change Teacher Password
// @route   PUT /api/teacher/change-password
export const changeTeacherPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!user.password_hash) {
      return res.status(400).json({ message: "Social login users must reset password via email." });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) return res.status(400).json({ message: "Incorrect current password" });

    const salt = await bcrypt.genSalt(10);
    user.password_hash = await bcrypt.hash(newPassword, salt);
    await user.save();

    await logActivity(req.user.id, "CHANGE_PASSWORD", "Teacher changed password", user._id, "User", req);

    res.json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================================
   SECTION 2: ASSESSMENT CRUD OPERATIONS
   ========================================================== */

// @desc    Create a new Assessment
// @route   POST /api/teacher/assessments
export const createAssessment = async (req, res) => {
  try {
    const { title, description, course_id, questions, duration_minutes } = req.body;
    
    // Auto-calculate total marks
    const total_marks = questions.reduce((acc, q) => acc + Number(q.marks), 0);

    const newAssessment = new Assessment({
      title,
      description,
      course: course_id,
      teacher: req.user._id, // Link to logged-in teacher
      questions,
      duration_minutes,
      total_marks
    });

    const savedAssessment = await newAssessment.save();

    await logActivity(req.user._id, "CREATE_ASSESSMENT", `Created assessment: ${title}`, savedAssessment._id, "Assessment", req);

    res.status(201).json({ message: "Assessment Created", assessment: savedAssessment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// @desc    Get all assessments for a specific Course
// @route   GET /api/teacher/assessments/course/:courseId
export const getAssessmentsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const assessments = await Assessment.find({ course: courseId }).sort({ createdAt: -1 });
    res.status(200).json(assessments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// @desc    Get single assessment details (for editing)
// @route   GET /api/teacher/assessments/:id
export const getAssessmentById = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ message: "Assessment not found" });
    
    res.status(200).json(assessment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// @desc    Update Assessment
// @route   PUT /api/teacher/assessments/:id
export const updateAssessment = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, questions, duration_minutes } = req.body;

    const assessment = await Assessment.findById(id);
    if (!assessment) return res.status(404).json({ message: "Assessment not found" });

    // ✅ SECURITY: Check Ownership
    if (assessment.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to update this assessment" });
    }

    // Update fields
    if (title) assessment.title = title;
    if (description) assessment.description = description;
    if (duration_minutes) assessment.duration_minutes = duration_minutes;

    if (questions) {
      assessment.questions = questions;
      assessment.total_marks = questions.reduce((acc, q) => acc + Number(q.marks), 0);
    }

    await assessment.save();
    
    await logActivity(req.user._id, "UPDATE_ASSESSMENT", `Updated assessment: ${assessment.title}`, assessment._id, "Assessment", req);

    res.status(200).json({ message: "Assessment Updated", assessment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// @desc    Delete Assessment
// @route   DELETE /api/teacher/assessments/:id
export const deleteAssessment = async (req, res) => {
  try {
    const { id } = req.params;
    const assessment = await Assessment.findById(id);

    if (!assessment) return res.status(404).json({ message: "Assessment not found" });

    // ✅ SECURITY: Check Ownership
    if (assessment.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to delete this assessment" });
    }

    await assessment.deleteOne();

    // Clean up related submissions
    await Submission.deleteMany({ assessment: id });

    await logActivity(req.user._id, "DELETE_ASSESSMENT", `Deleted assessment: ${assessment.title}`, id, "Assessment", req);

    res.status(200).json({ message: "Assessment and related submissions deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/* ==========================================================
   SECTION 3: GRADING & RESULTS
   ========================================================== */

// @desc    Get Submissions for a specific Assessment (Student Marks Tab)
// @route   GET /api/teacher/assessments/:id/submissions
export const getSubmissionsByAssessment = async (req, res) => {
  try {
    const { id } = req.params;
    
    // ✅ FIX: Force Mongoose to look for 'User' model, even if Schema says 'Student'
    const submissions = await Submission.find({ assessment: id })
      .populate({ path: 'student', model: 'User', select: 'name user_id email' }) 
      .sort({ submittedAt: -1 });

    res.status(200).json(submissions);
  } catch (error) {
    console.error("Get Submissions Error:", error);
    res.status(500).json({ error: error.message });
  }
};

// @desc    Manual Grading for Descriptive Questions
// @route   PUT /api/teacher/submissions/grade
// File: controllers/teacher/AssessmentController.js

export const gradeDescriptiveQuestion = async (req, res) => {
  try {
    const { submission_id, question_id, marks_awarded } = req.body;

    const submission = await Submission.findById(submission_id);
    if (!submission) return res.status(404).json({ message: "Submission not found" });

    // 1. Check if the response exists
    const responseIndex = submission.responses.findIndex(
      (r) => r.question_id.toString() === question_id
    );

    if (responseIndex > -1) {
      // ✅ CASE A: Student answered. Update the marks.
      submission.responses[responseIndex].marks_awarded = marks_awarded;
    } else {
      // ✅ CASE B (THE FIX): Student skipped the question. 
      // Instead of returning 404, we push a new "empty" response with the marks.
      submission.responses.push({
        question_id: question_id,
        answer_text: "", // Empty since they didn't answer
        marks_awarded: marks_awarded // Likely 0, but allows teacher to override
      });
    }

    // 2. Recalculate Total Score
    submission.total_score = submission.responses.reduce((sum, r) => sum + (r.marks_awarded || 0), 0);

    // 3. Check if fully graded (All responses must have marks_awarded defined)
    const allGraded = submission.responses.every(
        r => r.marks_awarded !== undefined && r.marks_awarded !== null
    );
    
    submission.is_fully_graded = allGraded;

    await submission.save();

    // Log the activity
    await logActivity(req.user._id, "GRADE_SUBMISSION", `Graded submission ID: ${submission_id}`, submission._id, "Submission", req);

    res.status(200).json({ 
        message: "Marks updated successfully", 
        total_score: submission.total_score,
        is_fully_graded: submission.is_fully_graded 
    });

  } catch (error) {
    console.error("Grading Error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const revokeSuspension = async (req, res) => {
  try {
    const { submissionId } = req.params;

    const submission = await Submission.findById(submissionId);
    if (!submission) return res.status(404).json({ message: "Submission not found" });

    // Optional: Only allow if it was terminated? 
    // For now, we allow resetting any submission.
    
    await submission.deleteOne();

    await logActivity(
      req.user._id, 
      "REVOKE_SUSPENSION", 
      `Unlocked assessment for student`, 
      submissionId, 
      "Submission", 
      req
    );

    res.status(200).json({ message: "Submission removed. Student can now retake the test." });
  } catch (error) {
    console.error("Unlock Error:", error);
    res.status(500).json({ error: error.message });
  }
};