import React, { useState, useEffect } from 'react';
import {
  FileText, Plus, Calendar,  Users, User, Trash2,
  ArrowLeft, BarChart2, Edit3, Loader2
} from 'lucide-react';
import {
  fetchTeacherAssignments,
  createAssignment,
  updateAssignment, 
  deleteAssignment,
  fetchGroupsByCourse,
  fetchStudentsByCourse
} from '../../../api/TeacherApi';
import { useParams, Navigate, useNavigate } from 'react-router-dom';

// --- TYPES ---
interface Assignment {
  _id: string;
  title: string;
  description: string;
  due_date: string;
  total_marks: number;
  target_type: 'ENTIRE_COURSE' | 'SELECTED_STUDENTS' | 'GROUP';
  course: { _id: string; course_name: string };
  subject?: { _id: string; title: string }; // Made optional for safety
  assigned_students: any[]; 
  assigned_groups?: any[];  
}

interface Group { _id: string; group_name: string; }
interface Student { _id: string; name: string; user_id: string; }

// 1. Define Props Interface
interface AssignmentManagerProps {
  courseId?: string;
  subjectId?: string;
}

// 2. Accept Props in Component Signature
export default function AssignmentManager({ courseId: propCourseId, subjectId: propSubjectId }: AssignmentManagerProps) {
  const params = useParams();
  const navigate = useNavigate();

  // 3. Logic: Use Prop if available, otherwise use URL Param
  // This allows the component to work in the Dashboard (passed as prop) AND standalone (via URL)
  const courseId = propCourseId || params.courseId;
  const subjectId = propSubjectId || params.subjectId;

  // 4. Update Safety Check:
  // We only force redirect if courseId is missing. 
  // We allow subjectId to be missing (e.g., when viewing all assignments in Course Dashboard).
  if (!courseId) {
    return <Navigate to="/teacher/dashboard" replace />;
  }

  // --- STATE ---
  const [view, setView] = useState<'LIST' | 'FORM'>('LIST');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null); 
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    due_date: '',
    total_marks: 100,
  });

  const [targetMode, setTargetMode] = useState<'WHOLE' | 'GROUP' | 'INDIVIDUAL'>('WHOLE');
  const [availableGroups, setAvailableGroups] = useState<Group[]>([]);
  const [availableStudents, setAvailableStudents] = useState<Student[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- LOAD DATA ---
  useEffect(() => {
    if (courseId) {
      loadAssignments();
    }
  }, [courseId, subjectId]); // Re-load if either changes

  // Load Groups/Students when switching modes
  useEffect(() => {
    if (courseId) {
        if (targetMode === 'GROUP' && availableGroups.length === 0) {
        fetchGroupsByCourse(courseId).then(setAvailableGroups);
        }
        if (targetMode === 'INDIVIDUAL' && availableStudents.length === 0) {
        fetchStudentsByCourse(courseId).then(setAvailableStudents);
        }
    }
  }, [targetMode, courseId]);

  const loadAssignments = async () => {
    try {
      setLoading(true);
      const data = await fetchTeacherAssignments();
      
      // Filter Logic: 
      // 1. Must match Course ID
      // 2. If subjectId exists, match it. If NOT, show all for course.
      const courseAssignments = data.filter(
        (a: any) => a.course._id === courseId && (!subjectId || a.subject?._id === subjectId)
      );
      setAssignments(courseAssignments);
    } finally {
      setLoading(false);
    }
  };

  // --- HANDLERS ---

  const handleOpenCreate = () => {
    resetForm();
    setEditingId(null);
    setView('FORM');
  };

  const handleOpenEdit = async (assignment: Assignment) => {
    setEditingId(assignment._id);
    
    setFormData({
      title: assignment.title,
      description: assignment.description,
      due_date: new Date(assignment.due_date).toISOString().split('T')[0],
      total_marks: assignment.total_marks,
    });

    if (assignment.target_type === 'ENTIRE_COURSE') {
      setTargetMode('WHOLE');
    } else if (assignment.target_type === 'GROUP') {
      setTargetMode('GROUP');
      if(courseId && availableGroups.length === 0) await fetchGroupsByCourse(courseId).then(setAvailableGroups);
      setSelectedGroupIds(assignment.assigned_groups?.map((g: any) => g._id || g) || []);
    } else {
      setTargetMode('INDIVIDUAL');
      if(courseId && availableStudents.length === 0) await fetchStudentsByCourse(courseId).then(setAvailableStudents);
      setSelectedStudentIds(assignment.assigned_students?.map((s: any) => s._id || s) || []);
    }

    setView('FORM');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload: any = {
        title: formData.title,
        description: formData.description,
        due_date: formData.due_date,
        total_marks: formData.total_marks,
        course_id: courseId,
        subject_id: subjectId, // This might be undefined in Dashboard, backend should handle it or it's global
        target_type: targetMode === 'WHOLE' ? 'ENTIRE_COURSE' : (targetMode === 'GROUP' ? 'GROUP' : 'SELECTED_STUDENTS'),
      };

      if (targetMode === 'GROUP') {
        payload.group_ids = selectedGroupIds;
        payload.student_ids = []; 
      } else if (targetMode === 'INDIVIDUAL') {
        payload.student_ids = selectedStudentIds;
        payload.group_ids = [];
      } else {
        payload.group_ids = [];
        payload.student_ids = [];
      }

      if (editingId) {
        await updateAssignment(editingId, payload);
        alert('Assignment Updated Successfully!');
      } else {
        await createAssignment(payload);
        alert('Assignment Created Successfully!');
      }

      setView('LIST');
      loadAssignments();
      resetForm();
    } catch (error) {
      console.error(error);
      alert('Failed to save assignment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this assignment?')) return;
    try {
      await deleteAssignment(id);
      setAssignments(assignments.filter(a => a._id !== id));
    } catch (error) {
      alert("Failed to delete assignment");
    }
  };

  const resetForm = () => {
    setFormData({ title: '', description: '', due_date: '', total_marks: 100 });
    setSelectedGroupIds([]);
    setSelectedStudentIds([]);
    setTargetMode('WHOLE');
  };

  const toggleSelection = (id: string, list: string[], setList: Function) => {
    list.includes(id) ? setList(list.filter(i => i !== id)) : setList([...list, id]);
  };

  // --- RENDER ---
  if (loading) return <div className="p-10 text-center text-gray-500">Loading Assignments...</div>;

  return (
    <div className="min-h-[500px] p-4 sm:p-6 lg:p-8">
      
      {/* --- HEADER --- */}
      {view === 'LIST' && (
        <div className="flex flex-col text-center gap-5 md:flex-row justify-between items-center mb-8">
          <div>
            <h2 className="text-xl  font-bold text-gray-800">
                {subjectId ? 'Subject Assignments' : 'All Course Assignments'}
            </h2>
            <p className="text-sm text-gray-500">Manage tasks, deadlines, and grading.</p>
          </div>
          <button 
            onClick={handleOpenCreate}
            className="flex items-center gap-2 bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 transition shadow-lg shadow-orange-200"
          >
            <Plus size={20} /> Create Assignment
          </button>
        </div>
      )}

      {/* --- VIEW: CREATE/EDIT FORM --- */}
      {view === 'FORM' && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm max-w-4xl mx-auto">
          <div className="p-6 border-b flex items-center gap-3 bg-gray-50 rounded-t-xl">
            <button onClick={() => setView('LIST')} className="p-2 hover:bg-gray-200 rounded-full transition">
              <ArrowLeft size={20} className="text-gray-600" />
            </button>
            <h2 className="text-lg font-bold text-gray-800">
              {editingId ? 'Edit Assignment' : 'New Assignment Details'}
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-8">
            {/* 1. Basic Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Assignment Title</label>
                <input 
                  required
                  type="text" 
                  className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="e.g. Unit 3: Case Study Analysis"
                  value={formData.title}
                  onChange={e => setFormData({...formData, title: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Due Date</label>
                <input 
                  required
                  type="date" 
                  className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-orange-500 outline-none"
                  value={formData.due_date}
                  onChange={e => setFormData({...formData, due_date: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Total Marks</label>
                <input 
                  type="number" 
                  className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-orange-500 outline-none"
                  value={formData.total_marks}
                  onChange={e => setFormData({...formData, total_marks: Number(e.target.value)})}
                />
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Instructions / Description</label>
                <textarea 
                  required
                  rows={4}
                  className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="Detailed instructions for students..."
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>
            </div>

            {/* 2. Target Audience */}
            <div className="pt-6 border-t">
              <label className="block text-sm font-semibold text-gray-700 mb-4">Assign To:</label>
              
              <div className="flex flex-wrap gap-4 mb-6">
                <button type="button" onClick={() => setTargetMode('WHOLE')} className={`flex items-center gap-2 px-6 py-3 rounded-lg border font-medium transition-all ${targetMode === 'WHOLE' ? 'bg-orange-50 border-orange-500 text-orange-700 ring-1 ring-orange-500' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                  <Users size={18} /> Entire Class
                </button>
                <button type="button" onClick={() => setTargetMode('GROUP')} className={`flex items-center gap-2 px-6 py-3 rounded-lg border font-medium transition-all ${targetMode === 'GROUP' ? 'bg-purple-50 border-purple-500 text-purple-700 ring-1 ring-purple-500' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                  <Users size={18} /> Specific Groups
                </button>
                <button type="button" onClick={() => setTargetMode('INDIVIDUAL')} className={`flex items-center gap-2 px-6 py-3 rounded-lg border font-medium transition-all ${targetMode === 'INDIVIDUAL' ? 'bg-blue-50 border-blue-500 text-blue-700 ring-1 ring-blue-500' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                  <User size={18} /> Specific Students
                </button>
              </div>

              {/* Dynamic Selectors */}
              {targetMode === 'GROUP' && (
                <div className="bg-purple-50 p-4 rounded-lg border border-purple-100 animate-fade-in">
                  <h4 className="text-sm font-bold text-purple-800 mb-3">Select Groups:</h4>
                  {availableGroups.length === 0 ? <p className="text-sm text-gray-500">No groups found.</p> : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {availableGroups.map(group => (
                        <label key={group._id} className="flex items-center gap-2 bg-white p-3 rounded border border-purple-100 cursor-pointer">
                          <input type="checkbox" className="rounded text-purple-600" checked={selectedGroupIds.includes(group._id)} onChange={() => toggleSelection(group._id, selectedGroupIds, setSelectedGroupIds)} />
                          <span className="text-sm font-medium">{group.group_name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {targetMode === 'INDIVIDUAL' && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 animate-fade-in">
                  <h4 className="text-sm font-bold text-blue-800 mb-3">Select Students:</h4>
                  <div className="max-h-60 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2 bg-white p-2 rounded border border-blue-100">
                    {availableStudents.map(student => (
                      <label key={student._id} className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded cursor-pointer">
                        <input type="checkbox" className="rounded text-blue-600" checked={selectedStudentIds.includes(student._id)} onChange={() => toggleSelection(student._id, selectedStudentIds, setSelectedStudentIds)} />
                        <span className="font-bold text-gray-800 text-sm">{student.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setView('LIST')} className="px-6 py-2.5 rounded-lg border border-gray-300 font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="submit" disabled={isSubmitting} className="px-8 py-2.5 rounded-lg bg-orange-600 font-bold text-white hover:bg-orange-700 shadow-md shadow-orange-200 disabled:opacity-50 flex items-center gap-2">
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Update Assignment' : 'Publish Assignment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* --- VIEW: LIST --- */}
      {view === 'LIST' && (
        <div className="space-y-4">
          {assignments.length === 0 ? (
             <div className="text-center py-20 bg-white rounded-xl border border-dashed border-gray-300">
               <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
               <p className="text-gray-500">No assignments posted yet.</p>
             </div>
          ) : (
            assignments.map(assignment => (
              <div 
                key={assignment._id} 
                onClick={() => {
                   // Ensure we have a valid path. If subjectId is missing, you might want to handle this differently,
                   // but per your request, we keep the navigation structure.
                   navigate(`/teacher/classroom/course/${courseId}/subject/${assignment.subject?._id || subjectId}/assignment/${assignment._id}`)
                }}
                className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row justify-between gap-4 group cursor-pointer relative"
              >
                
                <div className="absolute top-0 left-0 w-1 h-full bg-orange-500 rounded-l-xl opacity-0 group-hover:opacity-100 transition-opacity" />

                <div className="flex-1 space-y-2 pl-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900 group-hover:text-orange-600 transition-colors">
                      {assignment.title}
                    </h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${
                      assignment.target_type === 'ENTIRE_COURSE' ? 'bg-green-50 text-green-700 border-green-200' : 
                      (assignment.target_type === 'GROUP' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-blue-50 text-blue-700 border-blue-200')
                    }`}>
                      {assignment.target_type === 'ENTIRE_COURSE' ? 'Whole Class' : (assignment.target_type === 'GROUP' ? 'Group Task' : 'Individual')}
                    </span>
                  </div>
                  
                  <p className="text-sm text-gray-600 line-clamp-2">{assignment.description}</p>
                  
                  <div className="flex items-center gap-4 text-xs text-gray-500 pt-2">
                    <div className="flex items-center gap-1">
  <Calendar size={14} /> 
  {/* Change this line below */}
  Due: {new Date(assignment.due_date).toLocaleDateString('en-GB')}
</div>
                    {/* Show subject name if listing all course assignments */}
                    {!subjectId && assignment.subject && (
                        <div className="flex items-center gap-1 text-gray-600">
                             <span className="font-semibold bg-gray-100 px-2 rounded">Subject: {assignment.subject.title}</span>
                        </div>
                    )}
                    <div className="flex items-center gap-1 text-blue-600 font-medium">
                      <BarChart2 size={14} /> View Submissions
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-4 border-l pl-4 md:border-l-0 md:pl-0" onClick={(e) => e.stopPropagation()}>
                  <div className="text-center px-4">
                    <span className="block text-2xl font-bold text-gray-900">{assignment.total_marks}</span>
                    <span className="text-xs text-gray-500 uppercase">Marks</span>
                  </div>
                  
                  {/* EDIT BUTTON */}
                  <button 
                    onClick={() => handleOpenEdit(assignment)}
                    className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition"
                    title="Edit Assignment"
                  >
                    <Edit3 size={20} />
                  </button>

                  <button 
                    onClick={() => handleDelete(assignment._id)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                    title="Delete Assignment"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>

              </div>
            ))
          )}
        </div>
      )}
      
    </div>
  );
}