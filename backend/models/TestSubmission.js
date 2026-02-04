// models/Submission.js
import mongoose from 'mongoose';

const SubmissionSchema = new mongoose.Schema({
  assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  
  responses: [{
    question_id: { type: String },
    student_answer: { type: String },
    selected_option: { type: String },
    is_correct: { type: Boolean, default: false },
    marks_awarded: { type: Number, default: 0 }
  }],

  auto_evaluated_marks: { type: Number, default: 0 }, 
  manual_marks: { type: Number, default: 0 },       
  total_score: { type: Number, default: 0 },
  
  status: { 
    type: String, 
    enum: ['IN_PROGRESS', 'SUBMITTED', 'TERMINATED'], 
    default: 'IN_PROGRESS' 
  },
  violation_count: { type: Number, default: 0 },
  is_fully_graded: { type: Boolean, default: false }, 
  submittedAt: { type: Date, default: Date.now }
});

// CHANGE THIS LINE
export default mongoose.models.TestSubmission || mongoose.model('TestSubmission', SubmissionSchema);