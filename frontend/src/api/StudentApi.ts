import axios from 'axios';

// --- Configuration ---
// 1. Get the base domain (e.g., http://localhost:5000)
const ENV_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// 2. Explicitly append '/api' so requests go to http://localhost:5000/api/...
const BASE_URL = `${ENV_URL}/api`;

const api = axios.create({
  baseURL: BASE_URL, 
});

// Add a request interceptor to include the token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token'); 
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// --- Interfaces ---

export interface Subject {
  _id: string;
  subject_id: number;
  title: string;
  subject_code: string;
  subject_type: string;
  credit_hours: number;
  description?: string;
  createdAt?: string;
}
export interface Teacher {
  name: string;
  profile_image?: string;
}

export interface TeacherMapping {
  subject_name: string;
  subject_code: string;
  subject_type: string;
  teacher_name: string;
  teacher_email: string;
  teacher_image: string | null;
}
export interface Assessment {
  _id: string;
  title: string;
  total_marks: number;
  obtained_marks?: number; // From your JSON root
  submission?: {
    status: string;
    obtained_marks: number; // From your JSON submission object
    is_fully_graded: boolean;
  };
  status: string;
  createdAt: string;
  questions?: any[];
}

export interface MyTeachersResponse {
  student_name: string;
  course_id: string;
  mappings: TeacherMapping[];
}

export interface AssignmentAttachment {
  file_name: string;
  file_url: string;
  file_type?: string;
  _id?: string;
}

export interface Assignment {
  _id: string;
  title: string;
  description: string;
  subject: {
    _id: string;
    title: string;
    subject_code: string;
  };
  teacher: {
    name: string;
    profile_image?: string;
  };
  due_date: string;
  total_marks: number;
  attachments: AssignmentAttachment[];
  
 submission_status: 'PENDING' | 'SUBMITTED' | 'LATE' | 'GRADED' | 'MISSING' | 'RESUBMITTED';
  is_late: boolean;
  grade: number | null;
  feedback?: string;
  createdAt: string;
  // Existing submission data (if any)
  submission_data?: {
    _id: string;
    attachments: AssignmentAttachment[];
    description: string;
    submitted_at: string;
  };
}

export interface SubmissionPayload {
  assignment_id: string;
  description?: string;
  attachments?: AssignmentAttachment[];
}

export interface AssignmentDetailResponse {
  assignment: Assignment;
  submission: {
    _id: string;
    description: string;
    attachments: AssignmentAttachment[];
    submitted_at: string;
    grade: number | null;
    feedback: string;
    status: string;
  } | null;
}

export interface Announcement {
  _id: string;
  title: string;
  content: string;
  is_pinned: boolean;
  scheduled_at: string;
  created_by: {
    name: string;
    role: string;
    profile_image?: string;
  };
  created_at: string;
  target_courses?: {
    course_name: string;
  }[];
}
// studentApi.ts

// --- Types ---

export interface DashboardStats {
  metrics: {
    assignmentCompletion: number;
    pendingPersonalTasks: number;
    attendance: number;
  };
  upNext: {
    assignments: Array<{ _id: string; title: string; dueDate: string; subject: any }>;
    assessments: Array<{ _id: string; title: string; date: string; type: string }>;
  };
  greeting: string;
}

export interface Note {
  _id: string;
  title: string;
  content: string;
  color: string;
  isPinned: boolean;
}

export interface PersonalTask {
  _id: string;
  task: string;
  isCompleted: boolean;
  dueDate?: string;
  priority: 'low' | 'medium' | 'high';
}

export interface Event {
  _id: string;
  title: string;
  description: string;
  event_type: 'workshop' | 'seminar' | 'webinar' | 'other';
  start_date: string; // ISO Date string
  end_date: string;
  max_participants: number;
  registration_link?: string;
  target_batch?: {
    _id: string;
    batch_name: string;
  };
  target_courses: Array<{
    _id: string;
    course_name: string;
  }>;
  status: 'published' | 'draft';
}
// --- API Functions ---

// 1. Profile & Settings
export const getStudentProfile = async () => {
  const response = await api.get('/student/profile');
  return response.data;
};

export const changeStudentPassword = async (passwords: { current: string; new: string }) => {
  const response = await api.put('/student/change-password', passwords);
  return response.data;
};

// 2. Subjects & Teachers
export const getStudentSubjects = async (): Promise<Subject[]> => {
  const response = await api.get('/student/subjects');
  return response.data;
};

export const getStudentSubjectDetails = async (id: number): Promise<Subject> => {
  const response = await api.get(`/student/subjects/${id}`);
  return response.data;
};

export const getMySubjectTeachers = async (): Promise<MyTeachersResponse> => {
  const response = await api.get('/student/my-teachers');
  return response.data;
};

// 3. Assignments
export const getStudentAssignments = async (): Promise<Assignment[]> => {
  const response = await api.get('/student/assignments');
  return response.data;
};

export const getAssignmentDetails = async (id: string): Promise<AssignmentDetailResponse> => {
  const response = await api.get(`/student/assignments/${id}`);
  return response.data;
};

export const submitAssignment = async (data: SubmissionPayload) => {
  const response = await api.post('/student/assignments/submit', data);
  return response.data;
};

export const unsubmitAssignment = async (assignmentId: string) => {
  const response = await api.delete(`/student/assignments/submit/${assignmentId}`);
  return response.data;
};

// 4. File Upload (Helper)
export const uploadFile = async (file: File) => {
  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await api.post(`/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data; 
  } catch (error) {
    console.error("Upload failed", error);
    throw error;
  }
};

// 5. Announcements
export const fetchStudentAnnouncements = async () => {
  const response = await api.get<Announcement[]>('/student/announcements');
  return response.data;
};

// 6. Assessments (Tests)
export const fetchStudentAssessments = async () => {
  const response = await api.get(`/student/assessments`);
  return response.data;
};

export const startAssessment = async (id: string) => {
  const response = await api.get(`/student/assessments/${id}/take`);
  return response.data;
};

export const submitAssessment = async (payload: { 
  assessment_id: string, 
  responses: any[], 
  is_terminated?: boolean 
}) => {
  const response = await api.post(`/student/assessments/submit`, payload);
  return response.data;
};


// --- API Functions ---

// 1. Dashboard Stats
export const getDashboardStats = async () => {
  const response = await api.get('/student/dashboard/stats');
  return response.data;
};

// 2. Quick Notes
export const getNotes = async () => {
  const response = await api.get('/student/dashboard/notes');
  return response.data;
};

export const createNote = async (data: { title: string; content: string; color?: string }) => {
  const response = await api.post('/student/dashboard/notes', data);
  return response.data;
};

export const deleteNote = async (noteId: string) => {
  const response = await api.delete(`/student/dashboard/notes/${noteId}`);
  return response.data;
};

// 3. Personal To-Dos
export const getTasks = async () => {
  const response = await api.get('/student/dashboard/todos');
  return response.data;
};

export const createTask = async (data: { task: string; priority?: string }) => {
  const response = await api.post('/student/dashboard/todos', data);
  return response.data;
};

export const toggleTask = async (taskId: string) => {
  const response = await api.patch(`/student/dashboard/todos/${taskId}/toggle`);
  return response.data;
};
export const deleteTask = async (taskId: string) => {
  const response = await api.delete(`/student/dashboard/todos/${taskId}`);
  return response.data;
};
export const getStudentEvents = async (): Promise<Event[]> => {
  const response = await api.get('/student/events');
  return response.data;
};

export const getStudentEventById = async (id: string): Promise<Event> => {
  const response = await api.get(`/student/events/${id}`);
  return response.data;
};

// Export the axios instance as default just in case
export default api;