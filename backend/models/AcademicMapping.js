import mongoose from "mongoose";

const academicMappingSchema = new mongoose.Schema(
  {
    // The Class/Course (e.g., "B.Sc CS - A")
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    // The Subject (Links to your existing Subject model)
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject", 
      required: true,
    },
    // The Teacher (Links to your existing User model)
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", 
      required: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate mappings: A specific subject in a specific course should not have multiple teachers
academicMappingSchema.index({ course: 1, subject: 1 }, { unique: true });

const AcademicMapping = mongoose.models.AcademicMapping || mongoose.model("AcademicMapping", academicMappingSchema);
export default AcademicMapping;