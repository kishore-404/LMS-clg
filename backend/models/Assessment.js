// models/Assessment.js
import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema({
  question_text: { type: String, required: true },
  question_type: { 
    type: String, 
    enum: ['MCQ', 'FILL_IN_BLANKS', 'DESCRIPTIVE'], 
    required: true 
  },
  options: [{ type: String }], 
  correct_answer: { type: String }, 
  marks: { type: Number, required: true }
});

const AssessmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subject: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Subject",
      required: false
    },
  // Security Settings
  strict_mode: { type: Boolean, default: true }, 
  duration_minutes: { type: Number, required: true },
  
  questions: [QuestionSchema],
  assessment: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Assessment', // This must match the name in mongoose.model('Assessment', ...)
    required: true 
  },
  total_marks: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

// ... schema definition ...
export default mongoose.models.Assessment || mongoose.model('Assessment', AssessmentSchema);