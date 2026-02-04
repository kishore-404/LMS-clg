import { Routes, Route, Navigate } from "react-router-dom";
// Pages
import Dashboard from "../pages/teacher/Dashboard";
import TeacherLayout from "../pages/layout/TeacherLayout";
import Settings from "../pages/teacher/Setting";
import TeacherAnnouncements from "../pages/teacher/Announcement";
import TeacherSubjects from "../pages/teacher/Subjects";
import TeacherTodo from "../pages/teacher/TeacherTodo";
import TeacherMappingViewer from "../pages/teacher/TeacherMappingViewer";

// Classroom Flow Pages
import ClassroomBatches from "../pages/teacher/classroom/ClassroomBatches";
import ClassroomCourses from "../pages/teacher/classroom/ClassroomCourses";
import ClassroomSubjects from "../pages/teacher/classroom/ClassroomSubjects"; 
import ClassroomDashboard from "../pages/teacher/classroom/ClassroomDashboard";
import AssignmentGrading from "../pages/teacher/classroom/AssignmentGrading";

// ✅ IMPORT THE NEW PAGE
import AssessmentGradingPage from "../pages/teacher/classroom/assessment/AssessmentGradingPage"; 

export default function TeacherRoutes() {
  return (
    <Routes>
      <Route element={<TeacherLayout />}>
        {/* Default Redirect */}
        <Route index element={<Navigate to="dashboard" replace />} />

        {/* Core Teacher Routes */}
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="settings" element={<Settings />} />
        <Route path="announcements" element={<TeacherAnnouncements />} />
        <Route path="todo" element={<TeacherTodo />} />
        <Route path="subjects" element={<TeacherSubjects />} />
        <Route path="academic-mapping" element={<TeacherMappingViewer />} />

        {/* ✅ NEW ROUTE: This fixes the infinite loop */}
        {/* This matches the URL navigate(`/teacher/grading/assessment/${task._id}`) */}
        <Route path="grading/assessment/:assessmentId" element={<AssessmentGradingPage />} />

        {/* CLASSROOM FLOW ROUTING */}
        <Route path="classroom">
          <Route index element={<ClassroomBatches />} />
          <Route path="batch/:batchId" element={<ClassroomCourses />} />
          <Route path="course/:courseId" element={<ClassroomSubjects />} />
          <Route path="course/:courseId/subject/:subjectId" element={<ClassroomDashboard />} />
          <Route path="course/:courseId/subject/:subjectId/assignment/:assignmentId" element={<AssignmentGrading />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Route>
    </Routes>
  );
}