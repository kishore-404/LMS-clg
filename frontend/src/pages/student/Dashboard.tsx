import React, { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, Clock, CheckCircle2, 
  FileText, Plus, X, BookOpen, Calendar, 
  BarChart2, ArrowRight
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';

// Import API functions
import { 
  getStudentAssignments, 
  fetchStudentAssessments, 
  fetchStudentAnnouncements,
  getNotes, createNote, deleteNote,
  getTasks, createTask, toggleTask, deleteTask,
  type Assignment, type Assessment, type Note, type PersonalTask, type Announcement
} from '../../api/StudentApi';

// --- UTILS ---
const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 18) return "Good Afternoon";
  return "Good Evening";
};

// ============================================================================
// COMPONENT: SUBJECT MASTERY (Combines Assignments & Assessments)
// ============================================================================
const SubjectMasteryWidget = ({ assignments, assessments }: { assignments: Assignment[], assessments: Assessment[] }) => {
  const data = useMemo(() => {
    const subjects: Record<string, { total: number; count: number }> = {};
    
    // 1. Process Assignments
    assignments.forEach(a => {
      if (a.grade !== null && a.grade !== undefined && a.subject?.title) {
        const sub = a.subject.title;
        if (!subjects[sub]) subjects[sub] = { total: 0, count: 0 };
        const percentage = (a.grade / a.total_marks) * 100;
        subjects[sub].total += percentage;
        subjects[sub].count += 1;
      }
    });

    // 2. Process Assessments (Using Title as Subject if no specific subject field)
    assessments.forEach(a => {
      // Logic to find marks based on your JSON structure
      const marks = a.submission?.obtained_marks ?? a.obtained_marks;
      
      if (marks !== undefined && marks !== null) {
        // Use assessment title or a generic category if title is too long
        const sub = a.title.includes("General Knowledge") ? "General Knowledge" : "Tests & Quizzes";
        
        if (!subjects[sub]) subjects[sub] = { total: 0, count: 0 };
        const percentage = (marks / a.total_marks) * 100;
        subjects[sub].total += percentage;
        subjects[sub].count += 1;
      }
    });

    return Object.keys(subjects).map(key => ({
      subject: key.length > 12 ? key.substring(0, 10) + '..' : key,
      fullSubject: key,
      score: Math.round(subjects[key].total / subjects[key].count)
    })).sort((a, b) => b.score - a.score).slice(0, 5);
  }, [assignments, assessments]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 h-full flex flex-col">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-indigo-600" /> Subject Mastery
        </h3>
      </div>

      {data.length > 0 ? (
        <div className="flex-1 w-full min-h-62.5">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
              <PolarGrid stroke="#e5e7eb" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#4b5563', fontSize: 12, fontWeight: '600' }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                name="Score"
                dataKey="score"
                stroke="#4f46e5"
                strokeWidth={3}
                fill="#4f46e5"
                fillOpacity={0.2}
              />
              <Tooltip 
                 contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', padding: '10px' }}
                 itemStyle={{ color: '#4f46e5', fontWeight: 'bold', fontSize: '14px' }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <BarChart2 className="w-10 h-10 opacity-20 mb-3" />
          <p className="text-sm font-medium">No graded work available yet</p>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// COMPONENT: TODO LIST WIDGET
// ============================================================================
const TodoListWidget = ({ assignments }: { assignments: Assignment[] }) => {
  const [activeTab, setActiveTab] = useState<'assigned' | 'missing' | 'done'>('assigned');
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    switch (activeTab) {
      case 'assigned':
        return assignments
          .filter(a => a.submission_status === 'PENDING' && !a.is_late)
          .sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime());
      case 'missing':
        return assignments
          .filter(a => a.submission_status === 'MISSING' || a.is_late)
          .sort((a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime());
      case 'done':
        return assignments
          .filter(a => ['SUBMITTED', 'GRADED', 'RESUBMITTED'].includes(a.submission_status))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      default: return [];
    }
  }, [assignments, activeTab]);

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm flex flex-col h-[500px]">
      <div className="p-6 border-b border-gray-100">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-indigo-600" /> My Tasks
          </h3>
          <button onClick={() => navigate('/student/assignments')} className="text-sm text-indigo-600 font-bold hover:underline">
            View All
          </button>
        </div>
        
        <div className="flex bg-gray-50 p-1.5 rounded-xl">
          {['assigned', 'missing', 'done'].map((tab) => {
            const count = 
                tab === 'assigned' ? assignments.filter(a => a.submission_status === 'PENDING' && !a.is_late).length :
                tab === 'missing' ? assignments.filter(a => a.submission_status === 'MISSING' || a.is_late).length :
                assignments.filter(a => ['SUBMITTED', 'GRADED'].includes(a.submission_status)).length;
            
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold capitalize rounded-lg transition-all ${
                  activeTab === tab 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab}
                <span className={`px-2 py-0.5 rounded-full text-xs ${
                   activeTab === tab ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-200 text-gray-500'
                }`}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
        <AnimatePresence mode='wait'>
          {filtered.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="h-full flex flex-col items-center justify-center text-gray-400"
            >
              <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mb-3">
                <CheckCircle2 className="w-7 h-7 text-gray-300" />
              </div>
              <p className="text-sm font-medium">No {activeTab} tasks found</p>
            </motion.div>
          ) : (
            filtered.map((item) => (
              <motion.div
                key={item._id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onClick={() => navigate(`/student/assignments/${item._id}`)}
                className={`p-4 rounded-xl border flex items-center gap-4 transition-all cursor-pointer hover:shadow-md ${
                  activeTab === 'missing' ? 'border-rose-100 bg-rose-50/20 hover:border-rose-200' : 
                  activeTab === 'done' ? 'border-emerald-100 bg-emerald-50/20 hover:border-emerald-200' :
                  'border-gray-100 bg-white hover:border-indigo-200'
                }`}
              >
                 <div className={`flex flex-col items-center justify-center w-12 h-12 rounded-xl border ${
                    activeTab === 'missing' ? 'bg-rose-50 border-rose-100 text-rose-600' : 'bg-gray-50 border-gray-200 text-gray-600'
                 }`}>
                    <span className="text-[10px] font-bold uppercase tracking-wider">{format(new Date(item.due_date), 'MMM')}</span>
                    <span className="text-lg font-bold leading-none">{format(new Date(item.due_date), 'dd')}</span>
                 </div>
                 
                 <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-gray-800 truncate">{item.title}</h4>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{item.subject.title}</p>
                 </div>

                 {item.grade !== null ? (
                   <span className="text-sm font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                     {item.grade}/{item.total_marks}
                   </span>
                 ) : (
                   <ArrowRight className="w-5 h-5 text-gray-300" />
                 )}
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN DASHBOARD
// ============================================================================
export default function StudentDashboard() {
  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  
  // Inputs
  const [noteInput, setNoteInput] = useState({ title: '', content: '' });
  const [taskInput, setTaskInput] = useState(''); 
  const [isNoteOpen, setIsNoteOpen] = useState(false);

  // --- FETCH DATA ---
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [assignData, assessData, announceData, notesData, tasksData] = await Promise.all([
          getStudentAssignments(),
          fetchStudentAssessments(),
          fetchStudentAnnouncements(),
          getNotes(),
          getTasks(),
        ]);
        setAssignments(assignData);
        setAssessments(assessData);
        setAnnouncements(announceData);
        setNotes(notesData);
        setTasks(tasksData);
      } catch (err) {
        console.error("Dashboard Load Error:", err);
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, []);

  // --- STATS CALCULATION (MERGED ASSIGNMENTS + ASSESSMENTS) ---
  const stats = useMemo(() => {
    let totalScore = 0;
    let maxScore = 0;
    
    // 1. Assignments
    assignments.forEach(a => {
      if (a.grade !== null) { 
        totalScore += a.grade; 
        maxScore += a.total_marks; 
      }
    });

    // 2. Assessments (Parsing based on your JSON)
    assessments.forEach(a => {
      const marks = a.submission?.obtained_marks ?? a.obtained_marks;
      if (marks !== undefined && marks !== null) {
        totalScore += marks;
        maxScore += a.total_marks;
      }
    });

    const avg = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

    return {
      avgGrade: avg,
      pending: assignments.filter(a => a.submission_status === 'PENDING').length,
      // Consider completed if Submitted, Graded, or if it's an assessment that is terminated
      completed: assignments.filter(a => ['SUBMITTED', 'GRADED'].includes(a.submission_status)).length + assessments.length, 
      personalTasks: tasks.filter(t => !t.isCompleted).length
    };
  }, [assignments, assessments, tasks]);

  // --- GRAPH DATA (MERGED) ---
  const graphData = useMemo(() => {
    const data: any[] = [];
    
    // 1. Assignments
    assignments.forEach(a => {
      if (a.grade !== null) {
        data.push({ 
          name: a.title, 
          date: new Date(a.createdAt).getTime(), 
          score: Math.round((a.grade / a.total_marks) * 100),
          type: 'Assignment'
        });
      }
    });

    // 2. Assessments
    assessments.forEach(a => {
      const marks = a.submission?.obtained_marks ?? a.obtained_marks;
      if (marks !== undefined && marks !== null) {
        data.push({
          name: a.title,
          date: new Date(a.createdAt).getTime(),
          score: Math.round((marks / a.total_marks) * 100),
          type: 'Assessment'
        });
      }
    });

    return data.sort((a, b) => a.date - b.date);
  }, [assignments, assessments]);

  // --- HANDLERS ---
  const saveNote = async () => {
    if (!noteInput.title) return;
    try {
      const created = await createNote({ ...noteInput, color: '#FEF3C7' });
      setNotes([created, ...notes]);
      setNoteInput({ title: '', content: '' });
      setIsNoteOpen(false);
    } catch(e) { console.error(e); }
  };

  const removeNote = async (id: string) => {
    setNotes(notes.filter(n => n._id !== id));
    await deleteNote(id);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;
    try {
      const newTask = await createTask({ task: taskInput, priority: 'medium' });
      setTasks([...tasks, newTask]);
      setTaskInput('');
    } catch (err) { console.error(err); }
  };

  const handleToggleTask = async (id: string) => {
    setTasks(prev => prev.map(t => t._id === id ? { ...t, isCompleted: !t.isCompleted } : t));
    try { await toggleTask(id); } catch (err) { console.error(err); }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks(prev => prev.filter(t => t._id !== id));
    try { await deleteTask(id); } catch (err) { console.error(err); }
  };

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-indigo-600"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F4F6] p-4 md:p-8 lg:p-12 font-sans text-gray-800 pb-20">
      
      {/* 1. HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight">{getGreeting()}, Student</h1>
          <p className="text-gray-500 font-medium mt-2 text-lg">Let's make today productive.</p>
        </div>
        <div className="flex items-center gap-3 bg-white px-5 py-3 rounded-xl shadow-sm border border-gray-200">
           <Calendar className="w-6 h-6 text-indigo-600" />
           <span className="font-bold text-gray-700 text-lg">{format(new Date(), 'EEEE, MMM do')}</span>
        </div>
      </div>

      {/* 2. STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <StatCard label="Avg. Grade" value={`${stats.avgGrade}%`} icon={TrendingUp} color="bg-emerald-50 text-emerald-600" sub="Combined Performance" />
        <StatCard label="Pending Work" value={stats.pending} icon={Clock} color="bg-orange-50 text-orange-600" sub="Assignments due" />
        <StatCard label="Completed" value={stats.completed} icon={CheckCircle2} color="bg-blue-50 text-blue-600" sub="Total finished" />
        <StatCard label="My Tasks" value={stats.personalTasks} icon={BookOpen} color="bg-indigo-50 text-indigo-600" sub="Personal To-Do" />
      </div>

      {/* 3. MAIN DASHBOARD GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* LEFT MAIN COLUMN (8 cols) */}
        <div className="xl:col-span-8 space-y-8">
          
          {/* A. PERFORMANCE GRAPH */}
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-6">Performance Trend</h3>
            <div className="h-[350px] w-full">
              {graphData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={graphData}>
                    <defs>
                      <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis dataKey="name" tick={false} axisLine={false} />
                    <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{fill: '#6B7280', fontSize: 12, fontWeight: 500}} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', padding: '12px' }} 
                      labelStyle={{ color: '#6B7280', marginBottom: '4px', fontSize: '13px' }}
                      itemStyle={{ color: '#4F46E5', fontWeight: 'bold', fontSize: '15px' }}
                    />
                    <Area type="monotone" dataKey="score" stroke="#4F46E5" strokeWidth={3} fill="url(#colorScore)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                  <BarChart2 className="w-12 h-12 mb-3 opacity-20" />
                  <p className="text-base font-medium">Complete graded work to see analytics</p>
                </div>
              )}
            </div>
          </div>

          {/* B. SPLIT: TODO LIST & ANNOUNCEMENTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <TodoListWidget assignments={assignments} />
            
            {/* Announcements */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 h-[500px] flex flex-col">
              <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                <BookOpen className="w-6 h-6 text-indigo-600" /> Notice Board
              </h3>
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4">
                {announcements.length === 0 ? (
                  <div className="text-center text-gray-400 py-10 text-sm font-medium">No updates posted</div>
                ) : (
                  announcements.map(ann => (
                    <div key={ann._id} className="p-4 bg-gray-50 rounded-xl border border-transparent hover:border-gray-200 hover:shadow-sm transition-all group">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">{format(new Date(ann.created_at || Date.now()), 'MMM dd')}</span>
                        {ann.is_pinned && <div className="w-2 h-2 rounded-full bg-indigo-500 ring-2 ring-indigo-100"></div>}
                      </div>
                      <h4 className="text-base font-bold text-gray-800 mb-1 group-hover:text-indigo-600 transition-colors">{ann.title}</h4>
                      <p className="text-sm text-gray-600 line-clamp-3 leading-relaxed">{ann.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR COLUMN (4 cols) */}
        <div className="xl:col-span-4 space-y-8">
          
          {/* C. SUBJECT MASTERY (With Assessments) */}
          <div className="h-[350px]">
            <SubjectMasteryWidget assignments={assignments} assessments={assessments} />
          </div>

          {/* D. PERSONAL TASKS */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6">
             <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" /> Personal Goals
                </h3>
                <span className="text-sm font-medium text-gray-400">{tasks.filter(t => !t.isCompleted).length} pending</span>
             </div>

             {/* CREATE TASK INPUT */}
             <form onSubmit={handleAddTask} className="flex gap-3 mb-5">
               <input 
                 value={taskInput}
                 onChange={(e) => setTaskInput(e.target.value)}
                 placeholder="Add new goal..."
                 className="flex-1 bg-gray-50 border border-transparent focus:bg-white focus:border-indigo-500 rounded-lg px-4 py-2.5 text-sm outline-none transition-all"
               />
               <button 
                 type="submit" 
                 disabled={!taskInput}
                 className="bg-indigo-600 text-white rounded-lg px-3 hover:bg-indigo-700 disabled:opacity-50 transition-colors"
               >
                 <Plus className="w-5 h-5" />
               </button>
             </form>

             <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
                {tasks.map(task => (
                  <div key={task._id} className="flex items-center gap-3 p-3 hover:bg-gray-50 rounded-lg group transition-colors">
                    <button 
                      onClick={() => handleToggleTask(task._id)}
                      className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${task.isCompleted ? 'bg-emerald-500 border-emerald-500' : 'border-gray-300 hover:border-emerald-400'}`}
                    >
                      {task.isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                    </button>
                    <span className={`flex-1 text-sm font-medium transition-all ${task.isCompleted ? 'text-gray-400 line-through' : 'text-gray-700'}`}>{task.task}</span>
                    <button onClick={() => handleDeleteTask(task._id)} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {tasks.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No personal tasks added.</p>}
             </div>
          </div>

          {/* E. QUICK NOTES */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col h-[400px]">
            <div className="flex justify-between items-center mb-5">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-6 h-6 text-amber-500" /> Sticky Notes
              </h3>
              <button onClick={() => setIsNoteOpen(!isNoteOpen)} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 transition-colors"><Plus className="w-5 h-5"/></button>
            </div>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4">
              <AnimatePresence>
                {isNoteOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="bg-amber-50 p-4 rounded-xl border border-amber-100 mb-3 shadow-sm">
                    <input autoFocus className="w-full bg-transparent font-bold text-base mb-2 outline-none placeholder-amber-400 text-amber-900" placeholder="Title..." value={noteInput.title} onChange={e => setNoteInput({...noteInput, title: e.target.value})} />
                    <textarea className="w-full bg-transparent text-sm resize-none outline-none placeholder-amber-400 text-amber-800" rows={3} placeholder="Content..." value={noteInput.content} onChange={e => setNoteInput({...noteInput, content: e.target.value})} />
                    <button onClick={saveNote} className="w-full mt-3 bg-amber-500 text-white text-sm font-bold py-2 rounded-lg hover:bg-amber-600 transition-colors shadow-sm">Save Note</button>
                  </motion.div>
                )}
                {notes.map(note => (
                  <div key={note._id} className="p-4 rounded-xl relative group hover:shadow-md transition-all border border-transparent" style={{ backgroundColor: note.color || '#FEF3C7' }}>
                     <button onClick={() => removeNote(note._id)} className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-500 transition-opacity"><X className="w-4 h-4"/></button>
                     <h4 className="font-bold text-sm text-gray-900 mb-1">{note.title}</h4>
                     <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">{note.content}</p>
                  </div>
                ))}
              </AnimatePresence>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

// --- SUB COMPONENT ---
const StatCard = ({ label, value, icon: Icon, color, sub }: any) => (
  <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex justify-between items-start hover:shadow-md transition-all duration-300 transform hover:-translate-y-1">
    <div>
      <p className="text-xs font-extrabold text-gray-400 uppercase tracking-wider mb-2">{label}</p>
      <h3 className="text-3xl font-extrabold text-gray-900 tracking-tight">{value}</h3>
      <p className="text-xs text-gray-500 mt-2 font-medium">{sub}</p>
    </div>
    <div className={`p-3 rounded-xl ${color}`}><Icon className="w-6 h-6" /></div>
  </div>
);