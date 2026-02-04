import AcademicMapping from "../../models/AcademicMapping.js";
import Course from "../../models/Course.js";
import Subject from "../../models/Subject.js";
import User from "../../models/User.js";
import mongoose from "mongoose";
import { logActivity } from "../../controllers/admin/activityLogController.js";

// @desc    Get all academic mappings (with populated details)
// @route   GET /api/academic-mappings
export const getMappings = async (req, res) => {
  try {
    const mappings = await AcademicMapping.find()
      .populate("course", "course_name course_code") // Get course details
      .populate("subject", "title subject_code")     // Get Subject Title & Code (Matches your model)
      .populate("teacher", "name email role");       // Get Teacher details

    res.status(200).json(mappings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper to check if a string is a valid MongoDB ObjectId
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// @desc    Create a new mapping (Assign Teacher -> Subject -> Course)
// @route   POST /api/academic-mappings
export const createMapping = async (req, res) => {
  const { course_id, subject_id, teacher_id } = req.body;

  try {
    // 1. Basic Validation
    if (!course_id || !subject_id || !teacher_id) {
      return res.status(400).json({ message: "All fields are required." });
    }

    // --- RESOLVE TEACHER ---
    let teacherObj;
    if (isValidObjectId(teacher_id)) {
      teacherObj = await User.findById(teacher_id);
    } else {
      teacherObj = await User.findOne({ user_id: teacher_id });
    }

    if (!teacherObj) {
      return res.status(404).json({ message: `Teacher not found (ID: ${teacher_id})` });
    }

    // --- RESOLVE SUBJECT ---
    let subjectObj;
    if (isValidObjectId(subject_id)) {
      subjectObj = await Subject.findById(subject_id);
    } else {
      subjectObj = await Subject.findOne({ subject_id: subject_id }) || await Subject.findById(subject_id).catch(()=>null);
    }

    if (!subjectObj) {
      return res.status(404).json({ message: "Subject not found" });
    }

    // --- RESOLVE COURSE ---
    const courseObj = await Course.findById(course_id);
    if (!courseObj) {
      return res.status(404).json({ message: "Course not found" });
    }

    // 2. Check for existing mapping to avoid duplicates
    const existingMapping = await AcademicMapping.findOne({
      course: courseObj._id,
      subject: subjectObj._id,
    });

    if (existingMapping) {
      return res.status(409).json({ message: "This subject is already assigned to a teacher for this course." });
    }

    // 3. Create Mapping
    const newMapping = new AcademicMapping({
      course: courseObj._id,
      subject: subjectObj._id,
      teacher: teacherObj._id, 
    });

    const savedMapping = await newMapping.save();
    
    // 4. Populate result
    const populatedMapping = await savedMapping.populate([
      { path: "course", select: "course_name" },
      { path: "subject", select: "title subject_code" },
      { path: "teacher", select: "name user_id" }
    ]);

    // ✅ LOG ACTIVITY: MAPPING CREATED
    await logActivity(
      req.user.id,
      "CREATE_MAPPING",
      `Assigned ${populatedMapping.teacher.name} to ${populatedMapping.subject.title} for ${populatedMapping.course.course_name}`,
      savedMapping._id,
      "AcademicMapping",
      req
    );

    res.status(201).json(populatedMapping);

  } catch (error) {
    console.error("Mapping Error:", error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update an existing mapping
// @route   PUT /api/academic-mappings/:id
export const updateMapping = async (req, res) => {
  const { id } = req.params;
  const { course_id, subject_id, teacher_id } = req.body;

  try {
    // 1. Basic Validation
    if (!course_id || !subject_id || !teacher_id) {
      return res.status(400).json({ message: "All fields are required." });
    }

    // 2. Check if the mapping exists
    const mapping = await AcademicMapping.findById(id);
    if (!mapping) {
      return res.status(404).json({ message: "Mapping not found" });
    }

    // 3. Duplicate Check
    const duplicate = await AcademicMapping.findOne({
      course: course_id,
      subject: subject_id,
      _id: { $ne: id } 
    });

    if (duplicate) {
      return res.status(409).json({ message: "This subject is already assigned to a teacher in this course." });
    }

    // 4. Update the Mapping
    const updatedMapping = await AcademicMapping.findByIdAndUpdate(
      id,
      { 
        course: course_id, 
        subject: subject_id, 
        teacher: teacher_id 
      },
      { new: true } 
    ).populate([
      { path: "course", select: "course_name" },
      { path: "subject", select: "title" },
      { path: "teacher", select: "name" }
    ]);

    // ✅ LOG ACTIVITY: MAPPING UPDATED
    await logActivity(
      req.user.id,
      "UPDATE_MAPPING",
      `Updated assignment: ${updatedMapping.teacher.name} now teaches ${updatedMapping.subject.title} for ${updatedMapping.course.course_name}`,
      updatedMapping._id,
      "AcademicMapping",
      req
    );

    res.status(200).json(updatedMapping);

  } catch (error) {
    console.error("Update Error:", error);
    res.status(500).json({ message: "Server Error: Unable to update mapping." });
  }
};

// @desc    Delete a mapping
// @route   DELETE /api/academic-mappings/:id
export const deleteMapping = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find first to populate details for the log
    const mapping = await AcademicMapping.findById(id)
      .populate("course", "course_name")
      .populate("subject", "title")
      .populate("teacher", "name");

    if (!mapping) {
      return res.status(404).json({ message: "Mapping not found" });
    }

    const logDescription = `Removed assignment: ${mapping.teacher?.name || 'Unknown'} for ${mapping.subject?.title || 'Unknown'} in ${mapping.course?.course_name || 'Unknown'}`;
    const mappingId = mapping._id;

    await mapping.deleteOne();

    // ✅ LOG ACTIVITY: MAPPING DELETED
    await logActivity(
      req.user.id,
      "DELETE_MAPPING",
      logDescription,
      mappingId,
      "AcademicMapping",
      req
    );

    res.status(200).json({ message: "Mapping removed successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};