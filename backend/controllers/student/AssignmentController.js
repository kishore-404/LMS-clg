import mongoose from "mongoose";
import Assignment from "../../models/Assignment.js";
import Submission from "../../models/Submission.js";
import User from "../../models/User.js";

/* ===========================
   GET ASSIGNMENTS
   =========================== */

// @desc    Get all assignments for the logged-in student
// @route   GET /api/student/assignments
export const getStudentAssignments = async (req, res) => {
  try {
    const studentId = req.user._id;

    // 1. Get Student's Course
    const student = await User.findById(studentId).select('course');
    if (!student) return res.status(404).json({ message: "Student profile not found" });

    // 2. Fetch Assignments
    // We populate 'assigned_groups' to see if this student is part of any group involved
    const assignments = await Assignment.find({
      $or: [
        { assigned_students: studentId },
        { target_type: 'ENTIRE_COURSE', course: student.course }
      ]
    })
    .populate('subject', 'title subject_code')
    .populate('teacher', 'name')
    .populate({
      path: 'assigned_groups',
      populate: { path: 'members', select: 'name profile_image user_id' } // Fetch group mates
    })
    .sort({ due_date: 1 })
    .lean();

    // 3. Fetch Submissions
    const assignmentIds = assignments.map(a => a._id);
    const submissions = await Submission.find({
      student: studentId,
      assignment: { $in: assignmentIds }
    });

    // 4. MERGE DATA & RESOLVE GROUP INFO
    const enhancedAssignments = assignments.map(assignment => {
      const mySubmission = submissions.find(s => s.assignment.toString() === assignment._id.toString());
      const isOverdue = new Date() > new Date(assignment.due_date);

      // --- NEW GROUP LOGIC ---
      let myGroupData = null;
      if (assignment.target_type === 'GROUP' && assignment.assigned_groups) {
        // Find the specific group this student belongs to
        const group = assignment.assigned_groups.find(g => 
          g.members.some(member => member._id.toString() === studentId.toString())
        );
        
        if (group) {
          myGroupData = {
            _id: group._id,
            group_name: group.group_name,
            members: group.members // Send group mates to frontend
          };
        }
      }
      // -----------------------

      return {
        ...assignment,
        submission_status: mySubmission ? mySubmission.status : (isOverdue ? 'MISSING' : 'PENDING'),
        is_late: !mySubmission && isOverdue,
        grade: mySubmission ? mySubmission.grade : null,
        feedback: mySubmission ? mySubmission.feedback : null,
        
        // Include Group Data in response
        group_data: myGroupData,

        submitted_at: mySubmission ? mySubmission.submitted_at : null,
        submission_data: mySubmission ? {
            _id: mySubmission._id,
            attachments: mySubmission.attachments, 
            description: mySubmission.description,
            submitted_at: mySubmission.submitted_at
        } : null
      };
    });

    res.json(enhancedAssignments);

  } catch (error) {
    console.error("Get Student Assignments Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Get Single Assignment with Student's Submission Data
// @route   GET /api/student/assignments/:id
export const getAssignmentDetail = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { id } = req.params;

    const assignment = await Assignment.findById(id)
      .populate('subject', 'title subject_code')
      .populate('teacher', 'name profile_image')
      .populate({
        path: 'assigned_groups',
        populate: { path: 'members', select: 'name profile_image user_id' }
      })
      .lean();

    if (!assignment) return res.status(404).json({ message: "Assignment not found" });

    // Check existing submission
    const submission = await Submission.findOne({ 
      assignment: id, 
      student: studentId 
    });

    // --- NEW GROUP LOGIC ---
    let myGroupData = null;
    if (assignment.target_type === 'GROUP' && assignment.assigned_groups) {
      const group = assignment.assigned_groups.find(g => 
        g.members.some(member => member._id.toString() === studentId.toString())
      );
      if (group) {
        myGroupData = {
          _id: group._id,
          group_name: group.group_name,
          members: group.members
        };
      }
    }

    res.json({
      assignment: {
        ...assignment,
        group_data: myGroupData // Send group info
      },
      submission 
    });

  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   SUBMIT ASSIGNMENT
   =========================== */

// @desc    Submit or Resubmit an Assignment
// @route   POST /api/student/assignments/submit
export const submitAssignment = async (req, res) => {
  try {
    const { assignment_id, attachments, description } = req.body;
    const studentId = req.user._id;

    const assignment = await Assignment.findById(assignment_id);
    if (!assignment) return res.status(404).json({ message: "Assignment not found" });

    const existingSubmission = await Submission.findOne({ 
      assignment: assignment_id, 
      student: studentId 
    });

    if (existingSubmission && existingSubmission.status === 'GRADED') {
      return res.status(400).json({ 
        message: "You cannot resubmit an assignment that has already been graded." 
      });
    }

    const isLate = new Date() > new Date(assignment.due_date);
    const status = isLate ? "LATE" : (existingSubmission ? "RESUBMITTED" : "SUBMITTED");

    const submission = await Submission.findOneAndUpdate(
      { assignment: assignment_id, student: studentId },
      {
        $set: {
          attachments: attachments,
          description: description,
          status: status,
          submitted_at: new Date()
        }
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    res.json(submission);

  } catch (error) {
    console.error("Submission Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Unsubmit
// @route   DELETE /api/student/assignments/submit/:assignmentId
export const unsubmitAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const studentId = req.user._id;

    const submission = await Submission.findOne({ assignment: assignmentId, student: studentId });
    
    if (submission && submission.grade) {
        return res.status(400).json({ message: "Cannot unsubmit work that has already been graded." });
    }

    await Submission.findOneAndDelete({ assignment: assignmentId, student: studentId });
    res.json({ message: "Work unsubmitted successfully." });

  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};