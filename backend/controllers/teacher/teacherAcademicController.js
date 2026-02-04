import Batch from "../../models/Batch.js";
import Course from "../../models/Course.js";
import User from "../../models/User.js";
import AcademicMapping from "../../models/AcademicMapping.js"; // Required for subject filtering
import Student from '../../models/User.js';

/* ===========================
   DASHBOARD & STATS
   =========================== */

// @desc    Get Teacher Dashboard Stats (My Courses, My Students count)
// @route   GET /api/teacher/dashboard/stats
export const getTeacherStats = async (req, res) => {
  try {
    const teacherId = req.user.id; // User ID from auth middleware

    // 1. Find courses where this teacher is in charge
    const myCourses = await Course.find({ teacher_in_charge: teacherId });
    const courseIds = myCourses.map(c => c._id);

    // 2. Count students in those courses
    // (Using $in to find students enrolled in ANY of the teacher's courses)
    const totalStudents = await User.countDocuments({ 
      role: 'student', 
      course: { $in: courseIds } 
    });

    res.json({
      total_courses: myCourses.length,
      total_students: totalStudents,
      active_batches: await Batch.countDocuments({ status: 'Active' }) // Optional context
    });
  } catch (error) {
    console.error("Teacher Stats Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
export const getAcademicMappings = async (req, res) => {
  try {
    // 1. Fetch mappings and populate IDs with actual data
    const mappings = await AcademicMapping.find()
      .populate('teacher', 'name email profileImage') // Get Teacher Name & Email
      .populate('course', 'name code')                // Get Course Name
      .populate('subject', 'name code');              // Get Subject Name

    // 2. Calculate "No of Students" for each mapping manually
    // We use Promise.all because we are doing a database query inside a loop
    const dataWithCounts = await Promise.all(mappings.map(async (doc) => {
      const mapping = doc.toObject(); // Convert Mongoose doc to standard JS object

      // Count students who are enrolled in this specific course
      // (Assuming your Student model has a 'course' field)
      const studentCount = await Student.countDocuments({ 
        course: mapping.course?._id 
      });

      return {
        ...mapping,
        studentCount: studentCount || 0 // Add the count to the result
      };
    }));

    res.status(200).json(dataWithCounts);

  } catch (error) {
    console.error("Error fetching academic mappings:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};


/* ===========================
   COURSES
   =========================== */


// @desc    Get ONLY courses assigned to this teacher
// @route   GET /api/teacher/courses/my-courses
export const getMyCourses = async (req, res) => {
  try {
    const teacherId = req.user.id;
    
    // Find courses where teacher_in_charge matches logged-in user
    const courses = await Course.find({ teacher_in_charge: teacherId })
      .populate('batch', 'batch_year')
      .sort({ createdAt: -1 });

    res.json(courses);
  } catch (error) {
    console.error("My Courses Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   STUDENTS
   =========================== */


// @desc    Get a single student's basic profile
// @route   GET /api/teacher/students/profile/:id
export const getStudentProfile = async (req, res) => {
  try {
    const student = await User.findOne({ user_id: req.params.id, role: 'student' })
      .select('-password_hash')
      .populate('batch', 'batch_year')
      .populate('course', 'course_name');
      
    if (!student) return res.status(404).json({ message: "Student not found" });

    res.json(student);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};
/* ===========================
   1. BATCHES
   =========================== */
export const getTeacherBatches = async (req, res) => {
  try {
    const batches = await Batch.find()
      .select('batch_year status')
      .sort({ batch_year: -1 })
      .lean();
    res.json(batches);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   2. COURSES
   =========================== */
export const getCoursesByBatch = async (req, res) => {
  try {
    const { batchId } = req.params;

    // 1. Find courses and POPULATE the teacher_in_charge field
    const courses = await Course.find({ batch: batchId })
      .populate('teacher_in_charge', 'name email user_id') // <--- This is the key line!
      .lean();

    // 2. Format the data for the frontend
    // We do this loop to calculate students and format the teacher name safely
    const coursesWithDetails = await Promise.all(courses.map(async (course) => {
      
      // Count students in this course
      const studentCount = await User.countDocuments({ 
        role: 'student', 
        course: course._id 
      });

      // Handle Teacher Name safely
      let teacherName = "Unassigned";
      if (course.teacher_in_charge && course.teacher_in_charge.name) {
        teacherName = course.teacher_in_charge.name;
      }

      return {
        _id: course._id,
        // Send BOTH formats to be safe
        name: course.course_name,       // Frontend expects 'name'
        course_name: course.course_name, // Backup
        code: course.course_code || "",
        teacher_in_charge: teacherName,  // Send the actual name string
        students_count: studentCount
      };
    }));

    res.json(coursesWithDetails);
  } catch (error) {
    console.error("Error in getCoursesByBatch:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   3. SUBJECTS (NEW & CRITICAL)
   =========================== */
// @desc    Get Subjects that the logged-in teacher teaches for a specific Course
// @route   GET /api/teacher/subjects/course/:courseId
export const getTeacherSubjectsForCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const teacherId = req.user.id;

    // 1. Find mappings where this teacher is assigned to this course
    const mappings = await AcademicMapping.find({
      course: courseId,
      teacher: teacherId
    })
    .populate('subject', 'title subject_code subject_type') // Get subject details
    .lean();

    // 2. Extract the subject objects from the mappings
    const subjects = mappings.map(m => m.subject);

    // 3. (Optional) If the user is the "Class Teacher", maybe they should see ALL subjects?
    // For now, let's stick to strict mapping: You can only assign for what you teach.
    
    res.json(subjects);
  } catch (error) {
    console.error("Get Subjects Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Get courses/subjects assigned to the LOGGED-IN teacher for a specific BATCH
// @route   GET /api/teacher/my-classes/:batchId

export const getTeacherClassesInBatch = async (req, res) => {
  try {
    const teacherId = req.user.id; // The logged-in teacher
    const { batchId } = req.params; // The batch selected in frontend

    // 1. First, find all Courses that belong to this Batch
    // We need this to filter the mappings correctly
    const batchCourses = await Course.find({ batch: batchId }).select('_id');
    const batchCourseIds = batchCourses.map(c => c._id);

    // 2. Find Academic Mappings where:
    //    a) The teacher is YOU (req.user.id)
    //    b) The course is part of the selected Batch
    const mappings = await AcademicMapping.find({
      teacher: teacherId,
      course: { $in: batchCourseIds }
    })
    .populate('subject', 'name code subject_type') // Your Subject details
    .populate({
      path: 'course',
      select: 'name code teacher_in_charge', // Get Course info
      populate: {
        path: 'teacher_in_charge', // Get the "Class Teacher" details
        select: 'name email user_id'
      }
    });

    // 3. Calculate Student Count for each class
    const data = await Promise.all(mappings.map(async (doc) => {
      const map = doc.toObject();
      
      // Safety check: if course/subject was deleted but mapping exists
      if (!map.course || !map.subject) return null;

      // Count students in this course
      const count = await Student.countDocuments({ 
        role: 'student', 
        course: map.course._id 
      });

      return {
        _id: map._id,
        subjectName: map.subject.name,
        subjectCode: map.subject.code,
        courseName: map.course.name,
        // The Class Teacher (Owner of the Course), not necessarily you
        classTeacher: map.course.teacher_in_charge ? map.course.teacher_in_charge.name : "Unassigned",
        studentCount: count
      };
    }));

    // Filter out nulls (broken data) and send response
    res.status(200).json(data.filter(item => item !== null));

  } catch (error) {
    console.error("Error fetching teacher classes:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
  }
};
/* ===========================
   4. STUDENTS
   =========================== */
export const getEnrolledStudents = async (req, res) => {
  try {
    const { courseId } = req.params;
    const students = await User.find({ role: 'student', course: courseId })
      .select('user_id name email phone_number date_of_birth profile_image')
      .sort({ name: 1 });
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

