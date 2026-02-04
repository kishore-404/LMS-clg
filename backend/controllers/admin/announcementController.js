import Announcement from "../../models/Announcement.js";
import User from "../../models/User.js";
import { logActivity } from "../../controllers/admin/activityLogController.js";

// @desc    Get announcements (filtered by user role, batch AND course)
// @route   GET /api/announcements
// @access  Private
export const getAnnouncements = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const currentDate = new Date();
    
    // 1. Base Query: Scheduled for now or past
    let query = {
      scheduled_at: { $lte: currentDate } 
    };

    // 2. Role-Based Logic
    if (user.role === 'admin') {
      query = {}; // Admins see all
    } else if (user.role === 'teacher') {
      query.target_role = { $in: ['all', 'teachers'] };
    } else if (user.role === 'student') {
      // ✅ NEW STUDENT LOGIC
      // We assume user.course contains the Student's Course ID
      // and user.batch contains the Student's Batch ID
      
      query.$or = [
        { target_role: 'all' },
        { 
          target_role: 'students',
          $or: [
            // A. General Student Announcements (No batch/course restrictions)
            { 
               $and: [
                 { target_batches: { $size: 0 } },
                 { target_courses: { $size: 0 } }
               ] 
            },
            
            // B. Targeted specifically to the Student's Course
            { target_courses: user.course }, 

            // C. Targeted to the Student's Batch (ONLY if no specific courses are listed)
            { 
              target_batches: user.batch,
              $or: [
                { target_courses: { $exists: false } }, 
                { target_courses: { $size: 0 } }
              ]
            }
          ]
        }
      ];
    }

    // 3. Fetch & Sort
    const announcements = await Announcement.find(query)
      .populate('target_batches', 'batch_year') 
      .populate('target_courses', 'course_name course_code') // ✅ Populate Course names
      .populate('created_by', 'name role')
      .sort({ is_pinned: -1, scheduled_at: -1 });

    res.status(200).json(announcements);
  } catch (error) {
    console.error("Error fetching announcements:", error);
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a new announcement
// @route   POST /api/announcements
// @access  Private (Admin/Teacher)
export const createAnnouncement = async (req, res) => {
  try {
    // ✅ Extract target_courses from body
    const { title, content, target_role, target_batches, target_courses, is_pinned, scheduled_at } = req.body;

    const newAnnouncement = new Announcement({
      title,
      content,
      target_role,
      // Only save targets if role is 'students'
      target_batches: target_role === 'students' ? target_batches : [],
      target_courses: target_role === 'students' ? target_courses : [], // ✅ Save Courses
      is_pinned: is_pinned || false,
      scheduled_at: scheduled_at || new Date(),
      created_by: req.user.id,
    });

    const savedAnnouncement = await newAnnouncement.save();
    
    await savedAnnouncement.populate([
      { path: 'target_batches', select: 'batch_year' },
      { path: 'target_courses', select: 'course_name' } // ✅ Populate for immediate UI update
    ]);

    // LOG ACTIVITY
    await logActivity(
      req.user.id,
      "CREATE_ANNOUNCEMENT",
      `Posted announcement: ${newAnnouncement.title}`,
      newAnnouncement._id,
      "Announcement",
      req
    );
    
    res.status(201).json(savedAnnouncement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update announcement
// @route   PUT /api/announcements/:id
export const updateAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    
    const updatedAnnouncement = await Announcement.findByIdAndUpdate(
      id,
      req.body, // This now includes target_courses if sent from frontend
      { new: true }
    )
    .populate('target_batches', 'batch_year')
    .populate('target_courses', 'course_name'); // ✅ Populate Course

    if (!updatedAnnouncement) {
      return res.status(404).json({ message: "Announcement not found" });
    }

    await logActivity(
      req.user.id,
      "UPDATE_ANNOUNCEMENT",
      `Updated announcement: ${updatedAnnouncement.title}`,
      updatedAnnouncement._id,
      "Announcement",
      req
    );

    res.status(200).json(updatedAnnouncement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete announcement
// @route   DELETE /api/announcements/:id
export const deleteAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedAnnouncement = await Announcement.findByIdAndDelete(id);
    
    if (!deletedAnnouncement) {
        return res.status(404).json({ message: "Announcement not found" });
    }

    await logActivity(
      req.user.id,
      "DELETE_ANNOUNCEMENT",
      `Deleted announcement: ${deletedAnnouncement.title}`,
      deletedAnnouncement._id,
      "Announcement",
      req
    );

    res.status(200).json({ message: "Announcement deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Toggle pin status
// @route   PATCH /api/announcements/:id/pin
export const togglePinAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    const announcement = await Announcement.findById(id);
    
    if (!announcement) {
      return res.status(404).json({ message: "Announcement not found" });
    }

    announcement.is_pinned = !announcement.is_pinned;
    await announcement.save();

    const actionDesc = announcement.is_pinned ? "Pinned" : "Unpinned";
    await logActivity(
      req.user.id,
      "UPDATE_ANNOUNCEMENT",
      `${actionDesc} announcement: ${announcement.title}`,
      announcement._id,
      "Announcement",
      req
    );
    
    res.status(200).json(announcement);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};