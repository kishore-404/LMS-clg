import React, { useState, useEffect } from 'react';
import { 
  Users, GraduationCap, BookOpen, TrendingUp, 
  Activity, BarChart2, Calendar as CalendarIcon, CheckCircle2, X,
   Megaphone, Plus, Trash2, UserCheck, 
  Clock,  Settings, LogOut, Zap, ChevronRight
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, BarChart, Bar, Cell
} from 'recharts';
import { format, isValid } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

// --- API INTEGRATION ---
import { 
  getTeachers, getAllCourses, getActivityLogs, getAnnouncements, getBatchAnalytics,
  getAdminNotes, createAdminNote, deleteAdminNote,
  getAdminTasks, createAdminTask, toggleAdminTask, deleteAdminTask,
  getAllBatches, getCoursesByBatch, getAdminCourseAnalytics 
} from '../../api/AdminApi'; 

// --- STYLES (Hidden Scrollbar) ---
const scrollContainerStyle = `
  .no-scrollbar::-webkit-scrollbar { display: none; }
  .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
  .enterprise-glass { background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(20px); }
`;

export default function AdminDashboard() {
  const navigate = useNavigate();
  
  // -- UI States --
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);

  // -- Data States --
  const [metrics, setMetrics] = useState({
    totalStudents: 0, totalTeachers: 0, totalCourses: 0, avgPerformance: 0, systemHealth: 'Excellent'
  });
  const [batches, setBatches] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourseDetails, setSelectedCourseDetails] = useState<any>(null);
  const [batchPerformanceData, setBatchPerformanceData] = useState<any[]>([]);
  const [coursePerformanceData, setCoursePerformanceData] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // -- Filter States --
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [chartMode, setChartMode] = useState<'BATCH' | 'COURSE'>('BATCH');

  // -- Inputs --
  const [taskInput, setTaskInput] = useState('');
  const [noteInput, setNoteInput] = useState({ title: '', content: '' });

  // --- CORE SYSTEM SYNC ---
  const handleLogout = () => {
    // Clear auth tokens (adjust key names based on your app)
    localStorage.removeItem('token'); 
    localStorage.removeItem('user');
    
    // Redirect to login
    window.location.href = '/login'; 
  };
  useEffect(() => {
    const syncCoreData = async () => {
      try {
        const [tRes, bAnRes, cRes, lRes, aRes, nRes, taskRes, batchListRes] = await Promise.all([
          getTeachers(), getBatchAnalytics(), getAllCourses(), getActivityLogs({ limit: 25 }),
          getAnnouncements(), getAdminNotes(), getAdminTasks(), getAllBatches()
        ]);

        const batchStats = bAnRes?.data || bAnRes || [];
        const pData = batchStats.map((b: any) => ({ name: b.name, score: b.avg_score || 0 }));
        
        setBatchPerformanceData(pData);
        setBatches(batchListRes?.data || batchListRes || []);
        setLogs(lRes?.logs || []);
        setAnnouncements(aRes || []);
        setNotes(nRes || []);
        setTasks(taskRes || []);
        
        setMetrics({
          totalStudents: batchStats.reduce((acc: number, curr: any) => acc + (curr.student_count || 0), 0),
          totalTeachers: (tRes?.data || tRes || []).length,
          totalCourses: (cRes?.data || cRes || []).length,
          avgPerformance: pData.length ? pData.reduce((a : any, b : any) => a + b.score, 0) / pData.length : 0,
          systemHealth: 'Excellent'
        });
      } finally { setLoading(false); }
    };
    syncCoreData();
  }, []);

  // --- ANALYTICS ENGINE LOGIC ---
  useEffect(() => {
    if (!selectedBatchId) {
      setCourses([]);
      setSelectedCourseId('');
      setChartMode('BATCH');
      return;
    }
    const fetchCourses = async () => {
      setChartLoading(true);
      const res = await getCoursesByBatch(selectedBatchId);
      const data = res?.data || res || [];
      // Data Normalization for Dropdown Reliability
      setCourses(data.map((c: any) => ({
        ...c,
        _id: c._id || c.id,
        course_name: c.course_name || c.name 
      })));
      setChartLoading(false);
    };
    fetchCourses();
  }, [selectedBatchId]);

  useEffect(() => {
    if (!selectedCourseId) return;
    const fetchStats = async () => {
      setChartLoading(true);
      const res = await getAdminCourseAnalytics(selectedCourseId);
      const stats = res?.data || res;
      if (stats?.averages) {
        setCoursePerformanceData([
          { name: 'Assignments', score: stats.averages.assignments, fill: '#6366F1' },
          { name: 'Exams', score: stats.averages.tests, fill: '#F43F5E' },
          { name: 'Overall', score: stats.averages.combined, fill: '#10B981' }
        ]);
        setSelectedCourseDetails({ ...courses.find(c => c._id === selectedCourseId), analytics: stats.averages });
        setChartMode('COURSE');
      }
      setChartLoading(false);
    };
    fetchStats();
  }, [selectedCourseId, courses]);

  // --- TASK MANAGEMENT (Real-time update) ---
  const handleTaskAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;
    const res = await createAdminTask({ task: taskInput });
    setTasks(prev => [...prev, res]);
    setTaskInput('');
  };

  const deleteTaskAction = async (id: string) => {
    setTasks(prev => prev.filter(t => t._id !== id));
    await deleteAdminTask(id);
  };

  if (loading) return (
    <div className="h-screen w-full flex flex-col items-center justify-center bg-white px-4 text-center">
      <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      <p className="mt-4 text-xs font-black text-slate-400 uppercase tracking-widest">Initialising Data...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-10">
      <style>{scrollContainerStyle}</style>

      {/* --- CORE STATS --- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8 sm:mb-10">
        <TopStat label="Active Students" value={metrics.totalStudents} icon={GraduationCap} color="indigo"  />
        <TopStat label="Qualified Faculty" value={metrics.totalTeachers} icon={Users} color="purple" />
        <TopStat label="Inst. Performance" value={`${Math.round(metrics.avgPerformance)}%`} icon={TrendingUp} color="emerald"  />
        <TopStat label="Live Courses" value={metrics.totalCourses} icon={BookOpen} color="orange"  />
      </div>

      {/* --- ANALYTICS MODULE --- */}
      <div className="grid grid-cols-12 gap-6 sm:gap-8 mb-8 sm:mb-10">
        {/* Main Chart */}
        <div className="col-span-12 xl:col-span-8 bg-white rounded-[2rem] sm:rounded-[2.5rem] border border-slate-200 shadow-xl overflow-hidden flex flex-col h-auto min-h-[500px] xl:h-[550px]">
          <div className="p-5 sm:p-8 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-50/40">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-800 flex items-center gap-3"><BarChart2 className="text-indigo-600" /> Analytics Engine</h3>
              <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1">Core Academic Performance Metrics</p>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 w-full md:w-auto">
              <select className="flex-1 md:flex-none text-xs font-black bg-white border border-slate-200 rounded-xl px-3 sm:px-4 py-2 outline-none" value={selectedBatchId} onChange={(e) => setSelectedBatchId(e.target.value)}>
                <option value="">Batches</option>
                {batches.map(b => <option key={b._id} value={b._id}>{b.batch_year}</option>)}
              </select>
              <select className="flex-1 md:flex-none text-xs font-black bg-white border border-slate-200 rounded-xl px-3 sm:px-4 py-2 outline-none disabled:opacity-50" disabled={!selectedBatchId} value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
                <option value="">Filter Course</option>
                {courses.map(c => <option key={c._id} value={c._id}>{c.course_name}</option>)}
              </select>
            </div>
          </div>
          <div className="p-5 sm:p-8 flex-1 h-[300px] md:h-auto">
            {chartLoading ? <div className="h-full flex items-center justify-center font-black text-indigo-400 animate-pulse text-xs">RECALCULATING...</div> : (
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'BATCH' ? (
                  <AreaChart data={batchPerformanceData}>
                    <defs><linearGradient id="cGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366F1" stopOpacity={0.2}/><stop offset="95%" stopColor="#6366F1" stopOpacity={0}/></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 800, fill: '#64748B'}} dy={15} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 700}} />
                    <Tooltip />
                    <Area type="monotone" dataKey="score" stroke="#6366F1" strokeWidth={4} fill="url(#cGrad)" />
                  </AreaChart>
                ) : (
                  <BarChart data={coursePerformanceData} margin={{ top: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: 800}} dy={15} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                    <Tooltip />
                    <Bar dataKey="score" radius={[12, 12, 0, 0]} barSize={60}>
                      {coursePerformanceData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Course Intelligence Card */}
        <div className="col-span-12 xl:col-span-4 h-auto min-h-[450px] xl:h-[550px]">
           <AnimatePresence mode="wait">
             {selectedCourseDetails ? (
               <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 border border-slate-200 shadow-xl h-full flex flex-col">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-indigo-600 rounded-2xl sm:rounded-3xl flex items-center justify-center text-white shadow-xl mb-6 sm:mb-8"><BookOpen size={24} /></div>
                  <h4 className="text-xl sm:text-2xl font-black text-slate-800 leading-tight mb-2">{selectedCourseDetails.course_name}</h4>
                  <div className="flex items-center gap-2 mb-6 sm:mb-8 text-slate-500 font-bold text-xs sm:text-sm"><UserCheck size={16} className="text-emerald-500" /> {selectedCourseDetails.teacher_in_charge || 'Faculty Pending'}</div>
                  
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-8 sm:mb-10">
                    <div className="bg-slate-50 p-4 sm:p-5 rounded-3xl border border-slate-100">
                      <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Enrolled</p>
                      <h5 className="text-lg sm:text-xl font-black text-slate-700">{selectedCourseDetails.students_count || 0}</h5>
                    </div>
                    <div className="bg-slate-50 p-4 sm:p-5 rounded-3xl border border-slate-100">
                      <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Avg Score</p>
                      <h5 className="text-lg sm:text-xl font-black text-slate-700">{Math.round(selectedCourseDetails.analytics?.combined || 0)}%</h5>
                    </div>
                  </div>

                  <div className="space-y-6 flex-1 overflow-y-auto no-scrollbar">
                    <ProgressBar label="Assignment" value={selectedCourseDetails.analytics?.assignments} color="bg-indigo-500" />
                    <ProgressBar label="Assessment" value={selectedCourseDetails.analytics?.tests} color="bg-rose-500" />
                  </div>
               </motion.div>
             ) : (
               <div className="bg-indigo-700 rounded-[2rem] sm:rounded-[2.5rem] p-8 sm:p-10 text-white shadow-xl h-full flex flex-col items-center justify-center text-center">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/10 rounded-[2rem] flex items-center justify-center mb-6"><Zap size={32} className="text-indigo-200"/></div>
                  <p className="text-indigo-100 text-xs sm:text-sm font-medium">Select a specific course to unlock granular data, faculty interaction mapping, and student progress metrics.</p>
               </div>
             )}
           </AnimatePresence>
        </div>
      </div>

      {/* --- THREE COLUMN GRID --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-8 mb-8 sm:mb-10">
        
        {/* Rapid Execution */}
        <div className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 border border-slate-200 shadow-lg h-auto min-h-[350px] xl:h-[400px] flex flex-col">
          <h3 className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6 sm:mb-8">Fast Execution</h3>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 flex-1 overflow-y-auto no-scrollbar">
             <QuickAction label="Course" icon={BookOpen} onClick={() => navigate('/admin/classes')} color="indigo" />
             <QuickAction label="Broadcast" icon={Megaphone} onClick={() => navigate('/admin/announcements')} color="rose" />
             <QuickAction label="Calendar" icon={CalendarIcon} onClick={() => setIsCalendarOpen(true)} color="amber" />
             <QuickAction label="Audit Logs" icon={Activity} onClick={() => navigate('/admin/events')} color="indigo" />
             <QuickAction label="Settings" onClick={() => navigate('/admin/settings')} icon={Settings} color="slate" />
             <QuickAction label="Logout" icon={LogOut}  onClick={handleLogout} color="rose" />
          </div>
        </div>

        {/* Pulse & Activity */}
        <div className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 border border-slate-200 shadow-lg h-[400px] flex flex-col">
          <h3 className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6 sm:mb-8">Activity Logs</h3>
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 sm:space-y-6">
            {logs.map((log, i) => (
              <div key={i} className="flex gap-4 group">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300">
                  <Clock size={16} />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-700">{log.actor_name || 'System'}</p>
                  <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-tighter mt-1">{log.action}</p>
                  <p className="text-[10px] font-bold text-slate-400 mt-1 leading-relaxed line-clamp-2">{log.details}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tasks Management */}
        <div className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 border border-slate-200 shadow-lg h-[400px] flex flex-col">
          <div className="flex justify-between items-center mb-6">
             <h3 className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Task</h3>
             <span className="text-[9px] sm:text-[10px] font-black bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full">{tasks.filter(t=>!t.isCompleted).length} Tasks</span>
          </div>
          <form onSubmit={handleTaskAction} className="relative mb-6">
             <input className="w-full bg-slate-50 rounded-2xl border-none px-5 py-4 text-xs font-bold outline-none focus:ring-2 ring-indigo-500/10 transition-all" placeholder="Add..." value={taskInput} onChange={e=>setTaskInput(e.target.value)} />
             <button type="submit" className="absolute right-2 top-2 bg-indigo-600 text-white p-2 rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all"><Plus size={18}/></button>
          </form>
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-3">
             {tasks.map((t) => (
               <div key={t._id} className="flex items-center gap-3 p-4 bg-slate-50/50 rounded-2xl border border-transparent hover:border-slate-200 group transition-all">
                 <button onClick={() => toggleAdminTask(t._id)} className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${t.isCompleted ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300'}`}>
                   {t.isCompleted && <CheckCircle2 size={14} className="text-white" />}
                 </button>
                 <span className={`text-xs font-bold flex-1 truncate ${t.isCompleted ? 'line-through text-slate-300' : 'text-slate-600'}`}>{t.task}</span>
                 <button onClick={() => deleteTaskAction(t._id)} className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-500 transition-all"><Trash2 size={16}/></button>
               </div>
             ))}
          </div>
        </div>
      </div>

      {/* --- FULL WIDTH BOTTOM GRID (GLOBAL BRIEFS) --- */}
      <div className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-8 border border-slate-200 shadow-lg h-auto min-h-[300px] flex flex-col mb-8 sm:mb-10">
        <div className="flex justify-between items-center mb-6 sm:mb-8 shrink-0">
           <h3 className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Quick notes</h3>
           <button onClick={() => setIsNoteOpen(!isNoteOpen)} className="p-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all"><Plus size={18}/></button>
        </div>
        <div className="flex-1 overflow-y-auto no-scrollbar">
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              <AnimatePresence>
                {isNoteOpen && (
                   <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-amber-50 p-6 rounded-3xl border border-amber-100">
                      <input className="w-full bg-transparent font-black text-sm mb-2 outline-none text-amber-900 placeholder-amber-300" placeholder="Brief Title" value={noteInput.title} onChange={e=>setNoteInput({...noteInput, title:e.target.value})} />
                      <textarea className="w-full bg-transparent text-xs font-bold resize-none outline-none text-amber-800 placeholder-amber-300 h-20" placeholder="Details..." value={noteInput.content} onChange={e=>setNoteInput({...noteInput, content:e.target.value})} />
                      <button onClick={async () => {
                         const res = await createAdminNote(noteInput);
                         setNotes(prev => [res, ...prev]);
                         setIsNoteOpen(false);
                         setNoteInput({title: '', content: ''});
                      }} className="w-full bg-amber-500 text-white text-[10px] font-black py-3 rounded-2xl mt-4">COMMIT BRIEF</button>
                   </motion.div>
                )}
              </AnimatePresence>
              {notes.map((n) => (
                <div key={n._id} className="p-6 bg-slate-50 rounded-3xl border border-slate-100 group transition-all">
                  <div className="flex justify-between mb-2">
                    <h4 className="text-xs font-black text-slate-800 uppercase tracking-tight truncate pr-2">{n.title}</h4>
                    <button onClick={async () => {
                       setNotes(prev => prev.filter(x => x._id !== n._id));
                       await deleteAdminNote(n._id);
                    }} className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-500"><X size={14}/></button>
                  </div>
                  <p className="text-[11px] font-bold text-slate-500 leading-relaxed line-clamp-3">{n.content}</p>
                </div>
              ))}
           </div>
        </div>
      </div>

      {/* --- SCROLLABLE ANNOUNCEMENT DISPATCH --- */}
      <div className="bg-white rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-10 border border-slate-200 shadow-xl overflow-hidden h-[450px] flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-6 shrink-0">
             <div className="flex items-center gap-4 sm:gap-6">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-rose-600 rounded-2xl sm:rounded-[1.8rem] flex items-center justify-center text-white shadow-2xl shadow-rose-200 shrink-0"><Megaphone size={24} className="animate-pulse" /></div>
                <div>
                  <h3 className="text-[9px] sm:text-[10px] font-black text-rose-500 uppercase tracking-[0.4em] mb-1">Announcement</h3>
                  <p className="text-[10px] sm:text-xs font-bold text-slate-400">History</p>
                </div>
             </div>
             <button onClick={() => navigate('/admin/announcements')} className="px-6 py-3 bg-slate-900 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-600 transition-all text-center">View Archive</button>
          </div>
          
          <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 sm:space-y-6">
             {announcements.map((a, i) => (
               <div key={i} className="flex flex-col md:flex-row md:items-center gap-4 sm:gap-6 p-5 sm:p-6 rounded-[2rem] bg-slate-50/50 border border-slate-100 group hover:border-indigo-100 transition-all">
                  <div className="flex-1">
                     <h4 className="text-base sm:text-lg font-black text-slate-800 mb-1 group-hover:text-indigo-600 transition-colors">{a.title}</h4>
                     <p className="text-xs font-bold text-slate-500 leading-relaxed line-clamp-2">{a.content}</p>
                  </div>
                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                     <span className="text-[9px] font-black bg-white border border-slate-200 text-slate-400 px-4 py-2 rounded-full uppercase tracking-widest">
                       {isValid(new Date(a.createdAt || a.created_at)) ? format(new Date(a.createdAt || a.created_at), 'MMM dd, yyyy') : 'TBD'}
                     </span>
                     <button className="p-2 text-slate-300 hover:text-indigo-600"><ChevronRight size={20}/></button>
                  </div>
               </div>
             ))}
             {announcements.length === 0 && <div className="h-full flex items-center justify-center text-slate-300 font-bold italic py-10">No official broadcasts found.</div>}
          </div>
      </div>

      <CalendarModal isOpen={isCalendarOpen} onClose={() => setIsCalendarOpen(false)} />
    </div>
  );
}

// --- SUB-COMPONENTS ---

const TopStat = ({ label, value, icon: Icon, color, sub }: any) => {
  const styles: any = {
    indigo: "bg-indigo-50 text-indigo-600 border-indigo-100 shadow-indigo-100",
    purple: "bg-purple-50 text-purple-600 border-purple-100 shadow-purple-100",
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100 shadow-emerald-100",
    orange: "bg-orange-50 text-orange-600 border-orange-100 shadow-orange-100"
  };
  return (
    <motion.div whileHover={{ y: -5 }} className="bg-white p-5 sm:p-7 rounded-[2rem] sm:rounded-[2.5rem] border border-slate-200 shadow-md flex items-center gap-4 sm:gap-6 transition-all">
      <div className={`p-4 sm:p-5 rounded-2xl sm:rounded-[1.8rem] border ${styles[color]} shadow-lg shrink-0`}><Icon size={20} className="sm:w-6 sm:h-6" /></div>
      <div className="min-w-0">
        <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 truncate">{label}</p>
        <h4 className="text-xl sm:text-2xl font-black text-slate-800">{value}</h4>
        <p className="text-[8px] sm:text-[9px] text-slate-400 font-bold mt-1 truncate">{sub}</p>
      </div>
    </motion.div>
  );
};

const QuickAction = ({ label, icon: Icon, onClick, color }: any) => {
  const themes: any = {
    indigo: "bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white",
    rose: "bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white",
    amber: "bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white",
    slate: "bg-slate-50 text-slate-600 hover:bg-slate-600 hover:text-white"
  };
  return (
    <button onClick={onClick} className={`flex flex-col items-center justify-center p-5 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] transition-all duration-300 border border-transparent shadow-sm ${themes[color]}`}>
      <Icon size={20} className="mb-2 sm:mb-3 sm:w-[22px] sm:h-[22px]" />
      <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-tight">{label}</span>
    </button>
  );
};

const ProgressBar = ({ label, value, color }: any) => (
  <div className="space-y-2">
    <div className="flex justify-between text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-tight">
      <span>{label}</span>
      <span className="text-slate-800">{Math.round(value || 0)}%</span>
    </div>
    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
      <motion.div initial={{ width: 0 }} animate={{ width: `${value || 0}%` }} transition={{ duration: 1.5 }} className={`h-full ${color} rounded-full`} />
    </div>
  </div>
);

const CalendarModal = ({ isOpen, onClose }: any) => {
  if (!isOpen) return null;

  const currentYear = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => i); // 0 to 11

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-3 sm:p-4 lg:p-10">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }} 
        animate={{ scale: 1, opacity: 1 }} 
        className="bg-white rounded-[2rem] sm:rounded-[3rem] shadow-2xl w-full max-w-7xl h-[85vh] sm:h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Modal Header */}
        <div className="p-6 sm:p-8 bg-indigo-600 text-white flex justify-between items-center shrink-0">
          <div>
            <h3 className="font-black text-xl sm:text-2xl flex items-center gap-2 sm:gap-3 tracking-tight">
              <CalendarIcon size={20} className="sm:w-6 sm:h-6"/> Academic Year {currentYear}
            </h3>
           
          </div>
          <button onClick={onClose} className="p-2 sm:p-3 hover:bg-white/20 rounded-2xl transition-all"><X size={20} className="sm:w-6 sm:h-6"/></button>
        </div>

        {/* Scrollable Calendar Grid */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 no-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 sm:gap-12">
            {months.map((monthIndex) => {
              const firstDayOfMonth = new Date(currentYear, monthIndex, 1);
              const daysInMonth = new Date(currentYear, monthIndex + 1, 0).getDate();
              const startOffset = firstDayOfMonth.getDay(); // 0 (Sun) to 6 (Sat)
              const monthName = format(firstDayOfMonth, 'MMMM');

              return (
                <div key={monthIndex} className="flex flex-col">
                  <h4 className="text-xs sm:text-sm font-black text-indigo-600 uppercase tracking-widest mb-3 sm:mb-4 border-b border-slate-100 pb-2">
                    {monthName}
                  </h4>
                  
                  {/* Weekday Labels */}
                  <div className="grid grid-cols-7 gap-1 mb-2">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                      <div key={d} className="text-[9px] font-black text-slate-300 text-center">{d}</div>
                    ))}
                  </div>

                  {/* Days Grid */}
                  <div className="grid grid-cols-7 gap-1">
                    {/* Empty cells for start of month */}
                    {Array.from({ length: startOffset }).map((_, i) => (
                      <div key={`empty-${i}`} className="p-1 sm:p-2" />
                    ))}
                    
                    {/* Actual Days */}
                    {Array.from({ length: daysInMonth }).map((_, i) => {
                      const day = i + 1;
                      const isToday = day === new Date().getDate() && monthIndex === new Date().getMonth();
                      
                      return (
                        <div 
                          key={day} 
                          className={`p-1.5 sm:p-2 text-[10px] font-bold text-center rounded-lg transition-all
                            ${isToday ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                        >
                          {day}
                        </div>
                      );
                    })}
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