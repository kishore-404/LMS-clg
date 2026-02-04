import Event from "../../models/Event.js";

// 1. Get Events (Filtered for Student)
export const getStudentEvents = async (req, res) => {
  try {
    const { batch: studentBatchId } = req.user; // We only need batch now

    const query = {
      // 1. Still only show published events
      status: "published",

      // 2. Filter ONLY by Batch (Ignore Course)
      $or: [
        { target_batch: studentBatchId }, // Event is for my batch
        { target_batch: null },           // OR Event is open to all batches
        { target_batch: { $exists: false } }
      ]
    };

    // Note: We removed the 'target_courses' check entirely.
    // Now, if the Batch matches, the student will see it.

    const events = await Event.find(query)
      .select("-created_by -__v")
      .sort({ start_date: 1 })
      .populate("target_batch", "batch_name")
      .populate("target_courses", "course_name");

    res.status(200).json(events);
  } catch (error) {
    console.error("Error fetching events:", error);
    res.status(500).json({ message: "Failed to load events", error: error.message });
  }
};

// 2. Get Single Event
export const getEventDetails = async (req, res) => {
  try {
    const event = await Event.findOne({
      _id: req.params.id,
      status: "published" // Security: prevent viewing drafts via ID
    })
    .populate("target_batch", "batch_name")
    .populate("target_courses", "course_name");

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    res.status(200).json(event);
  } catch (error) {
    res.status(500).json({ message: "Error fetching event details", error: error.message });
  }
};