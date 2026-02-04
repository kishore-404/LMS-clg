import React, { useState, useEffect } from 'react';
// Ensure these paths match your project
import { 
  getTeacherBatches, 
  getCoursesByBatch, 
  getTeacherSubjectsForCourse 
} from '../../api/TeacherApi'; 

// --- 1. Interfaces (Updated to match your JSON structure) ---

interface Batch {
  _id: string;
  batch_year: string;
  status: string;
}

interface Course {
  _id: string;
  name: string;        
  course_name: string; // We will use this for display
  code: string;        // Can be empty string ""
  teacher_in_charge?: string;
  students_count?: number;
}

interface Subject {
  _id: string;
  title: string;
  subject_code: string;
  subject_type?: string;
}

const TeacherMappingViewer: React.FC = () => {
  // --- 2. State ---
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [selectedBatch, setSelectedBatch] = useState<string>('');
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  
  // UI States
  const [loadingBatches, setLoadingBatches] = useState<boolean>(true);
  const [loadingCourses, setLoadingCourses] = useState<boolean>(false);
  const [loadingSubjects, setLoadingSubjects] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  // --- 3. Initial Load ---
  useEffect(() => {
    const loadBatches = async () => {
      try {
        const data = await getTeacherBatches();
        setBatches(data);
      } catch (err) {
        console.error(err);
        setError('Failed to load academic batches.');
      } finally {
        setLoadingBatches(false);
      }
    };
    loadBatches();
  }, []);

  // --- 4. Handlers ---
  const handleBatchChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const batchId = e.target.value;
    setSelectedBatch(batchId);
    
    // Reset downstream
    setSelectedCourse('');
    setSubjects([]);
    setCourses([]);

    if (batchId) {
      setLoadingCourses(true);
      try {
        const data = await getCoursesByBatch(batchId);
        setCourses(data);
      } catch (err) {
        console.error(err);
        setError('Failed to load courses for this batch.');
      } finally {
        setLoadingCourses(false);
      }
    }
  };

  const handleCourseChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const courseId = e.target.value;
    setSelectedCourse(courseId);
    
    if (courseId) {
      setLoadingSubjects(true);
      try {
        const data = await getTeacherSubjectsForCourse(courseId);
        setSubjects(data);
      } catch (err) {
        console.error(err);
        setError('Failed to retrieve subject mappings.');
      } finally {
        setLoadingSubjects(false);
      }
    } else {
      setSubjects([]);
    }
  };

  // Helper: Get details of the currently selected course for the info bar
  const activeCourse = courses.find(c => c._id === selectedCourse);

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* HEADER */}
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">
            Class Mappings
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            View your assigned subjects and class details.
          </p>
        </div>

        {/* ERROR ALERT */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded shadow-sm">
            <div className="flex">
              <div className="flex-shrink-0">
                <span className="text-red-500">⚠️</span>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* MAIN FILTER CARD */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* Batch Selector */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700 uppercase tracking-wide">
                Academic Batch
              </label>
              <div className="relative">
                <select
                  value={selectedBatch}
                  onChange={handleBatchChange}
                  disabled={loadingBatches}
                  className="block w-full pl-4 pr-10 py-3 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-lg bg-gray-50 border hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <option value="">{loadingBatches ? "Loading..." : "Select Batch"}</option>
                  {batches.map((batch) => (
                    <option key={batch._id} value={batch._id}>
                      {batch.batch_year} — {batch.status}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Course Selector */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700 uppercase tracking-wide">
                Course / Class
              </label>
              <div className="relative">
                <select
                  value={selectedCourse}
                  onChange={handleCourseChange}
                  disabled={!selectedBatch || loadingCourses}
                  className="block w-full pl-4 pr-10 py-3 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-lg bg-gray-50 border hover:bg-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {loadingCourses ? "Loading Classes..." : "Select Course"}
                  </option>
                  {courses.map((course) => (
                    <option key={course._id} value={course._id}>
                      {course.course_name} 
                      {/* FIX: Only show code if it exists */}
                      {course.code ? ` (${course.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* COURSE INFO BAR (Shows only when a course is selected) */}
          {activeCourse && (
            <div className="bg-indigo-50 border-t border-indigo-100 px-6 py-4 grid grid-cols-2 gap-4 text-sm text-indigo-900">
              <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                <span className="font-semibold text-indigo-700">Class In-Charge:</span>
                <span>{activeCourse.teacher_in_charge || "Not Assigned"}</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                <span className="font-semibold text-indigo-700">Student Strength:</span>
                <span>{activeCourse.students_count || 0} Students</span>
              </div>
            </div>
          )}
        </div>

        {/* SUBJECTS RESULTS */}
        {selectedCourse && (
          <div className="animate-fade-in-up">
            <h3 className="text-xl font-bold text-gray-800 mb-5 flex items-center gap-2">
              <span className="h-6 w-1 bg-indigo-500 rounded-full"></span>
              Assigned Subjects
            </h3>

            {loadingSubjects ? (
              // Loading Skeleton
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-32 bg-gray-200 rounded-lg animate-pulse"></div>
                ))}
              </div>
            ) : subjects.length > 0 ? (
              // Subjects Grid
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {subjects.map((subject) => (
                  <div 
                    key={subject._id} 
                    className="group bg-white rounded-xl p-5 border border-gray-200 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all duration-200"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {subject.subject_code}
                      </span>
                      {subject.subject_type && (
                        <span className="text-xs text-gray-400 uppercase font-semibold tracking-wider">
                          {subject.subject_type}
                        </span>
                      )}
                    </div>
                    <h4 className="text-lg font-bold text-gray-900 mt-2 group-hover:text-indigo-600 transition-colors">
                      {subject.title}
                    </h4>
                   
                  </div>
                ))}
              </div>
            ) : (
              // Empty State
              <div className="text-center py-16 bg-white rounded-xl border border-dashed border-gray-300">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No subjects assigned</h3>
                <p className="mt-1 text-sm text-gray-500">You are not handling any subjects for this class.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherMappingViewer;