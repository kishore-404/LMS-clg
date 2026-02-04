import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Event title is required"],
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
    },
    event_type: {
      type: String,
      enum: ["workshop", "seminar", "webinar", "other"],
      default: "workshop",
    },
    start_date: {
      type: Date,
      required: [true, "Start date is required"],
    },
    end_date: {
      type: Date,
      required: [true, "End date is required"],
    },
    max_participants: {
      type: Number,
      default: 0, // 0 implies unlimited
    },
    status: {
      type: String,
      enum: ["draft", "published", "completed", "cancelled"],
      default: "draft",
    },
    registration_link: {
      type: String,
      trim: true,
    },
    // New Fields for Targeting
    target_batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: false, // Optional: if null, maybe open to everyone?
    },
    target_courses: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
    }],
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", 
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Event", eventSchema);