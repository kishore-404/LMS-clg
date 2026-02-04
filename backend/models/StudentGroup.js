import mongoose from "mongoose";

const studentGroupSchema = new mongoose.Schema(
  {
    group_name: {
      type: String,
      required: true,
      trim: true,
    },
    // The Course this group belongs to (e.g., BCA-A)
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    // The Teacher who created it
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // The students in this group
    members: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    }],
  },
  { timestamps: true }
);

// Optional: Prevent duplicate group names in the same course
studentGroupSchema.index({ course: 1, group_name: 1 }, { unique: true });

const StudentGroup = mongoose.models.StudentGroup || mongoose.model("StudentGroup", studentGroupSchema);
export default StudentGroup;