import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStudentAssignments, type Assignment } from '../../api/StudentApi'; 
import { 
  ChevronDown, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  ChevronRight, 
  X, 
  Clock, 
  Download, 
  Calendar,
  User,
  MessageSquare
} from 'lucide-react';
import { 
  format, 
  isThisWeek, 
  isPast, 
  parseISO, 
  addWeeks, 
  isSameWeek, 
  isValid 
} from 'date-fns';

/* ==================================================================================
 * TYPES
 * ================================================================================== */

interface ExtendedAssignment extends Assignment {
  submission_status: 'PENDING' | 'SUBMITTED' | 'LATE' | 'GRADED' | 'RESUBMITTED' | 'MISSING'; // Added MISSING
  is_late: boolean;
  grade: number | null;
  feedback?: string; 
  submitted_at?: string; 
  submission_attachments?: { file_name: string; file_url: string }[];
}

type TabType = 'ASSIGNED' | 'MISSING' | 'DONE';

/* ==================================================================================
 * HELPERS
 * ================================================================================== */

const isNextWeekHelper = (date: Date) => {
  const nextWeekDate = addWeeks(new Date(), 1);
  return isSameWeek(date, nextWeekDate, { weekStartsOn: 1 });
};

const formatDateSafe = (dateString: string | undefined, formatStr: string) => {
  if (!dateString) return 'No Date';
  const date = parseISO(dateString);
  return isValid(date) ? format(date, formatStr) : 'Invalid Date';
};

/* ==================================================================================
 * SUB-COMPONENTS
 * ================================================================================== */

const AssignmentDrawer = ({ 
  assignment, 
  onClose 
}: { 
  assignment: ExtendedAssignment | null, 
  onClose: () => void 
}) => {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (assignment) {
      setTimeout(() => setIsVisible(true), 10);
    } else {
      setIsVisible(false);
    }
  }, [assignment]);

  if (!assignment) return null;

  const isSubmitted = ['SUBMITTED', 'GRADED', 'RESUBMITTED'].includes(assignment.submission_status);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog">
      <div 
        className={`absolute inset-0 bg-black/30 transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`} 
        onClick={onClose}
      />

      <div 
        className={`
          relative w-full max-w-md bg-white shadow-2xl h-full flex flex-col transition-transform duration-300 ease-out
          ${isVisible ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800">Assignment Details</h2>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {/* Status Banner */}
          <div className={`
            p-4 rounded-lg flex items-start gap-3 border
            ${(assignment.is_late || assignment.submission_status === 'MISSING') && !isSubmitted ? 'bg-red-50 border-red-100 text-red-800' : 
              isSubmitted ? 'bg-green-50 border-green-100 text-green-800' : 
              'bg-blue-50 border-blue-100 text-blue-800'}
          `}>
            <div className="mt-0.5">
              {(assignment.is_late || assignment.submission_status === 'MISSING') && !isSubmitted ? <AlertCircle size={20} /> :
               isSubmitted ? <CheckCircle size={20} /> : <Clock size={20} />}
            </div>
            <div>
              <p className="font-bold text-sm">
                {assignment.submission_status === 'PENDING' ? 'Assigned' : 
                 assignment.submission_status === 'MISSING' ? 'Missing' :
                 assignment.submission_status}
              </p>
              <p className="text-xs opacity-90 mt-1">
                {isSubmitted 
                  ? `Submitted on ${formatDateSafe(assignment.submitted_at, 'MMM d, yyyy h:mm a')}`
                  : `Due ${formatDateSafe(assignment.due_date, 'MMM d, yyyy h:mm a')}`
                }
              </p>
            </div>
          </div>

          <div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              {assignment.subject.title}
            </span>
            <h1 className="text-2xl font-bold text-gray-900 mt-1 leading-tight">
              {assignment.title}
            </h1>
            <div className="flex items-center gap-2 mt-3 text-sm text-gray-600">
              <User size={16} />
              <span>{assignment.teacher.name}</span>
            </div>
          </div>

          <div className="prose prose-sm prose-blue text-gray-600">
            <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-2">Instructions</h3>
            <p className="whitespace-pre-wrap bg-gray-50 p-3 rounded-lg border border-gray-100">
              {assignment.description || "No instructions provided."}
            </p>
          </div>

          {/* Attachments */}
          {assignment.attachments && assignment.attachments.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-3">Resources</h3>
              <div className="space-y-2">
                {assignment.attachments.map((file, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 group cursor-pointer">
                    <div className="bg-red-100 text-red-600 p-2 rounded">
                      <FileText size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate text-gray-700">{file.file_name || `Attachment ${idx + 1}`}</p>
                      <p className="text-xs text-gray-400">PDF Document</p>
                    </div>
                    <Download size={16} className="text-gray-400 group-hover:text-gray-600" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grading Section */}
          {assignment.submission_status === 'GRADED' && (
             <div className="border-t border-gray-100 pt-6">
                <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-3">Grading</h3>
                <div className="flex items-center justify-between bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                   <div>
                      <span className="text-3xl font-bold text-gray-900">{assignment.grade}</span>
                      <span className="text-gray-400 text-lg"> / {assignment.total_marks}</span>
                      <p className="text-xs text-green-600 font-medium mt-1">Final Score</p>
                   </div>
                   {assignment.feedback && (
                     <div className="flex-1 ml-6 pl-6 border-l border-gray-100">
                        <div className="flex items-start gap-2">
                           <MessageSquare size={16} className="text-gray-400 mt-1" />
                           <div>
                              <p className="text-xs font-bold text-gray-500 mb-1">Teacher Feedback</p>
                              <p className="text-sm text-gray-700 italic">"{assignment.feedback}"</p>
                           </div>
                        </div>
                     </div>
                   )}
                </div>
             </div>
          )}

        </div>

        <div className="p-4 border-t border-gray-100 bg-gray-50 flex gap-3">
          <button 
            onClick={() => navigate(`/student/assignments/${assignment._id}`)}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg shadow-sm transition-colors flex justify-center items-center gap-2"
          >
            {isSubmitted ? 'View Submission' : 'Go to Assignment'}
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

const TodoSection = ({ 
  title, 
  count, 
  children, 
  defaultOpen = true 
}: { 
  title: string, 
  count: number, 
  children: React.ReactNode, 
  defaultOpen?: boolean 
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  if (count === 0) return null;

  return (
    <div className="mb-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 w-full py-2 hover:bg-gray-50 rounded-lg transition-colors group select-none"
      >
        <div className={`p-1.5 rounded-md bg-gray-100 text-gray-500 transition-transform duration-200 ${isOpen ? 'rotate-90' : 'rotate-0'}`}>
           <ChevronRight size={16} />
        </div>
        <span className="font-semibold text-gray-700 text-sm">{title}</span>
        <span className="text-xs font-bold text-white bg-gray-400 px-2 py-0.5 rounded-full">{count}</span>
        <div className="flex-1 border-b border-gray-200 ml-4 relative top-[1px]"></div>
      </button>
      
      {isOpen && (
        <div className="mt-3 grid grid-cols-1 gap-3 pl-2 md:pl-0">
          {children}
        </div>
      )}
    </div>
  );
};

const TodoCard = ({ 
  assignment, 
  type,
  onClick
}: { 
  assignment: ExtendedAssignment, 
  type: TabType,
  onClick: (a: ExtendedAssignment) => void
}) => {
  const date = parseISO(assignment.due_date);
  
  let iconBg = 'bg-gray-100 text-gray-500';
  let borderColor = 'border-gray-200 hover:border-blue-300';
  
  if (type === 'MISSING') {
    iconBg = 'bg-red-50 text-red-600';
    borderColor = 'border-red-100 hover:border-red-300 bg-red-50/10';
  } else if (type === 'DONE') {
    iconBg = 'bg-green-50 text-green-600';
    borderColor = 'border-gray-200 hover:border-green-300';
  }

  return (
    <div 
      onClick={() => onClick(assignment)}
      className={`
        relative flex items-center gap-4 p-4 bg-white border rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group
        ${borderColor}
      `}
    >
      <div className={`p-3 rounded-full shrink-0 ${iconBg}`}>
        {type === 'DONE' ? <CheckCircle size={24} /> : 
         type === 'MISSING' ? <AlertCircle size={24} /> : <FileText size={24} />}
      </div>

      <div className="flex-1 min-w-0">
        <h4 className="text-base font-semibold text-gray-800 truncate pr-4 group-hover:text-blue-600 transition-colors">
          {assignment.title}
        </h4>
        
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-1">
          <span className="font-medium text-gray-600 truncate max-w-[150px] bg-gray-100 px-2 py-0.5 rounded">
            {assignment.subject.title}
          </span>
          <span className="text-gray-300">•</span>
          
          <div className={`flex items-center gap-1 ${type === 'MISSING' ? 'text-red-600 font-bold' : ''}`}>
             <Calendar size={12} />
             {type === 'DONE' 
                ? `Submitted ${formatDateSafe(assignment.submitted_at, 'MMM d')}` 
                : `Due ${isValid(date) ? format(date, 'MMM d, h:mm a') : 'No Date'}`
             }
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right">
        {type === 'DONE' && assignment.grade !== null ? (
          <div className="flex flex-col items-end">
            <span className="text-lg font-bold text-gray-800 leading-none">{assignment.grade}</span>
            <span className="text-xs text-gray-400">/ {assignment.total_marks}</span>
          </div>
        ) : (
           <ChevronRight size={20} className="text-gray-300 group-hover:text-blue-400 transition-colors" />
        )}
      </div>
    </div>
  );
};

/* ==================================================================================
 * MAIN PAGE
 * ================================================================================== */

const TodoPage = () => {
  const [assignments, setAssignments] = useState<ExtendedAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignment, setSelectedAssignment] = useState<ExtendedAssignment | null>(null);

  const [activeTab, setActiveTab] = useState<TabType>('ASSIGNED');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getStudentAssignments();
        setAssignments(data as ExtendedAssignment[]);
      } catch (error) {
        console.error("Failed to load assignments", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // --- MEMOIZED LOGIC ---

  const filteredBySubject = useMemo(() => {
    if (selectedSubject === 'ALL') return assignments;
    return assignments.filter(a => a.subject._id === selectedSubject);
  }, [assignments, selectedSubject]);

  const uniqueSubjects = useMemo(() => {
    const subs = new Map();
    assignments.forEach(a => subs.set(a.subject._id, a.subject.title));
    return Array.from(subs.entries());
  }, [assignments]);

  // ✅ FIXED BUCKET LOGIC: Properly detects MISSING items
  const { assigned, missing, done } = useMemo(() => {
    const buckets = {
      assigned: [] as ExtendedAssignment[],
      missing: [] as ExtendedAssignment[],
      done: [] as ExtendedAssignment[]
    };

    filteredBySubject.forEach(a => {
      const isCompleted = ['SUBMITTED', 'GRADED', 'RESUBMITTED'].includes(a.submission_status);
      
      // 1. DONE
      if (isCompleted) {
        buckets.done.push(a);
        return;
      }

      // 2. MISSING
      // Check for 'MISSING' status from backend, OR 'is_late' flag, OR manually calculate overdue
      const dueDate = a.due_date ? parseISO(a.due_date) : null;
      const isOverdue = dueDate && isValid(dueDate) && isPast(dueDate);

      if (a.submission_status === 'MISSING' || a.is_late || isOverdue) {
        buckets.missing.push(a);
        return;
      }

      // 3. ASSIGNED (Pending & Not Late)
      buckets.assigned.push(a);
    });

    return buckets;
  }, [filteredBySubject]);

  const assignedGrouped = useMemo(() => {
    const groups = {
      noDate: [] as ExtendedAssignment[],
      thisWeek: [] as ExtendedAssignment[],
      nextWeek: [] as ExtendedAssignment[],
      later: [] as ExtendedAssignment[]
    };

    assigned.forEach(a => {
      if (!a.due_date) {
        groups.noDate.push(a);
        return;
      }

      const date = parseISO(a.due_date);
      if (!isValid(date)) {
        groups.noDate.push(a);
        return;
      }

      if (isThisWeek(date, { weekStartsOn: 1 })) {
        groups.thisWeek.push(a);
      } else if (isNextWeekHelper(date)) {
        groups.nextWeek.push(a);
      } else {
        groups.later.push(a);
      }
    });

    const sortByDate = (arr: ExtendedAssignment[]) => arr.sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime());
    
    return {
        noDate: groups.noDate,
        thisWeek: sortByDate(groups.thisWeek),
        nextWeek: sortByDate(groups.nextWeek),
        later: sortByDate(groups.later)
    };
  }, [assigned]);


  // --- RENDER ---

  if (loading) {
    return (
        <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-gray-500 font-medium">Loading To-do List...</p>
            </div>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      
      <AssignmentDrawer 
        assignment={selectedAssignment} 
        onClose={() => setSelectedAssignment(null)} 
      />

      <div className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 pt-4">
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                <h1 className="text-2xl font-bold text-gray-800">To-do</h1>
                
                <div className="relative w-full sm:w-auto">
                    <select 
                        value={selectedSubject}
                        onChange={(e) => setSelectedSubject(e.target.value)}
                        className="w-full sm:w-64 appearance-none bg-gray-50 border border-gray-200 text-gray-700 font-medium text-sm hover:border-blue-400 py-2.5 px-4 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer transition-all"
                    >
                        <option value="ALL">All Classes</option>
                        {uniqueSubjects.map(([id, title]) => (
                            <option key={id} value={id}>{title}</option>
                        ))}
                    </select>
                    <ChevronDown size={16} className="absolute right-3 top-3.5 text-gray-500 pointer-events-none" />
                </div>
            </div>

            <div className="flex gap-8 overflow-x-auto no-scrollbar">
                <TabButton 
                    label="Assigned" 
                    count={assigned.length} 
                    active={activeTab === 'ASSIGNED'} 
                    onClick={() => setActiveTab('ASSIGNED')} 
                    color="blue"
                />
                <TabButton 
                    label="Missing" 
                    count={missing.length} 
                    active={activeTab === 'MISSING'} 
                    onClick={() => setActiveTab('MISSING')} 
                    color="red"
                />
                <TabButton 
                    label="Done" 
                    count={done.length} 
                    active={activeTab === 'DONE'} 
                    onClick={() => setActiveTab('DONE')} 
                    color="green"
                />
            </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-4 md:p-6 min-h-[600px]">
        
        {activeTab === 'ASSIGNED' && (
           <div className="space-y-2">
              {assigned.length === 0 ? (
                 <EmptyState title="All caught up!" subtitle="You have no assignments due." />
              ) : (
                 <>
                    <TodoSection title="No due date" count={assignedGrouped.noDate.length} defaultOpen={false}>
                        {assignedGrouped.noDate.map(a => <TodoCard key={a._id} assignment={a} type="ASSIGNED" onClick={setSelectedAssignment} />)}
                    </TodoSection>

                    <TodoSection title="This week" count={assignedGrouped.thisWeek.length}>
                        {assignedGrouped.thisWeek.map(a => <TodoCard key={a._id} assignment={a} type="ASSIGNED" onClick={setSelectedAssignment} />)}
                    </TodoSection>

                    <TodoSection title="Next week" count={assignedGrouped.nextWeek.length}>
                        {assignedGrouped.nextWeek.map(a => <TodoCard key={a._id} assignment={a} type="ASSIGNED" onClick={setSelectedAssignment} />)}
                    </TodoSection>

                    <TodoSection title="Later" count={assignedGrouped.later.length}>
                        {assignedGrouped.later.map(a => <TodoCard key={a._id} assignment={a} type="ASSIGNED" onClick={setSelectedAssignment} />)}
                    </TodoSection>
                 </>
              )}
           </div>
        )}

        {activeTab === 'MISSING' && (
           <div className="space-y-4">
              {missing.length === 0 ? (
                 <EmptyState title="No missing work" subtitle="Great job keeping up!" />
              ) : (
                 missing.map(a => <TodoCard key={a._id} assignment={a} type="MISSING" onClick={setSelectedAssignment} />)
              )}
           </div>
        )}

        {activeTab === 'DONE' && (
           <div className="space-y-4">
              {done.length === 0 ? (
                 <EmptyState title="No work done yet" subtitle="Assignments you finish will appear here." />
              ) : (
                 done.map(a => <TodoCard key={a._id} assignment={a} type="DONE" onClick={setSelectedAssignment} />)
              )}
           </div>
        )}

      </div>
    </div>
  );
};

const TabButton = ({ label, count, active, onClick, color }: any) => {
    const activeColors = {
        blue: 'border-blue-600 text-blue-600',
        red: 'border-red-600 text-red-600',
        green: 'border-green-600 text-green-600'
    };
    
    const badgeColors = {
        blue: 'bg-blue-100 text-blue-700',
        red: 'bg-red-100 text-red-700',
        green: 'bg-green-100 text-green-700'
    };

    return (
        <button 
            onClick={onClick}
            className={`
                flex items-center gap-2 pb-3 text-sm font-semibold border-b-[3px] transition-all min-w-max
                ${active ? activeColors[color as keyof typeof activeColors] : 'border-transparent text-gray-500 hover:text-gray-700'}
            `}
        >
            {label}
            {count > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${active ? badgeColors[color as keyof typeof badgeColors] : 'bg-gray-200 text-gray-600'}`}>
                    {count}
                </span>
            )}
        </button>
    );
};

const EmptyState = ({ title, subtitle }: { title: string, subtitle: string }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in zoom-in duration-500">
    <div className="bg-white p-6 rounded-full shadow-sm mb-4 border border-gray-100">
      <CheckCircle className="text-gray-300" size={48} />
    </div>
    <h3 className="text-gray-800 font-bold text-lg">{title}</h3>
    <p className="text-gray-500 font-medium mt-1">{subtitle}</p>
  </div>
);

export default TodoPage;