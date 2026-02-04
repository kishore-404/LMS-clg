import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    course_name: {
      type: String, // e.g., "B.Sc Computer Science - A"
      required: true,
      trim: true,
    },
    course_code: {
      type: String, // e.g., "BSCCS-A"
      trim: true,
      uppercase: true,
    },
    // Relationship: A Course belongs to a Batch
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
    },
    // Relationship: A Course has a Class Teacher
    teacher_in_charge: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // Assumes you have a User model for teachers
      default: null,
    },
    description: {
      type: String,
      default: "",
    }
  },
  { timestamps: true }
);

// Prevent duplicate course names within the SAME batch
courseSchema.index({ course_name: 1, batch: 1 }, { unique: true });

const Course = mongoose.models.Course || mongoose.model("Course", courseSchema);
export default Course;