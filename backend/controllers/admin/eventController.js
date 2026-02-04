import Event from "../../models/Event.js";
import Course from "../../models/Course.js"; // Import your Course model

// 1. Create Event
export const createEvent = async (req, res) => {
  try {
    const { 
      title, description, event_type, start_date, end_date, 
      max_participants, registration_link, target_batch, target_courses 
    } = req.body;

    const newEvent = new Event({
      title,
      description,
      event_type,
      start_date,
      end_date,
      max_participants,
      registration_link,
      target_batch,
      target_courses, // Expecting an array of Course IDs
      created_by: req.user._id, // Assumed from adminOnly middleware
      status: 'draft'
    });

    await newEvent.save();
    res.status(201).json(newEvent);
  } catch (error) {
    res.status(500).json({ message: "Error creating event", error: error.message });
  }
};

// 2. Get All Events
export const getAllEvents = async (req, res) => {
  try {
    // Populate batch and course names for display
    const events = await Event.find()
      .sort({ createdAt: -1 })
      .populate("target_batch", "batch_name") 
      .populate("target_courses", "course_name course_code");
      
    res.status(200).json(events);
  } catch (error) {
    res.status(500).json({ message: "Error fetching events", error: error.message });
  }
};

// 3. Update Event
export const updateEvent = async (req, res) => {
  try {
    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true } // Return the updated document
    );
    res.status(200).json(updatedEvent);
  } catch (error) {
    res.status(500).json({ message: "Error updating event", error: error.message });
  }
};

// 4. Delete Event
export const deleteEvent = async (req, res) => {
  try {
    await Event.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: "Event deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting event", error: error.message });
  }
};

// 5. Get Single Event (Optional helper)
export const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    res.status(200).json(event);
  } catch (error) {
    res.status(404).json({ message: "Event not found" });
  }
};