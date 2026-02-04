import User from "../../models/User.js";
import fs from "fs";
import bcrypt from "bcryptjs";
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
   (Needed to delete old images from Cloudinary)
========================================== */
const getPublicIdFromUrl = (url) => {
  if (!url) return null;
  try {
    // Example: https://res.cloudinary.com/.../upload/v1234/teachers/my-pic.jpg
    const splitUrl = url.split("/");
    const filename = splitUrl[splitUrl.length - 1]; // my-pic.jpg
    const publicId = filename.split(".")[0]; // my-pic
    
    // If you use folders, you might need to include the folder name.
    // Assuming you upload to a 'teachers' folder:
    return `teachers/${publicId}`; 
  } catch (error) {
    console.error("Error extracting public ID:", error);
    return null;
  }
};

// @desc    Get Teacher Profile Dashboard
// @route   GET /api/teacher/dashboard
export const getTeacherDashboard = async (req, res) => {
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

// @desc    Update Teacher Profile
// @route   PUT /api/teacher/profile
export const updateTeacherProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      // If a file was uploaded but user not found, clean it up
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
            // Continue execution even if delete fails
          }
        }
      }

      // 2. Upload the NEW image to Cloudinary
      try {
        const result = await cloudinary.uploader.upload(req.file.path, {
          folder: "teachers", // Organize images in a specific folder
          use_filename: true,
        });

        // 3. Update User Record with Cloudinary URL
        user.profile_image = result.secure_url;

        // 4. Delete the local temporary file
        fs.unlinkSync(req.file.path);
        
      } catch (uploadError) {
        console.error("Cloudinary Upload Error:", uploadError);
        // Clean up local file if upload fails
        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: "Image upload failed" });
      }
    }

    const updatedUser = await user.save();

    // ✅ LOG ACTIVITY
    await logActivity(
      req.user.id,
      "UPDATE_PROFILE",
      "Teacher updated their profile details",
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
        profile_image: updatedUser.profile_image, // Now a Cloudinary URL
        role: updatedUser.role,
        date_joined: updatedUser.date_joined,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt,
      },
    });
  } catch (error) {
    console.error("Update Teacher Profile Error:", error);
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ message: "Server Error updating profile" });
  }
};

// @desc    Change Teacher Password
// @route   PUT /api/teacher/change-password
export const changeTeacherPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!user.password_hash) {
      return res.status(400).json({ 
        message: "You are using a social login account. Please reset your password via email." 
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: "Incorrect current password" });
    }

    const salt = await bcrypt.genSalt(10);
    user.password_hash = await bcrypt.hash(newPassword, salt);

    await user.save();

    // ✅ LOG ACTIVITY
    await logActivity(
      req.user.id,
      "CHANGE_PASSWORD",
      "Teacher changed their password",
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