import Subject from "../../models/Subject.js";
import { logActivity } from "../../controllers/admin/activityLogController.js"; 

// @desc    Get all subjects
// @route   GET /api/admin/subjects
export const getAllSubjects = async (req, res) => {
  try {
    const subjects = await Subject.find().sort({ subject_id: -1 }); // Newest first
    res.json(subjects);
  } catch (error) {
    console.error("Get Subjects Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Create a new subject
// @route   POST /api/admin/subjects
export const createSubject = async (req, res) => {
  const { title, description, credit_hours, subject_code, subject_type } = req.body;

  try {
    // Check if subject_code exists (only if provided)
    if (subject_code) {
      const existingCode = await Subject.findOne({ subject_code });
      if (existingCode) {
        return res.status(400).json({ message: `Subject code '${subject_code}' already exists` });
      }
    }

    const newSubject = new Subject({
      title,
      description,
      credit_hours,
      subject_code,
      subject_type
    });

    await newSubject.save();

    // ✅ LOG ACTIVITY: SUBJECT CREATED
    await logActivity(
      req.user.id,
      "CREATE_SUBJECT",
      `Created subject: ${newSubject.title} (${newSubject.subject_code || 'No Code'})`,
      newSubject._id,
      "Subject",
      req
    );

    res.status(201).json({
      message: "Subject created successfully",
      subject: newSubject
    });
  } catch (error) {
    console.error("Create Subject Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Update a subject
// @route   PUT /api/admin/subjects/:id (Expects subject_id)
export const updateSubject = async (req, res) => {
  const { id } = req.params; // Using subject_id (INT)
  const { title, description, credit_hours, subject_code, subject_type } = req.body;

  try {
    const subject = await Subject.findOne({ subject_id: id });

    if (!subject) {
      return res.status(404).json({ message: "Subject not found" });
    }

    // Check duplicate code if updating
    if (subject_code && subject_code !== subject.subject_code) {
      const existingCode = await Subject.findOne({ subject_code });
      if (existingCode) {
        return res.status(400).json({ message: `Subject code '${subject_code}' already exists` });
      }
    }

    subject.title = title || subject.title;
    subject.description = description !== undefined ? description : subject.description;
    subject.credit_hours = credit_hours !== undefined ? credit_hours : subject.credit_hours;
    subject.subject_code = subject_code !== undefined ? subject_code : subject.subject_code;
    subject.subject_type = subject_type || subject.subject_type;

    await subject.save();

    // ✅ LOG ACTIVITY: SUBJECT UPDATED
    await logActivity(
      req.user.id,
      "UPDATE_SUBJECT",
      `Updated subject: ${subject.title} (${subject.subject_code || 'No Code'})`,
      subject._id,
      "Subject",
      req
    );

    res.json({
      message: "Subject updated successfully",
      subject
    });
  } catch (error) {
    console.error("Update Subject Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Delete a subject
// @route   DELETE /api/admin/subjects/:id
export const deleteSubject = async (req, res) => {
  const { id } = req.params; // This is the numeric subject_id (e.g., 101)

  try {
    // 1. Find the subject first to get details for the log
    const subject = await Subject.findOne({ subject_id: id });

    if (!subject) {
      return res.status(404).json({ message: "Subject not found" });
    }

    const subjectTitle = subject.title;
    const subjectObjId = subject._id;
    const subjectCode = subject.subject_code || 'No Code';

    // 2. Delete the subject
    await subject.deleteOne();

    // ✅ LOG ACTIVITY: SUBJECT DELETED
    await logActivity(
      req.user.id,
      "DELETE_SUBJECT",
      `Deleted subject: ${subjectTitle} (${subjectCode})`,
      subjectObjId,
      "Subject",
      req
    );

    res.json({ message: "Subject deleted successfully" });
  } catch (error) {
    console.error("Delete Subject Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};