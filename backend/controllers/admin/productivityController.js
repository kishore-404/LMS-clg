import Note from "../../models/Note.js";
import PersonalTask from "../../models/PersonalTask.js";

// --- NOTES ---
export const getNotes = async (req, res) => {
  try {
    // Admin specific notes
    const notes = await Note.find({ user: req.user._id }).sort({ updatedAt: -1 });
    res.json(notes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const createNote = async (req, res) => {
  try {
    const { title, content, color } = req.body;
    const note = await Note.create({ 
        user: req.user._id, // Uses the logged-in Admin ID
        title, 
        content,
        color 
    });
    res.status(201).json(note);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteNote = async (req, res) => {
  try {
    await Note.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: "Note deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// --- TASKS (TODO) ---
export const getTasks = async (req, res) => {
  try {
    const tasks = await PersonalTask.find({ user: req.user._id }).sort({ isCompleted: 1, createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const createTask = async (req, res) => {
  try {
    const { task } = req.body;
    const newTask = await PersonalTask.create({ 
        user: req.user._id, 
        task,
        isCompleted: false 
    });
    res.status(201).json(newTask);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

export const toggleTaskStatus = async (req, res) => {
  try {
    const task = await PersonalTask.findOne({ _id: req.params.id, user: req.user._id });
    if (task) {
      task.isCompleted = !task.isCompleted;
      await task.save();
      res.json(task);
    } else {
      res.status(404).json({ error: "Task not found" });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const deleteTask = async (req, res) => {
  try {
    await PersonalTask.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: "Task removed" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};