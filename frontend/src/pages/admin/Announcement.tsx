import { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Megaphone, Pin, Trash2, Edit, Loader2, Calendar, 
  Users, Filter, Search, ChevronRight, 
  Layers, BookOpen, CheckCircle2, AlertCircle, Clock
} from 'lucide-react';
import Modal from '../../components/ui/Modal'; 
import { 
  getAnnouncements, 
  createAnnouncement, 
  updateAnnouncement, 
  deleteAnnouncement, 
  togglePinAnnouncement,
  getBatches,        
  getCoursesByBatch  
} from '../../api/AdminApi'; 

// --- TYPES ---

interface Batch {
  id?: string;       // Frontend normalized ID
  _id?: string;      // Backend MongoDB ID
  year?: string;     // Normalized year
  batch_year?: string; // Backend legacy year
  status?: string; 
}

export interface Course {
  id?: string;
  _id?: string;
  name?: string;         // Normalized name
  course_name?: string;  // Backend legacy name
  code?: string;
  course_code?: string;
  batch_year?: string;
  students_count?: number;
  teacher_in_charge?: string; 
  teacher_data?: { _id: string; name: string }; 
  description?: string;
}

interface Announcement {
  _id: string;
  title: string;
  content: string;
  target_role: 'all' | 'students' | 'teachers';
  target_batches?: Batch[]; 
  target_courses?: Course[]; 
  is_pinned: boolean;
  scheduled_at: string;
  created_at: string;
  created_by?: { name: string; role: string } | null;
}

interface FormData {
  title: string;
  content: string;
  target_role: 'all' | 'students' | 'teachers';
  target_batches: string[]; // These are IDs
  target_courses: string[]; // These are IDs
  is_pinned: boolean;
  scheduled_at: string;
}
// --- UTILS ---
const formatDate = (dateString: string) => {
  if (!dateString) return 'Invalid Date';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: 'numeric', hour12: true
  }).format(new Date(dateString));
};

const getRelativeTime = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 30) return 'Just now';
  
  const intervals = {
    year: 31536000, month: 2592000, week: 604800, 
    day: 86400, hour: 3600, minute: 60
  };

  if (diffInSeconds >= intervals.year) return Math.floor(diffInSeconds / intervals.year) + "y ago";
  if (diffInSeconds >= intervals.month) return Math.floor(diffInSeconds / intervals.month) + "mo ago";
  if (diffInSeconds >= intervals.week) return Math.floor(diffInSeconds / intervals.week) + "w ago";
  if (diffInSeconds >= intervals.day) return Math.floor(diffInSeconds / intervals.day) + "d ago";
  if (diffInSeconds >= intervals.hour) return Math.floor(diffInSeconds / intervals.hour) + "h ago";
  if (diffInSeconds >= intervals.minute) return Math.floor(diffInSeconds / intervals.minute) + "m ago";
  
  return 'Just now';
};

export default function Announcements() {
  // --- STATE ---
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  
  // Loading States
  const [loading, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view'>('add');
  const [selectedItem, setSelectedItem] = useState<Announcement | null>(null);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<'all' | 'students' | 'teachers' | 'mixed'>('all');
  
  // Form State
  const [formData, setFormData] = useState<FormData>({
    title: '',
    content: '',
    target_role: 'all',
    target_batches: [],
    target_courses: [],
    is_pinned: false,
    scheduled_at: '',
  });

  // Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});

  // --- HELPER LOGIC ---

  // 1. Get current values for UI
  const dateObj = formData.scheduled_at ? new Date(formData.scheduled_at) : new Date();

  let currentHour = dateObj.getHours();
  const currentAmpm = currentHour >= 12 ? 'PM' : 'AM';
  currentHour = currentHour % 12;
  currentHour = currentHour ? currentHour : 12; 

  // 2. Format Minute & Local Date String
  const currentMinute = dateObj.getMinutes().toString().padStart(2, '0');
  const localDateStr = new Date(dateObj.getTime() - (dateObj.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

  const handleDateUpdate = (val: string) => {
    const d = new Date(formData.scheduled_at || new Date());
    const [year, month, day] = val.split('-').map(Number);
    if (year && month && day) {
        d.setFullYear(year, month - 1, day);
        handleInputChange('scheduled_at', d.toISOString());
    }
  };

  const handleTimeUpdate = (type: 'hour' | 'minute' | 'ampm', val: string) => {
    const d = new Date(formData.scheduled_at || new Date());
    let h = d.getHours();
    let m = d.getMinutes();
    
    // Convert current 24h to 12h context
    let isPm = h >= 12;
    let h12 = h % 12 || 12;

    if (type === 'hour') {
      h12 = parseInt(val) || 12; // Default to 12 if NaN
    } else if (type === 'minute') {
      // Sanitize manual input
      let cleanVal = parseInt(val.replace(/\D/g, '')) || 0;
      if (cleanVal > 59) cleanVal = 59; // Cap at 59
      if (cleanVal < 0) cleanVal = 0;
      m = cleanVal;
    } else if (type === 'ampm') {
      isPm = val === 'PM';
    }

    // Convert back to 24h for Date Object
    if (isPm && h12 !== 12) h = h12 + 12;
    else if (!isPm && h12 === 12) h = 0;
    else h = h12;

    d.setHours(h);
    d.setMinutes(m);
    
    // Note: We deliberately don't setSeconds/ms to keep it clean
    d.setSeconds(0);
    
    handleInputChange('scheduled_at', d.toISOString());
  };

  // --- INITIALIZATION ---
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [announcementsData, batchesResponse] = await Promise.all([
        getAnnouncements(),
        getBatches() 
      ]);

      // Normalize batches data safely
      const normalizedBatches = Array.isArray(batchesResponse) 
        ? batchesResponse 
        : (batchesResponse.batches || batchesResponse.data || []);

      setAnnouncements(announcementsData);
      setBatches(normalizedBatches);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setLoading(false);
    }
  };

  // --- LOGIC: FETCH COURSES WHEN BATCH CHANGES ---
  useEffect(() => {
    const loadCourses = async () => {
      if (formData.target_role === 'students' && formData.target_batches.length > 0) {
        setCoursesLoading(true);
        try {
          const batchId = formData.target_batches[0];
          const courses = await getCoursesByBatch(batchId);
          setAvailableCourses(Array.isArray(courses) ? courses : []);
        } catch (error) {
          console.error("Error fetching courses:", error);
          setAvailableCourses([]);
        } finally {
          setCoursesLoading(false);
        }
      } else {
        setAvailableCourses([]);
      }
    };
    loadCourses();
  }, [formData.target_batches, formData.target_role]);

  // --- VALIDATION ---
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
        newErrors.title = 'Headline is required';
    }

    if (!formData.content.trim()) {
        newErrors.content = 'Message Body is required';
    }

    if (formData.target_role === 'students' && formData.target_batches.length === 0) {
        newErrors.target_batches = 'Please select a Target Batch';
    }

    if (formData.scheduled_at) {
        const selectedDate = new Date(formData.scheduled_at);
        const now = new Date();
        // Allow a 5-minute buffer so current-time posts aren't immediately blocked
        now.setMinutes(now.getMinutes() - 5); 

        if (selectedDate < now) {
            newErrors.scheduled_at = 'Scheduled date and time cannot be in the past';
        }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // --- HANDLERS ---
  const handleInputChange = (field: keyof FormData, value: any) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Reset logic when switching roles
      if (field === 'target_role' && value !== 'students') {
        updated.target_batches = [];
        updated.target_courses = [];
      }
      
      // Reset courses when batch changes
      if (field === 'target_batches') {
        updated.target_courses = [];
      }
      return updated;
    });

    // Clear error for the field being typed in
    if (errors[field]) {
        setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const openModal = (mode: 'add' | 'edit' | 'view', item?: Announcement) => {
    setModalMode(mode);
    setSelectedItem(item || null);
    setErrors({}); // Clear any leftover errors

    if (mode === 'add') {
      const now = new Date();
      // Format current time for the form
      const localIso = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
      
      setFormData({
        title: '',
        content: '',
        target_role: 'all',
        target_batches: [],
        target_courses: [],
        is_pinned: false,
        scheduled_at: localIso,
      });
    } 
    else if (item && (mode === 'edit' || mode === 'view')) {
      // 1. Format the existing date
      let dateStr = '';
      if(item.scheduled_at) {
        const d = new Date(item.scheduled_at);
        // Convert UTC to local time string for the input
        dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString();
      }

      // 2. POPULATE FORM DATA
      setFormData({
        title: item.title,
        content: item.content,
        target_role: item.target_role,
        target_batches: item.target_batches?.map((b) => b.id || b._id || '').filter(Boolean) || [],
        target_courses: item.target_courses?.map((c) => c.id || c._id || '').filter(Boolean) || [],
        is_pinned: item.is_pinned,
        scheduled_at: dateStr,
      });
      
      // 3. Fetch courses if we are editing a student announcement
      if (item.target_role === 'students' && item.target_batches?.[0]) {
          const batchId = (item.target_batches[0] as any)._id || (item.target_batches[0] as any).id;
          
          if (batchId) {
             getCoursesByBatch(batchId).then(res => {
                setAvailableCourses(Array.isArray(res) ? res : []);
             });
          } else {
             setAvailableCourses([]);
          }
      }
    }
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
        return; // Stop submission if validation fails
    }

    setActionLoading(true);
    try {
      const payload = {
        ...formData,
        scheduled_at: formData.scheduled_at ? new Date(formData.scheduled_at).toISOString() : new Date().toISOString(),
      };

      if (modalMode === 'add') {
        const newAnn = await createAnnouncement(payload);
        
        const optimisticAnnouncement = {
          ...newAnn,
          created_by: { name: 'You', role: 'admin' }, 
          target_batches: batches.filter(b => {
             const batchId = b.id || b._id;
             return batchId && payload.target_batches.includes(batchId);
          }),
          target_courses: availableCourses.filter(c => {
             const courseId = c._id || c.id;
             return courseId && payload.target_courses.includes(courseId);
          })
        };

        setAnnouncements([optimisticAnnouncement, ...announcements]);
      } else if (modalMode === 'edit' && selectedItem) {
        const updatedAnn = await updateAnnouncement(selectedItem._id, payload);
        
        const safeUpdated = {
          ...updatedAnn,
          created_by: updatedAnn.created_by || selectedItem.created_by
        };

        setAnnouncements(announcements.map(a => a._id === safeUpdated._id ? safeUpdated : a));
      }
      setShowModal(false);
    } catch (error: any) {
      console.error(error);
      alert(error.response?.data?.message || "Operation failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure? This cannot be undone.")) return;
    try {
      setAnnouncements(prev => prev.filter(a => a._id !== id)); 
      await deleteAnnouncement(id);
    } catch (error) {
      loadInitialData(); 
      alert("Failed to delete");
    }
  };

  const handleTogglePin = async (announcement: Announcement) => {
    const updatedList = announcements.map(a => 
       a._id === announcement._id ? { ...a, is_pinned: !a.is_pinned } : a
    ).sort((a, b) => {
       if (a.is_pinned === b.is_pinned) return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
       return a.is_pinned ? -1 : 1;
    });
    
    setAnnouncements(updatedList); 

    try {
      await togglePinAnnouncement(announcement._id);
    } catch (error) {
      loadInitialData(); 
    }
  };

  // --- COMPUTED VALUES ---
  const filteredAnnouncements = useMemo(() => {
    return announcements.filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.content.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = filterRole === 'mixed' ? true : (filterRole === 'all' ? true : item.target_role === filterRole);
      
      return matchesSearch && matchesRole;
    });
  }, [announcements, searchQuery, filterRole]);

  const stats = useMemo(() => {
    return {
      total: announcements.length,
      pinned: announcements.filter(a => a.is_pinned).length,
      students: announcements.filter(a => a.target_role === 'students').length
    };
  }, [announcements]);

  // --- RENDER ---
  if (loading) return <SkeletonLoader />;

  return (
    <div className="min-h-screen bg-gray-50/50 p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-[1600px] mx-auto space-y-8">
        
        {/* HEADER SECTION */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Announcements</h1>
            <p className="text-gray-500 mt-2 text-sm sm:text-base">
              Manage communications for {stats.total} posted updates.
            </p>
          </div>
          <div className="flex items-center gap-3">
             <button 
               onClick={() => openModal('add')}
               className="group relative inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white transition-all duration-200 bg-[#002147] rounded-lg hover:bg-[#003366] hover:shadow-lg hover:-translate-y-0.5"
             >
               <Plus className="w-5 h-5 transition-transform group-hover:rotate-90" />
               Create New
             </button>
          </div>
        </div>

        {/* STATS CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard icon={<Megaphone className="w-6 h-6 text-blue-600" />} label="Total Posts" value={stats.total} bg="bg-blue-50" />
          <StatCard icon={<Pin className="w-6 h-6 text-yellow-600" />} label="Pinned to Top" value={stats.pinned} bg="bg-yellow-50" />
          <StatCard icon={<Users className="w-6 h-6 text-purple-600" />} label="Student Specific" value={stats.students} bg="bg-purple-50" />
        </div>

        {/* FILTERS & SEARCH */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
           <div className="relative w-full md:max-w-md">
             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
               <Search className="h-4 w-4 text-gray-400" />
             </div>
             <input
               type="text"
               placeholder="Search by title or content..."
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#002147]/20 focus:border-[#002147] transition-all outline-none"
             />
           </div>

           <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
             <FilterButton active={filterRole === 'all'} onClick={() => setFilterRole('all')} label="All" />
             <FilterButton active={filterRole === 'students'} onClick={() => setFilterRole('students')} label="Students" />
             <FilterButton active={filterRole === 'teachers'} onClick={() => setFilterRole('teachers')} label="Teachers" />
           </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredAnnouncements.length > 0 ? (
            filteredAnnouncements.map((announcement) => (
              <AnnouncementCard 
                key={announcement._id} 
                data={announcement} 
                onEdit={() => openModal('edit', announcement)}
                onDelete={() => handleDelete(announcement._id)}
                onPin={() => handleTogglePin(announcement)}
                onView={() => openModal('view', announcement)}
              />
            ))
          ) : (
            <div className="col-span-full py-20 text-center bg-white rounded-2xl border border-dashed border-gray-300 flex flex-col items-center justify-center">
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <Search className="h-8 w-8 text-gray-400 opacity-50" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">No announcements found</h3>
              <p className="mt-1 text-sm text-gray-500">Try adjusting your search or filters.</p>
            </div>
          )}
        </div>
      </div>

      {/* --- MODAL --- */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={modalMode === 'add' ? 'New Announcement' : modalMode === 'edit' ? 'Edit Announcement' : 'Announcement Details'}
        maxWidth="2xl" 
      >
        <div className="space-y-6 py-2">
          {modalMode === 'view' && selectedItem ? (
             <ViewMode 
                announcement={selectedItem}
                onEdit={() => openModal('edit', selectedItem)}
                onDelete={() => handleDelete(selectedItem._id)}
             />
          ) : (
             <div className="space-y-5">
               {/* 1. Title Input */}
               <div className="space-y-1.5">
                 <label className="text-sm font-semibold text-gray-700">Headline <span className="text-red-500">*</span></label>
                 <input
                   type="text"
                   value={formData.title}
                   onChange={(e) => handleInputChange('title', e.target.value)}
                   placeholder="e.g. Mid-Term Examination Schedule"
                   className={`w-full px-4 py-2.5 border rounded-lg transition-all outline-none ${errors.title ? 'bg-red-50/50 border-red-500 ring-1 ring-red-500' : 'bg-gray-50 border-gray-200 focus:ring-2 focus:ring-[#002147]/10 focus:border-[#002147]'}`}
                 />
                 {errors.title && <p className="text-red-500 text-xs mt-1 ml-1">{errors.title}</p>}
               </div>

               {/* 2. Role & Schedule Grid */}
               <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                 <div className="space-y-1.5">
                   <label className="text-sm font-semibold text-gray-700">Audience <span className="text-red-500">*</span></label>
                   <select
                     value={formData.target_role}
                     onChange={(e) => handleInputChange('target_role', e.target.value)}
                     className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#002147]/10 focus:border-[#002147] outline-none cursor-pointer"
                   >
                     <option value="all">Entire Institution</option>
                     <option value="students">Students Only</option>
                     <option value="teachers">Teachers Only</option>
                   </select>
                 </div>

                 <div className="space-y-1.5">
                   <label className="text-sm font-semibold text-gray-700">Schedule Post <span className="text-red-500">*</span></label>
                   
                   <div className="flex flex-col sm:flex-row gap-2">
                     {/* Date Input */}
                     <input
                       type="date"
                       value={localDateStr}
                       onChange={(e) => handleDateUpdate(e.target.value)}
                       className={`flex-1 px-3 py-2.5 bg-gray-50 border rounded-xl text-sm transition-all outline-none ${errors.scheduled_at ? 'border-red-500 ring-1 ring-red-500' : 'border-gray-200 focus:ring-2 focus:ring-[#002147]/20 focus:border-[#002147]'}`}
                     />

                     {/* Time Group */}
                     <div className={`flex rounded-xl shadow-sm bg-gray-50 border transition-all overflow-hidden h-[46px] ${errors.scheduled_at ? 'border-red-500 ring-1 ring-red-500' : 'border-gray-200 focus-within:ring-2 focus-within:ring-[#002147]/20 focus-within:border-[#002147]'}`}>
                       
                       {/* Hour (Dropdown) */}
                       <div className="relative w-14 sm:w-16 border-r border-gray-200 hover:bg-gray-100 transition-colors">
                         <select
                           value={currentHour}
                           onChange={(e) => handleTimeUpdate('hour', e.target.value)}
                           className="w-full h-full appearance-none bg-transparent text-center text-sm font-medium focus:outline-none cursor-pointer z-10 relative"
                         >
                           {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                             <option key={h} value={h}>{h}</option>
                           ))}
                         </select>
                       </div>

                       {/* Separator */}
                       <div className="flex items-center justify-center w-3 sm:w-4 bg-white text-gray-400 font-bold select-none">:</div>

                       {/* Minute (Manual Input) */}
                       <div className="relative w-14 sm:w-16 border-r border-gray-200 bg-white hover:bg-gray-50 transition-colors">
                         <input
                           type="text"
                           maxLength={2}
                           value={currentMinute}
                           onChange={(e) => handleTimeUpdate('minute', e.target.value)}
                           onBlur={(e) => {
                             if (e.target.value.length === 1) {
                                 handleTimeUpdate('minute', e.target.value.padStart(2, '0'));
                             }
                           }}
                           className="w-full h-full bg-transparent text-center text-sm font-medium focus:outline-none p-0 placeholder-gray-300"
                           placeholder="00"
                         />
                       </div>

                       {/* AM/PM (Dropdown) */}
                       <div className="relative w-14 sm:w-16 bg-gray-100 hover:bg-gray-200 transition-colors">
                         <select
                           value={currentAmpm}
                           onChange={(e) => handleTimeUpdate('ampm', e.target.value)}
                           className="w-full h-full appearance-none bg-transparent text-center text-sm font-bold text-[#002147] focus:outline-none cursor-pointer"
                         >
                           <option value="AM">AM</option>
                           <option value="PM">PM</option>
                         </select>
                       </div>

                     </div>
                   </div>
                   {errors.scheduled_at && <p className="text-red-500 text-xs mt-1 ml-1">{errors.scheduled_at}</p>}
                 </div>
               </div>

               {/* 3. STUDENT FILTER SECTION */}
               {formData.target_role === 'students' && (
                  <div className={`relative group overflow-hidden bg-white rounded-xl border shadow-sm transition-all duration-300 hover:shadow-md animate-in fade-in slide-in-from-top-4 ${errors.target_batches ? 'border-red-500 ring-1 ring-red-500' : 'border-gray-200'}`}>
                    <div className="p-5 sm:p-6 space-y-6">
                      
                      {/* HEADER SECTION */}
                      <div className="flex items-start gap-4">
                        <div className="p-2.5 bg-blue-50 text-blue-700 rounded-lg shrink-0 ring-1 ring-blue-100">
                          <Filter className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-base font-bold text-gray-900 leading-none">
                            Target Specific Students
                          </h4>
                          <p className="text-sm text-gray-500">
                            Filter by batch first, then optionally narrow down to a specific course.
                          </p>
                        </div>
                      </div>

                      {/* INPUTS GRID */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        
                        {/* 1. BATCH SELECT */}
                        <div className="space-y-2 group/input">
                          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">
                            Select Batch <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                              <Layers className="w-4 h-4" />
                            </div>
                            <select
                              value={formData.target_batches[0] || ''}
                              onChange={(e) => handleInputChange('target_batches', e.target.value ? [e.target.value] : [])}
                              className={`w-full appearance-none pl-10 pr-10 py-3 bg-gray-50 border text-gray-900 text-sm rounded-lg focus:bg-white transition-all outline-none cursor-pointer hover:border-gray-300 ${errors.target_batches ? 'border-red-500 focus:ring-2 focus:ring-red-500/20 focus:border-red-500' : 'border-gray-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500'}`}
                            >
                              <option value="">-- Choose Batch --</option>
                              {batches.length > 0 ? (
                                batches.map(b => (
                                  <option key={b.id} value={b.id}>{b.year}</option>
                                ))
                              ) : (
                                <option value="" disabled>No batches found</option>
                              )}
                            </select>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                              <ChevronRight className="w-4 h-4 rotate-90" />
                            </div>
                          </div>
                          {errors.target_batches && <p className="text-red-500 text-xs mt-1 ml-1">{errors.target_batches}</p>}
                        </div>

                        {/* 2. COURSE SELECT */}
                        <div className="space-y-2 relative group/input">
                          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1 flex justify-between">
                            <span>Select Course <span className="text-gray-400 font-normal normal-case">(Optional)</span></span>
                            {coursesLoading && <span className="text-blue-600 animate-pulse text-[10px]">Fetching...</span>}
                          </label>
                          
                          <div className="relative">
                            <div className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${formData.target_batches.length === 0 ? 'text-gray-300' : 'text-gray-400'}`}>
                              <BookOpen className="w-4 h-4" />
                            </div>
                            
                            <select
                              value={formData.target_courses[0] || ''}
                              onChange={(e) => handleInputChange('target_courses', e.target.value ? [e.target.value] : [])}
                              disabled={formData.target_batches.length === 0 || coursesLoading}
                              className="w-full appearance-none pl-10 pr-10 py-3 bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all outline-none cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed hover:enabled:border-gray-300"
                            >
                              <option value="">All Students in Batch</option>
                              {availableCourses.map((c, index) => (
                                <option key={c.id || c._id || index} value={c.id || c._id}>
                                  {c.name || c.course_name || "Unknown Course"} 
                                  {(c.code || c.course_code) ? ` (${c.code || c.course_code})` : ""}
                                </option>
                              ))}
                            </select>

                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                              {coursesLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                              ) : (
                                <ChevronRight className={`w-4 h-4 rotate-90 transition-colors ${formData.target_batches.length === 0 ? 'text-gray-300' : 'text-gray-400'}`} />
                              )}
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>
               )}

               {/* 4. Content Textarea */}
               <div className="space-y-1.5">
                 <label className="text-sm font-semibold text-gray-700">Message Body <span className="text-red-500">*</span></label>
                 <textarea
                   value={formData.content}
                   onChange={(e) => handleInputChange('content', e.target.value)}
                   rows={6}
                   placeholder="Type your announcement content here..."
                   className={`w-full px-4 py-3 border rounded-lg transition-all outline-none resize-y ${errors.content ? 'bg-red-50/50 border-red-500 ring-1 ring-red-500' : 'bg-gray-50 border-gray-200 focus:ring-2 focus:ring-[#002147]/10 focus:border-[#002147]'}`}
                 />
                 {errors.content && <p className="text-red-500 text-xs mt-1 ml-1">{errors.content}</p>}
               </div>

               {/* 5. Footer Actions */}
               <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${formData.is_pinned ? 'bg-[#002147] border-[#002147]' : 'bg-white border-gray-300 group-hover:border-[#002147]'}`}>
                      {formData.is_pinned && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <input 
                      type="checkbox" 
                      className="hidden"
                      checked={formData.is_pinned}
                      onChange={(e) => handleInputChange('is_pinned', e.target.checked)}
                    />
                    <span className="text-sm text-gray-600 group-hover:text-gray-900 transition-colors">Pin to top of feed</span>
                  </label>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setShowModal(false)}
                      className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={actionLoading}
                      className="px-6 py-2 text-sm font-medium text-white bg-[#002147] hover:bg-[#003366] rounded-lg transition-all shadow-sm flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      {modalMode === 'add' ? 'Publish Now' : 'Save Changes'}
                    </button>
                  </div>
               </div>
             </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

// --- SUB COMPONENTS ---

const AnnouncementCard = ({ data, onEdit, onDelete, onPin, onView }: { 
  data: Announcement; 
  onEdit: () => void; 
  onDelete: () => void; 
  onPin: () => void;
  onView: () => void;
}) => {
  const isStudentTargeted = data.target_role === 'students';
  const hasBatch = isStudentTargeted && data.target_batches && data.target_batches.length > 0;
  const hasCourse = isStudentTargeted && data.target_courses && data.target_courses.length > 0;
  
  const creatorName = data.created_by?.name || "Admin";
  const creatorInitial = creatorName.charAt(0).toUpperCase();

  const firstBatch = data.target_batches?.[0];
  const batchYear = firstBatch ? (firstBatch.year || firstBatch.batch_year || "") : "";

  const firstCourse = data.target_courses?.[0];
  const courseName = firstCourse ? (firstCourse.name || firstCourse.course_name || "Course") : "";

  return (
    <div 
      onClick={onView}
      className={`group relative bg-white rounded-xl border transition-all duration-300 flex flex-col h-full overflow-hidden cursor-pointer
      ${data.is_pinned ? 'border-amber-300 shadow-md bg-amber-50/10' : 'border-gray-200 shadow-sm hover:shadow-lg hover:border-[#002147]/20 hover:-translate-y-1'}
    `}>
      
      <div className="p-5 flex-1 flex flex-col">
        {/* HEADER: Role, Batch, Date & Pin */}
        <div className="flex justify-between items-start gap-3 mb-3">
          
          {/* Left Side: Badges */}
          <div className="flex flex-wrap gap-2 items-center">
             <Badge type={data.target_role} />
             
             {hasBatch && (
               <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                 <Layers className="w-3 h-3 mr-1" /> {batchYear}
               </span>
             )}
          </div>

          {/* Right Side: Date & Pinned Icon */}
          <div className="flex items-center gap-2 shrink-0">
             {data.is_pinned && (
               <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
                 <Pin className="w-3 h-3 fill-current" /> PINNED
               </span>
             )}
             <div className="flex items-center gap-1 text-xs text-gray-400 whitespace-nowrap bg-gray-50 px-2 py-1 rounded">
                <Clock className="w-3 h-3" /> {getRelativeTime(data.scheduled_at)}
             </div>
          </div>
        </div>

        {/* CONTENT */}
        <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2 leading-tight group-hover:text-[#002147] transition-colors">
          {data.title}
        </h3>
        <p className="text-sm text-gray-600 line-clamp-2 mb-4 leading-relaxed flex-1">
          {data.content}
        </p>
        
        {/* Course Badge (Bottom) */}
        {hasCourse && (
           <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium bg-blue-50 px-3 py-1.5 rounded-md w-fit mt-auto border border-blue-100">
              <BookOpen className="w-3.5 h-3.5" /> {courseName}
           </div>
        )}
      </div>

      {/* FOOTER ACTIONS */}
      <div className="px-5 py-3 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between">
         <div className="flex items-center gap-2 text-xs text-gray-500">
             <div className="w-6 h-6 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-[10px] font-bold text-indigo-700">
               {creatorInitial}
             </div>
             <span className="truncate max-w-[100px] font-medium">{creatorName}</span>
         </div>

         <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-200">
            <ActionButton onClick={onPin} icon={Pin} label="Pin" active={data.is_pinned} activeColor="text-amber-600 bg-amber-50 border-amber-200" />
            <ActionButton onClick={onEdit} icon={Edit} label="Edit" />
            <ActionButton onClick={onDelete} icon={Trash2} label="Delete" hoverColor="hover:text-red-600 hover:bg-red-50 hover:border-red-200" />
         </div>
      </div>
    </div>
  );
};

const ViewMode = ({ 
  announcement, 
  onEdit, 
  onDelete 
}: { 
  announcement: Announcement; 
  onEdit: () => void; 
  onDelete: () => void; 
}) => (
  <div className="flex flex-col h-full">
     {/* MAIN CONTENT SCROLLABLE AREA */}
     <div className="space-y-6 flex-1">
        
        {/* Header Section */}
        <div className="flex items-center gap-2 mb-2">
           <Badge type={announcement.target_role} />
           <span className="text-sm text-gray-400 mx-2">|</span>
           <span className="text-sm text-gray-500 flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              {formatDate(announcement.scheduled_at)}
           </span>
        </div>
  
        <div>
           <h2 className="text-2xl font-bold text-gray-900 leading-tight">{announcement.title}</h2>
           
           {/* CONTEXT CHIPS (Batch & Course) */}
           {announcement.target_batches && announcement.target_batches.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                 
                 {/* 1. BATCHES */}
                 {announcement.target_batches.map((b: Batch) => (
                    <span key={b.id || b._id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                       <Layers className="w-3.5 h-3.5 text-gray-500" /> 
                       Batch: {b.year || b.batch_year} 
                    </span>
                 ))}
  
                 {/* 2. COURSES */}
                 {announcement.target_courses?.map((c: Course) => (
                    <span 
                        key={c.id || c._id} 
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100"
                    >
                       <BookOpen className="w-3.5 h-3.5 text-blue-500" /> 
                       {c.name || c.course_name}
                    </span>
                 ))}
              </div>
           )}
        </div>
  
        {/* Message Body */}
        <div className="prose prose-sm max-w-none p-6 bg-gray-50 rounded-xl border border-gray-100 text-gray-700 whitespace-pre-wrap leading-7 shadow-sm">
           {announcement.content}
        </div>
  
        {/* Author Info */}
        <div className="flex items-center gap-2 text-sm text-gray-500">
           <AlertCircle className="w-4 h-4 text-blue-600" />
           Posted by <span className="font-semibold text-gray-900">{announcement.created_by?.name || 'Admin'}</span>
        </div>
     </div>

     {/* FOOTER ACTIONS (Edit/Delete) */}
     <div className="mt-6 pt-4 border-t border-gray-100 flex gap-3 sticky bottom-0 bg-white">
        <button 
           onClick={onDelete}
           className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-red-600 bg-red-50 hover:bg-red-100 border border-red-100 rounded-xl font-semibold transition-colors"
        >
           <Trash2 className="w-4 h-4" /> Delete
        </button>
        <button 
           onClick={onEdit}
           className="flex-[2] flex items-center justify-center gap-2 px-4 py-2.5 text-white bg-[#002147] hover:bg-[#003366] rounded-xl font-semibold transition-colors shadow-lg shadow-blue-900/10"
        >
           <Edit className="w-4 h-4" /> Edit Announcement
        </button>
     </div>
  </div>
);
const StatCard = ({ icon, label, value, bg }: { icon: any, label: string, value: number, bg: string }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex items-center gap-5 transition-all hover:shadow-md hover:border-gray-300">
    <div className={`w-14 h-14 rounded-full flex items-center justify-center ${bg} shrink-0`}>
      {icon}
    </div>
    <div>
      <p className="text-3xl font-bold text-gray-900 tracking-tight">{value}</p>
      <p className="text-sm font-medium text-gray-500 mt-0.5">{label}</p>
    </div>
  </div>
);

const Badge = ({ type }: { type: string }) => {
  const styles = {
    all: 'bg-indigo-50 text-indigo-700 border-indigo-100 ring-indigo-500/10',
    students: 'bg-emerald-50 text-emerald-700 border-emerald-100 ring-emerald-500/10',
    teachers: 'bg-rose-50 text-rose-700 border-rose-100 ring-rose-500/10',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] uppercase font-bold border ring-1 ring-inset ${styles[type as keyof typeof styles] || styles.all}`}>
      {type === 'all' ? 'Everyone' : type}
    </span>
  );
};

const ActionButton = ({ onClick, icon: Icon, label, hoverColor = "hover:text-[#002147] hover:bg-gray-100 hover:border-gray-300", active, activeColor }: any) => (
  <button 
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    className={`p-2 rounded-lg transition-all border border-transparent ${active ? activeColor : `text-gray-400 ${hoverColor}`}`}
    title={label}
  >
    <Icon className="w-4 h-4" />
  </button>
);

const FilterButton = ({ active, onClick, label }: any) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
      active 
        ? 'bg-[#002147] text-white shadow-md shadow-[#002147]/20 scale-105' 
        : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 hover:border-gray-300'
    }`}
  >
    {label}
  </button>
);

const SkeletonLoader = () => (
  <div className="min-h-screen bg-gray-50 p-8 space-y-8 max-w-[1600px] mx-auto">
    <div className="flex justify-between items-center">
      <div className="h-10 bg-gray-200 rounded-lg w-1/4 animate-pulse"></div>
      <div className="h-10 bg-gray-200 rounded-lg w-32 animate-pulse"></div>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map(i => <div key={i} className="h-28 bg-white rounded-xl border border-gray-200 animate-pulse"></div>)}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-72 bg-white rounded-xl border border-gray-200 animate-pulse"></div>)}
    </div>
  </div>
);