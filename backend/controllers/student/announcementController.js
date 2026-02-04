import Announcement from "../../models/Announcement.js";
import User from "../../models/User.js";

// @desc    Get Announcements for the logged-in Student
// @route   GET /api/student/announcements
// @access  Private (Student)
export const getStudentAnnouncements = async (req, res) => {
  try {
    const studentId = req.user._id;

    // 1. Fetch Student Details
    // We need the student's Batch ID and Course ID to filter relevant announcements
    const student = await User.findById(studentId).select('batch course role');

    if (!student || student.role !== 'student') {
      return res.status(403).json({ message: "Access denied. Student profile not found." });
    }

    const currentDate = new Date();

    // 2. Build the Query
    const query = {
      // A. Must be scheduled for now or the past
      scheduled_at: { $lte: currentDate },
      
      $or: [
        // B. Public/Global Announcements
        { target_role: 'all' },

        // C. Student-Specific Logic
        {
          target_role: 'students',
          $or: [
            // C1. Global Student Announcements (No filters set)
            {
              $and: [
                { target_batches: { $size: 0 } },
                { target_courses: { $size: 0 } }
              ]
            },

            // C2. Course-Specific (Highest Priority)
            // Checks if the announcement's target_courses array contains the student's course ID
            { target_courses: student.course },

            // C3. Batch-Specific (Fallback)
            // Checks if the announcement targets the student's batch...
            // ...BUT only if no specific courses are listed (prevents showing "Computer Science" announcements to "Commerce" students in the same batch)
            {
              target_batches: student.batch,
              $or: [
                { target_courses: { $exists: false } },
                { target_courses: { $size: 0 } }
              ]
            }
          ]
        }
      ]
    };

    // 3. Execute Query
    const announcements = await Announcement.find(query)
      .populate('created_by', 'name role profile_image') // Show who posted it
      .populate('target_courses', 'course_name') // Context for the UI (e.g., "Posted in CS101")
      .sort({ is_pinned: -1, scheduled_at: -1 }); // Pinned first, then newest

    res.json(announcements);

  } catch (error) {
    console.error("Student Announcement Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};