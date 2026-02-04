import User from "../../models/User.js";
import AcademicMapping from "../../models/AcademicMapping.js"; 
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
const getPublicIdFromUrl = (url) => {
  if (!url) return null;
  try {
    const splitUrl = url.split("/");
    const filename = splitUrl[splitUrl.length - 1];
    const publicId = filename.split(".")[0];
    return `teachers/${publicId}`; // Assuming upload folder is 'teachers'
  } catch (error) {
    console.error("Error extracting public ID:", error);
    return null;
  }
};

/* ==========================================
   1. GET ALL TEACHERS
========================================== */
// @route GET /api/admin/teachers
export const getAllTeachers = async (req, res) => {
  try {
    const teachers = await User.find({ role: "teacher" })
      .select("-password_hash")
      .sort({ createdAt: -1 });

    const formattedTeachers = teachers.map(t => ({
      _id: t._id, 
      id: t.user_id,
      full_name: t.name,
      email: t.email,
      phone: t.phone_number,
      role: t.role,
      date_of_birth: t.date_of_birth,
      profile_image: t.profile_image, // Cloudinary URL
      created_at: t.date_joined
    }));

    res.json(formattedTeachers);
  } catch (error) {
    console.error("Fetch Teachers Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   2. CREATE TEACHER
========================================== */
// @route POST /api/admin/teachers
export const createTeacher = async (req, res) => {
  const { user_id, full_name, email, phone, date_of_birth, date_joined } = req.body;

  try {
    // 1. Validations
    const existingEmail = await User.findOne({ email });
    const existingId = await User.findOne({ user_id });

    // Clean up local file immediately if validation fails
    if (existingEmail || existingId) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      
      if (existingEmail) return res.status(400).json({ message: "Email already registered" });
      if (existingId) return res.status(400).json({ message: `Teacher ID '${user_id}' already exists` });
    }

    // 2. Generate Password
    let rawPassword = "password123"; 
    if (date_of_birth) {
      const d = new Date(date_of_birth);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      rawPassword = `${day}${month}${year}`;
    } else {
       if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
       return res.status(400).json({ message: "Date of Birth is required to generate password" });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(rawPassword, salt);

    // 3. Handle Image Upload to Cloudinary
    let imageUrl = null;
    if (req.file) {
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: "teachers", // Different folder for teachers
          use_filename: true,
        });
        imageUrl = result.secure_url;
        fs.unlinkSync(req.file.path); // Delete local temp file
      } catch (uploadError) {
        console.error("Cloudinary Upload Error:", uploadError);
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: "Image upload failed" });
      }
    }

    // 4. Create User
    const newTeacher = new User({
      user_id: user_id,
      name: full_name,
      email,
      phone_number: phone,
      role: "teacher",
      password_hash,
      date_of_birth: date_of_birth,
      date_joined: date_joined || Date.now(),
      profile_image: imageUrl // Save Cloudinary URL
    });

    await newTeacher.save();

    await logActivity(
      req.user.id, "CREATE_USER",
      `Created teacher: ${newTeacher.name} (${newTeacher.user_id})`,
      newTeacher._id, "User", req
    );

    res.status(201).json({
      message: `Teacher created successfully. Password set to ${rawPassword}`,
      teacher: {
        id: newTeacher.user_id,
        full_name: newTeacher.name,
        email: newTeacher.email,
        profile_image: newTeacher.profile_image,
        created_at: newTeacher.date_joined
      }
    });

  } catch (error) {
    console.error("Create Teacher Error:", error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   3. UPDATE TEACHER
========================================== */
// @route PUT /api/admin/teachers/:id
export const updateTeacher = async (req, res) => {
  const { id } = req.params; 
  const { full_name, email, phone, date_of_birth, date_joined } = req.body;

  try {
    const teacher = await User.findOne({ user_id: id });

    if (!teacher) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: "Teacher not found" });
    }

    // Update basic fields
    if (full_name) teacher.name = full_name;
    if (email) teacher.email = email;
    if (phone) teacher.phone_number = phone;
    if (date_of_birth) teacher.date_of_birth = date_of_birth;
    if (date_joined) teacher.date_joined = date_joined;

    // Handle Image Update
    if (req.file) {
      // 1. Delete OLD image from Cloudinary
      if (teacher.profile_image) {
        const publicId = getPublicIdFromUrl(teacher.profile_image);
        if (publicId) {
          await cloudinary.uploader.destroy(publicId);
        }
      }

      // 2. Upload NEW image to Cloudinary
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: "teachers",
        });
        teacher.profile_image = result.secure_url;
        fs.unlinkSync(req.file.path); // Clean up local
      } catch (uploadError) {
        console.error("Cloudinary Upload Error:", uploadError);
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: "Image upload failed" });
      }
    }

    await teacher.save();

    await logActivity(
      req.user.id, "UPDATE_USER",
      `Updated profile for teacher: ${teacher.name} (${teacher.user_id})`,
      teacher._id, "User", req
    );

    res.json({ 
      message: "Teacher updated successfully",
      teacher: {
        id: teacher.user_id,
        full_name: teacher.name,
        email: teacher.email,
        profile_image: teacher.profile_image,
        created_at: teacher.date_joined 
      }
    });
  } catch (error) {
    console.error("Update Teacher Error:", error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Server Error" });
  }
};

/* ==========================================
   4. DELETE TEACHER
========================================== */
// @route DELETE /api/admin/teachers/:id
export const deleteTeacher = async (req, res) => {
  const { id } = req.params;

  try {
    const teacher = await User.findOne({ user_id: id });

    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found" });
    }

    // Remove Image from Cloudinary
    if (teacher.profile_image) {
       const publicId = getPublicIdFromUrl(teacher.profile_image);
       if (publicId) {
         await cloudinary.uploader.destroy(publicId);
       }
    }

    const teacherName = teacher.name;
    const teacherUserId = teacher.user_id;
    const teacherObjId = teacher._id;

    // ✅ CRITICAL FIX: Un-map subjects assigned to this teacher
    await AcademicMapping.deleteMany({ teacher: teacher._id });

    // Delete the teacher
    await teacher.deleteOne();

    await logActivity(
      req.user.id, "DELETE_USER",
      `Deleted teacher: ${teacherName} (${teacherUserId})`,
      teacherObjId, "User", req
    );

    res.json({ message: "Teacher deleted and subjects un-mapped successfully" });
  } catch (error) {
    console.error("Delete Teacher Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};