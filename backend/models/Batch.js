import mongoose from "mongoose";

const batchSchema = new mongoose.Schema(
  {
    batch_year: {
      type: String, // e.g., "2024-2025"
      required: [true, "Batch year is required"],
      unique: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["Active", "Upcoming", "Completed"],
      default: "Active",
    },
  },
  { timestamps: true }
);

// Virtual for getting total students/courses (populated in controller)
const Batch = mongoose.models.Batch || mongoose.model("Batch", batchSchema);
export default Batch;