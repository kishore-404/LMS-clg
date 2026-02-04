import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  BookOpen, 
  GraduationCap, 
  ChevronRight, 
  Plus, 
  Loader2, 
  X, 
  Check, 
  Trash2, 
  Edit,
  User 
} from 'lucide-react';
import type { Batch } from './Batches';
import { 
  getCoursesByBatch, 
  createCourse, 
  updateCourse, 
  deleteCourse, 
  getTeachers 
} from '../../../api/AdminApi';

// Types
export interface Course {
  id: string;
  name: string;
  batch_year: string;
  students_count: number;
  teacher_in_charge: string; // Display name
  teacher_data?: { _id: string; name: string }; // Full object for logic
  description?: string;
}

interface Teacher {
  id: string; // The MongoDB _id
  full_name: string;
  user_id: string; // Custom ID (TCH-001) - kept in data but not displayed
}

interface CoursesProps {
  batch: Batch;
  onSelect?: (course: Course) => void; // Made optional since we handle nav internally now
  onBack: () => void;
}

// Helper to make URL-friendly slugs (e.g. "B.Sc CS" -> "bsc-cs")
const slugify = (text: string) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')     // Replace spaces with -
    .replace(/[^\w\-]+/g, '') // Remove all non-word chars
    .replace(/\-\-+/g, '-');  // Replace multiple - with single -
};

export default function Courses({ batch, onBack }: CoursesProps) {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  
  // Form State
  const [courseName, setCourseName] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [saving, setSaving] = useState(false);

  // Initial Fetch
  useEffect(() => {
    const initData = async () => {
      if (!batch.id) return;
      try {
        setLoading(true);
        const [coursesData, teachersData] = await Promise.all([
          getCoursesByBatch(batch.id),
          getTeachers() 
        ]);
        setCourses(coursesData);
        setTeachers(teachersData); 
      } catch (error) {
        console.error("Failed to load data", error);
      } finally {
        setLoading(false);
      }
    };
    initData();
  }, [batch.id]);

  // --- Logic to Disable Assigned Teachers ---
  // Get list of teacher IDs that are ALREADY assigned to a course in this batch
  const assignedTeacherIds = courses
    .map(c => c.teacher_data?._id)
    .filter(Boolean) as string[]; // Remove nulls

  const openCreateModal = () => {
    setModalMode('create');
    setCourseName('');
    setCourseDesc('');
    setSelectedTeacherId('');
    setShowModal(true);
  };

  const openEditModal = (e: React.MouseEvent, course: Course) => {
    e.stopPropagation();
    setModalMode('edit');
    setSelectedCourseId(course.id);
    setCourseName(course.name);
    setCourseDesc(course.description || '');
    
    // Set current teacher ID
    // We use the ID from teacher_data populated by backend
    setSelectedTeacherId(course.teacher_data?._id || ''); 
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!courseName.trim()) return alert("Class Name is required");

    try {
      setSaving(true);
      const payload = {
        name: courseName,
        description: courseDesc,
        teacher_id: selectedTeacherId || null, // Send null if empty
        batch_id: batch.id
      };

      if (modalMode === 'create') {
        await createCourse(payload);
      } else {
        await updateCourse(selectedCourseId!, payload);
      }

      // Refresh list
      const updatedCourses = await getCoursesByBatch(batch.id);
      setCourses(updatedCourses);
      
      setShowModal(false);
    } catch (error: any) {
      console.error(error);
      alert(error.response?.data?.message || "Operation failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if(confirm("Are you sure you want to delete this class? This will also remove student associations.")) {
      try {
        await deleteCourse(id);
        setCourses(prev => prev.filter(c => c.id !== id));
      } catch(error: any) { 
        alert(error.response?.data?.message || "Delete failed");
      }
    }
  };

  // --- NEW NAVIGATION HANDLER ---
  const handleCourseClick = (course: Course) => {
    // 1. Create a URL-friendly slug from the name (e.g. "B.Sc CS" -> "bsc-cs")
    const slug = slugify(course.name);
    
    // 2. Navigate to that slug, but pass the FULL objects (batch & course) in state
    //    This allows the next page to have the IDs without needing to fetch them again.
    navigate(slug, { state: { batch, course } });
  };

  if (loading) return (
    <div className="flex justify-center h-64 items-center">
      <Loader2 className="animate-spin text-[#137ec2] w-8 h-8" />
    </div>
  );

  return (
    <div className="space-y-8 animate-fade-in relative pb-10">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="p-2.5 hover:bg-gray-100 rounded-xl text-gray-600 transition-colors border border-transparent hover:border-gray-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-[#202020] tracking-tight">{batch.year} Classes</h1>
                <span className="px-3 py-1 bg-blue-50 text-[#137ec2] text-xs font-bold rounded-full border border-blue-100 uppercase tracking-wide">
                    Active
                </span>
            </div>
            <p className="text-gray-500 text-sm mt-1">Manage sections, assign teachers, and view enrollments.</p>
          </div>
        </div>
        
        <button 
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] transition-all shadow-md active:scale-95 font-medium text-sm group"
        >
          <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" /> 
          <span>Add Class</span>
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {courses.map((course) => (
          <div 
            key={course.id} 
            onClick={() => handleCourseClick(course)}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 hover:shadow-lg hover:border-blue-200 transition-all cursor-pointer relative overflow-hidden group flex flex-col justify-between h-full"
          >
            {/* Top Section */}
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center border border-indigo-100 shadow-sm">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-lg leading-tight">{course.name}</h3>
                  <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500">
                    <User className="w-3 h-3" />
                    {/* Display logic: Name only (no ID) */}
                    <span className={course.teacher_in_charge === "Unassigned" ? "text-gray-400 italic" : "text-[#137ec2] font-medium"}>
                        {course.teacher_in_charge}
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Action Buttons */}
              <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                <button 
                    onClick={(e) => openEditModal(e, course)}
                    className="p-2 text-gray-400 hover:text-[#137ec2] hover:bg-blue-50 rounded-lg transition-colors"
                    title="Edit Class"
                >
                    <Edit className="w-4 h-4" />
                </button>
                <button 
                    onClick={(e) => handleDelete(e, course.id)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete Class"
                >
                    <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Section */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 px-3 py-1.5 rounded-lg">
                <GraduationCap className="w-4 h-4" />
                <span className="font-medium">{course.students_count} Students</span>
              </div>
              
              <div className="flex items-center gap-1 text-xs font-medium text-[#137ec2] group-hover:underline">
                View Details <ChevronRight className="w-3 h-3" />
              </div>
            </div>
          </div>
        ))}

        {/* Empty State / Quick Add */}
        {courses.length === 0 && (
            <div className="col-span-full py-12 flex flex-col items-center justify-center text-center border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
                <div className="w-16 h-16 bg-white rounded-full shadow-sm flex items-center justify-center mb-3">
                    <BookOpen className="w-8 h-8 text-gray-300" />
                </div>
                <h3 className="text-gray-900 font-medium">No classes yet</h3>
                <p className="text-gray-500 text-sm mt-1 mb-4">Get started by creating a class for this batch.</p>
                <button 
                    onClick={openCreateModal}
                    className="text-[#137ec2] font-medium text-sm hover:underline"
                >
                    Create your first class
                </button>
            </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h3 className="text-lg font-bold text-gray-900">
                {modalMode === 'create' ? 'Create New Class' : 'Edit Class Details'}
              </h3>
              <button 
                onClick={() => setShowModal(false)}
                className="p-1.5 hover:bg-gray-200 rounded-full text-gray-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              
              {/* Name Input */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
                    Class Name <span className="text-red-500">*</span>
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. B.Sc Computer Science - A"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm font-medium"
                />
              </div>

              {/* Teacher Select */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
                    Class Teacher
                </label>
                <div className="relative">
                    <select
                        value={selectedTeacherId}
                        onChange={(e) => setSelectedTeacherId(e.target.value)}
                        className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm appearance-none cursor-pointer"
                    >
                        <option value="">-- Assign a Teacher --</option>
                        {teachers.map((t: any) => {
                            // Logic: Is this teacher assigned to ANOTHER course?
                            const isAssigned = assignedTeacherIds.includes(t.id || t._id);
                            // Logic: Is this the CURRENT teacher for THIS course we are editing?
                            const isCurrentTeacher = t.id === selectedTeacherId || t._id === selectedTeacherId;
                            
                            // Disable if assigned AND NOT the current teacher
                            const isDisabled = isAssigned && !isCurrentTeacher;

                            return (
                                <option 
                                    key={t.id || t._id} 
                                    value={t.id || t._id}
                                    disabled={isDisabled}
                                    className={isDisabled ? "text-gray-400 bg-gray-50" : "text-gray-900"}
                                >
                                    {t.full_name} {isDisabled ? '(Already Assigned)' : ''}
                                </option>
                            );
                        })}
                    </select>
                    <div className="absolute right-4 top-1/2 transform -translate-y-1/2 pointer-events-none text-gray-500">
                        <ChevronRight className="w-4 h-4 rotate-90" />
                    </div>
                </div>
                <p className="text-[10px] text-gray-400 mt-1.5 ml-1">
                    The assigned teacher will have admin rights for this class.
                </p>
              </div>

              {/* Description Input */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
                    Description
                </label>
                <textarea 
                  rows={3}
                  placeholder="Optional description..."
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm resize-none"
                />
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-gray-100 bg-gray-50/50 flex gap-3">
                <button 
                    onClick={() => setShowModal(false)}
                    className="flex-1 py-2.5 border border-gray-300 rounded-xl text-gray-700 font-medium hover:bg-white hover:shadow-sm transition-all text-sm"
                >
                    Cancel
                </button>
                <button 
                    onClick={handleSave}
                    disabled={saving}
                    className="flex-1 py-2.5 bg-[#002147] text-white rounded-xl font-medium hover:bg-[#003366] shadow-md shadow-blue-900/10 flex justify-center items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed text-sm transition-all"
                >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    {modalMode === 'create' ? 'Create Class' : 'Save Changes'}
                </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}