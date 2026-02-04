import mongoose from "mongoose";
import Counter from "./Counter.js"; // Ensure this path matches your existing Counter model

const subjectSchema = new mongoose.Schema(
  {
    /* 1. subject_id (INT, PRIMARY KEY) 
      We use a pre-save hook to auto-increment this.
    */
    subject_id: {
      type: Number,
      unique: true,
      index: true,
    },

    /* 2. title (VARCHAR 100, NOT NULL) */
    title: {
      type: String,
      required: [true, "Subject title is required"],
      trim: true,
      maxlength: 100,
    },

    /* 3. description (TEXT, NULL) */
    description: {
      type: String,
      default: null,
    },

    /* 4. credit_hours (INT, NULL) */
    credit_hours: {
      type: Number,
      default: null,
      min: 0,
    },

    /* 5. subject_code (VARCHAR 20, UNIQUE, NULL) 
      'sparse: true' allows multiple documents to have null, 
      but if a value exists, it must be unique.
    */
    subject_code: {
      type: String,
      unique: true,
      sparse: true, 
      trim: true,
      uppercase: true, // Forces CS101 format
      maxlength: 20,
      default: null
    },

    /* 6. Subject type (VARCHAR, NOT NULL) - e.g., AR, ME, MC */
    subject_type: {
      type: String,
      required: [true, "Subject type is required"],
      trim: true,
      uppercase: true,
    },
  },
  { timestamps: true }
);

// --- Pre-save Hook to Auto-Increment subject_id ---
subjectSchema.pre("save", async function () {
  if (this.isNew && this.subject_id == null) {
    const counter = await Counter.findByIdAndUpdate(
      { _id: "subject_seq" },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );

    this.subject_id = counter.seq;
  }
});


const Subject = mongoose.models.Subject || mongoose.model("Subject", subjectSchema);
export default Subject;