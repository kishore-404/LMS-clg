import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Download, FileText, CheckCircle, 
  Clock, Save, User,  Search, Users
} from 'lucide-react';
import { 
  getAssignmentById, 
  fetchStudentsByCourse,
  getAssignmentSubmissions, 
  gradeStudentSubmission,
  fetchGroupsByCourse
} from '../../../api/TeacherApi';

// --- CONFIGURATION ---
// REPLACE THIS WITH YOUR ACTUAL BACKEND URL
const API_BASE_URL = "http://localhost:5000"; 

// --- TYPES ---
interface Attachment {
  file_name: string;
  file_url: string;
  file_type: string;
}

interface Student {
  _id: string;
  name: string;
  email: string;
  profile_image?: string;
  user_id?: string;
}

interface Submission {
  _id: string;
  student: Student | string;
  attachments: Attachment[];
  grade: number | null;
  feedback: string;
  status: 'SUBMITTED' | 'LATE' | 'GRADED' | 'RESUBMITTED';
  submitted_at: string;
  description?: string;
}

interface Group {
  _id: string;
  group_name: string;
  members: string[];
}

interface AssignmentDetails {
  _id: string;
  title: string;
  total_marks: number;
  due_date: string;
  course: { _id: string };
  target_type: 'ENTIRE_COURSE' | 'SELECTED_STUDENTS' | 'GROUP';
  assigned_students: Student[];
  assigned_groups: Group[];
}

export default function AssignmentGrading() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();

  // --- STATE ---
  const [assignment, setAssignment] = useState<AssignmentDetails | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [studentList, setStudentList] = useState<Student[]>([]); 
  const [groups, setGroups] = useState<Group[]>([]);
  
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [showMobileGrading, setShowMobileGrading] = useState(false); // FOR MOBILE MODAL
  const [filter, setFilter] = useState<'ALL' | 'SUBMITTED' | 'PENDING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Grading Inputs
  const [gradeInput, setGradeInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // --- INITIAL DATA LOAD ---
  useEffect(() => {
  if (groups.length > 0) {
    console.log("Loaded groups:", groups);
  }
}, [groups]);

  useEffect(() => {
    if (assignmentId) loadData();
  }, [assignmentId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [assignData, subData] = await Promise.all([
        getAssignmentById(assignmentId!),
        getAssignmentSubmissions(assignmentId!)
      ]);

      setAssignment(assignData);
      setSubmissions(subData);

      let finalStudents: Student[] = [];
      if (assignData.target_type === 'ENTIRE_COURSE' && assignData.course?._id) {
        finalStudents = await fetchStudentsByCourse(assignData.course._id);
        const groupData = await fetchGroupsByCourse(assignData.course._id);
        setGroups(groupData);
      } else if (assignData.target_type === 'SELECTED_STUDENTS' || assignData.target_type === 'GROUP') {
        finalStudents = assignData.assigned_students || [];
        setGroups(assignData.assigned_groups || []);
      }
      setStudentList(finalStudents);
    } catch (err) {
      console.error("Failed to load grading data", err);
    } finally {
      setLoading(false);
    }
  };

  // --- UTILS ---
  const getImageUrl = (path?: string) => {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    return `${API_BASE_URL}${path}`;
  };

  const getStudentStatus = (studentId: string) => {
    const sub = submissions.find(s => 
      (typeof s.student === 'string' ? s.student === studentId : s.student._id === studentId)
    );
    return { submission: sub || null, status: sub ? sub.status : 'PENDING' };
  };

  // --- DATA ORGANIZATION ---
  const getOrganizedStudents = () => {
    const filtered = studentList.filter(student => {
      const { submission } = getStudentStatus(student._id);
      if (filter === 'SUBMITTED' && !submission) return false;
      if (filter === 'PENDING' && submission) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return student.name.toLowerCase().includes(query) || student.user_id?.toLowerCase().includes(query);
      }
      return true;
    });

    if (assignment?.target_type === 'GROUP') {
      const structure: { name: string; students: Student[] }[] = [];
      const assignedIds = new Set<string>();

      assignment.assigned_groups?.forEach(group => {
        const members = filtered.filter(s => group.members.includes(s._id));
        if (members.length > 0) {
          structure.push({ name: group.group_name, students: members });
          members.forEach(m => assignedIds.add(m._id));
        }
      });

      const ungrouped = filtered.filter(s => !assignedIds.has(s._id));
      if (ungrouped.length > 0) structure.push({ name: 'Ungrouped', students: ungrouped });
      return structure;
    } 
    return [{ name: 'All Students', students: filtered }];
  };

  const organizedList = getOrganizedStudents();

  // --- HANDLERS ---
  const handleSelectStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    const { submission } = getStudentStatus(studentId);
    if (submission) {
      setGradeInput(submission.grade !== null && submission.grade !== undefined ? submission.grade.toString() : '');
      setFeedbackInput(submission.feedback || '');
    } else {
      setGradeInput('');
      setFeedbackInput('');
    }
    // Open Mobile Modal
    setShowMobileGrading(true);
  };

  const handleSaveGrade = async () => {
    const { submission } = getStudentStatus(selectedStudentId!);
    if (!submission) return;
    
    setIsSaving(true);
    try {
      const updatedSub = await gradeStudentSubmission(submission._id, Number(gradeInput), feedbackInput);
      setSubmissions(prev => prev.map(s => s._id === updatedSub._id ? updatedSub : s));
      alert("Grade Posted Successfully!");
    } catch (error) {
      alert("Error saving grade.");
    } finally {
      setIsSaving(false);
    }
  };

  // --- RENDER COMPONENT: GRADING PANEL (Reusable) ---
  const GradingPanel = () => {
    const activeStudent = studentList.find(s => s._id === selectedStudentId);
    if (!activeStudent) return null;
    const { submission: activeSubmission } = getStudentStatus(activeStudent._id);

    return (
      <div className="space-y-6 pb-20 md:pb-0">
        {/* Student Header */}
        <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row md:justify-between md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-gray-100 flex items-center justify-center text-2xl font-bold text-gray-400 overflow-hidden border border-gray-200 shrink-0">
              {activeStudent.profile_image ? (
                <img src={getImageUrl(activeStudent.profile_image)!} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                activeStudent.name.charAt(0)
              )}
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-bold text-gray-800">{activeStudent.name}</h2>
              <p className="text-sm text-gray-500">{activeStudent.user_id}</p>
            </div>
          </div>
          
          <div className={`self-start md:self-center px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 
            ${activeSubmission ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-gray-100 text-gray-500 border border-gray-200'}`}>
            {activeSubmission ? (
              <>
                {activeSubmission.status === 'LATE' ? 'Late Submission' : 'Submitted'}
                {activeSubmission.submitted_at && (
                  <span className="text-xs opacity-70 ml-1 hidden sm:inline">
                    {new Date(activeSubmission.submitted_at).toLocaleDateString()}
                  </span>
                )}
              </>
            ) : 'Missing Work'}
          </div>
        </div>

        {/* Submission & Grading Area */}
        {activeSubmission ? (
          <>
            {/* Files */}
            <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-gray-200">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-4 flex items-center gap-2">
                <FileText size={14} /> Attached Files
              </h3>
              <div className="space-y-3">
                {activeSubmission.attachments.length > 0 ? (
                  activeSubmission.attachments.map((file, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition gap-3">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="p-2 bg-blue-100 text-blue-600 rounded shrink-0">
                          <FileText size={20} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-700 truncate">{file.file_name}</p>
                          <p className="text-[10px] text-gray-400 uppercase">{file.file_type || 'FILE'}</p>
                        </div>
                      </div>
                      <a href={getImageUrl(file.file_url)!} target="_blank" rel="noreferrer" className="w-full sm:w-auto text-center px-3 py-2 text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition flex items-center justify-center gap-1">
                        <Download size={14} /> Download
                      </a>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-400 italic text-sm p-4 text-center">No files attached.</p>
                )}
              </div>
              {activeSubmission.description && (
                <div className="mt-6 pt-6 border-t border-gray-100">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Student Comments</h3>
                  <p className="text-gray-700 text-sm bg-gray-50 p-4 rounded-lg border border-gray-100 italic">"{activeSubmission.description}"</p>
                </div>
              )}
            </div>

            {/* Grading Form */}
            <div className="bg-white p-4 md:p-6 rounded-xl shadow-sm border border-blue-200 ring-1 ring-blue-100 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
              <div className="flex items-center gap-2 mb-6">
                <div className="p-2 bg-blue-600 text-white rounded-lg shadow-sm"><Save size={18} /></div>
                <h3 className="text-lg font-bold text-gray-800">Grade & Feedback</h3>
              </div>

              <div className="grid grid-cols-1 gap-6">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Marks (Max: {assignment?.total_marks})</label>
                  <input type="number" min="0" max={assignment?.total_marks} value={gradeInput} onChange={(e) => setGradeInput(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-bold text-xl text-gray-800" placeholder="0" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Feedback</label>
                  <textarea rows={4} value={feedbackInput} onChange={(e) => setFeedbackInput(e.target.value)} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm text-gray-700" placeholder="Enter feedback..." />
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button onClick={handleSaveGrade} disabled={isSaving} className={`w-full sm:w-auto px-8 py-3 rounded-lg font-bold text-white shadow-md transition-all flex items-center justify-center gap-2 ${isSaving ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 active:scale-95'}`}>
                  {isSaving ? 'Sending...' : 'Post Grade'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-dashed border-gray-300 shadow-sm">
             <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4"><Clock size={32} className="text-gray-300" /></div>
             <h3 className="text-lg font-bold text-gray-600">Work Pending</h3>
             <p className="text-gray-400 text-sm mt-1">Student has not submitted yet.</p>
          </div>
        )}
      </div>
    );
  };

  if (loading) return <div className="flex h-screen items-center justify-center text-gray-500">Loading...</div>;

  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden font-sans">
      
      {/* --- HEADER --- */}
      <div className="bg-white border-b border-gray-200 px-4 md:px-6 py-3 md:py-4 flex justify-between items-center shrink-0 shadow-sm z-20">
        <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition shrink-0">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-base md:text-xl font-bold text-gray-900 truncate">{assignment?.title}</h1>
            <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
              <span className="bg-gray-100 px-2 py-0.5 rounded border whitespace-nowrap">Due: {new Date(assignment?.due_date || '').toLocaleDateString()}</span>
            </div>
          </div>
        </div>
        
        <div className="hidden md:flex gap-3">
          <div className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-xs font-bold border border-green-200 flex items-center gap-1">
             <CheckCircle size={12} /> {submissions.length} Done
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        
        {/* --- LEFT SIDEBAR (STUDENT LIST) --- */}
        {/* On Mobile: Full Width. On Desktop: Fixed Width */}
        <div className="w-full md:w-80 lg:w-96 bg-white border-r border-gray-200 flex flex-col shrink-0 h-full">
          
          {/* Filters */}
          <div className="p-3 border-b border-gray-100 space-y-3 bg-white z-10">
            <div className="flex gap-2">
              {['ALL', 'SUBMITTED', 'PENDING'].map((f) => (
                <button 
                  key={f} 
                  onClick={() => setFilter(f as any)} 
                  className={`flex-1 py-1.5 text-[10px] sm:text-xs font-bold rounded-md transition-colors uppercase tracking-wide ${filter === f ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600'}`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
              <input type="text" placeholder="Search student..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} 
                className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:ring-1 focus:ring-blue-500" />
            </div>
          </div>

          {/* List Content */}
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {organizedList.length === 0 || (organizedList.length === 1 && organizedList[0].students.length === 0) ? (
              <div className="p-8 text-center text-gray-400 text-sm">No students found.</div>
            ) : (
              organizedList.map((section, idx) => (
                <div key={idx} className="border-b border-gray-100 last:border-0">
                  {/* Group Header */}
                  {(assignment?.target_type === 'GROUP' || organizedList.length > 1) && (
                    <div className="bg-gray-50 px-4 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2 sticky top-0 z-10 border-y border-gray-200/50">
                      <Users size={12} /> {section.name}
                    </div>
                  )}

                  {section.students.map((student) => {
                    const { submission, status } = getStudentStatus(student._id);
                    const isSelected = selectedStudentId === student._id;

                    return (
                      <div 
                        key={student._id} 
                        onClick={() => handleSelectStudent(student._id)}
                        className={`px-4 py-3 cursor-pointer transition-all flex items-center justify-between border-l-4 border-b border-gray-50 
                          ${isSelected ? 'bg-blue-50 border-l-blue-500' : 'border-l-transparent hover:bg-gray-50'}`}
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div className="w-9 h-9 rounded-full bg-gray-200 shrink-0 overflow-hidden flex items-center justify-center border border-gray-300">
                            {student.profile_image ? (
                              <img src={getImageUrl(student.profile_image)!} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="font-bold text-gray-500 text-xs">{student.name.charAt(0)}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h4 className={`text-sm font-bold truncate ${isSelected ? 'text-blue-900' : 'text-gray-700'}`}>{student.name}</h4>
                            <p className="text-xs text-gray-400 truncate">{student.user_id}</p>
                          </div>
                        </div>
                        <div className="shrink-0 pl-2">
                           {submission ? (
                             status === 'GRADED' ? <CheckCircle size={16} className="text-green-500" /> : <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse" />
                           ) : (
                             <div className="w-2 h-2 rounded-full bg-gray-300" />
                           )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>

        {/* --- DESKTOP RIGHT AREA: GRADING --- */}
        <div className="hidden md:flex flex-1 bg-gray-50 p-6 overflow-y-auto flex-col items-center">
          {selectedStudentId ? (
            <div className="w-full max-w-3xl animate-in fade-in slide-in-from-bottom-2 duration-300">
              <GradingPanel />
            </div>
          ) : (
             <div className="flex flex-col items-center justify-center h-full text-center opacity-50">
               <User size={64} className="text-gray-300 mb-4" />
               <p className="text-gray-500">Select a student to start grading</p>
             </div>
          )}
        </div>

        {/* --- MOBILE MODAL / DRAWER --- */}
        {showMobileGrading && (
           <div className="md:hidden fixed inset-0 z-50 bg-gray-50 flex flex-col animate-in slide-in-from-right duration-200">
             {/* Mobile Header */}
             <div className="bg-white px-4 py-3 border-b flex items-center justify-between shrink-0 shadow-sm">
                <button onClick={() => setShowMobileGrading(false)} className="flex items-center gap-2 text-gray-600 font-medium">
                  <ArrowLeft size={18} /> Back
                </button>
                <span className="font-bold text-sm text-gray-800">Grading</span>
                <div className="w-6" /> {/* Spacer for centering */}
             </div>
             
             {/* Mobile Content */}
             <div className="flex-1 overflow-y-auto p-4">
                <GradingPanel />
             </div>
           </div>
        )}

      </div>
    </div>
  );
}