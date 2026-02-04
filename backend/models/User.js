import mongoose from "mongoose";
import Counter from "./Counter.js"; // Ensure you have this model created

const userSchema = new mongoose.Schema(
  {
    // Auto-incrementing internal ID (1, 2, 3...)
    numeric_id: {
      type: Number,
      unique: true,
      index: true,
    },
    // Custom ID (e.g., 23-UCS-001)
    user_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password_hash: {
      type: String,
      // Password required only if NOT using Google Auth
      required: function () {
        return !this.googleId;
      },
    },
    phone_number: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: ["admin", "teacher", "student"],
      default: "student",
      required: true,
    },
    profile_image: {
      type: String,
      default: null,
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },
    date_joined: {
      type: Date,
      default: Date.now,
    },
    date_of_birth: {
      type: Date,
      default: null,
    },
    
    // --- RELATIONSHIPS ---
    // Link to the Academic Batch (e.g., 2025-2026)
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      default: null,
    },
    // Link to the specific Class/Course (e.g., BCA-A)
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      default: null,
    },
  },
  { timestamps: true }
);

// ✅ PRE-SAVE HOOK: Auto-Increment numeric_id
userSchema.pre("save", async function (next) {
  // Only increment if this is a new document and doesn't have a numeric_id yet
  if (this.isNew && !this.numeric_id) {
    try {
      const counter = await Counter.findByIdAndUpdate(
        { _id: "user_seq" },   // The ID of the counter document
        { $inc: { seq: 1 } },  // Increment sequence by 1
        { new: true, upsert: true } // Create if doesn't exist, return new value
      );

      this.numeric_id = counter.seq;
    } catch (error) {
      return next(error);
    }
  }
  // No 'next()' needed if purely async/await in Mongoose 6+, 
  // but keeping 'next' for error handling is safe practice.
});

// Prevent model overwrite during hot-reloading (Next.js specific)
const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;