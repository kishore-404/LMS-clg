import Assessment from '../../models/Assessment.js';
import Submission from '../../models/TestSubmission.js';
import User from '../../models/User.js'; // ✅ Use User model directly
import { logActivity } from "../../controllers/admin/activityLogController.js";

// --- 1. GET ALL ASSESSMENTS FOR LOGGED-IN STUDENT ---
export const getStudentAssessments = async (req, res) => {
  try {
    const studentId = req.user._id;

    // 1. Check Student Course
    const student = await User.findById(studentId).select('course');
    if (!student || !student.course) {
      return res.status(400).json({ message: "You are not enrolled in any course." });
    }

    // 2. Get Assessments for the course (Using .lean() is important for modifying the result)
    const assessments = await Assessment.find({ course: student.course })
      .populate('course', 'name')
      .select('title description duration_minutes total_marks questions.length createdAt course')
      .sort({ createdAt: -1 })
      .lean(); // .lean() converts Mongoose Documents to plain JS objects so we can add properties

    // 3. Get Submissions for this student matching these assessments
    const assessmentIds = assessments.map(a => a._id);
    const submissions = await Submission.find({
      student: studentId,
      assessment: { $in: assessmentIds }
    }).select('assessment total_score status is_fully_graded');

    // 4. Merge Submission Data into Assessments
    const data = assessments.map(assessment => {
      // Find if there is a submission for this assessment
      const sub = submissions.find(s => s.assessment.toString() === assessment._id.toString());
      
      return {
        ...assessment,
        submission: sub ? {
          status: sub.status,
          obtained_marks: sub.total_score, // This is the auto-graded score
          is_fully_graded: sub.is_fully_graded
        } : null
      };
    });

    res.status(200).json(data);
  } catch (error) {
    console.error("Fetch Assessments Error:", error);
    res.status(500).json({ error: error.message });
  }
};

// --- 2. START TEST (Get Questions WITHOUT Answers) ---
export const getAssessmentForAttempt = async (req, res) => {
    // ... (Your existing code)
    try {
        const assessment = await Assessment.findById(req.params.id);
        if (!assessment) return res.status(404).json({ message: "Assessment not found" });
    
        const sanitizedAssessment = assessment.toObject();
        sanitizedAssessment.questions = sanitizedAssessment.questions.map(q => {
          const { correct_answer, ...safeQuestion } = q;
          return safeQuestion;
        });
    
        await logActivity(req.user._id, "START_ASSESSMENT", `Started assessment: ${assessment.title}`, assessment._id, "Assessment", req);
        res.status(200).json(sanitizedAssessment);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
};

// --- 3. SUBMIT TEST ---
export const submitAssessment = async (req, res) => {
    // ... (Your existing code)
    try {
        const { assessment_id, responses, is_terminated } = req.body;
        const student_id = req.user._id; 
    
        const assessment = await Assessment.findById(assessment_id);
        if (!assessment) return res.status(404).json({ message: "Assessment not found" });
    
        const existingSub = await Submission.findOne({ assessment: assessment_id, student: student_id });
        if (existingSub) return res.status(400).json({ message: "You have already submitted this assessment." });
    
        let totalScore = 0;
        let hasDescriptiveQuestions = false; 
    
        const gradedResponses = responses.map(response => {
          const question = assessment.questions.find(q => q._id.toString() === response.question_id);
          let marks_awarded = 0;
          let is_correct = false;
    
          if (question) {
            if (question.question_type === 'DESCRIPTIVE') {
              hasDescriptiveQuestions = true;
              // Descriptive gets 0 marks initially
            } else {
              const studentAns = response.student_answer ? response.student_answer.trim().toLowerCase() : "";
              const correctAns = question.correct_answer ? question.correct_answer.trim().toLowerCase() : "";
              const answerToCheck = response.selected_option ? response.selected_option.trim().toLowerCase() : studentAns;
    
              if (answerToCheck === correctAns) {
                marks_awarded = question.marks;
                is_correct = true;
                totalScore += marks_awarded;
              }
            }
          }
          return {
            question_id: response.question_id,
            student_answer: response.student_answer,
            selected_option: response.selected_option,
            is_correct,
            marks_awarded
          };
        });
    
        const newSubmission = new Submission({
          assessment: assessment_id,
          student: student_id,
          responses: gradedResponses,
          total_score: totalScore,
          status: is_terminated ? 'TERMINATED' : 'SUBMITTED',
          is_fully_graded: !hasDescriptiveQuestions, 
          submittedAt: new Date()
        });
    
        await newSubmission.save();
        
        await logActivity(req.user._id, "SUBMIT_ASSESSMENT", `Submitted assessment: ${assessment.title}`, newSubmission._id, "Submission", req);
    
        res.status(201).json({ 
          message: "Submitted Successfully", 
          result: { total_score: totalScore }
        });
    
      } catch (error) {
        console.error("Submission Error:", error);
        res.status(500).json({ error: error.message });
      }
};

// --- 4. GET STUDENT RESULT ---
export const getStudentResult = async (req, res) => {
    // ... (Your existing code)
    try {
        const { assessmentId } = req.params;
        const student_id = req.user._id;

        const submission = await Submission.findOne({ assessment: assessmentId, student: student_id })
          .populate('assessment', 'title total_marks');
        
        if(!submission) return res.status(404).json({ message: "No submission found" });

        res.status(200).json(submission);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};