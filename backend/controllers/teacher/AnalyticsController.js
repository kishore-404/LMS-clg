import mongoose from "mongoose";
import Batch from "../../models/Batch.js";
import Course from "../../models/Course.js";
import User from "../../models/User.js";
import Submission from "../../models/Submission.js"; 
import TestSubmission from "../../models/TestSubmission.js"; 
import Assignment from "../../models/Assignment.js";
import Assessment from "../../models/Assessment.js";
// --- DROPDOWN DATA ---

// 1. Get All Batches
export const getAllBatches = async (req, res) => {
  try {
    // Fetch all active batches
    const batches = await Batch.find({ status: "Active" }).select("_id batch_year");
    res.status(200).json(batches);
  } catch (error) {
    res.status(500).json({ message: "Error fetching batches", error: error.message });
  }
};

// 2. Get Courses for a Specific Batch
export const getCoursesByBatch = async (req, res) => {
  try {
    const { batchId } = req.params;
    const courses = await Course.find({ batch: batchId }).select("_id course_name course_code");
    res.status(200).json(courses);
  } catch (error) {
    res.status(500).json({ message: "Error fetching courses", error: error.message });
  }
};

// --- ANALYTICS (CLASS AVERAGES) ---

// 3. Get Class Averages (Assignments & Tests)
export const getCourseAnalytics = async (req, res) => {
  try {
    const { courseId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: "Invalid Course ID" });
    }

    // 1. Find Total Students (Denominator)
    const students = await User.find({ course: courseId, role: "student" }).select("_id");
    const totalStudents = students.length;

    if (totalStudents === 0) {
      return res.status(200).json({
        success: true,
        data: { totalStudents: 0, averages: { assignments: 0, tests: 0, combined: 0 } }
      });
    }

    const studentIds = students.map(s => s._id);

    // 2. Calculate Assignment Percentage Sum
    // We join with the 'assignments' collection to get the max marks
    const assignmentStats = await Submission.aggregate([
      { 
        $match: { 
          student: { $in: studentIds },
          status: "GRADED", 
          grade: { $ne: null } 
        } 
      },
      // Join with Assignment to get max marks
      {
        $lookup: {
          from: "assignments", // Ensure this matches your DB collection name (usually lowercase plural)
          localField: "assignment",
          foreignField: "_id",
          as: "assignmentDetails"
        }
      },
      { $unwind: "$assignmentDetails" },
      {
        $group: {
          _id: null,
          // Formula: (Obtained / Max) * 100
          // Note: If 'total_marks' is named differently in your Assignment model, change it here.
          totalPercentageSum: { 
            $sum: { 
              $multiply: [
                { $divide: ["$grade", { $ifNull: ["$assignmentDetails.total_marks", 100] }] }, 
                100 
              ] 
            } 
          }
        }
      }
    ]);

    // 3. Calculate Test Percentage Sum
    const testStats = await TestSubmission.aggregate([
      {
        $match: {
          student: { $in: studentIds },
          status: "SUBMITTED" 
        }
      },
      // Join with Assessment to get max marks
      {
        $lookup: {
          from: "assessments", // Ensure this matches your DB collection name
          localField: "assessment",
          foreignField: "_id",
          as: "assessmentDetails"
        }
      },
      { $unwind: "$assessmentDetails" },
      {
        $group: {
          _id: null,
          // Formula: (Obtained / Max) * 100
          // Note: If 'total_marks' is named differently in your Assessment model, change it here.
          totalPercentageSum: { 
            $sum: { 
              $multiply: [
                { $divide: ["$total_score", { $ifNull: ["$assessmentDetails.total_marks", 100] }] }, 
                100 
              ] 
            } 
          }
        }
      }
    ]);

    // 4. Final Calculation
    const sumAssignmentPerc = assignmentStats.length > 0 ? assignmentStats[0].totalPercentageSum : 0;
    const sumTestPerc = testStats.length > 0 ? testStats[0].totalPercentageSum : 0;

    // Average = Sum of Percentages / Total Students
    // Example: (90% + 0% + ... 0%) / 9 = 10%
    const avgAssignment = sumAssignmentPerc / totalStudents;
    const avgTest = sumTestPerc / totalStudents;

    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        averages: {
          assignments: parseFloat(avgAssignment.toFixed(2)),
          tests: parseFloat(avgTest.toFixed(2)),
          combined: parseFloat(((avgAssignment + avgTest) / 2).toFixed(2))
        }
      }
    });

  } catch (error) {
    console.error("Analytics Error:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};
export const getDashboardOverview = async (req, res) => {
  try {
    const teacherId = req.user._id; // Assumes auth middleware populates req.user
    const now = new Date();

    // 1. Get Courses Managed by Teacher
    const courses = await Course.find({ teacher_in_charge: teacherId }).select('_id course_name');
    const courseIds = courses.map(c => c._id);

    // 2. CARD: Total Students
    // Count distinct students in these courses
    const totalStudents = await User.countDocuments({ 
      course: { $in: courseIds }, 
      role: 'student' 
    });

    // 3. CARD: Pending Grading
    // A. Assignments: Submitted but grade is null
    // First, find assignments created by this teacher
    const myAssignments = await Assignment.find({ teacher: teacherId }).select('_id');
    const myAssignmentIds = myAssignments.map(a => a._id);

    const pendingAssignments = await Submission.countDocuments({
      assignment: { $in: myAssignmentIds },
      status: "SUBMITTED",
      grade: null 
    });

    // B. Assessments (Tests): Submitted but not fully graded
    const myAssessments = await Assessment.find({ created_by: teacherId }).select('_id');
    const myAssessmentIds = myAssessments.map(a => a._id);

    const pendingTests = await TestSubmission.countDocuments({
      assessment: { $in: myAssessmentIds },
      status: "SUBMITTED",
      is_fully_graded: false
    });

    const totalPendingGrading = pendingAssignments + pendingTests;

    // 4. CARD: Pending (Active) Assignments
    // Count assignments with due dates in the future
    const activeAssignmentsCount = await Assignment.countDocuments({
      teacher: teacherId,
      due_date: { $gte: now }
    });

    // 5. CARD: Avg Performance (Global Class Average)
    // We calculate: (Total Earned Points / Total Possible Points) * 100
    
    // A. Get Total Earned (Assignments)
    const assignmentGrades = await Submission.aggregate([
      { $match: { assignment: { $in: myAssignmentIds }, status: "GRADED" } },
      { $group: { _id: null, total: { $sum: "$grade" } } }
    ]);
    const earnedAssignment = assignmentGrades.length > 0 ? assignmentGrades[0].total : 0;

    // B. Get Total Earned (Tests)
    const testGrades = await TestSubmission.aggregate([
      { $match: { assessment: { $in: myAssessmentIds }, status: "SUBMITTED" } }, // Assuming submitted ones count
      { $group: { _id: null, total: { $sum: "$total_score" } } }
    ]);
    const earnedTest = testGrades.length > 0 ? testGrades[0].total : 0;

    // C. Calculate Total Possible (Rough Approximation for performance)
    // Logic: Sum of (Max Marks * Total Submissions)
    // This gives average of *submitted* work. 
    // If you want average of *class* (including 0 for non-submission), use totalStudents instead of submission count.
    
    // Let's use the robust logic: Sum of all graded marks / count of graded items * 100 (Simplified percentage)
    // Or simpler: Average of all percentage scores.
    
    // Quick Calculation: Average of averages
    // This is faster and sufficient for a dashboard overview
    const avgStats = await Submission.aggregate([
        { $match: { assignment: { $in: myAssignmentIds }, status: "GRADED" } },
        { 
            $lookup: {
                from: "assignments",
                localField: "assignment",
                foreignField: "_id",
                as: "details"
            }
        },
        { $unwind: "$details" },
        {
            $project: {
                percent: { 
                    $multiply: [
                        { $divide: ["$grade", { $ifNull: ["$details.total_marks", 100] }] }, 
                        100
                    ] 
                }
            }
        },
        { $group: { _id: null, avg: { $avg: "$percent" } } }
    ]);
    
    const globalAvg = avgStats.length > 0 ? Math.round(avgStats[0].avg) : 0;


    // 6. UPCOMING LIST (Right Side Panel)
    const upcomingSchedule = await Assignment.find({
      teacher: teacherId,
      due_date: { $gte: now }
    })
    .sort({ due_date: 1 })
    .limit(5)
    .populate('course', 'course_name') // Populate course name for the label
    .select('title due_date course');


    res.status(200).json({
      success: true,
      data: {
        metrics: {
          totalStudents,
          pendingGrading: totalPendingGrading,
          activeAssignments: activeAssignmentsCount,
          avgPerformance: globalAvg
        },
        upcomingSchedule
      }
    });

  } catch (error) {
    console.error("Dashboard Overview Error:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};