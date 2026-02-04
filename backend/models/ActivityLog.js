import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    // The Admin/Teacher who performed the action
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Short action code (e.g., "CREATE_USER", "DELETE_BATCH", "LOGIN")
    action: {
      type: String,
      required: true,
      uppercase: true, 
    },
    // Human-readable description
    description: {
      type: String,
      required: true,
    },
    // Optional: The ID of the item affected (e.g., the student ID created)
    target_id: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    // Optional: Which collection was affected (e.g., "User", "Course")
    target_model: {
      type: String,
      default: null,
    },
    // Optional: Store IP address for security auditing
    ip_address: {
      type: String,
      default: null,
    },
    // Optional: Browser/Device info
    user_agent: {
      type: String,
      default: null,
    }
  },
  { timestamps: { createdAt: true, updatedAt: false } } // We only need creation time
);

// Index for fast searching by user or action type
activityLogSchema.index({ user: 1, action: 1, createdAt: -1 });

const ActivityLog = mongoose.models.ActivityLog || mongoose.model("ActivityLog", activityLogSchema);
export default ActivityLog;