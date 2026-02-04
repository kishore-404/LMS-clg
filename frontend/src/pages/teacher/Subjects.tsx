import { useState, useEffect } from 'react';
import { 
  Search, 
  BookOpen, 
  Loader2, 
  Clock, 
  Tag, 
  CalendarDays,
  Filter,
  Eye,
  X
} from 'lucide-react';
import { getTeacherSubjects } from '../../api/TeacherApi';

// --- Types ---
interface Subject {
  _id: string;
  subject_id: number;
  title: string;
  subject_code: string;
  subject_type: string;
  credit_hours: number;
  description?: string;
  createdAt?: string;
}

export default function TeacherSubjects() {
  // --- State ---
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [filteredSubjects, setFilteredSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selection State (for Modal)
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  // --- Data Fetching ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await getTeacherSubjects();
        setSubjects(data);
        setFilteredSubjects(data);
      } catch (error) {
        console.error("Failed to fetch subjects", error);
        // Optional: Add toast notification here
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // --- Search Filtering ---
  useEffect(() => {
    if (!searchTerm) {
      setFilteredSubjects(subjects);
      return;
    }
    
    const lowerTerm = searchTerm.toLowerCase();
    const filtered = subjects.filter(
      (s) =>
        s.title.toLowerCase().includes(lowerTerm) ||
        (s.subject_code && s.subject_code.toLowerCase().includes(lowerTerm)) ||
        s.subject_type.toLowerCase().includes(lowerTerm)
    );
    setFilteredSubjects(filtered);
  }, [searchTerm, subjects]);

  // --- Badge Logic ---
  const getTypeColor = (type: string) => {
    const t = type.toUpperCase();
    if (t === 'CORE' || t === 'MAJOR') return 'bg-indigo-50 text-indigo-700 border-indigo-100';
    if (t === 'LAB' || t === 'PRACTICAL') return 'bg-rose-50 text-rose-700 border-rose-100';
    if (t === 'ELECTIVE') return 'bg-amber-50 text-amber-700 border-amber-100';
    return 'bg-slate-50 text-slate-700 border-slate-100';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-[#137ec2] mb-4" />
        <p className="text-gray-500 font-medium animate-pulse">Loading Curriculum...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50 pb-12 animate-fade-in">
      
      {/* --- Page Header --- */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-6 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-3">
                <div className="p-2 bg-blue-50 rounded-lg">
                  <BookOpen className="w-6 h-6 text-[#137ec2]" />
                </div>
                Subject Directory
              </h1>
              <p className="text-gray-500 text-sm mt-1 ml-12">
                View curriculum details, codes, and credit allocations.
              </p>
            </div>

            {/* Search Bar */}
            <div className="relative w-full md:w-80 group">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400 group-focus-within:text-[#137ec2] transition-colors" />
              </div>
              <input
                type="text"
                placeholder="Search subjects..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all placeholder:text-gray-400"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* --- Stats / Filters Bar --- */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#137ec2] text-white text-xs font-bold">
              {filteredSubjects.length}
            </span>
            <span className="text-sm font-medium text-gray-600">Total Subjects</span>
          </div>
          
          <button className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors shadow-sm">
            <Filter className="w-3 h-3" />
            Filter View
          </button>
        </div>

        {/* --- DESKTOP VIEW (Table) --- */}
        <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                  <th className="px-6 py-4 w-20">Code</th>
                  <th className="px-6 py-4">Subject Title</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Credits</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSubjects.length > 0 ? (
                  filteredSubjects.map((subject) => (
                    <tr 
                      key={subject.subject_id} 
                      onClick={() => setSelectedSubject(subject)}
                      className="group hover:bg-blue-50/30 transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-700 font-mono border border-gray-200 group-hover:bg-white group-hover:border-blue-200 transition-colors">
                          {subject.subject_code || '---'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-gray-900 group-hover:text-[#137ec2] transition-colors">
                            {subject.title}
                          </span>
                          {subject.description && (
                            <span className="text-xs text-gray-500 line-clamp-1 max-w-[250px] mt-0.5">
                              {subject.description}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border tracking-wide ${getTypeColor(subject.subject_type)}`}>
                          {subject.subject_type}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 text-gray-600 text-sm font-medium">
                          <Clock className="w-4 h-4 text-gray-400" />
                          {subject.credit_hours}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button className="text-gray-400 hover:text-[#137ec2] transition-colors p-2 hover:bg-blue-50 rounded-full">
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center justify-center text-gray-400">
                        <BookOpen className="w-12 h-12 mb-3 text-gray-200" />
                        <p className="text-gray-900 font-medium">No subjects found</p>
                        <p className="text-sm mt-1">Try adjusting your search terms</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* --- MOBILE VIEW (Grid Cards) --- */}
        <div className="md:hidden grid grid-cols-1 gap-4">
          {filteredSubjects.length > 0 ? (
            filteredSubjects.map((subject) => (
              <div 
                key={subject.subject_id}
                onClick={() => setSelectedSubject(subject)}
                className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 active:scale-[0.98] transition-transform cursor-pointer relative overflow-hidden"
              >
                {/* Decorative background accent */}
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-gray-50 to-blue-50 rounded-bl-full -mr-4 -mt-4 opacity-50" />

                <div className="flex justify-between items-start mb-3 relative z-10">
                  <div className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border tracking-wide uppercase ${getTypeColor(subject.subject_type)}`}>
                    {subject.subject_type}
                  </div>
                  <span className="text-xs font-mono font-medium text-gray-400 bg-gray-50 px-2 py-1 rounded">
                    {subject.subject_code}
                  </span>
                </div>

                <h3 className="font-bold text-gray-900 text-lg mb-1 relative z-10">{subject.title}</h3>
                
                <div className="flex items-center gap-4 mt-4 text-sm text-gray-600 relative z-10">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#137ec2]" />
                    <span className="font-medium">{subject.credit_hours} Hrs</span>
                  </div>
                  <div className="h-4 w-px bg-gray-200" />
                  <div className="flex items-center gap-1.5">
                    <CalendarDays className="w-4 h-4 text-gray-400" />
                    <span>Added {subject.createdAt ? new Date(subject.createdAt).toLocaleDateString() : 'N/A'}</span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-300">
               <p className="text-gray-500">No subjects match your search.</p>
            </div>
          )}
        </div>
      </div>

      {/* --- DETAIL MODAL --- */}
      {selectedSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setSelectedSubject(null)}
          />
          
          {/* Content */}
          <div className="relative bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden animate-slide-up flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="bg-[#002147] px-6 py-5 flex items-start justify-between shrink-0">
              <div>
                <h2 className="text-xl font-bold text-white leading-tight pr-8">{selectedSubject.title}</h2>
                <div className="flex items-center gap-2 mt-2">
                  <span className="bg-white/10 text-white/90 px-2 py-0.5 rounded text-xs font-mono border border-white/20">
                    {selectedSubject.subject_code || 'NO CODE'}
                  </span>
                  <span className="text-white/40 text-xs">•</span>
                  <span className="text-white/80 text-xs font-medium uppercase tracking-wider">
                    {selectedSubject.subject_type}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedSubject(null)}
                className="text-white/60 hover:text-white bg-white/5 hover:bg-white/20 p-2 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              
              {/* Description Box */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5" /> Description
                </label>
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 text-sm text-gray-700 leading-relaxed">
                  {selectedSubject.description || <span className="text-gray-400 italic">No description available for this subject.</span>}
                </div>
              </div>

              {/* Grid Details */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-gray-100 bg-white shadow-sm">
                  <div className="flex items-center gap-2 text-gray-400 mb-1">
                    <Clock className="w-4 h-4" />
                    <span className="text-xs font-bold uppercase">Credits</span>
                  </div>
                  <p className="text-lg font-bold text-gray-900">{selectedSubject.credit_hours} <span className="text-sm font-normal text-gray-500">Hours</span></p>
                </div>
                
                <div className="p-4 rounded-xl border border-gray-100 bg-white shadow-sm">
                  <div className="flex items-center gap-2 text-gray-400 mb-1">
                    <Tag className="w-4 h-4" />
                    <span className="text-xs font-bold uppercase">Category</span>
                  </div>
                  <p className="text-lg font-bold text-gray-900 capitalize">{selectedSubject.subject_type}</p>
                </div>
              </div>

              {/* Footer Info */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-100 text-xs text-gray-400">
                <span>System ID: #{selectedSubject.subject_id}</span>
                <span className="flex items-center gap-1">
                   Created: {selectedSubject.createdAt ? new Date(selectedSubject.createdAt).toLocaleDateString() : 'N/A'}
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
              <button 
                onClick={() => setSelectedSubject(null)}
                className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 font-medium rounded-xl hover:bg-gray-50 transition-colors shadow-sm text-sm"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}