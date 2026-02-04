import Subject from "../../models/Subject.js";

// @desc    Get all subjects created by admin (Teacher View)
// @route   GET /api/teacher/subjects
export const getAllSubjectsForTeacher = async (req, res) => {
  try {
    // Fetch all subjects
    // sorted by subject_id descending (Newest first), same as admin view
    const subjects = await Subject.find().sort({ subject_id: -1 });

    // Optional: If you only want to send specific fields to the teacher, use .select()
    // const subjects = await Subject.find().select('title subject_code credit_hours description');

    res.json(subjects);
  } catch (error) {
    console.error("Teacher Get Subjects Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};