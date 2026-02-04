import { Routes, Route, Navigate } from "react-router-dom";
import AdminLayout from "../pages/layout/AdminLayout";

// Pages
import Dashboard from "../pages/admin/Dashboard";
import Teachers from "../pages/admin/Teacher";
import Classes from "../pages/admin/Classes"; // This is your Router Shell now
import Subjects from "../pages/admin/Subjects";
import Events from "../pages/admin/Event";
import Announcements from "../pages/admin/Announcement";
import AIInsights from "../pages/admin/Allinsight";
import ActivityLogs from "../pages/admin/ActivityLog";
import Settings from "../pages/admin/Setting";
import MappingBatchSelect from "../pages/admin/academic-mapping/MappingBatchSelect";
import MappingCourseSelect from "../pages/admin/academic-mapping/MappingCourseSelect";
import MappingManager from "../pages/admin/academic-mapping/MappingManager";

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        
        <Route index element={<Navigate to="dashboard" replace />} />

        <Route path="dashboard" element={<Dashboard />} />
        <Route path="teachers" element={<Teachers />} />
        
        {/* ✅ CRITICAL FIX: Added "/*" here */}
        <Route path="classes/*" element={<Classes />} />
{/* Step 1: Select Batch */}
      <Route path="/academic-mapping" element={<MappingBatchSelect />} />
      
      {/* Step 2: Select Course (Class) */}
      <Route path="/academic-mapping/:batchId" element={<MappingCourseSelect />} />
      
      {/* Step 3: Manage Mappings */}
      <Route path="/academic-mapping/:batchId/:courseId" element={<MappingManager />} />
        <Route path="subjects" element={<Subjects />} />
        <Route path="events" element={<Events />} />
        <Route path="announcements" element={<Announcements />} />
        <Route path="insights" element={<AIInsights />} />
        <Route path="logs" element={<ActivityLogs />} />
        <Route path="settings" element={<Settings />} />

        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Route>
    </Routes>
  );
}