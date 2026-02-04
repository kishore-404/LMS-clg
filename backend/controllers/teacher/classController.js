import Batch from "../../models/Batch.js";
import Course from "../../models/Course.js";

// @desc    Get all active batches for dropdowns
// @route   GET /api/teacher/batches
// @access  Private (Teacher)
export const getTeacherBatches = async (req, res) => {
  try {
    // Fetch only active batches, sorted by newest
    // Adjust 'status' filter if you don't use it, or remove the filter object {}
    const batches = await Batch.find().sort({ createdAt: -1 });
    res.status(200).json(batches);
  } catch (error) {
    console.error("Error fetching batches:", error);
    res.status(500).json({ message: "Failed to fetch batches" });
  }
};

// @desc    Get courses by batch ID
// @route   GET /api/teacher/courses/:batchId
// @access  Private (Teacher)
export const getCoursesByBatchForTeacher = async (req, res) => {
  try {
    const { batchId } = req.params;
    
    // Find courses belonging to this batch
    const courses = await Course.find({ batch: batchId })
      .select('course_name course_code') // Only select needed fields
      .sort({ course_name: 1 });

    res.status(200).json(courses);
  } catch (error) {
    console.error("Error fetching courses:", error);
    res.status(500).json({ message: "Failed to fetch courses" });
  }
};