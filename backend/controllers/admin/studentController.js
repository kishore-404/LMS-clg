import User from "../../models/User.js";
import bcrypt from "bcryptjs";
import fs from "fs";
import { v2 as cloudinary } from "cloudinary"; // Import Cloudinary
import { logActivity } from "../../controllers/admin/activityLogController.js";

// 1. Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/* ==========================================
   HELPER: Extract Public ID for Deletion
========================================== */
// Cloudinary requires the 'public_id' to delete an image. 
// If you only store the URL in MongoDB, we must extract the ID from it.
const getPublicIdFromUrl = (url) => {
  if (!url) return null;
  try {
    // Example URL: https://res.cloudinary.com/demo/image/upload/v123456789/students/my-image.jpg
    const splitUrl = url.split("/");
    const filename = splitUrl[splitUrl.length - 1]; // my-image.jpg
    const publicId = filename.split(".")[0]; // my-image
    // If you use folders, you might need to adjust this logic or store public_id in DB
    return `students/${publicId}`; // Assuming you upload to 'students' folder
  } catch (error) {
    console.error("Error extracting public ID:", error);
    return null;
  }
};

/* ==========================================
   1. GET STUDENTS BY COURSE (CLASS)
========================================== */
// @route GET /api/admin/students/course/:courseId
export const getStudentsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const students = await User.find({ 
      role: "student", 
      course: courseId 
    })
    .select("-password_hash") 
    .sort({ name: 1 }); 

    const formattedStudents = students.map(s => ({
      id: s.user_id, 
      numeric_id: s.numeric_id,
      name: s.name,
      email: s.email,
      phone: s.phone_number,
      roll_no: s.user_id, 
      profile_image: s.profile_image, // This will now be the Cloudinary URL
      date_of_birth: s.date_of_birth
    }));

    res.json(formattedStudents);
  } catch (error) {
    console.error("Get Students Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   2. CREATE STUDENT (Enroll in Class)
========================================== */
// @route POST /api/admin/students
export const createStudent = async (req, res) => {
  const { 
    user_id, full_name, email, phone, date_of_birth, 
    course_id, batch_id 
  } = req.body;

  try {
    // 1. Validations
    const existingEmail = await User.findOne({ email });
    const existingId = await User.findOne({ user_id });
    
    // Clean up local file immediately if validation fails
    if (existingEmail || existingId || !course_id || !batch_id) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        
        if (existingEmail) return res.status(400).json({ message: "Email already registered" });
        if (existingId) return res.status(400).json({ message: `Student ID '${user_id}' already exists` });
        return res.status(400).json({ message: "Batch and Class (Course) are required" });
    }

    // 2. Generate Password
    let rawPassword = "password123"; 
    if (date_of_birth) {
      const d = new Date(date_of_birth);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      rawPassword = `${day}${month}${year}`;
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(rawPassword, salt);

    // 3. Handle Image Upload to Cloudinary
    let imageUrl = null;
    
    if (req.file) {
      try {
        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: "students", // Folder name in Cloudinary
          use_filename: true,
        });
        
        imageUrl = result.secure_url; // Store the Cloudinary URL

        // Remove file from local server (uploads folder) after successful cloud upload
        fs.unlinkSync(req.file.path); 
      } catch (uploadError) {
        console.error("Cloudinary Upload Error:", uploadError);
        // Ensure local file is deleted even if upload fails
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: "Image upload failed" });
      }
    }

    // 4. Create User in MongoDB
    const newStudent = new User({
      user_id,
      name: full_name,
      email,
      phone_number: phone,
      role: "student",
      password_hash,
      date_of_birth,
      batch: batch_id, 
      course: course_id, 
      profile_image: imageUrl // Save Cloudinary URL
    });

    await newStudent.save();

    await logActivity(
      req.user.id, "CREATE_USER",
      `Enrolled student: ${newStudent.name} (${newStudent.user_id})`,
      newStudent._id, "User", req
    );

    res.status(201).json({ 
      message: "Student enrolled successfully", 
      student: newStudent 
    });

  } catch (error) {
    console.error("Create Student Error:", error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   3. UPDATE STUDENT
========================================== */
// @route PUT /api/admin/students/:numeric_id
export const updateStudent = async (req, res) => {
  const { id } = req.params; 
  const { full_name, email, phone, date_of_birth, user_id } = req.body;

  try {
    const updateData = {};
    if (full_name) updateData.name = full_name;
    if (email) updateData.email = email;
    if (phone) updateData.phone_number = phone;
    if (date_of_birth) updateData.date_of_birth = date_of_birth;
    if (user_id) updateData.user_id = user_id;

    // Handle New Image Upload
    if (req.file) {
      // 1. Find the student to get the OLD image URL
      const oldStudent = await User.findOne({ numeric_id: parseInt(id) });
      
      if (oldStudent && oldStudent.profile_image) {
        // 2. Delete the OLD image from Cloudinary
        const publicId = getPublicIdFromUrl(oldStudent.profile_image);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId);
        }
      }

      // 3. Upload NEW image to Cloudinary
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: "students",
        });
        updateData.profile_image = result.secure_url;
        
        // Delete local temp file
        fs.unlinkSync(req.file.path);
      } catch (uploadError) {
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: "Image upload failed" });
      }
    }

    // Update MongoDB
    const updatedStudent = await User.findOneAndUpdate(
      { numeric_id: parseInt(id) }, 
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updatedStudent) {
        // Cleanup if update fails
        // (Note: If upload succeeded but DB failed, you might technically have an orphan image in Cloudinary)
        return res.status(404).json({ message: `Student #${id} not found` });
    }

    await logActivity(
      req.user.id, "UPDATE_USER",
      `Updated student profile: ${updatedStudent.name} (${updatedStudent.user_id})`,
      updatedStudent._id, "User", req
    );

    res.json({ message: "Student updated successfully", student: updatedStudent });

  } catch (error) {
    console.error("Update Student Error:", error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    if (error.code === 11000) {
        if (error.keyValue && error.keyValue.email) {
            return res.status(400).json({ message: "Email already exists" });
        }
        return res.status(400).json({ message: "Duplicate field value entered" });
    }
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   4. DELETE STUDENT
========================================== */
// @route DELETE /api/admin/students/:numeric_id
export const deleteStudent = async (req, res) => {
  try {
    const student = await User.findOne({ numeric_id: req.params.id });

    if (!student) return res.status(404).json({ message: "Student not found" });

    // Remove Image from Cloudinary
    if (student.profile_image) {
      const publicId = getPublicIdFromUrl(student.profile_image);
      if (publicId) {
          await cloudinary.uploader.destroy(publicId);
      }
    }

    const studentName = student.name;
    const studentUserId = student.user_id;
    const studentObjId = student._id;

    // Remove from MongoDB
    await student.deleteOne();

    await logActivity(
      req.user.id, "DELETE_USER",
      `Removed student: ${studentName} (${studentUserId})`,
      studentObjId, "User", req
    );

    res.json({ message: "Student deleted successfully" });
  } catch (error) {
    console.error("Delete Student Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   5. CLASS ANALYTICS
========================================== */
export const getClassAnalytics = async (req, res) => {
  const { courseId } = req.params;
  try {
    const totalStudents = await User.countDocuments({ role: 'student', course: courseId });
    
    const analyticsData = {
      total_students: totalStudents,
      average_grade: "B+", 
      lagging_subjects: [
        { name: "Data Structures", avg_score: 45 },
        { name: "Mathematics", avg_score: 52 }
      ],
      top_performers: []
    };

    res.json(analyticsData);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
};