import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Calendar, Users, Clock, Link as LinkIcon, 
  Trash2, Edit, ChevronDown, X, ExternalLink,
  Search, LayoutGrid, List as ListIcon, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- API IMPORTS ---
import { 
  getAllEvents, 
  createEvent, 
  updateEvent, 
  deleteEvent, 
  getAllBatches, 
  getAllCourses 
} from '../../api/AdminApi';

// ==========================================
// 1. UTILITIES & TYPES
// ==========================================

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- FIXED INTERFACES TO MATCH YOUR JSON DATA ---

interface Batch {
  _id: string;          // FIX: was 'id'
  batch_year: string;   // FIX: was 'year'
  status: string;
}

interface Course {
  _id: string;
  course_name: string;
  batch: {              // Nested object from population
    _id: string;
    batch_year: string;
    status: string;
  }; 
}

interface Event {
  _id: string;
  title: string;
  description: string;
  event_type: 'workshop' | 'seminar' | 'webinar' | 'other';
  start_date: string;
  end_date: string;
  max_participants: number;
  status: 'draft' | 'published' | 'completed' | 'cancelled';
  registration_link?: string;
  target_batch?: Batch | string | null; 
  target_courses?: Course[] | string[];
}

// ==========================================
// 2. MAIN COMPONENT
// ==========================================

export default function Events() {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [events, setEvents] = useState<Event[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  
  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [mobileDetailEvent, setMobileDetailEvent] = useState<Event | null>(null);
  const [desktopDetailEvent, setDesktopDetailEvent] = useState<Event | null>(null);

  // Form Data
  const [formData, setFormData] = useState({
    title: '', description: '', event_type: 'workshop', start_date: '', end_date: '',
    max_participants: 0, status: 'draft', registration_link: '', target_batch: '', target_courses: [] as string[],
  });

  // --- Initial Data Load ---
  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [eventsData, batchesData, coursesData] = await Promise.all([
        getAllEvents(), getAllBatches(), getAllCourses()
      ]);
      setEvents(eventsData);
      setBatches(batchesData);
      setCourses(coursesData);
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  // --- Filtering & Processing ---
  const processedEvents = useMemo(() => {
    let result = [...events];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(e => 
        e.title.toLowerCase().includes(q) || 
        e.description.toLowerCase().includes(q)
      );
    }
    if (filterType !== 'all') {
      result = result.filter(e => e.event_type === filterType);
    }
    return result.sort((a, b) => new Date(b.start_date).getTime() - new Date(a.start_date).getTime());
  }, [events, searchQuery, filterType]);

  // --- FIXED: Computed Options ---
  const filteredCourses = useMemo(() => {
    if (!formData.target_batch) return [];
    // FIX: Accessing c.batch._id because batch is an object in your JSON
    return courses.filter(c => c.batch && c.batch._id === formData.target_batch);
  }, [formData.target_batch, courses]);

  // --- Handlers ---
  const handleBatchChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData({ ...formData, target_batch: e.target.value, target_courses: [] });
  };

  const handleCourseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === "ALL") {
      setFormData({ ...formData, target_courses: filteredCourses.map(c => c._id) });
    } else {
      setFormData({ ...formData, target_courses: [value] });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this event?")) return;
    try {
      await deleteEvent(id);
      setEvents(events.filter(e => e._id !== id));
      setMobileDetailEvent(null);
      setDesktopDetailEvent(null);
    } catch (error) { console.error('Delete failed', error); }
  };

  const handleSubmit = async () => {
    try {
      if (!formData.title || !formData.start_date || !formData.end_date) return alert("Required fields missing");
      
      if (isEditing && (mobileDetailEvent || desktopDetailEvent)) {
        const id = mobileDetailEvent?._id || desktopDetailEvent?._id;
        if(id) {
           const updated = await updateEvent(id, formData);
           setEvents(events.map(e => e._id === id ? updated : e));
        }
      } else {
        const created = await createEvent(formData);
        setEvents([created, ...events]);
      }
      closeFormModal();
    } catch (error) { console.error('Save failed', error); }
  };

  const handlePublishToggle = async (event: Event) => {
    try {
      const newStatus = event.status === 'draft' ? 'published' : 'draft';
      const updated = { ...event, status: newStatus as any };
      setEvents(events.map(e => e._id === event._id ? updated : e));
      await updateEvent(event._id, updated);
      if(mobileDetailEvent?._id === event._id) setMobileDetailEvent(updated);
      if(desktopDetailEvent?._id === event._id) setDesktopDetailEvent(updated);
    } catch (error) { fetchData(); }
  };

  const openEditModal = (event: Event) => {
    // FIX: Safely extract ID whether it is a string or populated object
    const batchId = typeof event.target_batch === 'object' 
        ? (event.target_batch as any)?._id 
        : event.target_batch;

    const courseIds = Array.isArray(event.target_courses) 
        ? event.target_courses.map((c: any) => c._id || c) 
        : [];

    setFormData({
      title: event.title,
      description: event.description,
      event_type: event.event_type as any,
      start_date: event.start_date ? new Date(event.start_date).toISOString().slice(0, 16) : '',
      end_date: event.end_date ? new Date(event.end_date).toISOString().slice(0, 16) : '',
      max_participants: event.max_participants,
      status: event.status as any,
      registration_link: event.registration_link || '',
      target_batch: batchId || '',
      target_courses: courseIds,
    });
    setIsEditing(true);
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    setShowFormModal(false);
    setIsEditing(false);
    setFormData({ title: '', description: '', event_type: 'workshop', start_date: '', end_date: '', max_participants: 0, status: 'draft', registration_link: '', target_batch: '', target_courses: [] });
  };

  // --- Formatters ---
  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const formatTime = (d: string) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const getStatusBadge = (status: string) => {
    const styles = {
      draft: 'bg-gray-100 text-gray-600 border-gray-200',
      published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      completed: 'bg-blue-50 text-blue-700 border-blue-200',
      cancelled: 'bg-red-50 text-red-700 border-red-200',
    };
    return (
      <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide border", styles[status as keyof typeof styles] || styles.draft)}>
        {status}
      </span>
    );
  };

  const getTypeColor = (type: string) => {
      const colors: Record<string, string> = {
          workshop: 'text-purple-600 bg-purple-50 border-purple-100',
          seminar: 'text-blue-600 bg-blue-50 border-blue-100',
          webinar: 'text-pink-600 bg-pink-50 border-pink-100',
          other: 'text-gray-600 bg-gray-50 border-gray-100',
      };
      return colors[type] || colors.other;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="animate-spin text-[#137ec2] w-10 h-10" />
        <p className="text-gray-500 text-sm font-medium">Loading Events...</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 pb-20 p-4 md:p-8 font-sans text-gray-900">
      
      {/* Header & Controls (Same as before) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
           <h1 className="text-3xl font-bold text-[#202020] tracking-tight">Events</h1>
           <p className="text-gray-500 mt-1 text-sm">Manage workshops, seminars and webinars</p>
        </div>
        <button onClick={() => { closeFormModal(); setShowFormModal(true); }} className="bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 font-medium text-sm">
          <Plus className="w-4 h-4" /> <span>Create Event</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 p-4 flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto flex-1">
            <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="text" placeholder="Search events..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all" />
            </div>
            <div className="relative w-full sm:w-40">
                <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="w-full pl-3 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2]">
                    <option value="all">All Types</option>
                    <option value="workshop">Workshop</option>
                    <option value="seminar">Seminar</option>
                    <option value="webinar">Webinar</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
        </div>
        <div className="hidden md:flex bg-gray-100 p-1 rounded-lg border border-gray-200">
            <button onClick={() => setViewMode('table')} className={cn("p-2 rounded-md transition-all", viewMode === 'table' ? "bg-white text-[#002147] shadow-sm" : "text-gray-400 hover:text-gray-600")}><ListIcon className="w-4 h-4" /></button>
            <button onClick={() => setViewMode('grid')} className={cn("p-2 rounded-md transition-all", viewMode === 'grid' ? "bg-white text-[#002147] shadow-sm" : "text-gray-400 hover:text-gray-600")}><LayoutGrid className="w-4 h-4" /></button>
        </div>
      </div>

      {/* --- CONTENT (Table/Grid/Mobile List) --- */}
      {processedEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-4 bg-white rounded-2xl border border-dashed border-gray-200 text-center">
            <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4"><Calendar className="w-8 h-8 text-[#137ec2]" /></div>
            <h3 className="text-lg font-bold text-gray-900">No Events Found</h3>
            <p className="text-gray-500 text-sm mt-1 max-w-sm">Try adjusting your filters or create a new event.</p>
          </div>
      ) : (
          <>
            <div className="hidden md:block">
                {viewMode === 'table' ? (
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-100 uppercase tracking-wider text-xs">
                                <tr>
                                    <th className="px-6 py-4">Event</th>
                                    <th className="px-6 py-4">Type</th>
                                    <th className="px-6 py-4">Schedule</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {processedEvents.map((e) => (
                                    <tr key={e._id} className="hover:bg-blue-50/30 transition-colors group cursor-pointer" onClick={() => setDesktopDetailEvent(e)}>
                                        <td className="px-6 py-4 max-w-xs">
                                            <div className="font-semibold text-gray-900 line-clamp-1">{e.title}</div>
                                            <div className="text-xs text-gray-500 line-clamp-1 mt-0.5">{e.description}</div>
                                        </td>
                                        <td className="px-6 py-4"><span className={cn("px-2 py-1 rounded text-xs font-medium capitalize border", getTypeColor(e.event_type))}>{e.event_type}</span></td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col text-xs text-gray-600">
                                                <span className="font-medium text-gray-900">{formatDate(e.start_date)}</span>
                                                <span>{formatTime(e.start_date)}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{getStatusBadge(e.status)}</td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex justify-end gap-2  transition-opacity">
                                                <button onClick={(ev) => { ev.stopPropagation(); openEditModal(e); }} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"><Edit className="w-4 h-4"/></button>
                                                <button onClick={(ev) => { ev.stopPropagation(); handleDelete(e._id); }} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4"/></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                        {processedEvents.map(e => (
                            <div key={e._id} onClick={() => setDesktopDetailEvent(e)} className="group bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col">
                                <div className="h-2 w-full bg-gradient-to-r from-[#002147] to-[#137ec2]" />
                                <div className="p-5 flex flex-col h-full">
                                    <div className="flex justify-between items-start mb-3">
                                        <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border", getTypeColor(e.event_type))}>{e.event_type}</span>
                                        {getStatusBadge(e.status)}
                                    </div>
                                    <h3 className="font-bold text-gray-900 mb-2 line-clamp-2 text-lg group-hover:text-[#137ec2] transition-colors">{e.title}</h3>
                                    <div className="mt-auto space-y-2 text-sm text-gray-600">
                                        <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-gray-400"/> {formatDate(e.start_date)}</div>
                                        <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-gray-400"/> {formatTime(e.start_date)}</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <div className="md:hidden space-y-3">
                {processedEvents.map((e) => (
                    <div key={e._id} onClick={() => setMobileDetailEvent(e)} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm active:bg-gray-50 transition-colors flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 flex flex-col items-center justify-center text-[#137ec2] border border-blue-100 flex-shrink-0">
                            <span className="text-xs font-bold uppercase">{new Date(e.start_date).toLocaleString('default', { month: 'short' })}</span>
                            <span className="text-lg font-bold leading-none">{new Date(e.start_date).getDate()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                                {getStatusBadge(e.status)}
                                <span className="text-[10px] text-gray-400 uppercase font-medium">{e.event_type}</span>
                            </div>
                            <h3 className="font-bold text-gray-900 truncate">{e.title}</h3>
                            <p className="text-xs text-gray-500 truncate">{formatTime(e.start_date)}</p>
                        </div>
                    </div>
                ))}
            </div>
          </>
      )}

      {/* --- Detail Modals (Desktop & Mobile) --- */}
      <AnimatePresence>
        {desktopDetailEvent && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm hidden md:flex">
                <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden">
                    <EventDetailContent event={desktopDetailEvent} onClose={() => setDesktopDetailEvent(null)} onEdit={() => openEditModal(desktopDetailEvent)} onDelete={() => handleDelete(desktopDetailEvent._id)} onPublish={() => handlePublishToggle(desktopDetailEvent)} />
                </motion.div>
            </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileDetailEvent && (
            <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm md:hidden p-4">
                <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 300 }} className="bg-white w-full rounded-2xl shadow-2xl overflow-hidden max-w-sm mx-auto">
                    <EventDetailContent event={mobileDetailEvent} onClose={() => setMobileDetailEvent(null)} onEdit={() => openEditModal(mobileDetailEvent)} onDelete={() => handleDelete(mobileDetailEvent._id)} onPublish={() => handlePublishToggle(mobileDetailEvent)} isMobile />
                </motion.div>
            </div>
        )}
      </AnimatePresence>

      {/* --- FORM MODAL --- */}
      <AnimatePresence>
        {showFormModal && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
                   <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                       <h2 className="font-bold text-xl text-gray-900">{isEditing ? "Edit Event" : "New Event"}</h2>
                       <button onClick={closeFormModal} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X className="w-5 h-5 text-gray-500" /></button>
                   </div>
                   
                   <div className="p-6 overflow-y-auto space-y-6">
                       {/* Basic Fields */}
                       <div className="space-y-4">
                           <div>
                               <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Title <span className="text-red-500">*</span></label>
                               <input type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] outline-none transition-all text-sm font-medium" />
                           </div>
                           <div>
                               <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Description</label>
                               <textarea rows={3} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] outline-none transition-all text-sm resize-none" />
                           </div>
                       </div>

                       {/* Type & Link */}
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                           <div>
                               <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Type</label>
                               <div className="relative">
                                   <select value={formData.event_type} onChange={e => setFormData({...formData, event_type: e.target.value as any})} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] outline-none appearance-none text-sm">
                                       <option value="workshop">Workshop</option>
                                       <option value="seminar">Seminar</option>
                                       <option value="webinar">Webinar</option>
                                       <option value="other">Other</option>
                                   </select>
                                   <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                               </div>
                           </div>
                           <div>
                               <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Link</label>
                               <input type="url" value={formData.registration_link} onChange={e => setFormData({...formData, registration_link: e.target.value})} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] outline-none text-sm" />
                           </div>
                       </div>

                       {/* Dates */}
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                           <div>
                               <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Start <span className="text-red-500">*</span></label>
                               <input type="datetime-local" value={formData.start_date} onChange={e => setFormData({...formData, start_date: e.target.value})} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] outline-none text-sm" />
                           </div>
                           <div>
                               <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">End <span className="text-red-500">*</span></label>
                               <input type="datetime-local" value={formData.end_date} onChange={e => setFormData({...formData, end_date: e.target.value})} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] outline-none text-sm" />
                           </div>
                       </div>

                       {/* Targeting (FIXED SECTION) */}
                       <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 space-y-4">
                           <h4 className="text-xs font-bold text-[#002147] uppercase">Target Audience</h4>
                           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                               <div>
                                   <label className="block text-xs font-semibold text-gray-500 mb-1">Batch</label>
                                   <div className="relative">
                                       {/* FIX: Using batch._id and batch.batch_year */}
                                       <select value={typeof formData.target_batch === 'string' ? formData.target_batch : ''} onChange={handleBatchChange} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-1 focus:ring-[#137ec2] outline-none">
                                           <option value="">-- Open to All --</option>
                                           {batches.map(b => (
                                              <option key={b._id} value={b._id}>
                                                {b.batch_year} ({b.status})
                                              </option>
                                           ))}
                                       </select>
                                       <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                                   </div>
                               </div>
                               <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">Course (Optional)</label>
                                    <div className="relative">
                                        <select value={formData.target_courses.length > 1 ? "ALL" : formData.target_courses[0] || ""} onChange={handleCourseChange} disabled={!formData.target_batch} className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-1 focus:ring-[#137ec2] outline-none disabled:bg-gray-100 disabled:text-gray-400">
                                            <option value="">-- Select --</option>
                                            {filteredCourses.length > 0 && <option value="ALL">All Courses</option>}
                                            {filteredCourses.map(c => <option key={c._id} value={c._id}>{c.course_name}</option>)}
                                        </select>
                                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                                    </div>
                               </div>
                           </div>
                       </div>
                   </div>

                   <div className="p-6 border-t border-gray-100 bg-gray-50 flex gap-3">
                       <button onClick={closeFormModal} className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-white transition-colors font-medium text-sm">Cancel</button>
                       <button onClick={handleSubmit} className="flex-1 px-4 py-2.5 bg-[#002147] text-white rounded-xl hover:bg-[#003366] transition-colors font-medium text-sm shadow-md">{isEditing ? "Save Changes" : "Create Event"}</button>
                   </div>
                </motion.div>
            </div>
        )}
      </AnimatePresence>
    </motion.div>
  );

  // --- DETAIL CONTENT ---
  function EventDetailContent({ event, onClose, onEdit, onDelete, onPublish, isMobile = false }: any) {
    const statusColor = event.status === 'published' ? 'bg-green-500' : event.status === 'completed' ? 'bg-blue-500' : 'bg-gray-400';
    return (
        <div className="flex flex-col h-full">
            <div className="bg-[#002147] p-6 text-white relative">
                 <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors backdrop-blur-md"><X className="w-5 h-5 text-white" /></button>
                 <div className="flex items-center gap-2 mb-3">
                     <span className={cn("w-2 h-2 rounded-full", statusColor)} />
                     <span className="text-xs font-bold uppercase tracking-wider text-blue-200">{event.event_type}</span>
                 </div>
                 <h2 className={cn("font-bold leading-tight", isMobile ? "text-xl" : "text-2xl")}>{event.title}</h2>
            </div>
            
            <div className="p-6 space-y-6 overflow-y-auto flex-1 bg-white">
                <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap">{event.description || "No description provided."}</div>
                <div className="space-y-4">
                    <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-[#137ec2] flex-shrink-0"><Calendar className="w-5 h-5"/></div>
                        <div>
                            <p className="text-xs font-bold text-gray-500 uppercase">Start Time</p>
                            <p className="text-sm font-medium text-gray-900">{formatDate(event.start_date)} at {formatTime(event.start_date)}</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600 flex-shrink-0"><Users className="w-5 h-5"/></div>
                        <div>
                            <p className="text-xs font-bold text-gray-500 uppercase">Target Audience</p>
                            <p className="text-sm font-medium text-gray-900">{event.target_batch ? 'Specific Batch' : 'All Students'}</p>
                        </div>
                    </div>
                    {event.registration_link && (
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-teal-600 flex-shrink-0"><LinkIcon className="w-5 h-5"/></div>
                            <div>
                                <p className="text-xs font-bold text-gray-500 uppercase">Link</p>
                                <a href={event.registration_link} target="_blank" rel="noreferrer" className="text-sm font-medium text-blue-600 hover:underline flex items-center gap-1">Open Link <ExternalLink className="w-3 h-3"/></a>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-2">
                <button onClick={onEdit} className="flex-1 py-2.5 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 shadow-sm transition-colors text-sm">Edit</button>
                <button onClick={onPublish} className={cn("flex-1 py-2.5 font-medium rounded-xl shadow-sm transition-colors text-sm border", event.status === 'published' ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-emerald-50 text-emerald-700 border-emerald-200")}>
                    {event.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button onClick={onDelete} className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-xl hover:bg-red-100 transition-colors"><Trash2 className="w-5 h-5"/></button>
            </div>
        </div>
    );
  }
}