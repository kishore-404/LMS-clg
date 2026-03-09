import axios from 'axios';

// Access environment variable (Vite approach)
const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: API_URL,
});

// Add token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
export interface Teacher {
  user_seq_id: number | string;
  user_id: string;
  name: string;
  email: string;
  designation: string;

  gender?: string;
  date_of_birth?: string;
  institution?: string;
  profile_image?: string;

  department?: {
    department_name?: string;
    course?: string;
    shift?: string;
  };

  education?: {
    degree?: string;
    specialization?: string;
    institution?: string;
    year_of_passing?: string;
  };
}


export const getAdminProfile = async () => {
  // Matches: router.get("/dashboard", ...) in your backend
  const response = await api.get('/api/admin/dashboard'); 
  return response.data;
};
export const getAdminCourseAnalytics = async (courseId: string) => {
  const response = await api.get(`/api/admin/analytics/course/${courseId}`);
  return response.data;
};
export const updateAdminProfile = async (formData: FormData) => {
  // Matches: router.put("/profile", ...) in your backend
  const response = await api.put('/api/admin/profile', formData, {
    headers: {
      'Content-Type': 'multipart/form-data', // Required for file upload
    },
  });
  return response.data;
};

export const bulkUploadStudents = async (formData: FormData) => {
  // Matches: router.post("/students/bulk-upload", ...) in your backend
  const response = await api.post('/api/admin/students/bulk-upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const changeAdminPassword = async (passwords: { current: string; new: string }) => {
  const response = await api.put('/api/admin/change-password', {
    currentPassword: passwords.current,
    newPassword: passwords.new
  });
  return response.data;
};

/* ================================
   NEW TEACHER CRUD FUNCTIONS
   ================================ */

// Get all teachers
export const getTeachers = async () => {
  const response = await api.get('/api/admin/teachers');
  return response.data;
};

// Create new teacher
export const createTeacher = async (formData: FormData) => {
  const response = await api.post('/api/admin/teachers', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// Update existing teacher (ID is the custom user_id like 'TCH-001')
export const updateTeacher = async (numeric_id: string, formData: FormData) => {
  const response = await api.put(`/api/admin/teachers/${numeric_id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// Delete teacher
export const deleteTeacher = async (id: string) => {
  const response = await api.delete(`/api/admin/teachers/${id}`);
  return response.data;
};

// Get all subjects
export const getSubjects = async () => {
  const response = await api.get('/api/admin/subjects');
  return response.data;
};

// Create new subject
export const createSubject = async (subjectData: any) => {
  const response = await api.post('/api/admin/subjects', subjectData);
  return response.data;
};

// Update existing subject
// Note: We use subject_id (number) as the identifier
export const updateSubject = async (subject_id: number, subjectData: any) => {
  const response = await api.put(`/api/admin/subjects/${subject_id}`, subjectData);
  return response.data;
};

// Delete subject
export const deleteSubject = async (subject_id: number) => {
  const response = await api.delete(`/api/admin/subjects/${subject_id}`);
  return response.data;
};

export const getBatches = async () => {
  const response = await api.get('/api/admin/classes/batches');
  return response.data;
};

export const createBatch = async (batchData: { batch_year: string; status: string }) => {
  const response = await api.post('/api/admin/classes/batches', batchData);
  return response.data;
};

export const updateBatch = async (batchId: string, batchData: { batch_year?: string; status?: string }) => {
  const response = await api.put(`/api/admin/classes/batches/${batchId}`, batchData);
  return response.data;
}

export const deleteBatch = async (id: string) => {
  const response = await api.delete(`/api/admin/classes/batches/${id}`);
  return response.data;
};

// --- Courses ---

export const getCoursesByBatch = async (batchId: string) => {
  const response = await api.get(`/api/admin/classes/courses/${batchId}`);
  return response.data;
};

export const createCourse = async (courseData: any) => {
  const response = await api.post('/api/admin/classes/courses', courseData);
  return response.data;
};
export const updateCourse = async (courseId: string, courseData: any) => {
  const response = await api.put(`/api/admin/classes/courses/${courseId}`, courseData);
  return response.data;
};

export const deleteCourse = async (id: string) => {
  const response = await api.delete(`/api/admin/classes/courses/${id}`);
  return response.data;
};

export const getStudentsByClass = async (courseId: string) => {
  const response = await api.get(`/api/admin/students/course/${courseId}`);
  return response.data;
};

export const getClassAnalytics = async (courseId: string) => {
  const response = await api.get(`/api/admin/students/analytics/${courseId}`);
  return response.data;
};

export const createStudent = async (studentData: FormData) => {
  const response = await api.post('/api/admin/students', studentData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const updateStudent = async (numeric_id: number | string, studentData: FormData) => {
  const response = await api.put(`/api/admin/students/${numeric_id}`, studentData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// ✅ FIX: Allow numeric_id (number) for delete
export const deleteStudent = async (numeric_id: number | string) => {
  const response = await api.delete(`/api/admin/students/${numeric_id}`);
  return response.data;
};

export const getMappings = async () => {
  const response = await api.get('/api/admin/academic-mappings');
  return response.data;
};

export const createMapping = async (data: { course_id: string; subject_id: string; teacher_id: string }) => {
  const response = await api.post('/api/admin/academic-mappings', data);
  return response.data;
};

export const updateMapping = async (id: string, data: { course_id: string; subject_id: string; teacher_id: string }) => {
  const response = await api.put(`/api/admin/academic-mappings/${id}`, data);
  return response.data;
};

export const deleteMapping = async (id: string) => {
  const response = await api.delete(`/api/admin/academic-mappings/${id}`);
  return response.data;
};

/* --- Helper for Courses Dropdown --- */
// You need a way to get ALL courses for the dropdown. 
// If this endpoint doesn't exist in your backend, you might need to create it 
// or fetch batches first and then map courses. 
// For now, I'm assuming a generic GET route exists or you can add it.
export const getAllCourses = async () => {
  // If you don't have a specific "all courses" route, you might use getCoursesByBatch loop
  // But ideally, your backend should support: GET /api/admin/classes/courses/all
  const response = await api.get('/api/admin/classes/courses'); 
  return response.data;
};

export const getAnnouncements = async () => {
  const response = await api.get('/api/admin/announcements');
  return response.data;
};

// Create a new announcement
export const createAnnouncement = async (data: any) => {
  const response = await api.post('/api/admin/announcements', data);
  return response.data;
};

// Update an existing announcement
export const updateAnnouncement = async (id: string, data: any) => {
  const response = await api.put(`/api/admin/announcements/${id}`, data);
  return response.data;
};

// Delete an announcement
export const deleteAnnouncement = async (id: string) => {
  const response = await api.delete(`/api/admin/announcements/${id}`);
  return response.data;
};

// Toggle the pinned status of an announcement
export const togglePinAnnouncement = async (id: string) => {
  const response = await api.patch(`/api/admin/announcements/${id}/pin`);
  return response.data;
};

// --- CHAT API ---

export const getChatUsers = async () => {
  const response = await api.get('/api/chat/users');
  return response.data;
};

export const getChatHistory = async (partnerId: string) => {
  const response = await api.get(`/api/chat/history/${partnerId}`);
  return response.data;
};

export const sendMessage = async (receiverId: string, content: string) => {
  const response = await api.post('/api/chat/send', { receiver_id: receiverId, content });
  return response.data;
};

export const editMessage = async (messageId: string, content: string) => {
  const response = await api.put(`/api/chat/${messageId}`, { content });
  return response.data;
};

export const deleteMessage = async (messageId: string) => {
  const response = await api.delete(`/api/chat/${messageId}`);
  return response.data;
};
interface LogParams {
  page?: number;
  limit?: number;
  action?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
}

export const getActivityLogs = async (params: LogParams) => {
  // Convert params to query string
  const query = new URLSearchParams();
  if (params.page) query.append('page', params.page.toString());
  if (params.limit) query.append('limit', params.limit.toString());
  if (params.action && params.action !== 'ALL') query.append('action', params.action);
  if (params.userId) query.append('userId', params.userId);
  
  const response = await api.get(`/api/admin/activity-logs?${query.toString()}`);
  return response.data;
};

export const getAIInsightsData = async () => {
  const response = await api.get('/api/admin/ai/insights');
  return response.data;
};
// Export the api instance in case specific components need direct access


export const createEvent = async (eventData: any) => {
  const response = await api.post('/api/events', eventData);
  return response.data;
};

export const updateEvent = async (id: string, eventData: any) => {
  const response = await api.put(`/api/events/${id}`, eventData);
  return response.data;
};

export const deleteEvent = async (id: string) => {
  const response = await api.delete(`/api/events/${id}`);
  return response.data;
};

// --- Helpers for Dropdowns ---

export const getAllBatches = async () => {
  // Matches: /api/admin/classes + /batches
  const response = await api.get('/api/admin/classes/batches'); 
  return response.data;
};


// Keep your event routes as they were (assuming they are in a different file/router)
export const getAllEvents = async () => {
  const response = await api.get('/api/events');
  return response.data;
};

export const getBatchAnalytics = async () => {
  // Returns array: [{ name: '2025', student_count: 40, avg_score: 78 }, ...]
  const response = await api.get('/api/admin/analytics/batch-performance');
  return response.data;
};

export const getAdminNotes = async () => (await api.get('/api/admin/notes')).data;
export const createAdminNote = async (data: any) => (await api.post('/api/admin/notes', data)).data;
export const deleteAdminNote = async (id: string) => (await api.delete(`/api/admin/notes/${id}`)).data;

export const getAdminTasks = async () => (await api.get('/api/admin/todos')).data;
export const createAdminTask = async (data: any) => (await api.post('/api/admin/todos', data)).data;
export const toggleAdminTask = async (id: string) => (await api.patch(`/api/admin/todos/${id}`)).data;
export const deleteAdminTask = async (id: string) => (await api.delete(`/api/admin/todos/${id}`)).data;

export const DgetClassAnalytics = async (courseId: string) => {
  const response = await api.get(`/api/admin/analytics/class/${courseId}`);
  return response.data;
};
export default api;
