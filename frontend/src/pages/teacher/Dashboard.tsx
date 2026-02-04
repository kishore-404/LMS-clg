import  { useState, useEffect, useCallback } from 'react';
import { 
  Users, ClipboardList, TrendingUp, 
  Calendar as CalendarIcon, CheckCircle2, 
  Plus, BarChart2, FileText, Megaphone, X, 
  Layers, Filter, ChevronRight, GraduationCap,
  Clock, AlertCircle
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { 
  format, isToday, addMonths, startOfMonth, endOfMonth, 
  eachDayOfInterval, isSameDay, isValid, parseISO, isFuture, isPast, differenceInCalendarDays 
} from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

// Import API
import api, { 
  fetchDashboardOverview, 
  fetchAllBatches, 
  fetchCoursesByBatch, 
  fetchCourseAnalytics,
  fetchTeacherAssignments,
  fetchStudentsByCourse,
  fetchSubmissionsByAssessment,
  fetchAssessmentsByCourse
} from '../../api/TeacherApi';

// --- TYPES ---
interface DashboardMetrics {
  totalStudents: number;
  pendingGrading: number;
  activeWork: number;
  avgPerformance: number;
}

interface TeacherTask {
  _id: string;
  type: 'ASSIGNMENT' | 'ASSESSMENT';
  title: string;
  due_date: string | null;
  course: { _id: string; course_name: string };
  stats: {
    total_students: number;
    received: number;
    pending_grading: number;
    graded: number;
  };
}

interface Batch {
  _id: string;
  batch_year: string;
}

interface Course {
  _id: string;
  course_name: string;
}

interface Note {
  _id: string;
  title: string;
  content: string;
  color: string;
}

interface TodoTask {
  _id: string;
  task: string;
  isCompleted: boolean;
}

// --- UTILS ---
const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning, Teacher";
  if (h < 18) return "Good Afternoon, Teacher";
  return "Good Evening, Teacher";
};

// --- LOGIC: STATUS CALCULATION ---
const calculateStatus = (dueDateStr: string | null, stats?: any): 'ACTIVE' | 'DUE_SOON' | 'PAST_DUE' | 'COMPLETED' => {
  // 1. Completion Logic
  if (stats && stats.total_students > 0 && stats.graded >= stats.total_students) {
    return 'COMPLETED';
  }

  // 2. Date Logic
  if (!dueDateStr) return 'ACTIVE';
  
  const date = parseISO(dueDateStr);
  if (!isValid(date)) return 'ACTIVE';
  
  const now = new Date();
  const daysPast = differenceInCalendarDays(now, date);
  
  // 3. Auto-Archive Logic (> 5 days past due)
  if (daysPast > 5) {
     if (stats && stats.pending_grading > 0) return 'PAST_DUE'; 
     return 'COMPLETED'; 
  }
  
  if (isPast(date) && !isToday(date)) return 'PAST_DUE';
  if (differenceInCalendarDays(date, now) <= 2) return 'DUE_SOON';
  
  return 'ACTIVE';
};

// ============================================================================
// COMPONENT: CALENDAR MODAL
// ============================================================================
const CalendarModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  if (!isOpen) return null;
  const today = new Date();
  const months = Array.from({ length: 12 }, (_, i) => addMonths(startOfMonth(today), i));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }} 
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="p-5 bg-indigo-600 text-white flex justify-between items-center shadow-md z-10 sticky top-0">
          <h3 className="font-bold text-xl flex items-center gap-2">
            <CalendarIcon className="w-6 h-6" /> Academic Calendar ({today.getFullYear()})
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors"><X className="w-6 h-6" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50 custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {months.map((monthDate, idx) => {
               const days = eachDayOfInterval({ start: startOfMonth(monthDate), end: endOfMonth(monthDate) });
               return (
                 <div key={idx} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                    <h4 className="text-sm font-bold text-gray-800 mb-3 uppercase tracking-wide border-b border-gray-100 pb-2 flex justify-between">
                      {format(monthDate, 'MMMM')} <span className="text-gray-400">{format(monthDate, 'yyyy')}</span>
                    </h4>
                    <div className="grid grid-cols-7 gap-1 text-center">
                       {['S','M','T','W','T','F','S'].map(d => (
                         <div key={d} className="text-[10px] text-gray-400 font-bold mb-1">{d}</div>
                       ))}
                       {Array.from({ length: days[0].getDay() }).map((_, i) => <div key={`empty-${i}`} />)}
                       {days.map(day => (
                         <div key={day.toString()} className={`text-xs p-1.5 rounded-md font-medium transition-all ${isSameDay(day, today) ? 'bg-indigo-600 text-white shadow-sm scale-110' : 'text-gray-600 hover:bg-indigo-50 hover:text-indigo-600'}`}>
                           {format(day, 'd')}
                         </div>
                       ))}
                    </div>
                 </div>
               );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// ============================================================================
// MAIN DASHBOARD COMPONENT
// ============================================================================
export default function TeacherDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // 1. Data State
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalStudents: 0, pendingGrading: 0, activeWork: 0, avgPerformance: 0
  });
  const [upcomingList, setUpcomingList] = useState<TeacherTask[]>([]);
  
  // 2. Dropdowns
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');

  // 3. Chart
  const [chartAnalytics, setChartAnalytics] = useState<any>({
    totalStudents: 0, averages: { assignments: 0, tests: 0, combined: 0 }
  });
  

  // 4. UI Labels
  const [avgCardLabel, setAvgCardLabel] = useState("Class Average");

  // 5. Productivity
  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<TodoTask[]>([]);
  const [noteInput, setNoteInput] = useState({ title: '', content: '' });
  const [taskInput, setTaskInput] = useState('');
  const [isNoteOpen, setIsNoteOpen] = useState(false);

  // --- INITIAL LOAD ---
  useEffect(() => {
    const initData = async () => {
      try {
        setLoading(true);
        
        // Load basic lists
        const [batchesRes, notesRes, tasksRes] = await Promise.all([
          fetchAllBatches(),
          api.get('/teacher/notes'),
          api.get('/teacher/todos')
        ]);
        
        setBatches(batchesRes || []);
        setNotes(notesRes.data || []);
        setTasks(tasksRes.data || []);

        // Default to first batch if exists
        if (batchesRes && batchesRes.length > 0) {
           setSelectedBatchId(batchesRes[0]._id);
        } else {
           // Fallback: load global data if no batches
           const globalRes = await fetchDashboardOverview();
           if(globalRes?.success) {
               setMetrics(globalRes.data.metrics);
               // Also filter the fallback upcoming list
               const rawUpcoming = globalRes.data.upcomingSchedule || [];
               const filteredUpcoming = rawUpcoming.filter((t: any) => {
                   if(!t.due_date) return false;
                   const d = parseISO(t.due_date);
                   return isValid(d) && (isFuture(d) || isToday(d));
               });
               setUpcomingList(filteredUpcoming);
           }
        }
      } catch (e) {
        console.error("Init Error", e);
      } finally {
        setLoading(false);
      }
    };
    initData();
  }, []);

  // --- RECALCULATE STATS (THE FIX) ---
  const updateStatsForSelection = useCallback(async (batchId: string, courseId: string | null) => {
    if (!batchId) return;
    setStatsLoading(true);

    try {
        // 1. Identify relevant courses
        let targetCourses: Course[] = [];
        
        if (courseId) {
            // Specific Course
            const c = courses.find(x => x._id === courseId);
            if (c) targetCourses = [c];
            setAvgCardLabel("Course Average");
        } else {
            // Whole Batch
            const res = await fetchCoursesByBatch(batchId);
            setCourses(res); // Update dropdown
            targetCourses = res || [];
            setAvgCardLabel("Batch Average");
        }

        const targetCourseIds = targetCourses.map(c => c._id);

        // 2. FETCH TOTAL STUDENTS (Accurate Count)
        const studentPromises = targetCourseIds.map(id => fetchStudentsByCourse(id).catch(() => []));
        const studentsResults = await Promise.all(studentPromises);
        // Sum of enrollments
        const totalStudentsCount = studentsResults.reduce((acc, arr) => acc + (arr?.length || 0), 0);

        // 3. FETCH TASKS (Using TeacherTodo Logic)
        // A. Assignments
        const assignments = await fetchTeacherAssignments();
        
        // B. Assessments
        const assessmentPromises = targetCourseIds.map(id => fetchAssessmentsByCourse(id).catch(() => []));
        const assessmentsRaw = await Promise.all(assessmentPromises);
        const flatAssessments = assessmentsRaw.flat();

        // C. Fetch Submissions for Assessments to get stats
        const mappedAssessments = await Promise.all(flatAssessments.map(async (a: any) => {
             try {
                 const subs = await fetchSubmissionsByAssessment(a._id);
                 const pending = subs.filter((s: any) => s.status === 'SUBMITTED' && !s.is_fully_graded).length;
                 const graded = subs.filter((s: any) => s.is_fully_graded).length;
                 
                 return {
                     _id: a._id,
                     type: 'ASSESSMENT',
                     title: a.title,
                     due_date: a.due_date,
                     course: { _id: a.course, course_name: 'Assessment' }, // ID is important
                     stats: {
                         total_students: subs.length,
                         received: subs.length,
                         graded: graded,
                         pending_grading: pending
                     }
                 } as TeacherTask;
             } catch(e) { return null; }
        }));
        const validAssessments = mappedAssessments.filter(a => a !== null) as TeacherTask[];

        // D. Normalize Assignments
        const normalizedAssignments: TeacherTask[] = assignments.map((a: any) => ({
             _id: a._id,
             type: 'ASSIGNMENT',
             title: a.title,
             due_date: a.due_date,
             course: a.course,
             stats: {
                 total_students: a.stats?.total || 0,
                 received: a.stats?.submitted || 0,
                 graded: a.stats?.graded || 0,
                 pending_grading: (a.stats?.submitted || 0) - (a.stats?.graded || 0)
             }
        }));

        // E. MERGE & FILTER
        const allTasks = [...normalizedAssignments, ...validAssessments];
        
        const filteredTasks = allTasks.filter(t => 
             // Handle both object course and string ID course
             targetCourseIds.includes(typeof t.course === 'string' ? t.course : t.course._id)
        );

        // 4. CALCULATE METRICS
        let pendingCount = 0;
        let activeCount = 0;
        
        filteredTasks.forEach(task => {
             // Pending Grading Sum
             pendingCount += task.stats.pending_grading;
             
             // Active Tasks (Count only non-completed)
             const status = calculateStatus(task.due_date, task.stats);
             if (status !== 'COMPLETED') {
                 activeCount++;
             }
        });

        // 5. CALCULATE AVERAGE & CHART
        let avgScore = 0;
        
        if (courseId) {
             const analytics = await fetchCourseAnalytics(courseId);
             const d = analytics.success ? analytics.data : analytics;
             if(d && d.averages) {
                 setChartAnalytics(d);
                 avgScore = d.averages.combined;
             }
        } else {
             // Batch Avg
             const analyticsPromises = targetCourseIds.map(id => fetchCourseAnalytics(id).catch(() => null));
             const res = await Promise.all(analyticsPromises);
             let total = 0, count = 0;
             res.forEach((r: any) => {
                 const d = r?.success ? r.data : r;
                 if(d?.averages?.combined) {
                     total += d.averages.combined;
                     count++;
                 }
             });
             avgScore = count > 0 ? Math.round(total / count) : 0;

             // Set Chart to first course
             if(targetCourseIds.length > 0) {
                  const first = await fetchCourseAnalytics(targetCourseIds[0]);
                  const d = first?.success ? first.data : first;
                  if(d) setChartAnalytics(d);
             } else {
                  setChartAnalytics({ totalStudents: 0, averages: { assignments: 0, tests: 0, combined: 0 }});
             }
        }

        // 6. UPDATE STATE
        setMetrics({
            totalStudents: totalStudentsCount,
            pendingGrading: pendingCount,
            activeWork: activeCount,
            avgPerformance: avgScore
        });

        // 7. UPCOMING LIST FILTER (Strict Future/Today Only)
        const upcoming = filteredTasks
            .filter(t => {
                if (!t.due_date) return false;
                const date = parseISO(t.due_date);
                if (!isValid(date)) return false;
                
                // STRICT CHECK: Must be Today or Future
                const isUpcoming = isFuture(date) || isToday(date);
                
                // Also ignore if actually completed
                const status = calculateStatus(t.due_date, t.stats);
                
                return isUpcoming && status !== 'COMPLETED';
            })
            .sort((a, b) => new Date(a.due_date!).getTime() - new Date(b.due_date!).getTime())
            .slice(0, 10);
            
        setUpcomingList(upcoming);

    } catch (e) {
        console.error("Update Stats Failed", e);
    } finally {
        setStatsLoading(false);
    }
  }, [courses]);

  // --- HANDLER: BATCH CHANGED ---
  useEffect(() => {
    if (selectedBatchId) {
        setSelectedCourseId(''); 
        updateStatsForSelection(selectedBatchId, null);
    }
  }, [selectedBatchId]);

  // --- HANDLER: COURSE CHANGED ---
  useEffect(() => {
    if (selectedCourseId && selectedBatchId) {
        updateStatsForSelection(selectedBatchId, selectedCourseId);
    }
  }, [selectedCourseId]);


  // --- CHART FORMAT ---
  const chartDataFormatted = [
    { name: 'Assignments', score: chartAnalytics.averages?.assignments || 0, fill: '#6366F1' }, 
    { name: 'Tests', score: chartAnalytics.averages?.tests || 0, fill: '#EC4899' },       
    { name: 'Combined', score: chartAnalytics.averages?.combined || 0, fill: '#10B981' }, 
  ];

  // --- PRODUCTIVITY ---
  const handleAddNote = async () => {
    if(!noteInput.title) return;
    const res = await api.post('/teacher/notes', { ...noteInput, color: '#FEF3C7' });
    setNotes([res.data, ...notes]);
    setNoteInput({title:'', content:''}); setIsNoteOpen(false);
  };
  const deleteNote = async (id: string) => {
    setNotes(notes.filter(n => n._id !== id));
    await api.delete(`/teacher/notes/${id}`);
  };
  const handleAddTask = async (e: any) => {
    e.preventDefault();
    if(!taskInput) return;
    const res = await api.post('/teacher/todos', { task: taskInput });
    setTasks([res.data, ...tasks]);
    setTaskInput('');
  };
  const toggleTask = async (id: string) => {
    setTasks(tasks.map(t => t._id === id ? { ...t, isCompleted: !t.isCompleted } : t));
    await api.patch(`/teacher/todos/${id}`);
  };
  const deleteTask = async (id: string) => {
    setTasks(tasks.filter(t => t._id !== id));
    await api.delete(`/teacher/todos/${id}`);
  };

  if (loading) return <div className="h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div></div>;

  return (
    <div className="min-h-screen bg-[#F3F4F6] p-4 md:p-6 lg:p-10 font-sans text-gray-800 pb-20">
      
      {/* 1. HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 md:mb-10">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">{getGreeting()}</h1>
          <p className="text-gray-500 font-medium mt-1 text-sm md:text-base">System Overview & Analytics</p>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
           <div className="flex-1 md:flex-none justify-center bg-white px-5 py-2.5 rounded-xl shadow-sm border border-gray-200 flex items-center gap-3">
              <CalendarIcon className="w-5 h-5 text-indigo-600" />
              <span className="font-bold text-gray-700 text-sm whitespace-nowrap">{format(new Date(), 'MMM do, yyyy')}</span>
           </div>
        </div>
      </div>

      {/* 2. STATS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8 md:mb-10">
        <StatCard 
            label="Total Students" 
            value={statsLoading ? "..." : metrics.totalStudents} 
            icon={Users} 
            color="bg-blue-50 text-blue-600" 
            sub={selectedCourseId ? "In Course" : "In Batch"}
        />
        
        <StatCard 
            label="To Grade" 
            value={statsLoading ? "..." : metrics.pendingGrading} 
            icon={ClipboardList} 
            color="bg-orange-50 text-orange-600" 
            sub="Pending Submissions" 
            alert={metrics.pendingGrading > 0} 
        />
        
        <StatCard 
            label="Active Tasks" 
            value={statsLoading ? "..." : metrics.activeWork} 
            icon={Layers} 
            color="bg-indigo-50 text-indigo-600" 
            sub="Future & Ongoing" 
        />
        
        <StatCard 
            label={avgCardLabel} 
            value={statsLoading ? "..." : `${metrics.avgPerformance}%`} 
            icon={TrendingUp} 
            color="bg-emerald-50 text-emerald-600" 
            sub="Performance Score" 
        />
      </div>

      {/* 3. CHART & UPCOMING */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 md:gap-8 mb-8 md:mb-10">
        
        {/* A. PERFORMANCE CHART */}
        <div className="xl:col-span-2 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-200 flex flex-col">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
               <BarChart2 className="w-5 h-5 text-indigo-600" /> Academic Performance
            </h3>
            
            {/* Filters */}
            <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                    <Filter className="w-3 h-3 text-gray-500" />
                    <select 
                        className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer"
                        value={selectedBatchId}
                        onChange={(e) => setSelectedBatchId(e.target.value)}
                    >
                        <option value="" disabled>Select Batch</option>
                        {batches.map(b => <option key={b._id} value={b._id}>{b.batch_year}</option>)}
                    </select>
                </div>
                
                <div className="flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
                    <ChevronRight className="w-3 h-3 text-gray-500" />
                    <select 
                        className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer max-w-[150px] truncate"
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        disabled={!selectedBatchId || courses.length === 0}
                    >
                        <option value="" disabled>Select Course</option>
                        {courses.map(c => <option key={c._id} value={c._id}>{c.course_name}</option>)}
                    </select>
                </div>
            </div>
          </div>

          <div className="h-[300px] md:h-[320px] w-full mt-auto">
            { (
                <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataFormatted} margin={{ top: 20, right: 30, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 11, fontWeight: 500}} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 11}} domain={[0, 100]} />
                    <Tooltip cursor={{fill: '#F9FAFB'}} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }} />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]} barSize={50}>
                        {chartDataFormatted.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                    </Bar>
                </BarChart>
                </ResponsiveContainer>
            )}
           
          </div>
        </div>

        {/* B. UPCOMING WIDGET */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col h-[400px] md:h-[450px]">
           <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                 <Clock className="w-5 h-5 text-orange-500" /> Upcoming
              </h3>
              <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-full">Future Deadlines</span>
           </div>
           
           <div className="flex-1 overflow-y-auto custom-scrollbar relative pl-2 pr-1">
              <div className="space-y-6 relative z-10">
                 {upcomingList.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-gray-400 pl-4">
                       <CheckCircle2 className="w-8 h-8 mb-2 opacity-20" />
                       <p className="text-xs">No upcoming deadlines.</p>
                    </div>
                 ) : (
                    upcomingList.map((item) => (
                       <div key={item._id} className="flex gap-4 group cursor-pointer" onClick={() => navigate('/teacher/todo')}>
                          <div className={`w-3.5 h-3.5 rounded-full mt-1 shrink-0 border-[3px] border-white shadow-sm z-10 transition-colors ${item.type === 'ASSESSMENT' ? 'bg-purple-500 ring-4 ring-purple-50' : 'bg-indigo-500 ring-4 ring-indigo-50'}`}></div>
                          
                          <div className="flex-1 pb-4 border-l border-gray-100 ml-[-21px] pl-6">
                             <div className="flex justify-between items-start mb-1">
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
                                    {isValid(parseISO(item.due_date!)) ? format(parseISO(item.due_date!), 'MMM d, h:mm a') : 'No Date'}
                                    {isValid(parseISO(item.due_date!)) && isToday(parseISO(item.due_date!)) && <span className="text-[9px] bg-emerald-100 text-emerald-600 px-1.5 rounded font-bold">TODAY</span>}
                                </p>
                             </div>
                             <h4 className="text-sm font-bold text-gray-800 leading-snug transition-colors mb-1 group-hover:text-indigo-600" >
                                {item.title}
                             </h4>
                             <div className="flex items-center gap-2">
                                <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold border ${item.type === 'ASSESSMENT' ? 'bg-purple-50 text-purple-700 border-purple-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                                   {item.type}
                                </span>
                                <span className="text-[10px] text-gray-500 font-medium truncate max-w-[120px]">
                                   {item.course?.course_name || 'General'}
                                </span>
                             </div>
                             {item.stats.pending_grading > 0 && (
                                <div className="mt-1 flex items-center gap-1 text-[10px] text-orange-600 font-semibold">
                                    <AlertCircle className="w-3 h-3" /> {item.stats.pending_grading} to grade
                                </div>
                             )}
                          </div>
                       </div>
                    ))
                 )}
              </div>
           </div>
        </div>
      </div>

      {/* 4. BOTTOM ROW */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 md:gap-8">
         
         {/* TASKS */}
         <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col h-[400px]">
            <div className="flex justify-between items-center mb-4">
               <h3 className="font-bold text-gray-900 flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-indigo-600"/> Tasks</h3>
               <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded font-bold">{tasks.filter(t=>!t.isCompleted).length} Pending</span>
            </div>
            <form onSubmit={handleAddTask} className="flex gap-2 mb-3">
               <input className="flex-1 bg-gray-50 border-none rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100 transition-shadow" placeholder="Add a quick task..." value={taskInput} onChange={e=>setTaskInput(e.target.value)} />
               <button type="submit" className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 transition-colors"><Plus className="w-4 h-4"/></button>
            </form>
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
               {tasks.map(t => (
                  <div key={t._id} className="flex items-center gap-3 p-2.5 hover:bg-gray-50 rounded-lg group transition-colors cursor-pointer" onClick={() => toggleTask(t._id)}>
                     <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${t.isCompleted ? 'bg-indigo-600 border-indigo-600' : 'border-gray-300 hover:border-indigo-400'}`}>
                        {t.isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                     </div>
                     <span className={`text-sm flex-1 ${t.isCompleted ? 'line-through text-gray-400' : 'text-gray-700 font-medium'}`}>{t.task}</span>
                     <button onClick={(e) => { e.stopPropagation(); deleteTask(t._id); }} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity p-1"><X className="w-4 h-4"/></button>
                  </div>
               ))}
               {tasks.length === 0 && <p className="text-center text-gray-400 text-sm py-10 italic">No pending tasks. Great job!</p>}
            </div>
         </div>

         {/* NOTES */}
         <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col h-[400px]">
            <div className="flex justify-between items-center mb-4">
               <h3 className="font-bold text-gray-900 flex items-center gap-2"><FileText className="w-5 h-5 text-amber-500"/> Notes</h3>
               <button onClick={() => setIsNoteOpen(!isNoteOpen)} className="text-gray-400 hover:text-gray-600"><Plus className="w-5 h-5"/></button>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1">
               <AnimatePresence>
                  {isNoteOpen && (
                     <motion.div initial={{opacity:0, height:0}} animate={{opacity:1, height:'auto'}} className="bg-amber-50 p-3 rounded-xl border border-amber-100 mb-2">
                        <input autoFocus className="w-full bg-transparent font-bold text-sm mb-2 outline-none text-amber-900" placeholder="Title" value={noteInput.title} onChange={e=>setNoteInput({...noteInput, title:e.target.value})} />
                        <textarea className="w-full bg-transparent text-xs resize-none outline-none text-amber-800" placeholder="Details..." value={noteInput.content} onChange={e=>setNoteInput({...noteInput, content:e.target.value})} />
                        <button onClick={handleAddNote} className="w-full bg-amber-500 text-white text-xs font-bold py-1.5 rounded mt-2 hover:bg-amber-600 transition-colors">Save</button>
                     </motion.div>
                  )}
                  {notes.map(n => (
                     <div key={n._id} className="p-3 bg-amber-50/30 rounded-xl border border-transparent hover:border-amber-200 hover:shadow-sm transition-all group relative">
                        <button onClick={() => deleteNote(n._id)} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity"><X className="w-3 h-3"/></button>
                        <h4 className="font-bold text-sm text-gray-800 mb-1">{n.title}</h4>
                        <p className="text-xs text-gray-600 whitespace-pre-wrap">{n.content}</p>
                     </div>
                  ))}
                  {notes.length === 0 && !isNoteOpen && <p className="text-center text-gray-400 text-sm py-10">No notes yet.</p>}
               </AnimatePresence>
            </div>
         </div>

         {/* QUICK ACTIONS */}
         <div className="bg-gradient-to-br from-indigo-900 to-violet-800 rounded-2xl p-6 md:p-8 text-white shadow-xl flex flex-col justify-between h-[400px]">
            <div>
               <h3 className="font-bold text-xl mb-1">Quick Actions</h3>
               <p className="text-indigo-200 text-sm mb-6">Shortcuts for common tasks</p>
               
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <QuickActionBtn label="Calendar" icon={CalendarIcon} onClick={() => setIsCalendarOpen(true)} />
                  <QuickActionBtn label="To do" icon={CheckCircle2} onClick={() => navigate('/teacher/todo')} />
                  <QuickActionBtn label="Broadcast" icon={Megaphone} onClick={() => navigate('/teacher/announcements')} />
                  <QuickActionBtn label="Classroom" icon={GraduationCap} onClick={() => navigate('/teacher/classroom')} />
               </div>
            </div>
            
            <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-indigo-200 text-xs">
               <span className="flex items-center gap-1"><div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div> System Status: Optimal</span>
               <span>v1.0</span>
            </div>
         </div>

      </div>

      <CalendarModal isOpen={isCalendarOpen} onClose={() => setIsCalendarOpen(false)} />
    </div>
  );
}

// --- SUB COMPONENTS ---
const StatCard = ({ label, value, icon: Icon, color, sub, alert }: any) => (
  <div className={`bg-white p-5 md:p-6 rounded-2xl border shadow-sm flex justify-between items-start transition-all duration-300 hover:-translate-y-1 ${alert ? 'border-rose-200 shadow-rose-50' : 'border-gray-200 hover:shadow-md'}`}>
    <div>
      <p className={`text-xs font-extrabold uppercase tracking-wider mb-2 ${alert ? 'text-rose-500' : 'text-gray-400'}`}>{label}</p>
      <h3 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">{value}</h3>
      <p className="text-xs text-gray-500 mt-2 font-medium">{sub}</p>
    </div>
    <div className={`p-3 rounded-xl ${alert ? 'bg-rose-50 text-rose-500' : color}`}><Icon className="w-5 h-5 md:w-6 md:h-6" /></div>
  </div>
);

const QuickActionBtn = ({ label, icon: Icon, onClick }: any) => (
   <button onClick={onClick} className="flex items-center gap-3 p-3 bg-white/10 hover:bg-white/20 rounded-xl border border-white/5 transition-all text-white group w-full text-left backdrop-blur-sm">
      <div className="p-2 bg-white/10 rounded-lg group-hover:bg-white/20 transition-colors">
         <Icon className="w-5 h-5 text-indigo-100" />
      </div>
      <span className="text-sm font-semibold">{label}</span>
   </button>
);