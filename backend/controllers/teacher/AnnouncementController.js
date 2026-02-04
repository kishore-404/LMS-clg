import Announcement from "../../models/Announcement.js";
import User from "../../models/User.js";
import { logActivity } from "../../controllers/admin/activityLogController.js";

// @desc    Get announcements for Teacher Dashboard
// @route   GET /api/teacher/announcements
// @access  Private (Teacher)
export const getTeacherAnnouncements = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Logic: Teachers see:
    // 1. Announcements created by themselves
    // 2. Announcements targeted at 'teachers' or 'all' (from Admins)
    const query = {
      $or: [
        { created_by: userId },                
        { target_role: { $in: ['all', 'teachers'] } } 
      ]
    };

    const announcements = await Announcement.find(query)
      .populate('target_batches', 'batch_year') // Populate Batch Names
      .populate('target_courses', 'course_name course_code') // ✅ Populate Course Names
      .populate('created_by', 'name role')
      .sort({ is_pinned: -1, scheduled_at: -1 });

    res.status(200).json(announcements);
  } catch (error) {
    console.error("Error fetching teacher announcements:", error);
    res.status(500).json({ message: "Server Error fetching announcements" });
  }
};

// @desc    Create a new announcement (Teacher -> Students only)
// @route   POST /api/teacher/announcements
// @access  Private (Teacher)
export const createTeacherAnnouncement = async (req, res) => {
  try {
    // ✅ Destructure target_courses from body
    const { title, content, target_batches, target_courses, is_pinned, scheduled_at } = req.body;

    const newAnnouncement = new Announcement({
      title,
      content,
      target_role: 'students', // Strict restriction: Teachers can only post to students
      target_batches: target_batches || [], 
      target_courses: target_courses || [], // ✅ Save selected courses
      is_pinned: is_pinned || false,
      scheduled_at: scheduled_at || new Date(),
      created_by: req.user.id,
    });

    const savedAnnouncement = await newAnnouncement.save();
    
    // ✅ Populate both Batches and Courses for immediate UI update
    await savedAnnouncement.populate([
      { path: 'target_batches', select: 'batch_year' },
      { path: 'target_courses', select: 'course_name course_code' }
    ]);

    // LOG ACTIVITY
    await logActivity(
      req.user.id,
      "CREATE_ANNOUNCEMENT",
      `Teacher posted announcement: ${newAnnouncement.title}`,
      newAnnouncement._id,
      "Announcement",
      req
    );
    
    res.status(201).json(savedAnnouncement);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create announcement" });
  }
};

// @desc    Update announcement (Only own announcements)
// @route   PUT /api/teacher/announcements/:id
export const updateTeacherAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    
    const announcement = await Announcement.findById(id);

    if (!announcement) {
      return res.status(404).json({ message: "Announcement not found" });
    }

    // OWNERSHIP CHECK
    if (announcement.created_by.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to update this announcement" });
    }

    // Update
    const updatedAnnouncement = await Announcement.findByIdAndUpdate(
      id,
      {
        ...req.body,
        // Ensure target_role stays 'students' and process courses if sent
        target_role: 'students',
        target_courses: req.body.target_courses || announcement.target_courses
      },
      { new: true }
    )
    .populate('target_batches', 'batch_year')
    .populate('target_courses', 'course_name course_code'); // ✅ Populate courses

    // LOG ACTIVITY
    await logActivity(
      req.user.id,
      "UPDATE_ANNOUNCEMENT",
      `Teacher updated announcement: ${updatedAnnouncement.title}`,
      updatedAnnouncement._id,
      "Announcement",
      req
    );

    res.status(200).json(updatedAnnouncement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete announcement (Only own announcements)
// @route   DELETE /api/teacher/announcements/:id
export const deleteTeacherAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    const announcement = await Announcement.findById(id);
    
    if (!announcement) {
        return res.status(404).json({ message: "Announcement not found" });
    }

    if (announcement.created_by.toString() !== req.user.id) {
        return res.status(403).json({ message: "Not authorized to delete this announcement" });
    }

    await announcement.deleteOne();

    await logActivity(
      req.user.id,
      "DELETE_ANNOUNCEMENT",
      `Teacher deleted announcement: ${announcement.title}`,
      announcement._id,
      "Announcement",
      req
    );

    res.status(200).json({ message: "Announcement deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle pin status (Only own announcements)
// @route   PATCH /api/teacher/announcements/:id/pin
export const togglePinTeacherAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    const announcement = await Announcement.findById(id);
    
    if (!announcement) {
      return res.status(404).json({ message: "Announcement not found" });
    }

    if (announcement.created_by.toString() !== req.user.id) {
        return res.status(403).json({ message: "Not authorized to pin this announcement" });
    }

    announcement.is_pinned = !announcement.is_pinned;
    await announcement.save();

    const actionDesc = announcement.is_pinned ? "Pinned" : "Unpinned";
    await logActivity(
      req.user.id,
      "UPDATE_ANNOUNCEMENT",
      `Teacher ${actionDesc} announcement: ${announcement.title}`,
      announcement._id,
      "Announcement",
      req
    );
    
    res.status(200).json(announcement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};