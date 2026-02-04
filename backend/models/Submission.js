import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema({
  assignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Assignment",
    required: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  // If the assignment allows file uploads or text links
  attachments: [{
    file_name: String,
    file_url: String, // URL from S3/Cloudinary/Local
    file_type: String
  }],
  description: {
    type: String, // Optional text comment by student
    default: ""
  },
  submitted_at: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ["SUBMITTED", "LATE", "GRADED", "RESUBMITTED"],
    default: "SUBMITTED"
  },
  // Teacher Grading Fields
  grade: {
    type: Number,
    default: null
  },
  feedback: {
    type: String,
    default: ""
  }
}, { timestamps: true });

// Prevent duplicate submissions for the same assignment
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

const Submission = mongoose.model("Submission", submissionSchema);
export default Submission;