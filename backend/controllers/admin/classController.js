import Batch from "../../models/Batch.js";
import Course from "../../models/Course.js";
import User from "../../models/User.js"; // For student counts
import bcrypt from "bcryptjs";
/* ===========================
   BATCH CONTROLLERS
   =========================== */

// @desc    Get all batches with counts (Courses & Students)
// @route   GET /api/admin/batches
export const getAllBatches = async (req, res) => {
  try {
    const batches = await Batch.aggregate([
      // 1. Join with 'users' collection to find students
      {
        $lookup: {
          from: "users", // Ensure this matches your MongoDB collection name (lowercase plural of User)
          let: { batchId: "$_id" }, // Pass the batch ID
          pipeline: [
            { 
              $match: { 
                $expr: { $eq: ["$batch", "$$batchId"] }, // Match User.batch == Batch._id
                role: "student" // Only count Students, not Teachers
              } 
            }
          ],
          as: "students_data" // Output array
        }
      },
      // 2. Join with 'courses' collection to find classes
      {
        $lookup: {
          from: "courses", // Ensure this matches your MongoDB collection name
          localField: "_id",
          foreignField: "batch",
          as: "courses_data"
        }
      },
      // 3. Calculate Counts & Format Output
      {
        $project: {
          _id: 1,
          batch_year: 1, // KEEPS THE ORIGINAL NAME 'batch_year'
          status: 1,
          createdAt: 1,
          total_students: { $size: "$students_data" }, // Count the array length
          total_classes: { $size: "$courses_data" }    // Count the array length
        }
      },
      // 4. Sort (Newest Year First)
      { $sort: { batch_year: -1 } }
    ]);

    res.json(batches);
  } catch (error) {
    console.error("Get Batches Aggregation Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Create a new batch
// @route   POST /api/admin/batches
export const createBatch = async (req, res) => {
  const { batch_year, status } = req.body;
  try {
    const existing = await Batch.findOne({ batch_year });
    if (existing) return res.status(400).json({ message: "Batch year already exists" });

    const newBatch = new Batch({ 
      batch_year, 
      status: status || "Upcoming" 
    });
    
    await newBatch.save();
    res.status(201).json({ message: "Batch created", batch: newBatch });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};

// @desc    Update a batch (Year/Name & Status)
// @route   PUT /api/admin/batches/:id
export const updateBatch = async (req, res) => {
  const { id } = req.params;
  // 1. Extract status along with batch_year
  const { batch_year, status } = req.body; 

  try {
    const batch = await Batch.findById(id);

    if (!batch) {
      return res.status(404).json({ message: "Batch not found" });
    }

    // Check duplicate year only if batch_year is being updated
    if (batch_year && batch_year !== batch.batch_year) {
      const duplicate = await Batch.findOne({ 
        batch_year: batch_year, 
        _id: { $ne: id } 
      });

      if (duplicate) {
        return res.status(400).json({ message: "This batch year already exists" });
      }
    }

    // 2. Update the fields
    batch.batch_year = batch_year || batch.batch_year;
    batch.status = status || batch.status; // <--- Add this line to actually save the status

    await batch.save();

    res.json({ message: "Batch updated successfully", batch });
  } catch (error) {
    console.error("Update Batch Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
// @desc    Update a batch (Year/Name)
// @route   PUT /api/admin/batches/:id

// @desc    Delete a batch (and all its courses)
// @route   DELETE /api/admin/batches/:id
export const deleteBatch = async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) return res.status(404).json({ message: "Batch not found" });

    // 1. Delete all courses in this batch
    await Course.deleteMany({ batch: batch._id });

    // 2. DELETE ALL STUDENTS in this batch
    await User.deleteMany({ 
      batch: batch._id, 
      role: 'student' 
    });

    // 3. UNLINK TEACHERS (Keep account, just remove batch link)
    await User.updateMany(
      { batch: batch._id, role: 'teacher' }, 
      { $set: { batch: null, course: null } }
    );

    // 4. Delete the batch itself
    await batch.deleteOne();

    res.json({ message: "Batch deleted. Students removed. Teachers unlinked." });
  } catch (error) {
    console.error("Delete Batch Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ===========================
   COURSE (CLASS) CONTROLLERS
   =========================== */

// @desc    Get courses by Batch ID
// @route   GET /api/admin/courses/:batchId
export const getCoursesByBatch = async (req, res) => {
  try {
    const courses = await Course.find({ batch: req.params.batchId })
      .populate("teacher_in_charge", "user_id name email")
      .lean();

    const coursesWithCount = await Promise.all(
      courses.map(async (c) => {
        // Count students in this specific course
        const studentCount = await User.countDocuments({ role: 'student', course: c._id });
        return {
          id: c._id,
          name: c.course_name,
          code: c.course_code,
          description: c.description,
          students_count: studentCount,
          teacher_in_charge: c.teacher_in_charge 
            ? `${c.teacher_in_charge.name} (${c.teacher_in_charge.user_id})` 
            : "Unassigned"
        };
      })
    );

    res.json(coursesWithCount);
  } catch (error) {
    console.error("Get Courses Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
export const getAllCourses = async (req, res) => {
  try {
    // Fetch all courses and populate the batch details so you can see which year they belong to
    const courses = await Course.find()
      .populate("batch", "batch_year status") // Optional: populate batch info
      .sort({ createdAt: -1 }); // Newest first

    res.status(200).json(courses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// @desc    Create a new course
// @route   POST /api/admin/courses
export const createCourse = async (req, res) => {
  const { name, batch_id, teacher_id, description, course_code } = req.body;

  try {
    // 1. Resolve Teacher
    let teacherObjectId = null;
    if (teacher_id) {
      const teacherUser = await User.findOne({ user_id: teacher_id, role: 'teacher' });
      if (!teacherUser) return res.status(400).json({ message: "Teacher ID not found" });
      teacherObjectId = teacherUser._id;
    }

    // 2. Create Course
    const newCourse = new Course({
      course_name: name,
      course_code: course_code || undefined, // Optional
      batch: batch_id, // This links it to the Batch
      teacher_in_charge: teacherObjectId,
      description
    });

    await newCourse.save();
    res.status(201).json({ message: "Class created successfully", course: newCourse });

  } catch (error) {
    // Check for duplicate name in same batch
    if (error.code === 11000) {
       return res.status(400).json({ message: "Class name already exists in this batch" });
    }
    console.error("Create Course Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
// @desc    Update a course
// @route   PUT /api/admin/courses/:id
export const updateCourse = async (req, res) => {
  const { id } = req.params;
  const { name, teacher_id, description } = req.body;

  try {
    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({ message: "Class not found" });
    }

    course.course_name = name || course.course_name;
    course.description = description !== undefined ? description : course.description;
    
    // 2. Resolve Teacher ID (String -> ObjectId) for Updates
    if (teacher_id !== undefined) {
        if (!teacher_id) {
            course.teacher_in_charge = null; // Remove teacher if empty string sent
        } else {
            // Find teacher by custom user_id
            const teacherUser = await User.findOne({ user_id: teacher_id });
            
            if (teacherUser) {
                course.teacher_in_charge = teacherUser._id;
            } else {
                 // Fallback check for ObjectId
                 if (teacher_id.match(/^[0-9a-fA-F]{24}$/)) {
                    course.teacher_in_charge = teacher_id;
                 } else {
                    return res.status(400).json({ message: `Teacher ID '${teacher_id}' not found` });
                 }
            }
        }
    }

    await course.save();

    res.json({ message: "Class updated successfully", course });
  } catch (error) {
    console.error("Update Course Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};
// @desc    Delete a course (Permanently remove students, Unlink teacher)
// @route   DELETE /api/admin/courses/:id
export const deleteCourse = async (req, res) => {
  try {
    const courseId = req.params.id;

    // 1. Check if course exists
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Class not found" });
    }

    // 2. DELETE ALL STUDENTS in this specific course
    // WARNING: This is a destructive action
    await User.deleteMany({ 
      course: courseId, 
      role: 'student' 
    });

    // 3. UNLINK TEACHERS (Keep account, remove class assignment)
    // Teachers might be assigned to this course, so we set their 'course' to null
    // (Note: If your schema supports multiple courses per teacher, you'd use $pull instead of $set)
    await User.updateMany(
      { course: courseId, role: 'teacher' }, 
      { $set: { course: null } }
    );

    // 4. Delete the course itself
    await course.deleteOne();

    res.json({ message: "Class deleted. Enrolled students removed. Teacher unassigned." });
  } catch (error) {
    console.error("Delete Course Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};