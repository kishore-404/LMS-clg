import  { useState, useEffect } from 'react';
import { gradeDescriptiveQuestion, deleteSubmission } from '../../../../api/TeacherApi';
import { 
  AlertTriangle, 
  Unlock, 
  CheckCircle, 
  ChevronRight, 
  Search, 
  X, 
  User, 
  ArrowLeft,
  Save,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utility for cleaner tailwind classes ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Interfaces ---
interface ManualGraderProps {
  submissions: any[];
  assessment: any;
  onUpdate: () => void;
}

// --- Animation Variants ---
const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 }
};

const drawerVariants : Variants = {
  hidden: { y: "100%", opacity: 0 },
  visible: { y: "0%", opacity: 1, transition: { type: "spring", damping: 25, stiffness: 200 } },
  exit: { y: "100%", opacity: 0, transition: { ease: "easeInOut", duration: 0.3 } }
};

export default function ManualGrader({ submissions, assessment, onUpdate }: ManualGraderProps) {
  // State
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [gradingLoading, setGradingLoading] = useState<string | null>(null); // Track which question is updating

  // Resize Listener
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Filter Submissions
  const filteredSubmissions = submissions.filter(sub => 
    sub.student?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sub.student?.user_id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentSubmission = submissions.find(s => s._id === selectedSubId);

  // --- Actions ---
  const handleUpdateMark = async (questionId: string, mark: number) => {
    if (!currentSubmission) return;
    
    setGradingLoading(questionId); // Show loading spinner for this specific input
    
    try {
      await gradeDescriptiveQuestion({
        submission_id: currentSubmission._id,
        question_id: questionId,
        marks_awarded: mark
      });
      // We don't await onUpdate to keep UI snappy, but we trigger it
      onUpdate();
    } catch (e) {
      console.error(e);
      alert("Failed to update mark. Please try again.");
    } finally {
      setGradingLoading(null);
    }
  };

  const handleUnlock = async () => {
    if (!currentSubmission || !window.confirm("Delete this submission to allow retake? This cannot be undone.")) return;
    setIsUnlocking(true);
    try {
      await deleteSubmission(currentSubmission._id);
      onUpdate();
      setSelectedSubId(null);
    } catch (error) {
      alert("Error unlocking student");
    } finally {
      setIsUnlocking(false);
    }
  };

  // --- Render Helpers ---
  const getResponse = (questionId: string) => {
    if (!currentSubmission?.responses) return null;
    // Helper to robustly find ID match (handles string vs objectID mismatch)
    return currentSubmission.responses.find((r: any) => String(r.question_id) === String(questionId));
  };

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] bg-gray-50 border rounded-xl overflow-hidden shadow-sm font-sans">
      
      {/* --- Layout Grid --- */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* === LEFT SIDEBAR: STUDENT LIST === */}
        <div className={cn(
          "bg-white flex flex-col border-r w-full lg:w-[320px] xl:w-[380px] shrink-0 transition-all z-10",
        )}>
          {/* Header & Search */}
          <div className="p-4 border-b space-y-3 bg-white sticky top-0 z-20">
            <h2 className="font-bold text-gray-800 text-lg flex items-center justify-between">
              Submissions
              <span className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-full">{filteredSubmissions.length}</span>
            </h2>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search student or ID..." 
                className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {/* List Items */}
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar"
          >
            {filteredSubmissions.length === 0 ? (
              <div className="text-center py-10 text-gray-400 text-sm">No students found.</div>
            ) : (
              filteredSubmissions.map(sub => (
                <motion.div
                  key={sub._id}
                  variants={itemVariants}
                  onClick={() => setSelectedSubId(sub._id)}
                  className={cn(
                    "p-3 rounded-lg cursor-pointer border transition-all hover:shadow-md group",
                    selectedSubId === sub._id 
                      ? "bg-indigo-50 border-indigo-200 ring-1 ring-indigo-200" 
                      : "bg-white border-gray-100 hover:border-gray-300"
                  )}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0",
                        selectedSubId === sub._id ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600"
                      )}>
                        {sub.student?.name?.charAt(0) || <User className="w-4 h-4"/>}
                      </div>
                      <div className="overflow-hidden">
                        <div className="font-semibold text-gray-800 text-sm truncate">{sub.student?.name || 'Unknown'}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{sub.student?.user_id || 'No ID'}</div>
                      </div>
                    </div>
                    <ChevronRight className={cn(
                      "w-4 h-4 text-gray-400 transition-transform mt-3",
                      selectedSubId === sub._id ? "text-indigo-600 translate-x-1" : "group-hover:translate-x-1"
                    )} />
                  </div>

                  {/* Status Badges */}
                  <div className="flex justify-between items-center mt-3 pl-13">
                    <div className="flex gap-2 flex-wrap">
                      <span className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider",
                        sub.status === 'TERMINATED' ? "bg-red-50 text-red-600 border-red-100" : "bg-gray-50 text-gray-600 border-gray-100"
                      )}>
                        {sub.status}
                      </span>

                      {sub.is_fully_graded ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider bg-emerald-50 text-emerald-600 border-emerald-100 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Graded
                          </span>
                      ) : sub.total_score > 0 ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider bg-amber-50 text-amber-600 border-amber-100">
                            In Progress
                          </span>
                      ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider bg-gray-50 text-gray-400 border-gray-100">
                            Pending
                          </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-gray-700 whitespace-nowrap">{sub.total_score} Marks</span>
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </div>

        {/* === RIGHT MAIN: GRADING DETAILS (DESKTOP) === */}
        <div className="hidden lg:block flex-1 bg-gray-50 relative overflow-hidden">
          {selectedSubId && currentSubmission ? (
            <GradingPanel 
              currentSubmission={currentSubmission}
              assessment={assessment}
              handleUnlock={handleUnlock}
              handleUpdateMark={handleUpdateMark}
              isUnlocking={isUnlocking}
              getResponse={getResponse}
              onClose={() => setSelectedSubId(null)}
              gradingLoading={gradingLoading}
            />
          ) : (
             <EmptyState />
          )}
        </div>
      </div>

      {/* === MOBILE MODAL / DRAWER === */}
      <AnimatePresence>
        {isMobile && selectedSubId && currentSubmission && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/20 backdrop-blur-sm p-0 sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedSubId(null)}
          >
            <motion.div 
              variants={drawerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="w-full h-[95vh] sm:h-[85vh] sm:w-[600px] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
               <GradingPanel 
                 currentSubmission={currentSubmission}
                 assessment={assessment}
                 handleUnlock={handleUnlock}
                 handleUpdateMark={handleUpdateMark}
                 isUnlocking={isUnlocking}
                 getResponse={getResponse}
                 onClose={() => setSelectedSubId(null)}
                 isMobile={true}
                 gradingLoading={gradingLoading}
               />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ==========================================
// SUB-COMPONENT: Grading Panel
// ==========================================
const GradingPanel = ({ 
  currentSubmission, 
  assessment, 
  handleUnlock, 
  handleUpdateMark, 
  isUnlocking, 
  getResponse, 
  onClose,
  isMobile = false,
  gradingLoading
}: any) => {
  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="px-6 py-4 border-b flex justify-between items-center bg-white sticky top-0 z-30 shadow-sm">
        <div>
           <div className="flex items-center gap-2">
             {isMobile && (
               <button onClick={onClose} className="mr-1 p-1 -ml-2 rounded-full hover:bg-gray-100">
                 <ArrowLeft className="w-5 h-5 text-gray-600" />
               </button>
             )}
             <h2 className="text-xl font-bold text-gray-900 truncate max-w-[200px]">{currentSubmission.student?.name}</h2>
           </div>
           <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
            ID: {currentSubmission.student?.user_id || 'N/A'}
             <span className="w-1 h-1 rounded-full bg-gray-300"></span>
             <span className={currentSubmission.status === 'TERMINATED' ? 'text-red-600 font-bold' : 'text-emerald-600'}>
               {currentSubmission.status}
             </span>
           </p>
        </div>

        <div className="flex gap-2">
           {currentSubmission.status === 'TERMINATED' && (
              <button 
                onClick={handleUnlock} 
                disabled={isUnlocking}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 text-xs font-bold rounded-lg border border-red-200 hover:bg-red-100 transition"
              >
                <Unlock className="w-3.5 h-3.5" /> {isUnlocking ? '...' : 'Unlock'}
              </button>
           )}
           <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100">
             <span className="text-xs text-indigo-400 uppercase font-bold tracking-wider">Total</span>
             <span className="text-lg font-bold text-indigo-700">{currentSubmission.total_score}</span>
           </div>
           {!isMobile && (
             <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-400">
               <X className="w-5 h-5" />
             </button>
           )}
        </div>
      </div>

      {/* Scrollable Questions Area */}
      <div className="flex-1 overflow-y-auto bg-gray-50/50 p-4 sm:p-6 space-y-6">
        {assessment?.questions.map((q: any, idx: number) => {
          const response = getResponse(q._id);
          const displayAnswer = response?.student_answer || response?.selected_option;
          const isDescriptive = q.question_type === 'DESCRIPTIVE';
          const isLoading = gradingLoading === q._id;

          return (
            <motion.div 
              key={q._id} 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className={cn(
                "bg-white border rounded-xl shadow-sm p-5 hover:shadow-md transition-shadow relative",
                isLoading && "border-indigo-300 ring-1 ring-indigo-100"
              )}
            >
              {/* Question Header */}
              <div className="flex justify-between items-start mb-4">
                <div className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div className="space-y-1">
                    <p className="text-gray-800 font-medium text-sm sm:text-base">{q.question_text}</p>
                    {isDescriptive && (
                        <span className="text-[10px] font-bold text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                            DESCRIPTIVE
                        </span>
                    )}
                  </div>
                </div>
                <div className="text-xs font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded border whitespace-nowrap ml-2">
                  /{q.marks} Marks
                </div>
              </div>

              {/* Answer Box */}
              <div className={cn(
                "p-4 rounded-lg text-sm leading-relaxed border mb-4 relative overflow-hidden",
                isDescriptive ? "bg-amber-50/50 border-amber-100" : "bg-gray-50 border-gray-100"
              )}>
                  <div className={cn("absolute left-0 top-0 bottom-0 w-1", isDescriptive ? "bg-amber-300" : "bg-gray-300")}></div>
                  <p className="text-xs uppercase text-gray-400 font-bold mb-2 tracking-wider">Student Answer</p>
                  {displayAnswer ? (
                    <p className="text-gray-800 whitespace-pre-wrap font-medium">{displayAnswer}</p>
                  ) : (
                    <p className="text-red-400 italic text-sm flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Not Answered
                    </p>
                  )}
              </div>

              {/* Grading Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-gray-50">
                <div className="text-xs text-gray-400 font-medium">
                  {isDescriptive ? "Manual Grading" : "Auto-Graded"}
                </div>
                
                {isDescriptive ? (
                  <div className="flex items-center gap-3">
                    {isLoading && <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />}
                    <label className="text-xs font-bold text-gray-600 uppercase">Score:</label>
                    <input 
                      type="number" 
                      min="0"
                      max={q.marks}
                      className={cn(
                        "w-16 py-1.5 px-2 border rounded text-center font-bold text-gray-800 outline-none transition",
                        isLoading ? "bg-gray-100 text-gray-400 border-gray-200" : "bg-white border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      )}
                      // If response is undefined (skipped), default to 0. This is SAFE now because backend handles creation.
                      defaultValue={response?.marks_awarded || 0}
                      disabled={isLoading}
                      onBlur={(e) => {
                          const val = Math.min(parseInt(e.target.value) || 0, q.marks);
                          e.target.value = val.toString(); // Visual fix if user typed > max
                          // Only update if value changed to save API calls
                          if (val !== response?.marks_awarded) {
                             handleUpdateMark(q._id, val);
                          }
                      }}
                      onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                              e.currentTarget.blur();
                          }
                      }}
                    />
                  </div>
                ) : (
                  <div className={cn(
                    "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold",
                    (response?.marks_awarded || 0) > 0 ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                  )}>
                    {(response?.marks_awarded || 0) > 0 ? <CheckCircle className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>{response?.marks_awarded || 0} Marks</span>
                  </div>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Footer Action */}
      <div className="p-4 border-t mb-15 md:mb-0 bg-white sticky bottom-0 z-10 flex justify-end">
        <button 
          onClick={onClose}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-lg font-semibold shadow-lg shadow-indigo-200 transition-all active:scale-95 w-full sm:w-auto justify-center"
        >
          <Save className="w-4 h-4" />
          Finish Review
        </button>
      </div>
    </div>
  );
};

// ==========================================
// SUB-COMPONENT: Empty State
// ==========================================
const EmptyState = () => (
  <div className="h-full flex flex-col items-center justify-center text-center p-8 animate-fade-in">
    <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center mb-6">
      <User className="w-10 h-10 text-indigo-300" />
    </div>
    <h3 className="text-xl font-bold text-gray-800">Select a Student</h3>
    <p className="text-gray-500 max-w-sm mt-2">
      Click on a student from the list to view their answers and grade descriptive questions.
    </p>
  </div>
);