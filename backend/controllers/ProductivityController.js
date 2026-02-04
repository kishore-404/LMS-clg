import Note from "../models/Note.js";
import PersonalTask from "../models/PersonalTask.js";
import mongoose from "mongoose";
import User from "../models/User.js";
import Submission from "../models/Submission.js"; // Your Assignment Submission Model
import TestSubmission from "../models/TestSubmission.js";
// --- NOTES CONTROLLERS ---
export const getNotes = async (req, res) => {
  try {
    const notes = await Note.find({ user: req.user._id }).sort({ isPinned: -1, updatedAt: -1 });
    res.json(notes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const createNote = async (req, res) => {
  try {
    const note = await Note.create({ ...req.body, user: req.user._id });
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

// --- TODO LIST CONTROLLERS ---
export const getTasks = async (req, res) => {
  try {
    const tasks = await PersonalTask.find({ user: req.user._id }).sort({ isCompleted: 1, dueDate: 1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const createTask = async (req, res) => {
  try {
    const task = await PersonalTask.create({ ...req.body, user: req.user._id });
    res.status(201).json(task);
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
    const deleted = await PersonalTask.findOneAndDelete({ 
      _id: req.params.id, 
      user: req.user._id 
    });
    
    if (!deleted) return res.status(404).json({ error: "Task not found" });
    
    res.json({ message: "Task removed" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

