import Note from "../../models/Note.js";
import PersonalTask from "../../models/PersonalTask.js";

// --- NOTES ---
export const getNotes = async (req, res) => {
  try {
    const notes = await Note.find({ user: req.user._id }).sort({ updatedAt: -1 });
    res.json(notes);
  } catch (error) { res.status(500).json({ error: error.message }); }
};

export const createNote = async (req, res) => {
  try {
    const note = await Note.create({ ...req.body, user: req.user._id });
    res.status(201).json(note);
  } catch (error) { res.status(400).json({ error: error.message }); }
};

export const deleteNote = async (req, res) => {
  try {
    await Note.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: "Note deleted" });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

// --- TASKS ---
export const getTasks = async (req, res) => {
  try {
    const tasks = await PersonalTask.find({ user: req.user._id }).sort({ isCompleted: 1, createdAt: -1 });
    res.json(tasks);
  } catch (error) { res.status(500).json({ error: error.message }); }
};

export const createTask = async (req, res) => {
  try {
    const task = await PersonalTask.create({ ...req.body, user: req.user._id });
    res.status(201).json(task);
  } catch (error) { res.status(400).json({ error: error.message }); }
};

export const toggleTask = async (req, res) => {
  try {
    const task = await PersonalTask.findOne({ _id: req.params.id, user: req.user._id });
    if(task) {
        task.isCompleted = !task.isCompleted;
        await task.save();
        res.json(task);
    } else res.status(404).json({ error: "Not found" });
  } catch (error) { res.status(500).json({ error: error.message }); }
};

export const deleteTask = async (req, res) => {
  try {
    await PersonalTask.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: "Deleted" });
  } catch (error) { res.status(500).json({ error: error.message }); }
};
export const getCourseAnalytics = async (req, res) => {
  try {
    const { courseId } = req.params;

    // 1. Validate Course ID
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: "Invalid Course ID" });
    }

    // 2. Get all Students enrolled in this Course
    // We only want students, not teachers/admins linked to this course
    const students = await User.find({ 
      course: courseId, 
      role: "student" 
    }).select("_id name");

    const totalStudents = students.length;

    if (totalStudents === 0) {
      return res.status(200).json({
        totalStudents: 0,
        assignmentAverage: 0,
        testAverage: 0,
        overallAverage: 0,
        message: "No students found in this course."
      });
    }

    const studentIds = students.map(student => student._id);

    // 3. Calculate Average for ASSIGNMENTS
    // We match submissions where the 'student' field is in our list of studentIds
    const assignmentStats = await Submission.aggregate([
      { 
        $match: { 
          student: { $in: studentIds },
          status: "GRADED", // Only count graded assignments
          grade: { $ne: null } // Ensure grade exists
        } 
      },
      {
        $group: {
          _id: null, // Group all together
          totalMarks: { $sum: "$grade" },
          count: { $sum: 1 },
          avgScore: { $avg: "$grade" }
        }
      }
    ]);

    // 4. Calculate Average for TESTS (Assessments)
    const testStats = await TestSubmission.aggregate([
      {
        $match: {
          student: { $in: studentIds },
          status: "SUBMITTED" // Ensure test is submitted
        }
      },
      {
        $group: {
          _id: null,
          totalMarks: { $sum: "$total_score" },
          count: { $sum: 1 },
          avgScore: { $avg: "$total_score" }
        }
      }
    ]);

    // Extract values (handling cases where there are 0 submissions)
    const avgAssignment = assignmentStats.length > 0 ? assignmentStats[0].avgScore : 0;
    const avgTest = testStats.length > 0 ? testStats[0].avgScore : 0;

    // 5. Calculate Overall Weighted Average (Optional Logic)
    // You can simply average the two, or give them weights. 
    // Here we just return both separately so the frontend can decide how to display them.
    
    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        averages: {
          assignments: parseFloat(avgAssignment.toFixed(2)),
          tests: parseFloat(avgTest.toFixed(2)),
          // Simple combined average for a quick "Class Performance" metric
          combined: parseFloat(((avgAssignment + avgTest) / 2).toFixed(2)) 
        }
      }
    });

  } catch (error) {
    console.error("Analytics Error:", error);
    res.status(500).json({ message: "Server Error fetching analytics", error: error.message });
  }
};