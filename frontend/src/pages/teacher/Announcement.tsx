import { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Megaphone, Pin, Trash2, Edit, Loader2, 
  Users, Filter,  Search, Lock, Layers, BookOpen, 
  CheckCircle2,  Clock, Inbox, Send, AlertCircle
} from 'lucide-react';
import Modal from '../../components/ui/Modal'; 
import { 
  getTeacherAnnouncements, 
  createTeacherAnnouncement, 
  updateTeacherAnnouncement, 
  deleteTeacherAnnouncement, 
  togglePinTeacherAnnouncement,
  getBatches, 
  getCoursesByBatch 
} from '../../api/TeacherApi'; 

// --- TYPES ---
interface Batch {
  _id: string;
  batch_year: string;
}

interface Course {
  _id: string;
  course_name: string;
}

interface User {
  _id: string;
  name: string;
  role: string;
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
  created_by?: User | null;
}

interface FormData {
  title: string;
  content: string;
  target_batches: string[];
  target_courses: string[];
  is_pinned: boolean;
  scheduled_at: string;
}

// --- UTILS ---
const formatDate = (dateString: string) => {
  if (!dateString) return '';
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

// Helper to get current user ID from token
const getCurrentUserId = () => {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload).id;
  } catch (e) {
    return null;
  }
};

export default function TeacherAnnouncements() {
  const currentUserId = getCurrentUserId();

  // --- STATE ---
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view'>('add');
  const [selectedItem, setSelectedItem] = useState<Announcement | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'sent' | 'received'>('all');
  
  const [formData, setFormData] = useState<FormData>({
    title: '',
    content: '',
    target_batches: [],
    target_courses: [],
    is_pinned: false,
    scheduled_at: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // --- INITIAL DATA ---
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [data, batchesData] = await Promise.all([
        getTeacherAnnouncements(),
        getBatches() 
      ]);
      setAnnouncements(data);
      setBatches(batchesData);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setLoading(false);
    }
  };

  // --- DYNAMIC COURSE LOADING ---
  useEffect(() => {
    const loadCourses = async () => {
      if (formData.target_batches.length > 0) {
        setCoursesLoading(true);
        try {
          const courses = await getCoursesByBatch(formData.target_batches[0]);
          setAvailableCourses(courses);
        } catch (error) {
          setAvailableCourses([]);
        } finally {
          setCoursesLoading(false);
        }
      } else {
        setAvailableCourses([]);
      }
    };
    loadCourses();
  }, [formData.target_batches]);

  // --- HANDLERS ---
  const handleInputChange = (field: keyof FormData, value: any) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: value };
      if (field === 'target_batches') updated.target_courses = []; 
      return updated;
    });
    
    // Clear error when user types
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const openModal = (mode: 'add' | 'edit' | 'view', item?: Announcement) => {
    setModalMode(mode);
    setSelectedItem(item || null);
    setErrors({}); // Reset errors

    if (mode === 'add') {
      const now = new Date();
      const localIso = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
      
      setFormData({
        title: '',
        content: '',
        target_batches: [],
        target_courses: [],
        is_pinned: false,
        scheduled_at: localIso,
      });
    } else if (item && (mode === 'edit' || mode === 'view')) {
      let dateStr = '';
      if(item.scheduled_at) {
        const d = new Date(item.scheduled_at);
        dateStr = new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
      }

      setFormData({
        title: item.title,
        content: item.content,
        target_batches: item.target_batches?.map(b => b._id) || [],
        target_courses: item.target_courses?.map(c => c._id) || [],
        is_pinned: item.is_pinned,
        scheduled_at: dateStr,
      });
      
      if (item.target_batches?.[0]) {
         getCoursesByBatch(item.target_batches[0]._id).then(setAvailableCourses);
      }
    }
    setShowModal(true);
  };

  // --- VALIDATION ---
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = "Headline is required.";
    }

    if (!formData.content.trim()) {
      newErrors.content = "Message content is required.";
    }

    if (!formData.scheduled_at) {
      newErrors.scheduled_at = "Schedule time is required.";
    } else {
      const scheduledTime = new Date(formData.scheduled_at).getTime();
      const now = new Date().getTime();
      
      // Allow a 5-minute grace period for immediate posts
      if (scheduledTime < now - 5 * 60000) {
        newErrors.scheduled_at = "Scheduled time cannot be in the past.";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setActionLoading(true);
    try {
      const payload = {
        ...formData,
        target_role: 'students', 
        scheduled_at: formData.scheduled_at ? new Date(formData.scheduled_at).toISOString() : new Date().toISOString(),
      };

      if (modalMode === 'add') {
        const newAnn = await createTeacherAnnouncement(payload);
        const optimistic = {
           ...newAnn,
           created_by: { _id: currentUserId, name: 'You', role: 'teacher' },
           target_batches: batches.filter(b => payload.target_batches.includes(b._id)),
           target_courses: availableCourses.filter(c => payload.target_courses.includes(c._id))
        };
        setAnnouncements([optimistic as Announcement, ...announcements]); 
      } else if (modalMode === 'edit' && selectedItem) {
        const updatedAnn = await updateTeacherAnnouncement(selectedItem._id, payload);
        const safeUpdated = { ...updatedAnn, created_by: updatedAnn.created_by || selectedItem.created_by };
        setAnnouncements(announcements.map(a => a._id === safeUpdated._id ? safeUpdated : a));
      }
      setShowModal(false);
    } catch (error: any) {
      alert(error.response?.data?.message || "Operation failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return;
    try {
      setAnnouncements(prev => prev.filter(a => a._id !== id));
      await deleteTeacherAnnouncement(id);
    } catch (error) {
      loadInitialData();
      alert("Failed to delete announcement.");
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
    try { await togglePinTeacherAnnouncement(announcement._id); } catch (e) { loadInitialData(); }
  };

  // --- FILTERS ---
  const filteredAnnouncements = useMemo(() => {
    return announcements.filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            item.content.toLowerCase().includes(searchQuery.toLowerCase());
      
      const isMine = item.created_by?._id === currentUserId;
      let matchesFilter = true;

      if (filterType === 'sent') matchesFilter = isMine;
      if (filterType === 'received') matchesFilter = !isMine;
      
      return matchesSearch && matchesFilter;
    });
  }, [announcements, searchQuery, filterType, currentUserId]);

  const stats = useMemo(() => {
    const myPosts = announcements.filter(a => a.created_by?._id === currentUserId);
    return {
      total: announcements.length,
      sent: myPosts.length,
      received: announcements.length - myPosts.length
    };
  }, [announcements, currentUserId]);

  // --- RENDER ---
  if (loading) return <SkeletonLoader />;

  return (
    <div className="min-h-screen bg-gray-50/50 p-4 sm:p-6 lg:p-8 font-sans">
      <div className="max-w-[1600px] mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Classroom Updates</h1>
            <p className="text-gray-500 mt-2 text-sm sm:text-base">
              Manage announcements for your students and view admin notices.
            </p>
          </div>
          <button 
            onClick={() => openModal('add')}
            className="group relative inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white transition-all duration-200 bg-[#002147] rounded-lg hover:bg-[#003366] hover:shadow-lg hover:-translate-y-0.5"
          >
            <Plus className="w-5 h-5 transition-transform group-hover:rotate-90" />
            New Announcement
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard icon={<Megaphone className="w-6 h-6 text-blue-600" />} label="All Updates" value={stats.total} bg="bg-blue-50" />
          <StatCard icon={<Send className="w-6 h-6 text-emerald-600" />} label="Sent by Me" value={stats.sent} bg="bg-emerald-50" />
          <StatCard icon={<Inbox className="w-6 h-6 text-purple-600" />} label="From Admin" value={stats.received} bg="bg-purple-50" />
        </div>

        {/* Controls */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
           <div className="relative w-full md:max-w-md">
             <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400 pointer-events-none" />
             <input
               type="text"
               placeholder="Search updates..."
               value={searchQuery}
               onChange={(e) => setSearchQuery(e.target.value)}
               className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white focus:ring-2 focus:ring-[#002147]/20 focus:border-[#002147] transition-all"
             />
           </div>
           <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
             <FilterButton active={filterType === 'all'} onClick={() => setFilterType('all')} label="All" />
             <FilterButton active={filterType === 'sent'} onClick={() => setFilterType('sent')} label="My Posts" />
             <FilterButton active={filterType === 'received'} onClick={() => setFilterType('received')} label="Inbox" />
           </div>
        </div>

        {/* List */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredAnnouncements.length > 0 ? (
            filteredAnnouncements.map((ann) => (
              <AnnouncementCard 
                key={ann._id} 
                data={ann} 
                currentUserId={currentUserId}
                onEdit={() => openModal('edit', ann)}
                onDelete={() => handleDelete(ann._id)}
                onPin={() => handleTogglePin(ann)}
                onView={() => openModal('view', ann)}
              />
            ))
          ) : (
             <EmptyState filter={filterType} onClear={() => {setFilterType('all'); setSearchQuery('')}} />
          )}
        </div>
      </div>

      {/* --- MODAL --- */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={modalMode === 'add' ? 'New Announcement' : modalMode === 'edit' ? 'Edit Announcement' : 'Details'}
        maxWidth="2xl" 
      >
        <div className="space-y-6 py-2">
          {modalMode === 'view' && selectedItem ? (
             <ViewMode announcement={selectedItem} />
          ) : (
             <div className="space-y-5">
               <div className="space-y-1.5">
                 <label className="text-sm font-semibold text-gray-700">
                   Headline <span className="text-red-500">*</span>
                 </label>
                 <div className="relative">
                   <input
                     type="text"
                     value={formData.title}
                     onChange={(e) => handleInputChange('title', e.target.value)}
                     className={`w-full px-4 py-2.5 bg-gray-50 border rounded-lg transition-all outline-none ${
                       errors.title 
                        ? 'border-red-400 focus:ring-2 focus:ring-red-200 focus:border-red-500' 
                        : 'border-gray-200 focus:ring-2 focus:ring-[#002147]/10 focus:border-[#002147]'
                     }`}
                     placeholder="e.g. Assignment Deadline Extended"
                   />
                   {errors.title && <AlertCircle className="absolute right-3 top-3 w-4 h-4 text-red-500" />}
                 </div>
                 {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
               </div>

               <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                 <div className="space-y-1.5">
                   <label className="text-sm font-semibold text-gray-700">Audience</label>
                   <div className="w-full px-4 py-2.5 bg-gray-100 border border-gray-200 rounded-lg text-gray-500 flex items-center gap-2 cursor-not-allowed">
                      <Users className="w-4 h-4" />
                      <span>Students Only</span>
                   </div>
                 </div>
                 
                 <div className="space-y-1.5">
                   <label className="text-sm font-semibold text-gray-700">
                     Schedule <span className="text-red-500">*</span>
                   </label>
                   <input
                     type="datetime-local"
                     value={formData.scheduled_at}
                     onChange={(e) => handleInputChange('scheduled_at', e.target.value)}
                     className={`w-full px-4 py-2.5 bg-white border rounded-lg transition-all outline-none ${
                       errors.scheduled_at 
                        ? 'border-red-400 focus:ring-2 focus:ring-red-200 focus:border-red-500' 
                        : 'border-gray-200 focus:ring-2 focus:ring-[#002147]/10 focus:border-[#002147]'
                     }`}
                   />
                   {errors.scheduled_at && <p className="text-xs text-red-500 mt-1">{errors.scheduled_at}</p>}
                 </div>
               </div>

               {/* BATCH & COURSE SELECTOR */}
               <div className="bg-blue-50/50 rounded-xl p-5 border border-blue-100 space-y-4">
                 <div className="flex items-start gap-3">
                   <div className="p-2 bg-blue-100 rounded-lg shrink-0">
                     <Filter className="w-5 h-5 text-blue-700" />
                   </div>
                   <div>
                     <h4 className="text-sm font-bold text-blue-900">Filter Students</h4>
                     <p className="text-xs text-blue-600 mt-0.5">Select a batch to enable course selection. Leave blank to notify all.</p>
                   </div>
                 </div>

                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   <div className="space-y-1.5">
                     <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Batch</label>
                     <select
                       value={formData.target_batches[0] || ''}
                       onChange={(e) => handleInputChange('target_batches', e.target.value ? [e.target.value] : [])}
                       className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm focus:border-blue-500 outline-none"
                     >
                       <option value="">All Batches</option>
                       {batches.map(b => (
                         <option key={b._id} value={b._id}>{b.batch_year}</option>
                       ))}
                     </select>
                   </div>

                   <div className="space-y-1.5 relative">
                     <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">Course (Optional)</label>
                     <select
                       value={formData.target_courses[0] || ''}
                       onChange={(e) => handleInputChange('target_courses', e.target.value ? [e.target.value] : [])}
                       disabled={formData.target_batches.length === 0 || coursesLoading}
                       className="w-full px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:text-gray-400"
                     >
                       <option value="">All Courses in Batch</option>
                       {availableCourses.map(c => (
                         <option key={c._id} value={c._id}>{c.course_name}</option>
                       ))}
                     </select>
                     {coursesLoading && <Loader2 className="absolute right-8 top-8 w-4 h-4 animate-spin text-blue-600" />}
                   </div>
                 </div>
               </div>

               <div className="space-y-1.5">
                 <label className="text-sm font-semibold text-gray-700">
                   Message <span className="text-red-500">*</span>
                 </label>
                 <textarea
                   value={formData.content}
                   onChange={(e) => handleInputChange('content', e.target.value)}
                   rows={5}
                   className={`w-full px-4 py-3 bg-gray-50 border rounded-lg transition-all outline-none resize-y ${
                     errors.content 
                      ? 'border-red-400 focus:ring-2 focus:ring-red-200 focus:border-red-500' 
                      : 'border-gray-200 focus:ring-2 focus:ring-[#002147]/10 focus:border-[#002147]'
                   }`}
                   placeholder="Type your message here..."
                 />
                 {errors.content && <p className="text-xs text-red-500 mt-1">{errors.content}</p>}
               </div>

               <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-gray-100">
                 <label className="flex items-center gap-3 cursor-pointer group w-fit">
                   <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${formData.is_pinned ? 'bg-[#002147] border-[#002147]' : 'bg-white border-gray-300 group-hover:border-[#002147]'}`}>
                     {formData.is_pinned && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                   </div>
                   <input type="checkbox" className="hidden" checked={formData.is_pinned} onChange={(e) => handleInputChange('is_pinned', e.target.checked)} />
                   <span className="text-sm text-gray-600 group-hover:text-gray-900 font-medium">Pin to top</span>
                 </label>

                 <div className="flex items-center gap-3 w-full sm:w-auto">
                   <button onClick={() => setShowModal(false)} className="flex-1 sm:flex-none px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                     Cancel
                   </button>
                   <button onClick={handleSubmit} disabled={actionLoading} className="flex-1 sm:flex-none px-6 py-2.5 text-sm font-medium text-white bg-[#002147] hover:bg-[#003366] rounded-lg flex justify-center items-center gap-2 transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed">
                     {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                     {modalMode === 'add' ? 'Publish' : 'Save Changes'}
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

const AnnouncementCard = ({ data, currentUserId, onEdit, onDelete, onPin, onView }: any) => {
  const isMine = data.created_by?._id === currentUserId;
  const isStudent = data.target_role === 'students';
  const hasBatch = isStudent && data.target_batches?.length > 0;
  
  return (
    <div className={`group relative bg-white rounded-xl border transition-all duration-300 flex flex-col h-full overflow-hidden
      ${data.is_pinned ? 'border-amber-200 shadow-[0_4px_20px_rgba(251,191,36,0.15)]' : 'border-gray-200 shadow-sm hover:shadow-lg hover:-translate-y-1'}
    `}>
      {data.is_pinned && (
        <div className="absolute -top-3 left-6 bg-amber-100 text-amber-800 text-[10px] font-bold px-3 py-1 rounded-full border border-amber-200 flex items-center gap-1 shadow-sm z-10">
          <Pin className="w-3 h-3 fill-current" /> PINNED
        </div>
      )}

      <div className="p-6 flex-1 cursor-pointer flex flex-col" onClick={onView}>
        <div className="flex justify-between items-start gap-4 mb-4">
          <div className="flex gap-2 flex-wrap items-center">
             <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] uppercase font-bold border ${
                isStudent ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-indigo-50 text-indigo-700 border-indigo-100'
             }`}>
               {isStudent ? (isMine ? 'To: Students' : 'To: Students') : 'From: Admin'}
             </span>
             {hasBatch && (
               <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                 <Layers className="w-3 h-3 mr-1" /> {data.target_batches[0].batch_year}
               </span>
             )}
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded">
             <Clock className="w-3 h-3" /> {getRelativeTime(data.scheduled_at)}
          </div>
        </div>

        <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2 leading-tight group-hover:text-[#002147] transition-colors">{data.title}</h3>
        <p className="text-sm text-gray-600 line-clamp-3 mb-4 leading-relaxed flex-1">{data.content}</p>
        
        {data.target_courses?.length > 0 && (
           <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium bg-blue-50 px-3 py-1.5 rounded-md w-fit mt-auto border border-blue-100">
              <BookOpen className="w-3.5 h-3.5" /> {data.target_courses[0].course_name}
           </div>
        )}
      </div>

      <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between">
         <div className="flex items-center gap-2 text-xs text-gray-500">
             <div className="w-6 h-6 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-[10px] font-bold text-indigo-700">
               {(data.created_by?.name || "A").charAt(0)}
             </div>
             <span className="truncate max-w-[100px] font-medium">{data.created_by?.name || "Admin"}</span>
         </div>

         {isMine ? (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100">
               <ActionButton onClick={onPin} icon={Pin} active={data.is_pinned} activeColor="text-amber-600 bg-amber-50" title={data.is_pinned ? "Unpin" : "Pin"} />
               <ActionButton onClick={onEdit} icon={Edit} title="Edit" />
               <ActionButton onClick={onDelete} icon={Trash2} hoverColor="hover:text-red-600 hover:bg-red-50" title="Delete" />
            </div>
         ) : (
            <div className="flex items-center gap-1 text-gray-400 text-xs px-2 py-1 bg-gray-100 rounded border border-gray-200">
               <Lock className="w-3 h-3" /> Read Only
            </div>
         )}
      </div>
    </div>
  );
};

const ViewMode = ({ announcement }: any) => (
  <div className="space-y-6">
     <div className="flex items-center gap-2 mb-2 text-sm text-gray-500">
        <span className="font-semibold text-[#002147]">{formatDate(announcement.scheduled_at)}</span>
        <span>•</span>
        <span>Posted by {announcement.created_by?.name || "Admin"}</span>
     </div>
     <h2 className="text-2xl font-bold text-gray-900">{announcement.title}</h2>
     
     <div className="prose prose-sm max-w-none p-6 bg-gray-50 rounded-xl border border-gray-100 text-gray-700 whitespace-pre-wrap leading-7 shadow-inner">
        {announcement.content}
     </div>

     {announcement.target_batches?.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-100">
           {announcement.target_batches.map((b: any) => (
              <span key={b._id} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
                 <Layers className="w-3 h-3" /> Batch: {b.batch_year}
              </span>
           ))}
           {announcement.target_courses?.map((c: any) => (
              <span key={c._id} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                 <BookOpen className="w-3 h-3" /> {c.course_name}
              </span>
           ))}
        </div>
     )}
  </div>
);

const StatCard = ({ icon, label, value, bg }: any) => (
  <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex items-center gap-5">
    <div className={`w-14 h-14 rounded-full flex items-center justify-center ${bg} shrink-0`}>{icon}</div>
    <div>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
      <p className="text-sm font-medium text-gray-500">{label}</p>
    </div>
  </div>
);

const ActionButton = ({ onClick, icon: Icon, hoverColor = "hover:bg-gray-100", active, activeColor, title }: any) => (
  <button 
    title={title}
    onClick={(e) => { e.stopPropagation(); onClick(); }} 
    className={`p-2 rounded-lg transition-all ${active ? activeColor : `text-gray-400 ${hoverColor}`}`}
  >
    <Icon className="w-4 h-4" />
  </button>
);

const FilterButton = ({ active, onClick, label }: any) => (
  <button onClick={onClick} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${active ? 'bg-[#002147] text-white shadow-md' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'}`}>
    {label}
  </button>
);

const EmptyState = ({ filter, onClear }: any) => (
  <div className="col-span-full py-20 text-center bg-white rounded-2xl border border-dashed border-gray-300 flex flex-col items-center justify-center">
    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4"><Inbox className="h-8 w-8 text-gray-400 opacity-50" /></div>
    <h3 className="text-lg font-medium text-gray-900">No announcements found</h3>
    <p className="mt-1 text-sm text-gray-500">{filter !== 'all' ? `No ${filter} announcements.` : "Get started by creating a new update."}</p>
    <button onClick={onClear} className="mt-4 text-[#002147] font-medium hover:underline text-sm">Clear filters</button>
  </div>
);

const SkeletonLoader = () => (
  <div className="min-h-screen bg-gray-50 p-8 space-y-8 max-w-[1600px] mx-auto">
    <div className="h-10 bg-gray-200 rounded-lg w-1/4 animate-pulse"></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map(i => <div key={i} className="h-28 bg-white rounded-xl border border-gray-200 animate-pulse"></div>)}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-72 bg-white rounded-xl border border-gray-200 animate-pulse"></div>)}
    </div>
  </div>
);