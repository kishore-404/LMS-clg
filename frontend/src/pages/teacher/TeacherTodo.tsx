import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  fetchTeacherAssignments, 
  fetchAssessmentsByCourse, 
  fetchMyCourses, 
  fetchSubmissionsByAssessment 
} from '../../api/TeacherApi';
import { 
  FileText, CheckCircle, AlertCircle, ChevronRight, Clock, Calendar,
  Search, LayoutGrid, List as ListIcon,
  RefreshCw, Inbox, CheckCircle2, GraduationCap, Layers
} from 'lucide-react';
import { format, isPast, parseISO, isValid, differenceInCalendarDays } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- UTILITIES ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ANIMATION_VARIANTS = {
  container: {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
  },
  item: {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 }
  }
};

// --- TYPES ---
type TaskType = 'ASSIGNMENT' | 'ASSESSMENT';
type ViewMode = 'LIST' | 'GRID';


interface TaskStats {
  total_students: number;
  received: number;
  pending_grading: number;
  graded: number; // Added graded count explicitly
}

interface TeacherTask {
  _id: string;
  type: TaskType;
  title: string;
  due_date: string | null;
  total_marks: number;
  course: { _id: string; course_name: string };
  subject: { _id: string; title: string };
  stats: TaskStats;
}

interface FilterState {
  courseId: string;
  status: 'PENDING' | 'DONE';
  search: string;
  type: 'ALL' | 'ASSIGNMENT' | 'ASSESSMENT';
}

// --- COMPONENTS ---
const Badge = ({ children, variant = 'default', className }: { children: React.ReactNode, variant?: string, className?: string }) => {
  const variants: any = {
    default: 'bg-gray-100 text-gray-700 border-gray-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    orange: 'bg-orange-50 text-orange-700 border-orange-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };
  return (
    <span className={cn("px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-bold border flex items-center gap-1.5 w-fit whitespace-nowrap", variants[variant] || variants.default, className)}>
      {children}
    </span>
  );
};

const SkeletonCard = ({ viewMode }: { viewMode: ViewMode }) => (
  <div className={cn("bg-white rounded-xl border border-gray-100 p-4 animate-pulse", viewMode === 'LIST' ? "flex items-center gap-4" : "space-y-4")}>
    <div className="h-12 w-12 bg-gray-200 rounded-xl shrink-0" />
    <div className="flex-1 space-y-2">
      <div className="h-5 w-1/3 bg-gray-200 rounded" />
      <div className="h-4 w-1/4 bg-gray-200 rounded" />
    </div>
  </div>
);

const TabButton = ({ label, count, active, onClick, icon: Icon }: any) => (
  <button onClick={onClick} className={cn("relative flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-all outline-none", active ? "text-blue-600" : "text-gray-500 hover:text-gray-700")}>
    {Icon && <Icon size={16} />}
    {label}
    {count !== undefined && <span className={cn("ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold", active ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500")}>{count > 99 ? '99+' : count}</span>}
    {active && <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-t-full" />}
  </button>
);

const StatCard = ({ title, value, icon: Icon, color, subtext }: any) => {
  const colors: any = { blue: 'bg-blue-50 text-blue-600', green: 'bg-green-50 text-green-600', orange: 'bg-orange-50 text-orange-600', purple: 'bg-purple-50 text-purple-600' };
  return (
    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex items-start justify-between hover:shadow-md transition-all">
      <div>
        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">{title}</p>
        <h3 className="text-2xl font-bold text-gray-900">{value}</h3>
        {subtext && <p className="text-xs text-gray-500 mt-1 font-medium">{subtext}</p>}
      </div>
      <div className={cn("p-3 rounded-xl border", colors[color])}><Icon size={20} /></div>
    </div>
  );
};

// --- LOGIC HELPER (FIXED) ---
const calculateStatus = (dueDateStr: string | null, stats?: TaskStats): 'ACTIVE' | 'DUE_SOON' | 'PAST_DUE' | 'COMPLETED' => {
  
  // 1. Completion Logic:
  // If we have stats, AND total students > 0, AND everyone is graded -> DONE
  if (stats && stats.total_students > 0 && stats.graded >= stats.total_students) {
    return 'COMPLETED';
  }

  // 2. Date Logic:
  if (!dueDateStr) return 'ACTIVE';
  
  const date = parseISO(dueDateStr);
  if (!isValid(date)) return 'ACTIVE';
  
  const now = new Date();
  const daysPast = differenceInCalendarDays(now, date);
  
  // 3. Auto-Archive Logic:
  // If > 5 days past due AND (no pending grading OR no submissions received yet), mark done
  if (daysPast > 5) {
     if (stats && stats.pending_grading > 0) return 'PAST_DUE'; // Still work to do
     return 'COMPLETED'; // Too old, close it
  }
  
  if (isPast(date)) return 'PAST_DUE';
  if (differenceInCalendarDays(date, now) <= 2) return 'DUE_SOON';
  
  return 'ACTIVE';
};

// --- MAIN COMPONENT ---
const TeacherTodo = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<TeacherTask[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<ViewMode>('LIST');
  const [filters, setFilters] = useState<FilterState>({ courseId: 'ALL', status: 'PENDING', search: '', type: 'ALL' });
  const [sortOrder] = useState<'ASC' | 'DESC'>('ASC');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const myCourses = await fetchMyCourses();
     

      // --- ASSIGNMENTS ---
      const assignments = await fetchTeacherAssignments();
      const mappedAssignments = assignments.map((a: any) => ({
        ...a,
        type: 'ASSIGNMENT',
        due_date: a.due_date || null,
        subject: a.subject ? { _id: a.subject._id, title: a.subject.title } : { _id: 'general', title: 'General' },
        stats: {
          total_students: a.stats?.total || 0,
          received: a.stats?.submitted || 0,
          graded: a.stats?.graded || 0,
          pending_grading: (a.stats?.submitted || 0) - (a.stats?.graded || 0)
        }
      }));

      // --- ASSESSMENTS ---
      const courseIdsFromAssignments = new Set(assignments.map((a: any) => a.course?._id));
      const courseIdsFromAPI = new Set(myCourses.map((c: any) => c._id));
      const allCourseIds = Array.from(new Set([...courseIdsFromAssignments, ...courseIdsFromAPI])).filter(id => id && id !== 'unknown');

      const assessmentPromises = allCourseIds.map((id: any) => fetchAssessmentsByCourse(id));
      const assessmentsArrays = await Promise.all(assessmentPromises);
      const rawAssessments = assessmentsArrays.flat();

      const mappedAssessments = await Promise.all(rawAssessments.map(async (a: any) => {
         try {
            const submissions = await fetchSubmissionsByAssessment(a._id);
            const pendingCount = submissions.filter((s: any) => 
               s.status === 'SUBMITTED' && s.is_fully_graded === false
            ).length;
            
            // Count fully graded
            const gradedCount = submissions.filter((s: any) => s.is_fully_graded === true).length;

            // Fix Course extraction
            let validCourse = { _id: 'unknown', course_name: 'Unknown' };
            const cId = typeof a.course === 'object' ? a.course._id : a.course;
            if (cId) {
                const found = myCourses.find((c: any) => c._id === cId);
                validCourse = found ? { _id: found._id, course_name: found.course_name } : { _id: cId, course_name: 'Unknown' };
            }

            return {
                _id: a._id,
                type: 'ASSESSMENT',
                title: a.title || 'Untitled Assessment',
                due_date: a.due_date || null,
                total_marks: a.total_marks,
                course: validCourse,
                subject: a.subject 
                   ? (typeof a.subject === 'string' ? { _id: a.subject, title: 'Assessment' } : { _id: a.subject._id, title: a.subject.title }) 
                   : { _id: 'assessment', title: 'Assessment' },
                stats: {
                    total_students: submissions.length, // Or use course capacity if available
                    received: submissions.length,
                    graded: gradedCount,
                    pending_grading: pendingCount
                }
            };
         } catch (e) {
            return { 
                ...a, type: 'ASSESSMENT', 
                due_date: a.due_date || null,
                subject: { _id: 'unknown', title: 'Assessment' },
                stats: { total_students: 0, received: 0, graded: 0, pending_grading: 0 } 
            };
         }
      }));

      setData([...mappedAssignments, ...mappedAssessments]);

    } catch (err) {
      console.error("Failed to load todo list", err);
    } finally {
      setLoading(false);
    }
  };

  // --- FILTERING (FIXED LOGIC) ---
  const processedData = useMemo(() => {
    let result = [...data];

    // Basic filters
    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(item => 
        item.title.toLowerCase().includes(q) || 
        item.course.course_name.toLowerCase().includes(q)
      );
    }
    if (filters.courseId !== 'ALL') result = result.filter(item => item.course._id === filters.courseId);
    if (filters.type !== 'ALL') result = result.filter(item => item.type === filters.type);

    // Split Lists
    const pendingList: TeacherTask[] = [];
    const doneList: TeacherTask[] = [];

    result.forEach(item => {
       const status = calculateStatus(item.due_date, item.stats);
       if (status === 'COMPLETED') {
          doneList.push(item);
       } else {
          pendingList.push(item);
       }
    });

    const activeList = filters.status === 'PENDING' ? pendingList : doneList;

    activeList.sort((a, b) => {
      const dateA = a.due_date ? new Date(a.due_date).getTime() : 0;
      const dateB = b.due_date ? new Date(b.due_date).getTime() : 0;
      return sortOrder === 'ASC' ? dateA - dateB : dateB - dateA;
    });

    return { activeList, counts: { pending: pendingList.length, done: doneList.length } };
  }, [data, filters, sortOrder]);

  const dashboardStats = useMemo(() => {
     const pendingTasks = data.filter(d => calculateStatus(d.due_date, d.stats) !== 'COMPLETED').length;
     const totalPendingSubmissions = data.reduce((acc, curr) => acc + curr.stats.pending_grading, 0);
     const assessments = data.filter(d => d.type === 'ASSESSMENT').length;
     return { pendingTasks, totalPendingSubmissions, assessments, total: data.length };
  }, [data]);

  const handleNavigate = (task: TeacherTask) => {
    if (!task.course?._id || task.course._id === 'unknown') {
        alert("Course information is missing. Please contact support.");
        return;
    }
    const subjectId = task.subject?._id || 'general';

    if (task.type === 'ASSIGNMENT') {
        navigate(`/teacher/classroom/course/${task.course._id}/subject/${subjectId}/assignment/${task._id}`);
    } else {
        navigate(`/teacher/classroom/course/${task.course._id}/subject/${subjectId}?tab=assessments`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20 font-sans text-gray-900">
      
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                <CheckCircle2 className="text-blue-600" /> Grading Todo
              </h1>
             
            </div>
            
            <div className="flex items-center gap-3">
              <button onClick={loadData} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl border border-gray-200 bg-white transition-colors">
                <RefreshCw size={18} className={clsx(loading && "animate-spin")} />
              </button>
              <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
                <button onClick={() => setViewMode('LIST')} className={cn("p-2 rounded-lg transition-all", viewMode === 'LIST' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700")}><ListIcon size={18} /></button>
                <button onClick={() => setViewMode('GRID')} className={cn("p-2 rounded-lg transition-all", viewMode === 'GRID' ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700")}><LayoutGrid size={18} /></button>
              </div>
            </div>
          </div>

          <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar pb-2">
             {['ALL', 'ASSIGNMENT', 'ASSESSMENT'].map(t => (
                <button key={t} onClick={() => setFilters(f => ({ ...f, type: t as any }))} className={cn("px-3 py-1.5 rounded-full text-xs font-bold border transition-colors", filters.type === t ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300")}>
                   {t === 'ALL' ? 'All Tasks' : t === 'ASSIGNMENT' ? 'Assignments' : 'Assessments'}
                </button>
             ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard title="Tasks" value={dashboardStats.pendingTasks} icon={Clock} color="blue" subtext="Pending items" />
          <StatCard title="To Grade" value={dashboardStats.totalPendingSubmissions} icon={AlertCircle} color="orange" subtext="Submissions" />
          <StatCard title="Assessments" value={dashboardStats.assessments} icon={GraduationCap} color="purple" subtext="Total Tests" />
          <StatCard title="Total" value={dashboardStats.total} icon={Layers} color="green" subtext="All Items" />
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-end sm:items-center gap-4 mb-6">
           <div className="flex w-full sm:w-auto bg-white p-1 rounded-xl border border-gray-200 shadow-sm">
              <TabButton label="Pending" count={processedData.counts.pending} active={filters.status === 'PENDING'} onClick={() => setFilters(f => ({ ...f, status: 'PENDING' }))} icon={Inbox} />
              <TabButton label="Done" count={processedData.counts.done} active={filters.status === 'DONE'} onClick={() => setFilters(f => ({ ...f, status: 'DONE' }))} icon={CheckCircle} />
           </div>
           
           <div className="flex gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                 <input type="text" placeholder="Search..." value={filters.search} onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))} className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-sm outline-none shadow-sm" />
              </div>
             
           </div>
        </div>

        {loading && <div className="space-y-4">{[1,2,3].map(i => <SkeletonCard key={i} viewMode={viewMode} />)}</div>}

        {!loading && processedData.activeList.length === 0 && (
           <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-200">
              <Inbox size={48} className="mx-auto text-gray-300 mb-4" />
              <h3 className="text-lg font-bold text-gray-900">No tasks found</h3>
              <p className="text-gray-500">You're all caught up!</p>
           </div>
        )}

        <motion.div
  variants={ANIMATION_VARIANTS.container}
  initial="hidden"
  animate="visible"
  className={`grid gap-3 sm:gap-4 lg:gap-5 ${
    viewMode === "GRID"
      ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
      : "grid-cols-1"
  }`}
>
  <AnimatePresence>
    {processedData.activeList.map((task) => {
      const date = task.due_date ? parseISO(task.due_date) : null;
      const isValidDate = date && isValid(date);
      const isLate =
        isValidDate &&
        isPast(date!) &&
        differenceInCalendarDays(new Date(), date!) > 0;

      // Stats
    
      const received = task.stats.received;
      const graded = task.stats.graded;
      const pendingCount = task.stats.pending_grading;

      // Progress
      const progress =
        received > 0 ? Math.round((graded / received) * 100) : 0;

      return (
        <motion.div
          layout
          variants={ANIMATION_VARIANTS.item}
          key={task._id}
          onClick={() => handleNavigate(task)}
          className={`group bg-white border rounded-xl sm:rounded-2xl cursor-pointer transition-all duration-300 overflow-hidden hover:shadow-lg active:scale-[0.98]
            ${
              viewMode === "LIST"
                ? "p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                : "p-4 sm:p-5 flex flex-col h-full justify-between"
            }
            ${
              pendingCount > 0
                ? "border-l-4 border-l-orange-500"
                : "border-gray-200 hover:border-blue-300"
            }
          `}
        >
          {/* LEFT SECTION */}
          <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
            <div
              className={`p-2.5 sm:p-3 rounded-xl shrink-0 ${
                task.type === "ASSESSMENT"
                  ? "bg-purple-50 text-purple-600"
                  : "bg-blue-50 text-blue-600"
              }`}
            >
              {task.type === "ASSESSMENT" ? (
                <GraduationCap size={20} />
              ) : (
                <FileText size={20} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <Badge
                  variant={task.type === "ASSESSMENT" ? "purple" : "default"}
                  className="text-[10px]"
                >
                  {task.type}
                </Badge>

                {isLate && pendingCount > 0 && (
                  <Badge variant="orange" className="text-[10px]">
                    Late Grading
                  </Badge>
                )}
              </div>

              <h3 className="font-semibold sm:font-bold text-gray-900 truncate text-base sm:text-lg group-hover:text-blue-600 transition-colors">
                {task.title}
              </h3>

              <p className="text-[11px] sm:text-xs text-gray-500 mt-1 truncate">
                {task.course.course_name}
              </p>
            </div>
          </div>

          {/* MIDDLE SECTION */}
          <div
            className={`flex flex-col gap-2 w-full ${
              viewMode === "LIST"
                ? "sm:w-64 sm:border-l sm:border-gray-100 sm:pl-6"
                : "mt-4 pt-4 border-t border-gray-50"
            }`}
          >
            {/* Progress */}
            <div className="w-full">
              <div className="flex justify-between text-[11px] sm:text-xs font-medium text-gray-600 mb-1">
                <span>
                  Graded: {graded}/{received}
                </span>
                <span>{progress}%</span>
              </div>

              <div className="w-full bg-gray-100 rounded-full h-2.5 sm:h-2 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    progress === 100 ? "bg-emerald-500" : "bg-blue-500"
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>

              {pendingCount > 0 && (
                <p className="text-[11px] text-orange-600 font-bold mt-1.5 flex items-center gap-1.5">
                  <AlertCircle size={12} />
                  {pendingCount} submissions to grade
                </p>
              )}
            </div>

            {/* Due Date */}
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-medium text-gray-400 mt-1">
              <Calendar size={14} />
              {isValidDate ? format(date!, "MMM d, yyyy") : "No Due Date"}
            </div>
          </div>

          {/* RIGHT CHEVRON */}
          <div
            className={`flex items-center justify-end text-gray-400 group-hover:text-blue-600 transition-colors ${
              viewMode === "LIST" ? "w-full sm:w-10" : "mt-3"
            }`}
          >
            <ChevronRight size={20} />
          </div>
        </motion.div>
      );
    })}
  </AnimatePresence>
</motion.div>

      </main>
    </div>
  );
};

export default TeacherTodo;