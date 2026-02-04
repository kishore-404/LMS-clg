import "./config/env.js";
import express from "express";
import cors from "cors";
import passport from "passport";
import session from "express-session";
import path from "path";
import { createServer } from "http"; // IMPORT 1: Required for Socket.io
import connectDB from "./config/db.js";

// Routes Imports
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/admin/adminRoutes.js"; 
import subjectRoutes from "./routes/admin/subjectRoutes.js";
import "./config/passport.js";
import classRoutes from "./routes/admin/classRoutes.js";
import studentRoutes from "./routes/admin/studentRoutes.js";
import academicMappingRoutes from "./routes/admin/academicMappingRoutes.js";
import announcementRoutes from "./routes/admin/announcementRoutes.js";
import activityLogRoutes from "./routes/admin/activityLogRoutes.js";
import { getAIInsights } from "./controllers/aiController.js";
import teacherRoutes from "./routes/teacher/teacherRoutes.js";
import Announcement from "./routes/teacher/AnnouncementRoutes.js";
import TeacherclassRoutes from "./routes/teacher/classRoutes.js";
import academicRoutes from "./routes/teacher/academicRoutes.js";
import assignmentRoutes from "./routes/teacher/assignmentRoutes.js";
import StudentSubjectRoutes from "./routes/student/subjectRoutes.js";
import StudentRoutes from "./routes/student/studentRoutes.js";
import studentAssignment from "./routes/student/assignementRoutes.js";
import eventRoutes from "./routes/admin/eventRoutes.js";
import assessmentRoutes from "./routes/teacher/assessment.js";
import studentAssessmentRoutes from './routes/student/StudentAssessmentRoutes.js';
import uploadRoutes from "./routes/student/uploadRoutes.js";
import studentDashboardRoutes from './routes/student/dashboardRoutes.js';
import studentEvents from "./routes/student/studentEvents.js";
// IMPORT 2: Chat & Socket
import chatRoutes from "./routes/student/chatRoutes.js"; 
import socketHandler from "./socket/socketHandler.js";

const app = express();
const server = createServer(app); // IMPORT 3: Wrap express in HTTP server

// --- Middleware ---
app.use(express.json());
app.use(express.urlencoded({ extended: true })); 
app.use(cors({
  origin: "http://localhost:5173", 
  credentials: true
}));

app.use(session({
  secret: process.env.SESSION_SECRET || "supersecret",
  resave: false,
  saveUninitialized: false,
}));

app.use(passport.initialize());
app.use(passport.session());

const __dirname = path.resolve();
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// --- Routes for admin ---
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes); 
app.use("/api/admin/subjects", subjectRoutes);
app.use("/api/admin/classes", classRoutes);
app.use("/api/admin/students", studentRoutes);
app.use("/api/admin/academic-mappings", academicMappingRoutes);
app.use("/api/admin/announcements", announcementRoutes);
app.use("/api/admin/activity-logs", activityLogRoutes);
app.get("/api/admin/ai/insights", getAIInsights);
app.use("/api/events", eventRoutes);

// --- Routes for teacher ---
app.use("/api/teacher", academicRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/teacher", Announcement);
app.use("/api/teacher", TeacherclassRoutes);
app.use("/api/teacher/assessments", assessmentRoutes);
app.use("/api/teacher", assignmentRoutes);

// --- Routes for Students ---
app.use("/api/student/dashboard", studentDashboardRoutes);
app.use('/api/student/assessments', studentAssessmentRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/student", StudentRoutes);
app.use("/api/student/subjects", StudentSubjectRoutes);
app.use("/api/student", studentAssignment);
app.use("/api/student/events", studentEvents);

// --- NEW: Chat Routes ---
app.use("/api/chat", chatRoutes);

// --- Initialize Socket.io ---
socketHandler(server);

// --- Server Start ---
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    // CHANGE: Use server.listen instead of app.listen
    server.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ Startup failed:", error);
  }
};

startServer();