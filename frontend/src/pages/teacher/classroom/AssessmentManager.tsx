import React, { useState, useEffect } from 'react';
import { 
  FileText, Clock, Trash2, ArrowLeft, Plus, 
  Settings, BarChart2, CheckSquare, 
} from 'lucide-react';
import { fetchAssessmentsByCourse, deleteAssessment, fetchSubmissionsByAssessment } from '../../../api/TeacherApi';
import QuestionBuilder from './assessment/QuestionBuilder';
import StudentMarks from './assessment/StudentMarks';
import ManualGrader from './assessment/ManualGrader';
import { motion, AnimatePresence } from 'framer-motion';

// --- Utility: Conditional Classes ---
const cn = (...classes: string[]) => classes.filter(Boolean).join(' ');

export default function AssessmentManager({ courseId }: { courseId: string }) {
  // State
  const [view, setView] = useState<'LIST' | 'CREATE' | 'DETAILS'>('LIST');
  const [activeTab, setActiveTab] = useState<'QUESTIONS' | 'RESULTS' | 'EVALUATION'>('QUESTIONS');
  
  const [assessments, setAssessments] = useState<any[]>([]);
  const [selectedAssessment, setSelectedAssessment] = useState<any | null>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 640);

  // --- Resize Listener for Responsive Logic ---
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // --- Data Loading ---
  useEffect(() => { loadAssessments(); }, [courseId]);

  const loadAssessments = async () => {
    setLoading(true);
    try {
      const data = await fetchAssessmentsByCourse(courseId);
      setAssessments(data);
    } catch (e) { 
      console.error(e); 
    } finally { 
      setLoading(false); 
    }
  };

  const loadSubmissions = async (id: string) => {
    try {
      const data = await fetchSubmissionsByAssessment(id);
      setSubmissions(data);
    } catch (e) { 
      console.error(e); 
    }
  };

  // --- Handlers ---
  const handleOpenDetails = (assessment: any) => {
    setSelectedAssessment(assessment);
    loadSubmissions(assessment._id);
    setActiveTab('RESULTS'); 
    setView('DETAILS');
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!window.confirm("Delete assessment and all marks? This cannot be undone.")) return;
    try {
      await deleteAssessment(id);
      setAssessments(assessments.filter(a => a._id !== id));
    } catch (error) {
      console.error("Failed to delete assessment", error);
    }
  };

  // --- Components ---

  // 1. Desktop Tab Button
  const DesktopTabButton = ({ id, label, icon: Icon }: any) => (
    <button 
      onClick={() => setActiveTab(id)} 
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
        activeTab === id 
          ? "bg-teal-50 text-teal-700 ring-1 ring-teal-200 shadow-sm" 
          : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
      )}
    >
      <Icon size={16} />
      <span>{label}</span>
    </button>
  );

  // 2. Mobile Bottom Nav Item
  const MobileNavItem = ({ id, label, icon: Icon }: any) => (
    <button 
      onClick={() => setActiveTab(id)} 
      className={cn(
        "flex flex-col items-center justify-center w-full py-2 transition-colors",
        activeTab === id ? "text-teal-600" : "text-gray-400 hover:text-gray-600"
      )}
    >
      <Icon size={24} strokeWidth={activeTab === id ? 2.5 : 2} />
      <span className="text-[10px] font-medium mt-1">{label}</span>
    </button>
  );

  return (
    <div className="bg-gray-50 min-h-screen font-sans flex flex-col relative">
      
      {/* === TOP HEADER (Unified) === */}
      <div className="bg-white sticky top-0 z-30 border-b shadow-sm h-14 sm:h-16 flex items-center px-4 justify-between">
        
        <div className="flex items-center gap-3 overflow-hidden">
          {view !== 'LIST' && (
            <button 
              onClick={() => setView('LIST')} 
              className="p-1.5 -ml-1.5 hover:bg-gray-100 rounded-full text-gray-600 transition shrink-0"
            >
              <ArrowLeft size={22} />
            </button>
          )}
          
          <h2 className="text-lg font-bold text-gray-900 truncate">
            {view === 'LIST' 
              ? 'Assessments' 
              : (view === 'CREATE' ? 'New Assessment' : selectedAssessment?.title)}
          </h2>
        </div>

        {/* Desktop Tabs (Hidden on Mobile) */}
        {!isMobile && view === 'DETAILS' && (
           <div className="flex gap-1 bg-gray-100/50 p-1 rounded-lg">
              <DesktopTabButton id="QUESTIONS" label="Questions" icon={Settings} />
              <DesktopTabButton id="RESULTS" label="Results" icon={BarChart2} />
              <DesktopTabButton id="EVALUATION" label="Grading" icon={CheckSquare} />
           </div>
        )}

        {/* Desktop Create Button (Hidden on Mobile) */}
        {!isMobile && view === 'LIST' && (
          <button 
            onClick={() => { setSelectedAssessment(null); setView('CREATE'); }} 
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition"
          >
            <Plus size={18} /> Create New
          </button>
        )}
      </div>

      {/* === MAIN CONTENT SCROLL AREA === */}
      <div className={cn(
        "flex-1 w-full max-w-5xl mx-auto p-3 sm:p-6 pb-24 sm:pb-10", 
        view === 'DETAILS' ? "h-[calc(100vh-64px)] overflow-hidden flex flex-col" : "overflow-y-auto"
      )}>
        
        <AnimatePresence mode="wait">
          
          {/* --- VIEW: LIST --- */}
          {view === 'LIST' && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              {assessments.map((item) => (
                <div
                  key={item._id}
                  onClick={() => handleOpenDetails(item)}
                  className="bg-white border rounded-xl p-4 shadow-sm active:scale-[0.98] transition-transform cursor-pointer relative overflow-hidden"
                >
                  <div className="flex justify-between items-start">
                    <div className="pr-8">
                      <h3 className="font-bold text-gray-900 leading-tight mb-2">
                        {item.title}
                      </h3>

                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="bg-gray-100 px-2 py-1 rounded flex items-center gap-1">
                          <Clock size={12} /> {item.duration_minutes}m
                        </span>
                        <span className="bg-gray-100 px-2 py-1 rounded flex items-center gap-1">
                          <FileText size={12} /> {item.questions?.length || 0} Q
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={(e) => handleDelete(e, item._id)}
                      className="absolute top-4 right-4 p-2 text-gray-300 hover:text-red-500 transition-colors z-10"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}
              
              {assessments.length === 0 && !loading && (
                 <div className="text-center py-12 text-gray-400">No assessments found.</div>
              )}
            </motion.div>
          )}

          {/* --- VIEW: DETAILS --- */}
          {view === 'DETAILS' && selectedAssessment && (
             <motion.div 
               initial={{ opacity: 0 }} animate={{ opacity: 1 }} 
               className="flex-1 flex flex-col h-full overflow-hidden bg-white sm:bg-transparent rounded-none sm:rounded-xl shadow-none sm:shadow-sm sm:border"
             >
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                   {activeTab === 'QUESTIONS' && (
                     <QuestionBuilder 
                       initialData={selectedAssessment} 
                       courseId={courseId} 
                       onSaveSuccess={() => { loadAssessments(); alert("Saved successfully!"); }} 
                     />
                   )}
                   {activeTab === 'RESULTS' && (
                     <StudentMarks 
                       submissions={submissions} 
                       assessment={selectedAssessment} 
                       onRefresh={() => loadSubmissions(selectedAssessment._id)} 
                     />
                   )}
                   {activeTab === 'EVALUATION' && (
                     <ManualGrader 
                       submissions={submissions} 
                       assessment={selectedAssessment} 
                       onUpdate={() => loadSubmissions(selectedAssessment._id)} 
                     />
                   )}
                </div>
             </motion.div>
          )}

          {/* --- VIEW: CREATE --- */}
          {view === 'CREATE' && (
             <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full">
                <QuestionBuilder 
                  initialData={null} 
                  courseId={courseId} 
                  onSaveSuccess={() => { setView('LIST'); loadAssessments(); }} 
                />
             </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* === MOBILE FLOATING ACTION BUTTON (LIST VIEW) === */}
      {isMobile && view === 'LIST' && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          onClick={() => { setSelectedAssessment(null); setView('CREATE'); }} 
          className="fixed bottom-6 right-6 w-14 h-14 bg-teal-600 text-white rounded-full shadow-lg flex items-center justify-center z-40 active:bg-teal-700"
        >
          <Plus size={28} />
        </motion.button>
      )}

      {/* === MOBILE BOTTOM NAVIGATION (DETAILS VIEW) === */}
      {isMobile && view === 'DETAILS' && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 pb-safe">
          <div className="flex justify-around items-center h-16 pb-2">
             <MobileNavItem id="QUESTIONS" label="Edit" icon={Settings} />
             <MobileNavItem id="RESULTS" label="Marks" icon={BarChart2} />
             <MobileNavItem id="EVALUATION" label="Grade" icon={CheckSquare} />
          </div>
        </div>
      )}

    </div>
  );
}