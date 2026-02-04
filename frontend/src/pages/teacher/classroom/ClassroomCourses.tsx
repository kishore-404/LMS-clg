import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BookOpen, Users, ChevronLeft, ChevronRight, Search, GraduationCap } from 'lucide-react';
import { getCoursesByBatch } from '../../../api/TeacherApi';

// 1. Updated Interface to match your API response
interface Course {
  _id: string;
  course_name: string;
  code: string; // API returns "code", not "course_code"
  teacher_in_charge: string; // API returns a string, not an object
  students_count: number;
}

export default function ClassroomCourses() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (batchId) fetchCourses();
  }, [batchId]);

  const fetchCourses = async () => {
    try {
      const data = await getCoursesByBatch(batchId!);
      setCourses(data);
    } catch (error) {
      console.error("Failed to load courses");
    } finally {
      setLoading(false);
    }
  };

  // 2. Updated filter to use 'code' instead of 'course_code'
  const filteredCourses = courses.filter(c => 
    c.course_name.toLowerCase().includes(search.toLowerCase()) || 
    (c.code && c.code.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div></div>;

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Navigation Header */}
        <div>
          <button 
            onClick={() => navigate(-1)} 
            className="flex items-center text-sm text-gray-500 hover:text-blue-600 mb-4 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Batches
          </button>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Class Selection</h1>
              <p className="text-gray-500 mt-1">Select a class to view enrolled students.</p>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search classes..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2 w-full sm:w-64 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
              />
            </div>
          </div>
        </div>

        {/* Courses Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.length > 0 ? filteredCourses.map((course) => (
            <div 
              key={course._id}
              onClick={() => navigate(`/teacher/classroom/course/${course._id}`)}
              className="group bg-white rounded-xl border border-gray-200 p-0 shadow-sm hover:shadow-lg hover:border-blue-200 transition-all duration-200 cursor-pointer overflow-hidden flex flex-col"
            >
              <div className="h-2 bg-blue-600 w-0 group-hover:w-full transition-all duration-300" />
              
              <div className="p-6 flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                     <h3 className="font-bold text-gray-900 group-hover:text-blue-700 transition-colors">
                       {course.course_name}
                     </h3>
                     {/* Added Code display if available */}
                     {course.code && <span className="text-xs text-gray-400">{course.code}</span>}
                  </div>
                </div>

                <div className="space-y-2 text-sm text-gray-600">
                   <div className="flex items-center gap-2">
                     <Users className="w-4 h-4 text-gray-400" />
                     {/* 3. Updated to show actual student count */}
                     <span>{course.students_count} Students</span>
                   </div>
                   <div className="flex items-center gap-2">
                     <GraduationCap className="w-4 h-4 text-gray-400" />
                     {/* 4. Updated to render simple string directly */}
                     <span className="truncate">Teacher: {course.teacher_in_charge || 'Unassigned'}</span>
                   </div>
                </div>
              </div>

              <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 flex justify-between items-center text-sm font-medium text-gray-600 group-hover:text-blue-700 transition-colors">
                <span>Enter Classroom</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          )) : (
            <div className="col-span-full py-16 text-center text-gray-500 bg-white rounded-xl border border-dashed">
              No classes found matching "{search}"
            </div>
          )}
        </div>
      </div>
    </div>
  );
}