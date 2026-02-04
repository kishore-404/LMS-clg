import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStudentSubjects, getStudentProfile, type Subject } from '../../../api/StudentApi'; 
import { Search, BookOpen, Loader2 } from 'lucide-react';

// ==========================================
// UI HELPER: Theme & Image Logic
// ==========================================
const getSubjectTheme = (title: string, type: string = '') => {
  const searchStr = `${title} ${type}`.toLowerCase();
  
  if (searchStr.includes('math')) return { image: '1635070041078-e363dbe005cb', color: 'from-blue-900 to-blue-800' };
  if (searchStr.includes('science') || searchStr.includes('lab')) return { image: '1532094349884-543bc11b234d', color: 'from-emerald-900 to-emerald-800' };
  if (searchStr.includes('tech') || searchStr.includes('code')) return { image: '1555066931-4365d14bab8c', color: 'from-slate-900 to-slate-800' };
  if (searchStr.includes('art') || searchStr.includes('design')) return { image: '1513364776144-60967b0f800f', color: 'from-purple-900 to-purple-800' };
  if (searchStr.includes('business')) return { image: '1460925895917-afdab827c52f', color: 'from-amber-900 to-amber-800' };
  
  return { image: '1497633762265-9d179a990aa6', color: 'from-gray-900 to-gray-800' };
};

const getOptimizedImageUrl = (imageId: string) => {
  return `https://images.unsplash.com/photo-${imageId}?auto=format&fit=crop&w=800&q=80`;
};

// ==========================================
// COMPONENT
// ==========================================

const SubjectDashboard: React.FC = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [batchName, setBatchName] = useState<string>(''); 
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        
        // 1. Fetch Data
        const [subjectsData, profileResponse] = await Promise.all([
          getStudentSubjects(),
          getStudentProfile()
        ]);

        setSubjects(subjectsData);

        // 2. FIX: Access the nested profile object correctly
        // The API returns { success: true, profile: { ... } }
        const profile = profileResponse.profile || profileResponse; 

        if (profile && profile.batch) {
             // Access 'batch_year' from the populated batch object
             const bYear = typeof profile.batch === 'object' 
                ? profile.batch.batch_year 
                : profile.batch; // fallback if string
             setBatchName(bYear || "Unknown Batch");
        } else {
             setBatchName("Batch info missing");
        }

      } catch (error) {
        console.error("Failed to fetch dashboard data", error);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  const filteredSubjects = useMemo(() => {
    return subjects.filter(sub => 
      sub.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      sub.subject_code.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [subjects, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 flex items-center justify-center">
        <div className="flex flex-col items-center">
           <Loader2 className="h-10 w-10 text-blue-600 animate-spin mb-3" />
           <p className="text-gray-500 font-medium">Loading your classes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1600px] mx-auto">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-800 tracking-tight">
              Enrolled Subjects
            </h1>
            <p className="text-sm text-gray-500 mt-1 font-medium bg-blue-50 text-blue-700 px-3 py-1 rounded-full w-fit">
              {batchName}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Search classes..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
            />
          </div>
        </div>
        
        {/* Grid Layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredSubjects.map((sub) => {
            const theme = getSubjectTheme(sub.title, sub.subject_type);
            const bgImage = getOptimizedImageUrl(theme.image);

            return (
              <div 
                key={sub._id}
                onClick={() => navigate(`${sub._id}`)} 
                className="group flex flex-col bg-white rounded-xl overflow-hidden cursor-pointer shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 border border-gray-200 h-[320px]"
              >
                {/* Header Image Area */}
                <div className="relative h-32 shrink-0">
                  <div 
                    className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                    style={{ backgroundImage: `url(${bgImage})` }}
                  />
                  <div className={`absolute inset-0 bg-gradient-to-r ${theme.color} opacity-90 mix-blend-multiply`} />
                  
                  <div className="relative h-full p-5 flex flex-col justify-between z-10">
                    <div className="flex justify-between items-start">
                      <h2 className="text-xl font-bold text-white leading-tight line-clamp-2 hover:underline decoration-2 underline-offset-4 w-10/12">
                        {sub.title}
                      </h2>
                    </div>
                    <p className="text-white/90 text-sm font-medium tracking-wide">
                      {sub.subject_code}
                    </p>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between bg-white relative">
                  <div className="absolute top-0 right-5 -mt-6">
                    <div className="h-12 w-12 rounded-full border-4 border-white bg-gray-100 flex items-center justify-center text-gray-500 shadow-sm">
                       <span className="font-bold text-xs text-gray-600">
                         {sub.title.slice(0, 2).toUpperCase()}
                       </span>
                    </div>
                  </div>

                  <div className="mt-2 space-y-3">
                    <div className="flex items-center gap-2">
                       <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs font-semibold uppercase tracking-wider">
                         {sub.subject_type || 'Course'}
                       </span>
                    </div>
                    <p className="text-sm text-gray-500 line-clamp-3 leading-relaxed">
                      {sub.description || "No description provided for this subject."}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Empty State */}
        {!loading && subjects.length === 0 && (
          <div className="text-center py-24 bg-white rounded-xl border-2 border-dashed border-gray-200">
            <BookOpen className="h-12 w-12 mx-auto text-gray-300 mb-3" />
            <h3 className="text-lg font-medium text-gray-900">No subjects found</h3>
            <p className="text-gray-500 max-w-sm mx-auto mt-2">
              You are not enrolled in any subjects for <strong>{batchName}</strong>. Please contact your administrator if this is an error.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SubjectDashboard;