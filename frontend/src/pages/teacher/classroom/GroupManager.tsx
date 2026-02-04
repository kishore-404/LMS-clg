import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, Users, Trash2, X, Search, CheckCircle2, 
  LayoutGrid, Loader2, ChevronRight, Edit3, Mail
} from 'lucide-react';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { 
  fetchGroupsByCourse, 
  createStudentGroup, 
  updateStudentGroup, 
  deleteStudentGroup, 
  fetchStudentsByCourse 
} from '../../../api/TeacherApi';

// --- UTILS ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// --- TYPES ---
interface Student {
  _id: string;
  user_id: string;
  name: string;
  email?: string;
  profile_image?: string;
}

interface Group {
  _id: string;
  group_name: string;
  course: string;
  members: Student[]; // Backend returns populated students
  createdAt?: string;
}

// --- ANIMATION VARIANTS ---
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

const itemVariants: Variants = {
  hidden: { y: 10, opacity: 0 },
  visible: { y: 0, opacity: 1 },
  exit: { scale: 0.95, opacity: 0 }
};

const drawerVariants: Variants = {
  hidden: { x: '100%', opacity: 0 },
  visible: { x: 0, opacity: 1, transition: { type: 'spring', damping: 25, stiffness: 200 } },
  exit: { x: '100%', opacity: 0 }
};

// --- COMPONENT: AVATAR ---
const Avatar = ({ src, name, size = "md", className }: { src?: string; name: string; size?: "sm" | "md" | "lg" | "xl"; className?: string }) => {
  const [error, setError] = useState(false);
  const safeName = name || '?'; 
  const imageUrl = src ? (src.startsWith('http') ? src : `${API_BASE}${src}`) : null;

  const sizeClasses = {
    sm: "w-6 h-6 text-[10px]",
    md: "w-8 h-8 text-xs",
    lg: "w-10 h-10 text-sm",
    xl: "w-16 h-16 text-xl"
  };

  return (
    <div className={cn("relative rounded-full overflow-hidden shrink-0 border border-white shadow-sm bg-gray-100 flex items-center justify-center font-bold text-gray-500 uppercase", sizeClasses[size], className)}>
      {imageUrl && !error ? (
        <img src={imageUrl} alt={safeName} onError={() => setError(true)} className="w-full h-full object-cover" />
      ) : (
        <span>{safeName.charAt(0)}</span>
      )}
    </div>
  );
};

// --- MAIN COMPONENT ---
export default function GroupManager({ courseId }: { courseId: string }) {
  // Data State
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  
  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);

  // Form Data
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ group_name: '', student_ids: [] as string[] });
  const [studentSearch, setStudentSearch] = useState('');

  // --- 1. INITIAL LOAD ---
  useEffect(() => {
    if (courseId) loadGroups();
  }, [courseId]);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const data = await fetchGroupsByCourse(courseId);
      if (Array.isArray(data)) setGroups([...data].reverse());
      else setGroups([]);
    } catch (error) {
      console.error("Failed to load groups", error);
    } finally {
      setLoading(false);
    }
  };

const loadStudents = async () => {
    if (allStudents.length > 0) return;
    try {
      setLoadingStudents(true);
      const data = await fetchStudentsByCourse(courseId);
      
      if (Array.isArray(data)) {
        // --- SORTING LOGIC START ---
        const sortedData = data.sort((a, b) => {
          // Helper to extract the last number (e.g. "001" from "23-UCS-001")
          const getLastPart = (id: string) => {
            if (!id) return 0;
            const parts = id.split('-'); 
            return parseInt(parts[parts.length - 1], 10) || 0;
          };

          const numA = getLastPart(a.user_id);
          const numB = getLastPart(b.user_id);

          // Compare numeric values
          if (numA !== numB) {
            return numA - numB;
          }
          // Fallback to string comparison if numbers match
          return (a.user_id || '').localeCompare(b.user_id || '');
        });
        // --- SORTING LOGIC END ---

        setAllStudents(sortedData);
      }
    } catch (error) {
      console.error("Failed to fetch students");
    } finally {
      setLoadingStudents(false);
    }
  };

  // --- 2. MODAL HANDLERS ---
  const openCreateModal = () => {
    loadStudents();
    setModalMode('create');
    setFormData({ group_name: '', student_ids: [] });
    setEditingGroup(null);
    setIsModalOpen(true);
  };

  const openEditModal = (group: Group) => {
    loadStudents();
    setModalMode('edit');
    setEditingGroup(group);
    // Pre-fill form (map populated objects back to IDs)
    setFormData({
      group_name: group.group_name,
      student_ids: group.members.map(m => m._id)
    });
    setIsModalOpen(true);
    setSelectedGroup(null); // Close drawer
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setTimeout(() => {
      setFormData({ group_name: '', student_ids: [] });
      setStudentSearch('');
      setEditingGroup(null);
    }, 300);
  };

  // --- 3. SUBMIT LOGIC (Aligned with Backend) ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.group_name.trim() || formData.student_ids.length === 0) return;

    setIsSubmitting(true);
    try {
      if (modalMode === 'create') {
        // CREATE: Requires course_id
        const payload = {
          course_id: courseId,
          group_name: formData.group_name,
          student_ids: formData.student_ids
        };
        const newGroup = await createStudentGroup(payload);
        setGroups(prev => [newGroup, ...prev]);
      } else {
        // UPDATE: Does not require course_id
        if (!editingGroup) return;
        const payload = {
          group_name: formData.group_name,
          student_ids: formData.student_ids
        };
        const updatedGroup = await updateStudentGroup(editingGroup._id, payload);
        
        // Update local list
        setGroups(prev => prev.map(g => g._id === updatedGroup._id ? updatedGroup : g));
      }
      handleCloseModal();
    } catch (error) {
      alert("Operation failed. Name might be duplicate.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (groupId: string) => {
    if (!window.confirm("Are you sure? This cannot be undone.")) return;
    
    // Optimistic Delete
    const prev = [...groups];
    setGroups(groups.filter(g => g._id !== groupId));
    setSelectedGroup(null); 

    try {
      await deleteStudentGroup(groupId);
    } catch (error) {
      setGroups(prev); // Rollback
      alert("Failed to delete.");
    }
  };

  const toggleStudentSelection = (studentId: string) => {
    setFormData(prev => {
      const exists = prev.student_ids.includes(studentId);
      if (exists) return { ...prev, student_ids: prev.student_ids.filter(id => id !== studentId) };
      return { ...prev, student_ids: [...prev.student_ids, studentId] };
    });
  };

  // --- FILTERS ---
  const filteredGroups = useMemo(() => 
    groups.filter(g => g.group_name?.toLowerCase().includes(searchQuery.toLowerCase())), 
  [groups, searchQuery]);

  const filteredStudentsForModal = useMemo(() => {
    const lower = studentSearch.toLowerCase();
    return allStudents.filter(s => s.name?.toLowerCase().includes(lower) || s.user_id?.toLowerCase().includes(lower));
  }, [allStudents, studentSearch]);

  return (
    <div className="w-full min-h-[600px] relative bg-gray-50/30 p-2 md:p-0 p-4 sm:p-6 lg:p-8">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Student Groups</h2>
          <p className="text-sm text-gray-500 mt-1">Manage teams and collaborative assignments.</p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              type="text" 
              placeholder="Search groups..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500/20 shadow-sm"
            />
          </div>
          <button 
            onClick={openCreateModal}
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-all shadow-lg shadow-indigo-200 active:scale-95"
          >
            <Plus className="w-4 h-4" /> <span className="hidden sm:inline">New Group</span>
          </button>
        </div>
      </div>

      {/* GRID LIST */}
      <AnimatePresence mode='popLayout'>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <div key={i} className="h-40 bg-gray-100 rounded-2xl animate-pulse" />)}
          </div>
        ) : filteredGroups.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-20 border-2 border-dashed border-gray-200 rounded-3xl">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No groups found.</p>
          </motion.div>
        ) : (
          <motion.div variants={containerVariants} initial="hidden" animate="visible" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredGroups.map(group => (
              <GroupCard 
                key={group._id} 
                group={group} 
                onClick={() => setSelectedGroup(group)} 
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- RIGHT DRAWER (DETAILS VIEW) --- */}
      <AnimatePresence>
        {selectedGroup && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setSelectedGroup(null)}
              className="fixed inset-0 bg-gray-900/20 backdrop-blur-sm z-40"
            />
            <motion.div 
              variants={drawerVariants} initial="hidden" animate="visible" exit="exit"
              className="fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl z-50 border-l border-gray-100 flex flex-col"
            >
              <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{selectedGroup.group_name}</h3>
                  <p className="text-sm text-gray-500 mt-1">{selectedGroup.members?.length || 0} Members</p>
                </div>
                <button onClick={() => setSelectedGroup(null)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Group Roster</h4>
                </div>
                <div className="space-y-3">
                  {(selectedGroup.members || []).map(member => (
                    <div key={member._id} className="flex items-center gap-4 p-3 rounded-xl border border-gray-100 hover:border-indigo-100 hover:bg-indigo-50/30 transition-colors">
                      <Avatar src={member.profile_image} name={member.name} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">{member.name}</p>
                        <p className="text-xs text-gray-500 font-mono">{member.user_id}</p>
                      </div>
                      <div className="flex gap-2">
                        {member.email && <Mail className="w-4 h-4 text-gray-300" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 border-t border-gray-100 bg-white flex gap-3">
                <button 
                  onClick={() => openEditModal(selectedGroup)}
                  className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
                >
                  <Edit3 className="w-4 h-4" /> Edit Group
                </button>
                <button 
                  onClick={() => handleDelete(selectedGroup._id)}
                  className="px-4 py-3 bg-red-50 text-red-600 rounded-xl font-semibold hover:bg-red-100 transition flex items-center justify-center"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* --- MODAL (CREATE / EDIT) --- */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={handleCloseModal} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
            >
              <div className="p-6 border-b flex justify-between items-center">
                <h3 className="text-xl font-bold">{modalMode === 'create' ? 'Create New Group' : 'Edit Group'}</h3>
                <button onClick={handleCloseModal}><X className="text-gray-400" /></button>
              </div>
              
              <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
                <div className="mb-6 space-y-3">
                  <label className="text-sm font-bold text-gray-700 uppercase">Group Name</label>
                  <input 
                    value={formData.group_name}
                    onChange={e => setFormData({...formData, group_name: e.target.value})}
                    placeholder="e.g. Project Alpha"
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-end">
                    <label className="text-sm font-bold text-gray-700 uppercase">Select Members</label>
                    <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">{formData.student_ids.length} Selected</span>
                  </div>
                  
                  <div className="relative">
                    <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <input 
                      placeholder="Search students..." 
                      value={studentSearch} 
                      onChange={e => setStudentSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div className="border border-gray-200 rounded-xl h-60 overflow-y-auto p-2 bg-gray-50/50">
                    {loadingStudents ? (
                      <div className="flex justify-center items-center h-full"><Loader2 className="animate-spin text-gray-400" /></div>
                    ) : filteredStudentsForModal.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {filteredStudentsForModal.map(s => {
                          const isSelected = formData.student_ids.includes(s._id);
                          return (
                            <div 
                              key={s._id} 
                              onClick={() => toggleStudentSelection(s._id)}
                              className={cn("flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all border", 
                                isSelected ? "bg-indigo-50 border-indigo-200 shadow-sm" : "bg-white border-transparent hover:border-gray-200"
                              )}
                            >
                              <div className={cn("w-5 h-5 rounded border flex items-center justify-center transition-colors", isSelected ? "bg-indigo-600 border-indigo-600" : "border-gray-300")}>
                                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                              </div>
                              <Avatar src={s.profile_image} name={s.name} size="sm" />
                              <div className="truncate">
                                <p className={cn("text-xs font-semibold truncate", isSelected ? "text-indigo-900" : "text-gray-700")}>{s.name}</p>
                                <p className="text-[10px] text-gray-400 font-mono">{s.user_id}</p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-center text-gray-400 text-sm mt-10">No students found.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 border-t bg-gray-50 flex justify-end gap-3">
                <button onClick={handleCloseModal} className="px-5 py-2.5 text-gray-600 font-semibold hover:bg-gray-100 rounded-xl">Cancel</button>
                <button 
                  onClick={handleSubmit} 
                  disabled={isSubmitting || !formData.group_name || formData.student_ids.length === 0}
                  className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold shadow-lg shadow-indigo-200 disabled:opacity-50 flex items-center gap-2"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {modalMode === 'create' ? 'Create Group' : 'Save Changes'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- SUB-COMPONENT: GROUP CARD ---
const GroupCard = ({ group, onClick }: { group: Group, onClick: () => void }) => {
  const members = group.members || [];
  return (
    <motion.div 
      variants={itemVariants}
      layout
      onClick={onClick}
      className="group bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-lg hover:border-indigo-200 transition-all cursor-pointer relative flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-inner shrink-0">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-gray-900 truncate">{group.group_name || 'Untitled'}</h3>
           <p className="text-xs text-gray-400 font-mono">
  Created {group.createdAt ? new Date(group.createdAt).toLocaleDateString('en-GB') : 'Recently'}
</p>
          </div>
        </div>
        <div className="flex -space-x-2 overflow-hidden py-1 pl-1 mb-2">
          {members.slice(0, 5).map((m, i) => (
             m ? <Avatar key={m._id || i} src={m.profile_image} name={m.name} className="w-8 h-8 ring-2 ring-white" /> : null
          ))}
          {members.length > 5 && <div className="w-8 h-8 rounded-full bg-gray-100 ring-2 ring-white flex items-center justify-center text-xs font-bold text-gray-500">+{members.length - 5}</div>}
        </div>
      </div>
      <div className="pt-4 border-t border-gray-50 flex items-center justify-between text-xs font-medium text-gray-500">
        <span className="bg-gray-50 px-2 py-1 rounded-md">{members.length} Members</span>
        <span className="text-indigo-600 group-hover:underline flex items-center">Details <ChevronRight className="w-3 h-3" /></span>
      </div>
    </motion.div>
  );
};