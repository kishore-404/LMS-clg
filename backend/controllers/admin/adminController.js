import User from "../../models/User.js";
import fs from "fs";
import bcrypt from "bcryptjs";
import { v2 as cloudinary } from "cloudinary"; // Import Cloudinary
import { logActivity } from "../../controllers/admin/activityLogController.js";
import Course from "../../models/Course.js";
import Assignment from "../../models/Assignment.js";
import Assessment from "../../models/Assessment.js";
import AssignmentSubmission from "../../models/Submission.js";
import TestSubmission from "../../models/TestSubmission.js";
// 1. Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const getClassPerformanceData = async (req, res) => {
    try {
        const { courseId } = req.params;
        const now = new Date();

        // 1. Fetch Course & Students
        const course = await Course.findById(courseId).select('course_name').lean();
        if (!course) return res.status(404).json({ message: "Course not found" });

        const students = await User.find({ role: 'student', course: courseId })
            .select('name user_id email phone_number profile_image date_of_birth')
            .lean();

        if (students.length === 0) {
            return res.json({
                course_name: course.course_name,
                class_average: 0,
                total_students: 0,
                lagging_subjects: [],
                students: []
            });
        }

        // 2. Fetch All Tasks (Assignments & Assessments)
        const assignments = await Assignment.find({ course: courseId })
            .populate('subject', 'title')
            .select('total_marks due_date subject')
            .lean();

        const assessments = await Assessment.find({ course: courseId })
            .populate('subject', 'title')
            .select('total_marks due_date subject')
            .lean();

        // 3. Fetch All Submissions (For ALL tasks, to catch early submissions)
        const assignIds = assignments.map(a => a._id);
        const assessIds = assessments.map(a => a._id);

        const assignSubs = await AssignmentSubmission.find({ assignment: { $in: assignIds } }).lean();
        const assessSubs = await TestSubmission.find({ assessment: { $in: assessIds } }).lean();

        // 4. Calculate Logic
        const classSubjectStats = {}; // { "Math": { earned: 50, max: 100 } }

        const studentMetrics = students.map(student => {
            let totalEarned = 0;
            let totalPossible = 0;
            const studentSubjectStats = {}; 

            // Combine all tasks
            const allTasks = [...assignments, ...assessments];

            allTasks.forEach(task => {
                const maxMarks = task.total_marks || 100;
                const subjectName = task.subject?.title || "General";

                // --- 🟢 CRITICAL FIX: Robust ID Matching ---
                // We use String() to ensure ObjectId objects match string IDs
                const aSub = assignSubs.find(s => 
                    String(s.student) === String(student._id) && 
                    String(s.assignment) === String(task._id)
                );

                const tSub = assessSubs.find(s => 
                    String(s.student) === String(student._id) && 
                    String(s.assessment) === String(task._id)
                );

                // Check Submission Status
                let score = 0;
                let hasSubmitted = false;

                if (aSub) {
                    hasSubmitted = true;
                    if (typeof aSub.grade === 'number') score = aSub.grade;
                } else if (tSub) {
                    hasSubmitted = true;
                    // Auto-calculate assessment score if total_score exists
                    score = tSub.total_score || (tSub.manual_marks || 0) + (tSub.auto_evaluated_marks || 0);
                }

                // --- LOGIC: Count task if (Past Due OR Submitted) ---
                // If it has no due date, assume it's always active.
                const isPastDue = !task.due_date || new Date(task.due_date) < now;

                if (isPastDue || hasSubmitted) {
                    // Denominator
                    totalPossible += maxMarks;
                    
                    // Numerator
                    totalEarned += score;

                    // Subject Stats
                    if (!studentSubjectStats[subjectName]) studentSubjectStats[subjectName] = { earned: 0, max: 0 };
                    if (!classSubjectStats[subjectName]) classSubjectStats[subjectName] = { earned: 0, max: 0 };

                    studentSubjectStats[subjectName].max += maxMarks;
                    classSubjectStats[subjectName].max += maxMarks;

                    studentSubjectStats[subjectName].earned += score;
                    classSubjectStats[subjectName].earned += score;
                }
            });

            // Calculate Overall Grade
            const overallGrade = totalPossible > 0 
                ? Math.round((totalEarned / totalPossible) * 100) 
                : 0;

            // Weak Subjects (< 40%)
            const weakSubjects = [];
            Object.keys(studentSubjectStats).forEach(subj => {
                const { earned, max } = studentSubjectStats[subj];
                const pct = max > 0 ? (earned / max) * 100 : 0;
                if (pct < 40) weakSubjects.push(subj);
            });

            return {
                _id: student._id,
                numeric_id: student.user_id, 
                roll_no: student.user_id,
                name: student.name,
                email: student.email,
                phone: student.phone_number,
                profile_image: student.profile_image,
                date_of_birth: student.date_of_birth,
                overall_grade: overallGrade, // ✅ This will now capture the marks correctly
                weak_subjects: weakSubjects
            };
        });

        // 5. Final Class Stats
        const classTotalSum = studentMetrics.reduce((sum, s) => sum + s.overall_grade, 0);
        const classAverage = studentMetrics.length > 0 
            ? Math.round(classTotalSum / studentMetrics.length) 
            : 0;

        const laggingSubjects = [];
        Object.keys(classSubjectStats).forEach(subj => {
            const { earned, max } = classSubjectStats[subj];
            const avgPct = max > 0 ? (earned / max) * 100 : 0;
            if (avgPct < 50) laggingSubjects.push({ name: subj, avg_score: Math.round(avgPct) });
        });

        // Sort by Roll No
        studentMetrics.sort((a, b) => (a.roll_no || '').localeCompare(b.roll_no || '', undefined, { numeric: true }));

        res.json({
            course_name: course.course_name,
            class_average: classAverage,
            total_students: students.length,
            lagging_subjects: laggingSubjects,
            students: studentMetrics
        });

    } catch (error) {
        console.error("Admin Analytics Error:", error);
        res.status(500).json({ message: "Failed to calculate class performance" });
    }
};
/* ==========================================
   HELPER: Extract Public ID for Deletion
   (Needed to delete old images from Cloudinary)
========================================== */
const getPublicIdFromUrl = (url) => {
  if (!url) return null;
  try {
    // Example: https://res.cloudinary.com/.../upload/v1234/admins/my-pic.jpg
    const splitUrl = url.split("/");
    const filename = splitUrl[splitUrl.length - 1];
    const publicId = filename.split(".")[0];
    
    // Assuming you upload to an 'admins' folder:
    return `admins/${publicId}`; 
  } catch (error) {
    console.error("Error extracting public ID:", error);
    return null;
  }
};

// @desc    Get Admin Profile Dashboard
// @route   GET /api/admin/dashboard
export const getAdminDashboard = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password_hash");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      success: true,
      profile: user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Update Admin Profile
// @route   PUT /api/admin/profile
export const updateAdminProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: "User not found" });
    }

    /* ======================================
        Update schema-defined fields
    ====================================== */

    if (req.body.name !== undefined) user.name = req.body.name;
    if (req.body.email !== undefined) user.email = req.body.email;
    if (req.body.phone_number !== undefined) user.phone_number = req.body.phone_number;

    if (req.body.date_of_birth !== undefined) {
      user.date_of_birth = req.body.date_of_birth
        ? new Date(req.body.date_of_birth)
        : null;
    }

    /* ======================================
        Profile Image Upload (Cloudinary)
    ====================================== */
    

    if (req.file) {
      // 1. If user has an existing image, delete it from Cloudinary
      if (user.profile_image) {
        const publicId = getPublicIdFromUrl(user.profile_image);
        if (publicId) {
          try {
            await cloudinary.uploader.destroy(publicId);
          } catch (destroyErr) {
            console.error("Failed to delete old image from Cloudinary:", destroyErr);
          }
        }
      }

      // 2. Upload the NEW image to Cloudinary
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: "admins", // Organize images in a specific folder
          use_filename: true,
        });

        // 3. Update User Record with Cloudinary URL
        user.profile_image = result.secure_url;

        // 4. Delete the local temporary file
        fs.unlinkSync(req.file.path);
        
      } catch (uploadError) {
        console.error("Cloudinary Upload Error:", uploadError);
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: "Image upload failed" });
      }
    }

    const updatedUser = await user.save();

    // ✅ LOG ACTIVITY: ADMIN PROFILE UPDATED
    await logActivity(
      req.user.id,
      "UPDATE_PROFILE",
      "Admin updated their profile details",
      updatedUser._id,
      "User",
      req
    );

    res.json({
      success: true,
      message: "Profile updated successfully",
      profile: {
        _id: updatedUser._id,
        numeric_id: updatedUser.numeric_id,
        user_id: updatedUser.user_id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone_number: updatedUser.phone_number,
        date_of_birth: updatedUser.date_of_birth,
        profile_image: updatedUser.profile_image, // Cloudinary URL
        role: updatedUser.role,
        date_joined: updatedUser.date_joined,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt,
      },
    });
  } catch (error) {
    console.error("Update Admin Profile Error:", error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Server Error updating profile" });
  }
};

// @desc    Change Admin Password
// @route   PUT /api/admin/change-password
export const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // 1. Check if user has a password
    if (!user.password_hash) {
      return res.status(400).json({ 
        message: "You are using a Google account. Please reset your password via email." 
      });
    }

    // 2. Verify Current Password
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: "Incorrect current password" });
    }

    // 3. Hash New Password
    const salt = await bcrypt.genSalt(10);
    user.password_hash = await bcrypt.hash(newPassword, salt);

    await user.save();

    // ✅ LOG ACTIVITY: PASSWORD CHANGED
    await logActivity(
      req.user.id,
      "CHANGE_PASSWORD",
      "Admin changed their password",
      user._id,
      "User",
      req
    );

    res.json({ success: true, message: "Password changed successfully" });

  } catch (error) {
    console.error("Change Password Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};