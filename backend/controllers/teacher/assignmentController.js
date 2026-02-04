import mongoose from "mongoose";
import Assignment from "../../models/Assignment.js";
import AcademicMapping from "../../models/AcademicMapping.js";
import Submission from "../../models/Submission.js";
import Course from "../../models/Course.js";
import User from "../../models/User.js";
import StudentGroup from "../../models/StudentGroup.js"; 

/* ===========================
   CREATE ASSIGNMENT
   =========================== */

// @desc    Create Assignment (Handles Whole Class, Individual, AND Groups)
// @route   POST /api/teacher/assignments
export const createAssignment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { 
      title, description, subject_id, course_id, 
      due_date, total_marks, target_type, 
      student_ids = [], group_ids = [], attachments 
    } = req.body;

    const teacherId = req.user._id;

    // 1. VALIDATION
    const isAuthorized = await AcademicMapping.exists({
      course: course_id,
      teacher: teacherId
    });

    if (!isAuthorized) {
      await session.abortTransaction();
      return res.status(403).json({ message: "You are not authorized to create assignments for this subject." });
    }

    // 2. RESOLVE STUDENTS
    let finalStudentList = [];
    let finalGroupList = [];

    // CASE A: INDIVIDUAL STUDENTS
    if (target_type === 'SELECTED_STUDENTS') {
      finalStudentList = [...student_ids];
    } 
    
    // CASE B: GROUPS (✅ NEW LOGIC)
    else if (target_type === 'GROUP') {
      finalGroupList = [...group_ids]; // Store the group IDs

      // Fetch students from these groups to populate 'assigned_students' 
      // (We do this so students can still query "find assignments where I am in assigned_students")
      if (group_ids.length > 0) {
        const groups = await StudentGroup.find({ _id: { $in: group_ids } });
        groups.forEach(group => {
          const memberIds = group.members.map(m => m.toString());
          finalStudentList = [...finalStudentList, ...memberIds];
        });
      }
    }

    // Deduplicate students
    finalStudentList = [...new Set(finalStudentList)];

    // 3. CREATE
    const newAssignment = new Assignment({
      title, description, subject: subject_id, course: course_id,
      teacher: teacherId, due_date, total_marks, attachments, target_type,
      
      // Save Groups if type is GROUP
      assigned_groups: target_type === 'GROUP' ? finalGroupList : [],
      
      // Save Students (If Individual OR Group, we flatten the list here)
      assigned_students: (target_type === 'SELECTED_STUDENTS' || target_type === 'GROUP') ? finalStudentList : []
    });

    await newAssignment.save({ session });
    await session.commitTransaction();

    res.status(201).json(newAssignment);

  } catch (error) {
    await session.abortTransaction();
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  } finally {
    session.endSession();
  }
};

/* ===========================
   READ ASSIGNMENTS
   =========================== */

// @desc    Get All Assignments
export const getTeacherAssignments = async (req, res) => {
  try {
    const teacherId = req.user._id;
    
    // 1. Fetch Assignments
    const assignments = await Assignment.find({ teacher: teacherId })
      .populate('course', 'course_name')
      .populate('subject', 'title subject_code')
      .sort({ createdAt: -1 });

    // 2. Attach Stats (Total Students vs Graded)
    const enhancedAssignments = await Promise.all(assignments.map(async (assignment) => {
        
        // A. Calculate Total Students Assigned
        let totalStudents = 0;
        if (assignment.target_type === 'ENTIRE_COURSE') {
            totalStudents = await User.countDocuments({ 
                course: assignment.course._id, 
                role: 'student' 
            });
        } else {
            // For Groups or Individual, we use the saved array length
            totalStudents = assignment.assigned_students ? assignment.assigned_students.length : 0;
        }

        // B. Calculate How Many are Graded
        const gradedCount = await Submission.countDocuments({ 
            assignment: assignment._id, 
            status: 'GRADED' 
        });

        // C. Calculate How Many Submitted (Optional, good for UI)
        const submittedCount = await Submission.countDocuments({
            assignment: assignment._id
        });

        return {
            ...assignment.toObject(),
            stats: {
                total: totalStudents,
                graded: gradedCount,
                submitted: submittedCount
            }
        };
    }));

    res.json(enhancedAssignments);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Get Single Assignment Details
export const getAssignmentById = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('course', 'course_name')
      .populate('subject', 'title subject_code')
      .populate('assigned_students', 'name user_id profile_image')
      // ✅ Populate the groups so the frontend can display "Assigned to: Group A, Group B"
      .populate('assigned_groups', 'group_name members'); 

    if (!assignment) return res.status(404).json({ message: "Assignment not found" });

    if (assignment.teacher.toString() !== req.user.id) {
       return res.status(403).json({ message: "Not authorized" });
    }

    res.json(assignment);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   UPDATE & DELETE
   =========================== */

// @desc    Update Assignment
export const updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { target_type, group_ids, student_ids, ...otherUpdates } = req.body;
    
    const assignment = await Assignment.findById(id);
    if (!assignment) return res.status(404).json({ message: "Not found" });
    if (assignment.teacher.toString() !== req.user.id) return res.status(403).json({ message: "Unauthorized" });

    let updatedFields = { ...otherUpdates, target_type };

    // RE-CALCULATE LOGIC
    if (target_type === 'SELECTED_STUDENTS') {
      updatedFields.assigned_groups = []; // Clear groups
      updatedFields.assigned_students = student_ids ? [...new Set(student_ids)] : assignment.assigned_students;
    } 
    else if (target_type === 'GROUP') {
      // Logic for switching to or updating Groups
      let finalStudentList = [];
      let finalGroupList = group_ids ? [...group_ids] : assignment.assigned_groups;

      if (finalGroupList.length > 0) {
        const groups = await StudentGroup.find({ _id: { $in: finalGroupList } });
        groups.forEach(g => {
          finalStudentList = [...finalStudentList, ...g.members.map(m => m.toString())];
        });
      }
      
      updatedFields.assigned_groups = finalGroupList;
      updatedFields.assigned_students = [...new Set(finalStudentList)];
    } 
    else if (target_type === 'ENTIRE_COURSE') {
      updatedFields.assigned_students = [];
      updatedFields.assigned_groups = [];
    }

    const updatedAssignment = await Assignment.findByIdAndUpdate(
      id,
      { $set: updatedFields },
      { new: true, runValidators: true }
    );

    res.json(updatedAssignment);
  } catch (error) {
    console.error("Update Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: "Not found" });
    if (assignment.teacher.toString() !== req.user.id) return res.status(403).json({ message: "Unauthorized" });

    await assignment.deleteOne();
    res.json({ message: "Assignment deleted" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

/* ======================================================
   GROUP CONTROLLERS (Unchanged - Keeping for context)
   ====================================================== */

export const createGroup = async (req, res) => {
  try {
    const { group_name, course_id, student_ids } = req.body;
    const teacherId = req.user.id;

    const course = await Course.findById(course_id);
    if (!course) return res.status(404).json({ message: "Course not found" });

    const validStudents = await User.countDocuments({
      _id: { $in: student_ids },
      course: course_id,
      role: 'student'
    });

    if (validStudents !== student_ids.length) {
      return res.status(400).json({ message: "One or more students do not belong to this course." });
    }

    const newGroup = new StudentGroup({
      group_name,
      course: course_id,
      teacher: teacherId,
      members: student_ids
    });

    const savedGroup = await newGroup.save();
    
    const populatedGroup = await StudentGroup.findById(savedGroup._id)
      .populate('members', 'name user_id profile_image');

    res.status(201).json(populatedGroup);

  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: "A group with this name already exists in this course." });
    }
    console.error("Create Group Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getGroupsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const groups = await StudentGroup.find({ course: courseId })
      .populate('members', 'name user_id profile_image') 
      .sort({ createdAt: -1 });
    res.json(groups);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateGroup = async (req, res) => {
  try {
    const { group_name, student_ids } = req.body;
    const groupId = req.params.id;

    const group = await StudentGroup.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found" });

    if (group_name) group.group_name = group_name;

    if (student_ids) {
      const validStudents = await User.countDocuments({
        _id: { $in: student_ids },
        course: group.course, 
        role: 'student'
      });

      if (validStudents !== student_ids.length) {
        return res.status(400).json({ message: "One or more selected students do not belong to this course." });
      }
      group.members = student_ids;
    }

    const updatedGroup = await group.save();
    await updatedGroup.populate('members', 'name user_id profile_image');

    res.json(updatedGroup);

  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: "A group with this name already exists." });
    console.error("Update Group Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getGroupById = async (req, res) => {
  try {
    const group = await StudentGroup.findById(req.params.id)
      .populate('members', 'name user_id profile_image email phone'); 
    if (!group) return res.status(404).json({ message: "Group not found" });
    res.json(group);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

export const deleteGroup = async (req, res) => {
  try {
    const groupId = req.params.id;
    await StudentGroup.findByIdAndDelete(groupId);
    res.json({ message: "Group deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};