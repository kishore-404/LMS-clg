import axios from 'axios';

// Access environment variable
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: `${BASE_URL}/api`, 
});

// Add a request interceptor to include the token
api.interceptors.request.use((config: any) => {
  const token = localStorage.getItem('token'); 
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/* ===========================
   DASHBOARD & ANALYTICS
   =========================== */
export const fetchDashboardOverview = async (): Promise<any> => {
  try {
    const response = await api.get('/teacher/dashboard/overview');
    return response.data; // { success: true, data: { metrics: {...}, upcomingSchedule: [...] } }
  } catch (error) {
    console.error("Error fetching dashboard overview:", error);
    return null;
  }
};
export const fetchAllBatches = async (): Promise<any[]> => {
  try {
    const response = await api.get('/teacher/batches'); 
    return response.data;
  } catch (error) {
    console.error("Error fetching batches:", error);
    return [];
  }
};

export const fetchCoursesByBatch = async (batchId: string): Promise<any[]> => {
  try {
    const response = await api.get(`/teacher/courses/batch/${batchId}`);
    return response.data;
  } catch (error) {
    console.error("Error fetching courses:", error);
    return [];
  }
};

export const fetchCourseAnalytics = async (courseId: string): Promise<any> => {
  try {
    const response = await api.get(`/teacher/analytics/course/${courseId}`);
    return response.data; 
  } catch (error) {
    console.error("Error fetching analytics:", error);
    return null;
  }
};

export const getTeacherProfile = async (): Promise<any> => {
  const response = await api.get('/teacher/dashboard');
  return response.data;
};

export const updateTeacherProfile = async (formData: FormData): Promise<any> => {
  const response = await api.put('/teacher/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const changeTeacherPassword = async (data: any): Promise<any> => {
  const response = await api.put('/teacher/change-password', {
    currentPassword: data.current,
    newPassword: data.new
  });
  return response.data;
};

/* ===========================
   CORE ACADEMIC DATA
   =========================== */

export const getTeacherSubjects = async (): Promise<any> => {
  const response = await api.get('/teacher/subjects');
  return response.data;
};

export const getTeacherBatches = async (): Promise<any> => {
  const response = await api.get('/teacher/batches');
  return response.data;
};

export const getBatches = async (): Promise<any> => {
  const response = await api.get('/teacher/batches');
  return response.data;
};

export const getCoursesByBatch = async (batchId: string): Promise<any> => {
  const response = await api.get(`/teacher/courses/batch/${batchId}`);
  return response.data;
};

export const getTeacherSubjectsForCourse = async (courseId: string): Promise<any> => {
  const response = await api.get(`/teacher/subjects/course/${courseId}`);
  return response.data;
};

export const getMyClassesForBatch = async (batchId: string): Promise<any> => {
  const response = await api.get(`/teacher/my-classes/${batchId}`);
  return response.data;
};

export const fetchMyCourses = async (): Promise<any> => {
  const response = await api.get('/teacher/courses/my-courses');
  return response.data;
};

export const getAcademicMappings = async (): Promise<any> => {
  try {
    const response = await api.get(`/teacher/mappings`);
    return response.data;
  } catch (error) {
    console.error("Error fetching academic mappings:", error);
    throw error;
  }
};

/* ===========================
   ANNOUNCEMENTS
   =========================== */

export const getTeacherAnnouncements = async (): Promise<any> => {
  const response = await api.get('/teacher/announcements');
  return response.data;
};

export const createTeacherAnnouncement = async (data: any): Promise<any> => {
  const response = await api.post('/teacher/announcements', data);
  return response.data;
};

export const updateTeacherAnnouncement = async (id: string, data: any): Promise<any> => {
  const response = await api.put(`/teacher/announcements/${id}`, data);
  return response.data;
};

export const deleteTeacherAnnouncement = async (id: string): Promise<any> => {
  const response = await api.delete(`/teacher/announcements/${id}`);
  return response.data;
};

export const togglePinTeacherAnnouncement = async (id: string): Promise<any> => {
  const response = await api.patch(`/teacher/announcements/${id}/pin`);
  return response.data;
};

/* ===========================
   ASSIGNMENTS MANAGEMENT
   =========================== */

export const createAssignment = async (data: any): Promise<any> => {
  const response = await api.post('/teacher/assignments', data);
  return response.data;
};

export const fetchTeacherAssignments = async (): Promise<any> => {
  const response = await api.get('/teacher/assignments');
  return response.data;
};

export const getAssignmentById = async (id: string): Promise<any> => {
  const response = await api.get(`/teacher/assignments/${id}`);
  return response.data;
};

export const updateAssignment = async (id: string, data: any): Promise<any> => {
  const response = await api.put(`/teacher/assignments/${id}`, data);
  return response.data;
};

export const deleteAssignment = async (id: string): Promise<any> => {
  const response = await api.delete(`/teacher/assignments/${id}`);
  return response.data;
};

/* ===========================
   STUDENT GROUPS
   =========================== */

export const fetchGroupsByCourse = async (courseId: string): Promise<any> => {
  const response = await api.get(`/teacher/groups/course/${courseId}`);
  return response.data;
};

export const fetchGroupById = async (groupId: string): Promise<any> => {
  const response = await api.get(`/teacher/groups/${groupId}`);
  return response.data;
};

export const createStudentGroup = async (data: { course_id: string; group_name: string; student_ids: string[] }): Promise<any> => {
  const response = await api.post('/teacher/groups', data);
  return response.data;
};

export const updateStudentGroup = async (groupId: string, data: { group_name?: string; student_ids?: string[] }): Promise<any> => {
  const response = await api.put(`/teacher/groups/${groupId}`, data);
  return response.data;
};

export const deleteStudentGroup = async (groupId: string): Promise<any> => {
  const response = await api.delete(`/teacher/groups/${groupId}`);
  return response.data;
};

/* ===========================
   STUDENTS & ENROLLMENT
   =========================== */

export const fetchStudentsByCourse = async (courseId: string): Promise<any> => {
  const response = await api.get(`/teacher/students/course/${courseId}`);
  return response.data;
};

export const getEnrolledStudents = async (courseId: string): Promise<any> => {
  const response = await api.get(`/teacher/students/course/${courseId}`);
  return response.data;
};

/* ===========================
   GRADING & SUBMISSIONS
   =========================== */

export const getAssignmentSubmissions = async (assignmentId: string): Promise<any> => {
  try {
    const response = await api.get(`/teacher/assignments/${assignmentId}/submissions`);
    return response.data;
  } catch (error) {
    console.error("Error fetching submissions:", error);
    throw error;
  }
};

export const gradeStudentSubmission = async (submissionId: string, grade: number, feedback: string): Promise<any> => {
  try {
    const response = await api.put(`/teacher/submissions/${submissionId}/grade`, {
      grade,
      feedback
    });
    return response.data;
  } catch (error) {
    console.error("Error grading submission:", error);
    throw error;
  }
};

export const deleteStudentGrade = async (submissionId: string): Promise<any> => {
  try {
    const response = await api.delete(`/teacher/submissions/${submissionId}/grade`);
    return response.data;
  } catch (error) {
    console.error("Error deleting grade:", error);
    throw error;
  }
};

/* ===========================
   ASSESSMENTS
   =========================== */

export const fetchAssessmentsByCourse = async (courseId: string): Promise<any> => {
  const response = await api.get(`/teacher/assessments/course/${courseId}`);
  return response.data;
};

export const createAssessment = async (data: any): Promise<any> => {
  const response = await api.post('/teacher/assessments/create', data);
  return response.data;
};

export const updateAssessment = async (id: string, data: any): Promise<any> => {
  const response = await api.put(`/teacher/assessments/${id}`, data);
  return response.data;
};

export const deleteAssessment = async (id: string): Promise<any> => {
  const response = await api.delete(`/teacher/assessments/${id}`);
  return response.data;
};

export const fetchSubmissionsByAssessment = async (assessmentId: string): Promise<any> => {
  const response = await api.get(`/teacher/assessments/${assessmentId}/submissions`);
  return response.data;
};

export const gradeDescriptiveQuestion = async (payload: { submission_id: string, question_id: string, marks_awarded: number }): Promise<any> => {
  const response = await api.post('/teacher/assessments/evaluate/manual', payload);
  return response.data;
};

export const deleteSubmission = async (submissionId: string): Promise<any> => {
  const response = await api.delete(`/teacher/assessments/submissions/${submissionId}/unlock`);
  return response.data;
};

export default api;