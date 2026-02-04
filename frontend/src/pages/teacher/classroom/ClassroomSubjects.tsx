import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Book, ChevronLeft, ChevronRight, Search, AlertCircle } from 'lucide-react';
import { getTeacherSubjectsForCourse } from '../../../api/TeacherApi'; 

interface Subject {
  _id: string;
  title: string;
  subject_code: string;
  subject_type: string;
}

export default function ClassroomSubjects() {
  const { batchId, courseId } = useParams(); 
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (courseId) fetchSubjects();
  }, [courseId]);

  const fetchSubjects = async () => {
    try {
      const data = await getTeacherSubjectsForCourse(courseId!);
      setSubjects(data);
    } catch (error) {
      console.error("Failed to load subjects");
    } finally {
      setLoading(false);
    }
  };

  const filteredSubjects = subjects.filter(s => 
    s.title.toLowerCase().includes(search.toLowerCase()) || 
    s.subject_code.toLowerCase().includes(search.toLowerCase())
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
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Courses
          </button>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Subject Selection</h1>
              <p className="text-gray-500 mt-1">Select a subject to manage assignments & students.</p>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search subjects..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2 w-full sm:w-64 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white"
              />
            </div>
          </div>
        </div>

        {/* Subjects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSubjects.length > 0 ? filteredSubjects.map((subject) => (
            <div 
              key={subject._id}
             onClick={() =>
  navigate(
    `/teacher/classroom/course/${courseId}/subject/${subject._id}`,
    {
      state: {
        batchId,
        courseId,
        subjectId: subject._id,
      },
    }
  )
}

              className="group bg-white rounded-xl border border-gray-200 p-0 shadow-sm hover:shadow-lg hover:border-purple-200 transition-all duration-200 cursor-pointer overflow-hidden flex flex-col"
            >
              <div className="h-2 bg-purple-600 w-0 group-hover:w-full transition-all duration-300" />
              
              <div className="p-6 flex-1">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600">
                    <Book className="w-6 h-6" />
                  </div>
                  <div>
                     <h3 className="font-bold text-gray-900 group-hover:text-purple-700 transition-colors text-lg">
                       {subject.title}
                     </h3>
                     <span className="text-xs font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                       {subject.subject_code}
                     </span>
                  </div>
                </div>

                <div className="mt-2 text-sm text-gray-500">
                  Type: <span className="font-medium text-gray-700">{subject.subject_type || 'General'}</span>
                </div>
              </div>

              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-between items-center text-sm font-medium text-gray-600 group-hover:text-purple-700 transition-colors">
                <span>Manage Class</span>
                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          )) : (
            <div className="col-span-full py-16 text-center text-gray-500 bg-white rounded-xl border border-dashed flex flex-col items-center">
              <AlertCircle className="w-10 h-10 text-gray-300 mb-2"/>
              <p>No subjects found. You might not be assigned to teach any subjects for this course.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}