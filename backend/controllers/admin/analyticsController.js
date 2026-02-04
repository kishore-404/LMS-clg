import Batch from "../../models/Batch.js";
import User from "../../models/User.js";
import AssignmentSubmission from "../../models/Submission.js"; 
import TestSubmission from "../../models/TestSubmission.js"; 
import mongoose from "mongoose";

// @desc    Get Detailed Batch Performance (Admin View)
// @route   GET /api/admin/analytics/batch-performance
export const getBatchPerformanceStats = async (req, res) => {
  try {
    const batches = await Batch.find({ status: 'Active' }).sort({ batch_year: -1 }).lean();

    const analytics = await Promise.all(batches.map(async (batch) => {
      // 1. Get all students in this specific batch
      const students = await User.find({ 
        batch: batch._id, 
        role: 'student' 
      }).select('_id');
      
      const studentIds = students.map(s => s._id);
      const totalStudents = studentIds.length;

      if (totalStudents === 0) {
        return { 
          _id: batch._id,
          name: batch.batch_year, 
          student_count: 0,
          avg_score: 0,
          pass_rate: 0,
          pending_grading: 0
        };
      }

      // 2. Aggregate Assignment Percentages (Sum of [grade/total]*100)
      const assignmentStats = await AssignmentSubmission.aggregate([
        { $match: { student: { $in: studentIds }, status: "GRADED", grade: { $ne: null } } },
        {
          $lookup: {
            from: "assignments",
            localField: "assignment",
            foreignField: "_id",
            as: "meta"
          }
        },
        { $unwind: "$meta" },
        {
          $group: {
            _id: null,
            totalPercSum: { 
              $sum: { $multiply: [{ $divide: ["$grade", { $ifNull: ["$meta.total_marks", 100] }] }, 100] } 
            },
            passedCount: {
              $sum: { $cond: [{ $gte: [{ $multiply: [{ $divide: ["$grade", { $ifNull: ["$meta.total_marks", 100] }] }, 100] }, 50] }, 1, 0] }
            },
            count: { $sum: 1 }
          }
        }
      ]);

      // 3. Aggregate Test Percentages
      const testStats = await TestSubmission.aggregate([
        { $match: { student: { $in: studentIds }, status: "SUBMITTED" } },
        {
          $lookup: {
            from: "assessments",
            localField: "assessment",
            foreignField: "_id",
            as: "meta"
          }
        },
        { $unwind: "$meta" },
        {
          $group: {
            _id: null,
            totalPercSum: { 
              $sum: { $multiply: [{ $divide: ["$total_score", { $ifNull: ["$meta.total_marks", 100] }] }, 100] } 
            },
            passedCount: {
              $sum: { $cond: [{ $gte: [{ $multiply: [{ $divide: ["$total_score", { $ifNull: ["$meta.total_marks", 100] }] }, 100] }, 50] }, 1, 0] }
            },
            count: { $sum: 1 }
          }
        }
      ]);

      // 4. Calculate Backlog (Pending Grading)
      const pendingAssignments = await AssignmentSubmission.countDocuments({
        student: { $in: studentIds },
        status: "SUBMITTED",
        grade: null
      });

      const pendingTests = await TestSubmission.countDocuments({
        student: { $in: studentIds },
        status: "SUBMITTED",
        is_fully_graded: false
      });

      // --- FINAL CALCULATIONS (Applying Course Logic) ---
      const sumAssignPerc = assignmentStats[0]?.totalPercSum || 0;
      const sumTestPerc = testStats[0]?.totalPercSum || 0;
      
      const gradedCount = (assignmentStats[0]?.count || 0) + (testStats[0]?.count || 0);
      const totalPassed = (assignmentStats[0]?.passedCount || 0) + (testStats[0]?.passedCount || 0);

      // Average = (Sum of all percentages) / Total Students (matches your course logic)
      const avgScore = totalStudents > 0 ? (sumAssignPerc + sumTestPerc) / (totalStudents * 2) : 0; 
      
      // Pass rate based on graded items
      const passRate = gradedCount > 0 ? (totalPassed / gradedCount) * 100 : 0;

      return {
        _id: batch._id,
        name: batch.batch_year, 
        student_count: totalStudents,
        avg_score: Math.round(avgScore),       
        pass_rate: Math.round(passRate),       
        pending_grading: pendingAssignments + pendingTests 
      };
    }));

    res.status(200).json({ success: true, data: analytics });
  } catch (error) {
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};

// @desc    Get Specific Course Analytics (Admin View - Drill Down)
// @route   GET /api/admin/analytics/course/:courseId
export const getCourseAnalyticsForAdmin = async (req, res) => {
  try {
    const { courseId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: "Invalid Course ID" });
    }

    // 1. Get the total count of students enrolled in this course
    const students = await User.find({ course: courseId, role: 'student' }).select('_id');
    const totalStudents = students.length;

    if (totalStudents === 0) {
      return res.status(200).json({
        success: true,
        data: { totalStudents: 0, averages: { assignments: 0, tests: 0, combined: 0 } }
      });
    }

    const studentIds = students.map(s => s._id);

    // 2. Assignment Performance (Sum of percentages for all students)
    const assignStats = await AssignmentSubmission.aggregate([
      { 
        $match: { 
          student: { $in: studentIds }, 
          status: 'GRADED',
          grade: { $ne: null }
        } 
      },
      {
        $lookup: {
          from: 'assignments',
          localField: 'assignment',
          foreignField: '_id',
          as: 'meta'
        }
      },
      { $unwind: '$meta' },
      {
        $group: {
          _id: null,
          totalPercentageSum: { 
            $sum: { 
              $multiply: [
                { $divide: ["$grade", { $ifNull: ["$meta.total_marks", 100] }] }, 
                100 
              ] 
            } 
          }
        }
      }
    ]);

    // 3. Test Performance (Sum of percentages for all students)
    const testStats = await TestSubmission.aggregate([
      { 
        $match: { 
          student: { $in: studentIds }, 
          status: { $in: ['SUBMITTED', 'GRADED'] }
        } 
      },
      {
        $lookup: {
          from: 'assessments',
          localField: 'assessment',
          foreignField: '_id',
          as: 'meta'
        }
      },
      { $unwind: '$meta' },
      {
        $group: {
          _id: null,
          totalPercentageSum: { 
            $sum: { 
              $multiply: [
                { $divide: ["$total_score", { $ifNull: ["$meta.total_marks", 100] }] }, 
                100 
              ] 
            } 
          }
        }
      }
    ]);

    // 4. Final Calculation: Divide by Total Students
    const sumAssignPerc = assignStats.length > 0 ? assignStats[0].totalPercentageSum : 0;
    const sumTestPerc = testStats.length > 0 ? testStats[0].totalPercentageSum : 0;

    // Formula: (Total Points Earned across all submissions) / (Number of Students in Course)
    const avgAssign = sumAssignPerc / totalStudents;
    const avgTest = sumTestPerc / totalStudents;

    res.json({
      success: true,
      data: {
        totalStudents,
        averages: {
          assignments: parseFloat(avgAssign.toFixed(2)),
          tests: parseFloat(avgTest.toFixed(2)),
          combined: parseFloat(((avgAssign + avgTest) / 2).toFixed(2))
        }
      }
    });

  } catch (error) {
    console.error("Admin Course Analytics Error:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};