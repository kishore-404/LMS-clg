import User from '../../models/User.js'; // Adjust path to your User model
import bcrypt from 'bcryptjs';
import AcademicMapping from "../../models/AcademicMapping.js";
// @desc    Get Student Profile
// @route   GET /api/student/profile
export const getStudentProfile = async (req, res) => {
  try {
    // req.user.id comes from your auth middleware
    const student = await User.findById(req.user.id).select('-password');
    
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    res.status(200).json({
      success: true,
      profile: student
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Change Student Password
// @route   PUT /api/student/change-password
export const changeStudentPassword = async (req, res) => {
  try {
    const { current, new: newPassword } = req.body;

    if (!current || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required' });
    }

    const student = await User.findById(req.user.id);

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    // ✅ Compare with password_hash
    const isMatch = await bcrypt.compare(current, student.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Incorrect current password' });
    }

    // ✅ Hash and store in password_hash
    const salt = await bcrypt.genSalt(10);
    student.password_hash = await bcrypt.hash(newPassword, salt);

    await student.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Change Student Password Error:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};


export const getMySubjectTeachers = async (req, res) => {
  try {
    // 1. Get the logged-in student's details
    // We fetch fresh data to ensure we have the latest Course ID
    const student = await User.findById(req.user.id).select("course batch name");

    if (!student) {
      return res.status(404).json({ message: "Student profile not found." });
    }

    if (!student.course) {
      return res.status(400).json({ 
        message: "You are not assigned to any Class/Course yet. Please contact the admin." 
      });
    }

    // 2. Find all mappings for this specific Course
    // We populate Subject (to show what is being taught) and Teacher (to show who is teaching)
    const mappings = await AcademicMapping.find({ course: student.course })
      .populate("subject", "title subject_code subject_type credit_hours") 
      .populate("teacher", "name email profile_image phone_number")
      .select("-createdAt -updatedAt -__v"); // Clean up output

    // 3. Format the response for the frontend
    const schedule = mappings.map(mapping => ({
      subject_name: mapping.subject.title,
      subject_code: mapping.subject.subject_code,
      subject_type: mapping.subject.subject_type,
      teacher_name: mapping.teacher ? mapping.teacher.name : "Not Assigned",
      teacher_email: mapping.teacher ? mapping.teacher.email : "N/A",
      teacher_image: mapping.teacher ? mapping.teacher.profile_image : null
    }));

    res.status(200).json({
      student_name: student.name,
      course_id: student.course,
      mappings: schedule
    });

  } catch (error) {
    console.error("Get My Teachers Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};