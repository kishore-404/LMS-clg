  import mongoose from "mongoose";

  const assignmentSchema = new mongoose.Schema(
    {
      title: { type: String, required: true, trim: true },
      description: { type: String, required: true },
      
      // Links
      subject: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Subject", 
        required: true 
      },
      course: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Course", 
        required: true 
      },
      subject: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Subject",
      required: false // Set to true if you strictly enforce subjects
    },
      teacher: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "User", 
        required: true 
      },
      
      // Targeting
      target_type: {
        type: String,
        // ✅ ADDED "GROUP" to the enum
        enum: ["ENTIRE_COURSE", "SELECTED_STUDENTS", "GROUP"], 
        default: "ENTIRE_COURSE",
      },

      // ✅ ADDED: Store the Groups specifically
      assigned_groups: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "StudentGroup"
      }],

      // We still keep this! It helps specific student queries (like "Show my assignments")
      assigned_students: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      }],

      // Details
      due_date: { type: Date, required: true },
      total_marks: { type: Number, default: 100 },
      attachments: [{ type: String }],
      status: {
        type: String,
        enum: ["DRAFT", "PUBLISHED", "ARCHIVED"],
        default: "PUBLISHED",
      },
    },
    { timestamps: true }
  );

  const Assignment = mongoose.models.Assignment || mongoose.model("Assignment", assignmentSchema);
  export default Assignment;