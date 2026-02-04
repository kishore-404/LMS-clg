import { Routes, Route, Navigate } from "react-router-dom";
// Pages
import Dashboard from "../pages/student/Dashboard";
import StudentLayout from "../pages/layout/StudentLayout";
import StudentSubjects from "../pages/student/StudentSubjects";
import MyTeachers from "../pages/student/MyTeachers";
import Setting from "../pages/student/Setting";
import SubjectDashboard from "../pages/student/assignment/SubjectDashboard";
import SubjectAssignments from "../pages/student/assignment/SubjectAssignments";
import TodoPage from "../pages/student/TodoPage";
import StudentAnnouncements from "../pages/student/Announcements";
import AssessmentList from "../pages/student/assessment/AssessmentList";
import AssessmentInstructions from "../pages/student/assessment/AssessmentInstructions";
import TakingAssessment from "../pages/student/assessment/TakingAssessment";
import ChatRoom from "../pages/student/ChatRoom";
import StudentEvents from "../pages/student/StudentEvents";
export default function StudentRoutes() {
  return (
    <Routes>
      <Route element={<StudentLayout />}>
        {/* Default Redirect */}
        <Route index element={<Navigate to="dashboard" replace />} />

        {/* Core Routes */}
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="subjects" element={<StudentSubjects />} />
        <Route path="settings" element={<Setting />} />
        <Route path="teachers" element={<MyTeachers />} />
        
        {/* --- ASSIGNMENT ROUTES --- */}
        {/* 1. The Dashboard (All Subjects) */}
        <Route path="assignments" element={<SubjectDashboard />} />
        <Route path="assessments" element={<AssessmentList />} />
        {/* The Instructions Page (Before starting) */}
        <Route path="assessments/:id/start" element={<AssessmentInstructions />} />
        {/* The Actual Test Page (No Layout wrapper ideally, but we handle it inside) */}
        <Route path="assessments/:id/take" element={<TakingAssessment />} />
        
        {/* 2. The Specific Subject View (e.g., /student/assignments/123) */}
        <Route path="assignments/:subjectId" element={<SubjectAssignments />} />
        <Route path="todo" element={<TodoPage />} />
        <Route path="announcements" element={<StudentAnnouncements />} />
        <Route path="chat" element={<ChatRoom />} />
        <Route path="events" element={<StudentEvents />} />

        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Route>
    </Routes>
  );
}