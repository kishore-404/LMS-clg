import ActivityLog from "../../models/ActivityLog.js";

/**
 * --- HELPER FUNCTION ---
 * Import and call this from any other controller to record an action.
 * * Usage Example:
 * await logActivity(req.user._id, "CREATE_STUDENT", "Created new student John Doe", newStudent._id, "User", req);
 */
export const logActivity = async (userId, action, description, targetId = null, targetModel = null, req = null) => {
  try {
    const ip = req ? (req.headers['x-forwarded-for'] || req.socket.remoteAddress) : null;
    const userAgent = req ? req.headers['user-agent'] : null;

    await ActivityLog.create({
      user: userId,
      action,
      description,
      target_id: targetId,
      target_model: targetModel,
      ip_address: ip,
      user_agent: userAgent
    });
  } catch (error) {
    // We strictly catch errors here so logging failures don't crash the main app flow
    console.error("Failed to save activity log:", error);
  }
};

/**
 * --- ADMIN API HANDLER ---
 * @desc    Get all activity logs (Paginated)
 * @route   GET /api/admin/activity-logs
 * @access  Private (Admin only)
 */
export const getLogs = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Optional Filter: By Action Type (e.g., ?action=LOGIN)
    const filter = {};
    if (req.query.action) {
      filter.action = req.query.action.toUpperCase();
    }
    
    // Optional Filter: By User ID
    if (req.query.userId) {
      filter.user = req.query.userId;
    }

    const logs = await ActivityLog.find(filter)
      .populate("user", "name role user_id profile_image") // Show who did it
      .sort({ createdAt: -1 }) // Newest first
      .skip(skip)
      .limit(limit);

    const total = await ActivityLog.countDocuments(filter);

    res.status(200).json({
      logs,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Error fetching logs" });
  }
};