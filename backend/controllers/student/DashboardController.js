import Assignment from "../../models/Assignment.js"; // Assuming you have this
import Assessment from "../../models/Assessment.js"; // Assuming you have this
import PersonalTask from "../../models/PersonalTask.js";
import Note from "../../models/Note.js";

// @desc    Get aggregated dashboard stats for the student
// @route   GET /api/student/dashboard/stats
export const getDashboardStats = async (req, res) => {
  try {
    const studentId = req.user._id;
    const batchId = req.user.batch; 
    const courseId = req.user.course;

    // 1. Calculate Assignment Completion Rate (Productivity Metric)
    const totalAssignments = await Assignment.countDocuments({ batch: batchId });
    const submittedAssignments = await Assignment.countDocuments({ 
        batch: batchId, 
        'submissions.student': studentId 
    });
    
    // 2. Get "Up Next" (Deadlines in the next 7 days)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);

    const upcomingAssignments = await Assignment.find({
      batch: batchId,
      dueDate: { $gte: new Date(), $lte: nextWeek }
    }).select('title dueDate subject').limit(3);

    const upcomingAssessments = await Assessment.find({
      batch: batchId,
      date: { $gte: new Date(), $lte: nextWeek }
    }).select('title date type').limit(3);

    // 3. Get Personal Pending Tasks
    const pendingTasks = await PersonalTask.find({
        user: studentId,
        isCompleted: false
    }).countDocuments();

    // 4. Construct the Response
    res.status(200).json({
      metrics: {
        assignmentCompletion: Math.round((submittedAssignments / (totalAssignments || 1)) * 100),
        pendingPersonalTasks: pendingTasks,
        attendance: 85, // Placeholder: You can replace this with real Attendance model query later
      },
      upNext: {
        assignments: upcomingAssignments,
        assessments: upcomingAssessments,
      },
      greeting: getGreetingTime(), // "Good Morning", etc.
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server Error fetching dashboard stats" });
  }
};

// Helper for dynamic greeting
const getGreetingTime = () => {
  const currentHour = new Date().getHours();
  if (currentHour < 12) return "Good Morning";
  if (currentHour < 18) return "Good Afternoon";
  return "Good Evening";
};