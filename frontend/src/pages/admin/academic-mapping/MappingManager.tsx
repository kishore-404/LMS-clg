import  { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  Plus, Trash2, Loader2,  
  Search, RefreshCw, AlertCircle, CheckCircle2,
  Briefcase, X, Edit2, Check, LayoutGrid, List as ListIcon,
  GraduationCap, Calendar, BookOpen,
  ArrowLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- API IMPORTS ---
import { 
  getMappings, 
  createMapping, 
  updateMapping, 
  deleteMapping, 
  getSubjects, 
  getTeachers,
  getAllCourses 
} from "../../../api/AdminApi";

// ==========================================
// 1. UTILITIES
// ==========================================

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const getImageUrl = (path?: string) => {
    if (!path) return undefined;
    if (path.startsWith('http')) return path;
    const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'; 
    return `${BASE_URL}${path}`;
};

// ==========================================
// 2. TYPES
// ==========================================

interface Subject {
  _id: string;      
  title: string;      
  subject_code: string; 
  subject_type?: string;
  credit_hours?: number;
}

interface Teacher {
  _id?: string;
  id: string;
  full_name: string;  
  email: string;
  profile_image?: string;
  role: string;
  phone?: string; // Added for detail view
  created_at?: string; // Added for detail view
}

interface Mapping {
  _id: string;
  course: { _id: string; course_name: string; };
  subject: { _id: string; title: string; subject_code?: string; subject_type?: string; };
  teacher: { _id: string; name: string; email?: string; role?: string; profile_image?: string; };
  createdAt?: string;
}

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

// ==========================================
// 3. UI SUB-COMPONENTS
// ==========================================

const Avatar = ({ src, name, size = 'md' }: { src?: string, name?: string, size?: 'sm' | 'md' | 'lg' | 'xl' }) => {
    const [imgError, setImgError] = useState(false);
    const safeName = name || 'Unknown';
    const initial = safeName.charAt(0).toUpperCase();
    
    // Size mapping
    const sizeClasses = {
        sm: 'w-9 h-9 text-xs',
        md: 'w-10 h-10 text-sm',
        lg: 'w-20 h-20 text-2xl',
        xl: 'w-24 h-24 text-3xl'
    };

    if (src && !imgError) {
        return (
            <img 
                src={getImageUrl(src)} 
                alt={safeName} 
                onError={() => setImgError(true)} 
                className={cn("rounded-full object-cover border border-gray-200 shadow-sm", sizeClasses[size])} 
            />
        );
    }

    return (
        <div className={cn(
            "rounded-full flex items-center justify-center font-bold shadow-sm bg-gradient-to-br from-[#fdc800] to-[#e0b000] text-[#202020]", 
            sizeClasses[size]
        )}>
            {initial}
        </div>
    );
};

// ==========================================
// 4. MAIN COMPONENT
// ==========================================

export default function MappingManager() {
    const { batchId, courseId } = useParams();
    const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
    
    // Data State
    const [courseName, setCourseName] = useState('Loading...');
    const [mappings, setMappings] = useState<Mapping[]>([]);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [loading, setLoading] = useState(true);
    
    // UI State
    const [searchQuery, setSearchQuery] = useState('');
    const [toasts, setToasts] = useState<Toast[]>([]);
    
    // Selection & Modals
    const [modalState, setModalState] = useState<{ isOpen: boolean; mode: 'create' | 'edit'; data: { id?: string; subject_id: string; teacher_id: string } }>({ 
        isOpen: false, mode: 'create', data: { subject_id: '', teacher_id: '' } 
    });
    const [mobileDetailMapping, setMobileDetailMapping] = useState<Mapping | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Helpers
    const addToast = (type: Toast['type'], message: string) => {
        const id = Math.random().toString(36).substr(2, 9);
        setToasts(prev => [...prev, { id, type, message }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
    };

    // --- DATA LOADING ---
    useEffect(() => { loadData(); }, [courseId]);

    const loadData = async () => {
        setLoading(true);
        try {
            const [allMappings, allSubjects, allTeachers, allCourses] = await Promise.all([
                getMappings(), getSubjects(), getTeachers(), getAllCourses()
            ]);

            const normalize = (res: any, key: string) => Array.isArray(res) ? res : (res[key] || res.data || []);
            const rawMappings = normalize(allMappings, 'mappings');
            const rawTeachers = normalize(allTeachers, 'teachers');

            // Hydrate Teachers List
            const idMap = new Map<string, string>();
            rawMappings.forEach((m: any) => {
                if(m.teacher?._id && m.teacher?.email) idMap.set(m.teacher.email, m.teacher._id);
            });
            const hydratedTeachers = rawTeachers.map((t: any) => ({
                ...t,
                _id: t._id || idMap.get(t.email) 
            }));

            setTeachers(hydratedTeachers);
            setSubjects(normalize(allSubjects, 'subjects'));

            // Filter mappings for current course
            const filteredMappings = rawMappings.filter((m: any) => {
                const cId = m.course?._id || m.course;
                return String(cId) === String(courseId);
            });
            setMappings(filteredMappings);

            const courseList = normalize(allCourses, 'courses');
            const currentCourse = courseList.find((c: any) => (c._id || c.id) === courseId);
            setCourseName(currentCourse ? (currentCourse.course_name || currentCourse.title) : 'Unknown Class');

        } catch (error) {
            console.error("Load Error:", error);
            addToast('error', 'Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    // --- PROCESSED DATA ---
    const processedMappings = useMemo(() => {
        let result = [...mappings];
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            result = result.filter(m => {
                return (m.teacher?.name || '').toLowerCase().includes(q) || 
                       (m.subject?.title || '').toLowerCase().includes(q) ||
                       (m.subject?.subject_code || '').toLowerCase().includes(q);
            });
        }
        return result;
    }, [mappings, searchQuery]);

    // --- HANDLERS ---
    const handleSubmit = async () => {
        if (!modalState.data.subject_id || !modalState.data.teacher_id) return addToast('info', 'Select both subject and teacher');
        
        setIsSubmitting(true);
        try {
            const selectedTeacher = teachers.find(t => t.id === modalState.data.teacher_id || t._id === modalState.data.teacher_id);
            const teacherIdToSend = selectedTeacher?._id || selectedTeacher?.id || "";

            if (!teacherIdToSend) throw new Error("Could not determine Teacher ID.");

            const payload = {
                course_id: courseId as string,
                subject_id: modalState.data.subject_id,
                teacher_id: teacherIdToSend 
            };

            if (modalState.mode === 'create') {
                await createMapping(payload);
                addToast('success', 'Assigned successfully');
            } else {
                if (!modalState.data.id) throw new Error("Mapping ID missing");
                // Handle "Swap" logic if needed, or standard update
                if (selectedTeacher?._id) {
                    await updateMapping(modalState.data.id, payload);
                } else {
                    await deleteMapping(modalState.data.id);
                    await createMapping(payload);
                }
                addToast('success', 'Updated successfully');
            }
            
            setModalState({ ...modalState, isOpen: false });
            loadData();
        } catch (error: any) {
            const errMsg = error.response?.data?.message || error.message || 'Operation failed';
            addToast('error', errMsg);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if(!confirm("Are you sure you want to remove this assignment?")) return;
        try {
            await deleteMapping(id);
            setMappings(prev => prev.filter(m => m._id !== id));
            addToast('success', 'Deleted assignment');
            setMobileDetailMapping(null); // Close mobile modal if open
        } catch (e) { addToast('error', 'Failed to delete'); }
    };

    const getTeacherImage = (m: Mapping) => {
        const fromList = teachers.find(t => t.email === m.teacher?.email);
        return fromList?.profile_image || m.teacher?.profile_image;
    };

    // --- LOADING STATE ---
    if (loading) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-[#137ec2] w-10 h-10" />
                <p className="text-gray-500 text-sm font-medium">Loading Academic Map...</p>
            </div>
        );
    }

    return (
        <motion.div 
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="space-y-6 pb-20 p-4 md:p-8 font-sans text-gray-900"
        >
            {/* --- TOASTS --- */}
            <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
                <AnimatePresence>
                    {toasts.map(t => (
                        <motion.div key={t.id} initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }} className={cn("pointer-events-auto p-3 rounded-lg shadow-lg border-l-4 flex items-center gap-3 bg-white min-w-[300px]", t.type === 'error' ? 'border-red-500' : 'border-green-500')}>
                            {t.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-green-500"/> : <AlertCircle className="w-5 h-5 text-red-500"/>}
                            <span className="text-sm font-medium">{t.message}</span>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            {/* --- HEADER --- */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                     <Link 
    to={`/admin/academic-mapping/${batchId}`} 
    className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[#002147] transition-colors mb-2 group"
>
    <div className="p-1 rounded-md border border-gray-200 group-hover:border-[#002147] transition-colors">
        <ArrowLeft className="w-4 h-4" />
    </div>
    <span className="font-medium">Back to Batch</span>
</Link>
                    <h1 className="text-3xl font-bold text-[#202020] tracking-tight">Academic Mapping</h1>
                    <h1 className="text-3xl font-bold text-[#202020] tracking-tight">
  {courseName}
</h1>
                    <p className="text-gray-500 mt-1 text-sm">Assign subjects to faculty members</p>
                </div>
                <div className="flex gap-3 w-full sm:w-auto">
                    <button 
                        onClick={loadData}
                        className="p-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 hover:text-[#002147] transition-all shadow-sm"
                        title="Refresh Data"
                    >
                        <RefreshCw className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setModalState({ isOpen: true, mode: 'create', data: { subject_id: '', teacher_id: '' } })}
                        className="flex-1 sm:flex-none justify-center bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] transition-all shadow-md hover:shadow-lg flex items-center gap-2 font-medium text-sm"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Assign New</span>
                    </button>
                </div>
            </div>

            {/* --- CONTROLS & CONTENT --- */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 overflow-hidden">
                {/* Search Bar */}
                <div className="p-4 border-b border-gray-100 bg-gray-50/30 flex flex-col md:flex-row justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 transform -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search subject or faculty..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all placeholder:text-gray-400"
                        />
                    </div>
                    {/* View Toggle (Desktop Only) */}
                    <div className="hidden md:flex bg-white p-1 rounded-lg border border-gray-200">
                        <button onClick={() => setViewMode('table')} className={cn("p-2 rounded-md transition-all", viewMode === 'table' ? "bg-gray-100 text-[#002147]" : "text-gray-400 hover:text-gray-600")}><ListIcon className="w-4 h-4" /></button>
                        <button onClick={() => setViewMode('grid')} className={cn("p-2 rounded-md transition-all", viewMode === 'grid' ? "bg-gray-100 text-[#002147]" : "text-gray-400 hover:text-gray-600")}><LayoutGrid className="w-4 h-4" /></button>
                    </div>
                </div>

                {/* --- CONTENT AREA --- */}
                {processedMappings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4">
                            <Briefcase className="w-8 h-8 text-[#137ec2]" />
                        </div>
                        <h3 className="text-gray-900 font-medium text-lg">No Mappings Found</h3>
                        <p className="text-gray-500 text-sm mt-1 max-w-sm">No subjects have been assigned to teachers yet. Click "Assign New" to get started.</p>
                    </div>
                ) : (
                    <>
                        {/* --- DESKTOP VIEW (Table/Grid) --- */}
                        <div className="hidden md:block">
                            {viewMode === 'table' ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-gray-50/50 text-gray-500 font-semibold border-b border-gray-100 uppercase tracking-wider text-xs">
                                            <tr>
                                                <th className="px-6 py-4">Subject</th>
                                                <th className="px-6 py-4">Faculty</th>
                                                <th className="px-6 py-4">Code</th>
                                                <th className="px-6 py-4 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {processedMappings.map((m) => (
                                                <tr key={m._id} className="hover:bg-blue-50/30 transition-colors group">
                                                    <td className="px-6 py-4">
                                                        <div className="font-medium text-gray-900">{m.subject?.title}</div>
                                                        <div className="text-xs text-gray-400 mt-0.5">{m.subject?.subject_type || 'Core'}</div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <Avatar src={getTeacherImage(m)} name={m.teacher?.name} size="sm" />
                                                            <div>
                                                                <div className="font-medium text-gray-900">{m.teacher?.name}</div>
                                                                <div className="text-xs text-gray-500">{m.teacher?.email}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-xs border border-gray-200 font-mono font-medium">
                                                            {m.subject?.subject_code}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex justify-end gap-2  transition-opacity">
                                                            <button onClick={() => setModalState({ isOpen: true, mode: 'edit', data: { id: m._id, subject_id: m.subject._id, teacher_id: m.teacher._id } })} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"><Edit2 className="w-4 h-4"/></button>
                                                            <button onClick={() => handleDelete(m._id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4"/></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="p-6 grid grid-cols-2 lg:grid-cols-3 gap-4">
                                    {processedMappings.map(m => (
                                        <div key={m._id} className="bg-white p-5 rounded-xl border border-gray-200 hover:shadow-md transition-all group relative">
                                            <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button onClick={() => setModalState({ isOpen: true, mode: 'edit', data: { id: m._id, subject_id: m.subject._id, teacher_id: m.teacher._id } })} className="p-1.5 bg-gray-50 hover:bg-blue-50 text-blue-600 rounded"><Edit2 className="w-3.5 h-3.5"/></button>
                                                <button onClick={() => handleDelete(m._id)} className="p-1.5 bg-gray-50 hover:bg-red-50 text-red-600 rounded"><Trash2 className="w-3.5 h-3.5"/></button>
                                            </div>
                                            <div className="flex items-start justify-between mb-3">
                                                <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded text-xs font-bold font-mono">{m.subject?.subject_code}</span>
                                            </div>
                                            <h3 className="font-bold text-gray-900 mb-1 line-clamp-1" title={m.subject?.title}>{m.subject?.title}</h3>
                                            <p className="text-xs text-gray-500 mb-4">{m.subject?.subject_type || 'Core Subject'}</p>
                                            <div className="pt-4 border-t border-gray-100 flex items-center gap-3">
                                                <Avatar src={getTeacherImage(m)} name={m.teacher?.name} size="sm" />
                                                <div className="overflow-hidden">
                                                    <p className="text-sm font-semibold text-gray-800 truncate">{m.teacher?.name}</p>
                                                    <p className="text-xs text-gray-500 truncate">{m.teacher?.email}</p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* --- MOBILE VIEW (List) --- */}
                        <div className="md:hidden divide-y divide-gray-100">
                            {processedMappings.map((m) => (
                                <div 
                                    key={m._id} 
                                    onClick={() => setMobileDetailMapping(m)}
                                    className="flex items-center gap-4 p-4 active:bg-gray-50 transition-colors cursor-pointer"
                                >
                                    <Avatar src={getTeacherImage(m)} name={m.teacher?.name} size="md" />
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-semibold text-gray-900 truncate">{m.subject?.title}</h3>
                                        <div className="flex items-center gap-2 mt-0.5">
                                          
                                            <span className="text-xs text-gray-500 truncate"> {m.teacher?.name}</span>
                                        </div>
                                    </div>
                                    <div className="text-gray-400">
                                        <span className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-600 font-medium">View</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* --- MOBILE DETAIL MODAL --- */}
            <AnimatePresence>
            {mobileDetailMapping && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 md:hidden">
                    <motion.div 
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "100%" }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="bg-white w-full rounded-2xl shadow-2xl overflow-hidden max-w-sm mx-auto"
                    >
                        <div className="bg-gradient-to-br from-[#002147] to-[#003366] p-6 text-white relative">
                            <button 
                                onClick={() => setMobileDetailMapping(null)} 
                                className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors backdrop-blur-md"
                            >
                                <X className="w-5 h-5 text-white" />
                            </button>
                            <div className="flex flex-col items-center">
                                <div className="w-24 h-24 rounded-full p-1 bg-white/20 backdrop-blur-sm mb-4">
                                    <Avatar src={getTeacherImage(mobileDetailMapping)} name={mobileDetailMapping.teacher?.name} size="xl" />
                                </div>
                                <h2 className="text-xl font-bold text-center">{mobileDetailMapping.teacher?.name}</h2>
                                <span className="inline-block mt-1 px-3 py-1 bg-white/10 rounded-full text-xs font-medium backdrop-blur-md text-blue-100">
                                    {mobileDetailMapping.teacher?.email}
                                </span>
                            </div>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="flex items-center gap-4 text-gray-700">
                                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-[#137ec2]"> <BookOpen className="w-5 h-5" /> </div>
                                <div> <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Subject</p> <p className="font-medium text-sm">{mobileDetailMapping.subject?.title}</p> </div>
                            </div>
                            <div className="flex items-center gap-4 text-gray-700">
                                <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600"> <GraduationCap className="w-5 h-5" /> </div>
                                <div> <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Code</p> <p className="font-medium text-sm font-mono">{mobileDetailMapping.subject?.subject_code}</p> </div>
                            </div>
                            <div className="flex items-center gap-4 text-gray-700">
                                <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600"> <Calendar className="w-5 h-5" /> </div>
                                <div> <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Assigned</p> <p className="font-medium text-sm">{mobileDetailMapping.createdAt ? new Date(mobileDetailMapping.createdAt).toLocaleDateString() : 'Recently'}</p> </div>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-50 border-t border-gray-100 grid grid-cols-2 gap-3">
                            <button onClick={() => { setMobileDetailMapping(null); setModalState({ isOpen: true, mode: 'edit', data: { id: mobileDetailMapping._id, subject_id: mobileDetailMapping.subject._id, teacher_id: mobileDetailMapping.teacher._id } }); }} className="flex items-center justify-center gap-2 py-3 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 shadow-sm transition-colors"> <Edit2 className="w-4 h-4 text-[#137ec2]" /> Edit </button>
                            <button onClick={() => handleDelete(mobileDetailMapping._id)} className="flex items-center justify-center gap-2 py-3 bg-red-50 text-red-600 font-medium rounded-xl hover:bg-red-100 transition-colors"> <Trash2 className="w-4 h-4" /> Unassign </button>
                        </div>
                    </motion.div>
                </div>
            )}
            </AnimatePresence>

            {/* --- ADD/EDIT MODAL --- */}
            <AnimatePresence>
                {modalState.isOpen && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                        <motion.div 
                            initial={{ scale: 0.95, opacity: 0 }} 
                            animate={{ scale: 1, opacity: 1 }} 
                            exit={{ scale: 0.95, opacity: 0 }} 
                            className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden"
                        >
                            <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                                <div>
                                    <h2 className="font-bold text-xl text-gray-900">{modalState.mode === 'create' ? 'Assign Faculty' : 'Edit Assignment'}</h2>
                                    <p className="text-sm text-gray-500 mt-0.5">Link a subject to a teacher</p>
                                </div>
                                <button onClick={() => setModalState({ ...modalState, isOpen: false })} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
                            </div>
                            
                            <div className="p-6 space-y-5">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">Select Subject <span className="text-red-500">*</span></label>
                                    <select 
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm appearance-none"
                                        value={modalState.data.subject_id}
                                        onChange={e => setModalState({ ...modalState, data: { ...modalState.data, subject_id: e.target.value } })}
                                    >
                                        <option value="">Choose a subject...</option>
                                        {subjects.map(s => <option key={s._id} value={s._id}>{s.title} ({s.subject_code})</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 ml-1">Select Faculty <span className="text-red-500">*</span></label>
                                    <select 
                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm appearance-none"
                                        value={modalState.data.teacher_id}
                                        onChange={e => setModalState({ ...modalState, data: { ...modalState.data, teacher_id: e.target.value } })}
                                    >
                                        <option value="">Choose faculty member...</option>
                                        {teachers.map(t => (
                                            <option key={t.id} value={t._id || t.id}>
                                                {t.full_name} ({t.id})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="p-6 border-t border-gray-100 bg-gray-50 flex gap-3">
                                <button 
                                    onClick={() => setModalState({ ...modalState, isOpen: false })}
                                    className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-white transition-colors font-medium text-sm"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleSubmit} 
                                    disabled={isSubmitting}
                                    className="flex-1 px-4 py-2.5 bg-[#002147] text-white rounded-xl hover:bg-[#003366] transition-colors font-medium text-sm shadow-md flex items-center justify-center gap-2"
                                >
                                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin"/> : <Check className="w-4 h-4" />}
                                    {modalState.mode === 'create' ? 'Assign' : 'Save Changes'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}