import { useState, useEffect } from 'react';
import { 
  Loader2, 
  Mail, 
  User as UserIcon, 
  GraduationCap, 
  Search,
  School,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type {Variants } from 'framer-motion';
import { getMySubjectTeachers, type TeacherMapping } from '../../api/StudentApi';

// Access env variable for image base URL
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export default function MyTeachers() {
  const [mappings, setMappings] = useState<TeacherMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await getMySubjectTeachers();
        setMappings(data.mappings);
      } catch (err: any) {
        console.error("Failed to fetch teachers", err);
        setError(err.response?.data?.message || "Failed to load teacher data.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Filter Logic
  const filteredMappings = mappings.filter(m => 
    m.subject_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.teacher_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.subject_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Animation Variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants : Variants = {
    hidden: { y: 20, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: { type: "spring", stiffness: 50 } 
    }
  };

  // Helper for Badge Colors
  const getSubjectTypeStyle = (type: string) => {
    const t = type?.toUpperCase() || '';
    if (t === 'CORE' || t === 'MAJOR') return 'bg-indigo-100 text-indigo-700 border-indigo-200';
    if (t === 'LAB' || t === 'PRACTICAL') return 'bg-rose-100 text-rose-700 border-rose-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-[#137ec2] mb-4" />
        <p className="text-gray-500 font-medium animate-pulse">Loading Faculty Details...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4">
        <div className="bg-red-50 p-4 rounded-full mb-4">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-2">Unable to Load Data</h3>
        <p className="text-gray-500 max-w-md">{error}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50 pb-12">
      
      {/* --- Page Header --- */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 py-8 rounded-xl top-0 z-20 shadow-sm/50 backdrop-blur-xl bg-white/90">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <motion.h1 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-3"
              >
                <div className="p-2.5 bg-[#002147] rounded-xl shadow-lg shadow-blue-900/20">
                  <GraduationCap className="w-6 h-6 text-white" />
                </div>
                Faculty Directory
              </motion.h1>
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-gray-500 text-sm mt-2 md:ml-[3.75rem]"
              >
                Connect with the professors assigned to your current semester.
              </motion.p>
            </div>

            {/* Search Bar */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="relative w-full md:w-80 group"
            >
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400 group-focus-within:text-[#137ec2] transition-colors" />
              </div>
              <input
                type="text"
                placeholder="Search by teacher or subject..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full pl-10 pr-4 py-3 bg-gray-100 border-none rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:shadow-lg transition-all placeholder:text-gray-400 font-medium"
              />
            </motion.div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        
        {/* --- Empty State --- */}
        {filteredMappings.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
              <School className="w-10 h-10 text-gray-300" />
            </div>
            <h3 className="text-gray-900 font-bold text-xl mb-2">No Teachers Found</h3>
            <p className="text-gray-500 max-w-sm">
              We couldn't find any faculty members matching your search. Try different keywords.
            </p>
          </motion.div>
        ) : (
          /* --- Grid Layout --- */
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
          >
            <AnimatePresence>
              {filteredMappings.map((mapping, idx) => (
                <motion.div
                  key={idx}
                  variants={itemVariants}
                  layout
                  className="group bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden relative flex flex-col h-full"
                >
                  {/* Card Header: Subject Info */}
                  <div className="p-6 pb-4 border-b border-gray-50 bg-gradient-to-br from-white to-gray-50/50">
                    <div className="flex justify-between items-start mb-3">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${getSubjectTypeStyle(mapping.subject_type)}`}>
                        {mapping.subject_type || 'General'}
                      </span>
                      {mapping.subject_code && (
                        <span className="font-mono text-xs font-medium text-gray-400 bg-white px-2 py-1 rounded border border-gray-100 shadow-sm">
                          {mapping.subject_code}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-[#137ec2] transition-colors">
                      {mapping.subject_name}
                    </h3>
                  </div>

                  {/* Card Body: Teacher Info */}
                  <div className="p-6 pt-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-4 mb-5">
                      {/* Avatar */}
                      <div className="relative shrink-0">
                        {mapping.teacher_image ? (
                          <img 
                            src={`${API_BASE}${mapping.teacher_image}`} 
                            alt={mapping.teacher_name}
                            className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-md group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center text-indigo-400 border-2 border-white shadow-md">
                            <UserIcon className="w-6 h-6" />
                          </div>
                        )}
                        {/* Status Indicator (Purely decorative for now) */}
                        <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs text-gray-400 uppercase font-bold tracking-wide mb-0.5">Teached By</p>
                        <p className="font-bold text-gray-800 text-base truncate">
                          {mapping.teacher_name !== "Not Assigned" ? mapping.teacher_name : <span className="text-gray-400 italic">Pending Assignment</span>}
                        </p>
                      </div>
                    </div>

                    {/* Actions / Contact Info */}
                    <div className="mt-auto pt-4 border-t border-gray-50">
                      {mapping.teacher_email !== "N/A" ? (
                        <a 
                          href={`mailto:${mapping.teacher_email}`}
                          className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 hover:bg-blue-50 hover:text-[#137ec2] transition-colors group/link"
                        >
                          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-sm text-gray-400 group-hover/link:text-[#137ec2] transition-colors">
                            <Mail className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-gray-400 font-medium">Email Address</p>
                            <p className="text-sm font-semibold truncate">{mapping.teacher_email}</p>
                          </div>
                        </a>
                      ) : (
                        <div className="flex items-center gap-2 text-sm text-gray-400 italic p-2">
                          <AlertCircle className="w-4 h-4" /> Contact info unavailable
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Decorative corner accent */}
                  <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-white/0 to-[#137ec2]/5 rounded-bl-full pointer-events-none" />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
}