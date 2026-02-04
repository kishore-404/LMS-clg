import  { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Timer, 
  CheckCircle, 
  Maximize, 
  ShieldAlert, 
  Ban, 
  AlertTriangle, 
  Menu, 
  X, 
  ChevronRight, 
  ChevronLeft 
} from 'lucide-react';
import { startAssessment, submitAssessment } from '../../../api/StudentApi';
import { type AssessmentDetail, type Question } from '../../../types/assessment';

// --- HELPER: Fisher-Yates Shuffle Algorithm ---
// Ensures true randomization of questions for every student
const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export default function TakingAssessment() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // --- GLOBAL STATE ---
  const [assessment, setAssessment] = useState<AssessmentDetail | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]); // Shuffled questions
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // --- TEST STATE ---
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [responses, setResponses] = useState<Record<string, { answer_text?: string; selected_option?: string }>>({});
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false); // For mobile question palette

  // --- SECURITY STATE ---
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isTerminated, setIsTerminated] = useState<boolean>(false);
  
  // Warning System
  const [warningCount, setWarningCount] = useState<number>(0);
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false);
  const [warningMessage, setWarningMessage] = useState<string>("");
  const [violationReason, setViolationReason] = useState<string | null>(null);

  // Refs for event listeners to access latest state without dependencies
  const warningCountRef = useRef<number>(0);
  const hasTerminatedRef = useRef<boolean>(false);
  const assessmentRef = useRef<HTMLDivElement>(null);

  // --- 1. INITIALIZATION & SHUFFLING ---
  useEffect(() => {
    const initTest = async () => {
      try {
        if (!id) throw new Error("Invalid Assessment ID");
        const data = await startAssessment(id);
        
        // Randomize questions immediately upon load
       const randomizedQuestions = shuffleArray<Question>(data.questions);
        
        setAssessment(data);
        setQuestions(randomizedQuestions);
        setTimeLeft(data.duration_minutes * 60);
        setLoading(false);
      } catch (err: any) {
        console.error("Failed to load assessment:", err);
        setError("Failed to load assessment. It may have expired or you do not have permission.");
        setLoading(false);
      }
    };
    initTest();
  }, [id]);

  // --- 2. SUBMISSION LOGIC ---
  const handleSubmit = useCallback(async (isAutoSubmit = false, reason = "") => {
    if (!id || hasTerminatedRef.current) return;

    // Prevent double submission
    hasTerminatedRef.current = true;
    setIsTerminated(true);
    setIsSubmitting(true);

    if (reason) {
      setViolationReason(reason);
    }

    try {
      // Format responses for API
      const formattedResponses = Object.entries(responses).map(([questionId, answerData]) => ({
        question_id: questionId,
        student_answer: answerData.answer_text || "",
        selected_option: answerData.selected_option || ""
      }));

      const payload = {
        assessment_id: id,
        responses: formattedResponses,
        is_terminated: isAutoSubmit, // Backend flag for forced submission
        violation_reason: reason || null
      };

      await submitAssessment(payload);

      // Only navigate away if it was a clean submission. 
      // If violated, we stay on the "Caught" screen.
      if (!reason) {
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
        navigate('/student/assessments', { replace: true });
        // Optional: Trigger a success toast here via a global context
        alert("Assessment submitted successfully!"); 
      }
    } catch (error) {
      console.error("Submission failed:", error);
      alert("Submission failed. Please check your internet connection.");
      setIsSubmitting(false); // Allow retry only if network error on normal submit
      hasTerminatedRef.current = false; // Reset lock if strictly network error (optional based on policy)
    }
  }, [id, responses, navigate]);

  // --- 3. SECURITY & PROCTORING ENGINE ---
  
  // Centralized Violation Handler
  const handleViolation = useCallback((reason: string) => {
    if (hasTerminatedRef.current) return;

    const currentWarnings = warningCountRef.current;
    const maxWarnings = 3;

    if (currentWarnings < maxWarnings - 1) {
      // STRIKE 1 & 2: Warning
      warningCountRef.current += 1;
      setWarningCount(prev => prev + 1);
      setWarningMessage(reason);
      setShowWarningModal(true);
    } else {
      // STRIKE 3: TERMINATION
      warningCountRef.current += 1;
      setWarningCount(maxWarnings);
      handleSubmit(true, `Max Warnings Exceeded: ${reason}`);
    }
  }, [handleSubmit]);

  // Event Listeners
  useEffect(() => {
    if (!hasStarted || isTerminated) return;

    // 1. Window Blur (Alt+Tab, clicking outside)
    const handleBlur = () => handleViolation("Focus lost (Tab switch or clicked outside).");

    // 2. Visibility Change (Minimizing window)
    const handleVisibilityChange = () => {
      if (document.hidden) handleViolation("Browser tab minimized or switched.");
    };

    // 3. Fullscreen Exit
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !hasTerminatedRef.current) {
        handleViolation("Exited Fullscreen Mode.");
      }
    };

    // 4. Keyboard Shortcuts (Copy/Paste/Inspect)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Block F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U
      if (
        e.key === 'F12' || 
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J')) || 
        (e.ctrlKey && e.key === 'u')
      ) {
        e.preventDefault();
        // Silent block or warning? Let's warn.
        handleViolation("Restricted key combination detected.");
      }
      
      // Block Copy/Paste Shortcuts (Ctrl+C, Ctrl+V)
      if (e.ctrlKey && (e.key === 'c' || e.key === 'v' || e.key === 'x')) {
        e.preventDefault();
        // Silent block for UX, but strict exams might warn.
      }
    };

    // 5. Disable Context Menu (Right Click)
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [hasStarted, isTerminated, handleViolation]);

  // --- 4. TIMER LOGIC ---
  useEffect(() => {
    if (!hasStarted || isTerminated) return;
    
    const timerId = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerId);
          handleSubmit(false); // Time's up submission
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [hasStarted, isTerminated, handleSubmit]);

  // --- HELPERS ---
  
  const enterFullscreen = async () => {
    const elem = document.documentElement;
    try {
      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
      }
    } catch (err) {
      console.warn("Fullscreen request denied:", err);
    }
  };

  const startTest = async () => {
    await enterFullscreen();
    setHasStarted(true);
  };

  const handleOptionSelect = (qId: string, option: string) => {
    if (isTerminated) return;
    setResponses(prev => ({ ...prev, [qId]: { ...prev[qId], selected_option: option } }));
  };

  const handleTextAnswer = (qId: string, text: string) => {
    if (isTerminated) return;
    setResponses(prev => ({ ...prev, [qId]: { ...prev[qId], answer_text: text } }));
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ':' : ''}${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // --- RENDER STATES ---

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-[#002147]"></div>
    </div>
  );

  if (error || !assessment) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 text-center">
      <div className="max-w-md bg-white p-8 rounded-xl shadow-lg">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-800 mb-2">Error Loading Test</h2>
        <p className="text-gray-600 mb-6">{error || "Assessment data unavailable."}</p>
        <button onClick={() => navigate('/student/assessments')} className="px-6 py-2 bg-gray-800 text-white rounded-lg">Go Back</button>
      </div>
    </div>
  );

  // --- A. CAUGHT / TERMINATED SCREEN ---
  if (violationReason) {
    return (
      <div className="fixed inset-0 z-50 bg-red-50 flex flex-col items-center justify-center p-4 md:p-8 animate-in fade-in duration-300">
        <div className="bg-white rounded-2xl shadow-2xl border-t-8 border-red-600 w-full max-w-lg overflow-hidden">
          <div className="p-8 md:p-12 text-center">
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Ban className="w-10 h-10 text-red-600" />
            </div>
            
            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 mb-2">ASSESSMENT TERMINATED</h1>
            <p className="text-gray-500 font-medium mb-6">Malpractice Policy Violation Detected</p>
            
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8 text-left">
              <p className="text-xs text-red-500 font-bold uppercase tracking-wide mb-1">Reason for Termination:</p>
              <p className="text-red-900 font-mono text-sm md:text-base leading-relaxed">
                {violationReason}
              </p>
            </div>

            <p className="text-sm text-gray-600 mb-8">
              Your responses up to this point have been submitted and flagged for administrative review. You cannot resume this session.
            </p>

            <button 
              onClick={() => navigate('/student/assessments')}
              className="w-full py-4 bg-gray-900 text-white rounded-xl font-bold hover:bg-black transition-all transform active:scale-95 shadow-lg"
            >
              Return to Dashboard
            </button>
          </div>
          <div className="bg-gray-50 px-8 py-4 text-center text-xs text-gray-400 border-t border-gray-100">
            Session ID: {id} • IP Logged • Action Recorded
          </div>
        </div>
      </div>
    );
  }

  // --- B. START INSTRUCTIONS SCREEN ---
  if (!hasStarted) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white shadow-2xl rounded-2xl overflow-hidden">
          <div className="bg-[#002147] p-6 text-white text-center">
            <ShieldAlert className="w-12 h-12 mx-auto mb-3 opacity-90" />
            <h2 className="text-2xl font-bold">Secure Assessment Environment</h2>
            <p className="opacity-80 text-sm mt-1">System Check & Rules</p>
          </div>
          
          <div className="p-8">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Instructions:</h3>
            <ul className="space-y-3 mb-8 text-gray-600 text-sm md:text-base">
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                <span>The test duration is <strong>{assessment.duration_minutes} minutes</strong>.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                <span>Questions are randomized. Do not reload the page.</span>
              </li>
              <li className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                <span><strong>Strict Warning:</strong> You have 3 strikes. Switching tabs, minimizing the window, or exiting fullscreen will count as a strike.</span>
              </li>
              <li className="flex items-start gap-3">
                <Ban className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <span>Copy-pasting content or using keyboard shortcuts is prohibited.</span>
              </li>
            </ul>

            <button 
              onClick={startTest}
              className="w-full py-4 bg-[#002147] text-white rounded-xl font-bold text-lg hover:bg-[#003366] transition-all flex items-center justify-center gap-2 shadow-xl"
            >
              <Maximize className="w-5 h-5" /> Enter Fullscreen & Start
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const isLastQuestion = currentQuestionIndex === questions.length - 1;

  // --- C. MAIN TEST INTERFACE ---
  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden relative select-none" ref={assessmentRef}>
      
      {/* 1. WARNING MODAL */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 animate-bounce-short">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mb-4">
                <AlertTriangle className="w-8 h-8 text-orange-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Warning {warningCount}/3</h3>
              <p className="text-gray-600 mb-6 text-sm">{warningMessage}</p>
              <button 
                onClick={() => { setShowWarningModal(false); enterFullscreen(); }}
                className="w-full py-2 bg-orange-600 text-white rounded-lg font-semibold hover:bg-orange-700"
              >
                I Understand, Return to Test
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. HEADER */}
      <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-4 md:px-6 shadow-sm z-20 shrink-0">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="lg:hidden p-2 hover:bg-gray-100 rounded-md"
          >
            <Menu className="w-6 h-6 text-gray-700" />
          </button>
          <div>
            <h1 className="text-sm md:text-lg font-bold text-gray-800 truncate max-w-[150px] md:max-w-md">
              {assessment.title}
            </h1>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span className={`w-2 h-2 rounded-full ${warningCount === 0 ? 'bg-green-500' : warningCount === 1 ? 'bg-yellow-500' : 'bg-red-500'}`}></span>
              <span>Warnings: {warningCount}/3</span>
            </div>
          </div>
        </div>

        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono font-bold text-lg md:text-xl border ${timeLeft < 300 ? 'bg-red-50 text-red-600 border-red-200 animate-pulse' : 'bg-blue-50 text-[#002147] border-blue-100'}`}>
          <Timer className="w-5 h-5" />
          {formatTime(timeLeft)}
        </div>
      </header>

      {/* 3. MAIN CONTENT LAYOUT */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Left: Question Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 relative">
          <div className="max-w-4xl mx-auto pb-20"> {/* pb-20 for space for bottom bar on mobile */}
            
            {/* Question Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 md:p-8 mb-6">
              <div className="flex justify-between items-start mb-6 border-b border-gray-100 pb-4">
                <span className="text-sm font-bold text-gray-400 uppercase tracking-wider">
                  Question {currentQuestionIndex + 1} of {questions.length}
                </span>
                <span className="bg-blue-100 text-blue-800 text-xs font-bold px-3 py-1 rounded-full">
                  {currentQuestion.marks} Marks
                </span>
              </div>

              {/* ANTI-COPY PROTECTED TEXT */}
              <div 
                className="prose max-w-none mb-8 select-none pointer-events-none" 
                style={{ userSelect: 'none', WebkitUserSelect: 'none', MozUserSelect: 'none' }}
                onCopy={(e) => e.preventDefault()}
              >
                <h3 className="text-lg md:text-xl lg:text-2xl font-medium text-gray-800 leading-relaxed">
                  {currentQuestion.question_text}
                </h3>
              </div>

              {/* Options / Input */}
              {currentQuestion.question_type === 'MCQ' && currentQuestion.options ? (
                <div className="space-y-3">
                  {currentQuestion.options.map((option, idx) => {
                    const isSelected = responses[currentQuestion._id]?.selected_option === option;
                    return (
                      <div 
                        key={idx}
                        onClick={() => handleOptionSelect(currentQuestion._id, option)}
                        className={`group p-4 border-2 rounded-xl cursor-pointer transition-all flex items-center gap-4
                          ${isSelected 
                            ? 'border-[#002147] bg-blue-50/50 shadow-md' 
                            : 'border-gray-100 hover:border-blue-200 hover:bg-gray-50'}
                        `}
                      >
                        <div className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors
                          ${isSelected ? 'border-[#002147] bg-white' : 'border-gray-300 group-hover:border-blue-400'}
                        `}>
                          {isSelected && <div className="w-3 h-3 bg-[#002147] rounded-full" />}
                        </div>
                        <span className="text-gray-700 font-medium text-sm md:text-base select-none">{option}</span>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <textarea
                  className="w-full h-48 p-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#002147] focus:border-transparent outline-none resize-none bg-gray-50 focus:bg-white transition-all"
                  placeholder="Type your detailed answer here..."
                  value={responses[currentQuestion._id]?.answer_text || ''}
                  onChange={(e) => handleTextAnswer(currentQuestion._id, e.target.value)}
                  onPaste={(e) => e.preventDefault()}
                  spellCheck={false}
                />
              )}
            </div>

            {/* Navigation Buttons (Desktop & Mobile Inline) */}
            <div className="flex items-center justify-between gap-4">
              <button
                onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
                disabled={currentQuestionIndex === 0 || isSubmitting}
                className="px-6 py-3 rounded-lg font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

              {isLastQuestion ? (
                <button
                  onClick={() => handleSubmit(false)}
                  disabled={isSubmitting}
                  className="px-8 py-3 rounded-lg font-bold bg-green-600 text-white hover:bg-green-700 shadow-lg shadow-green-200 disabled:opacity-50 flex items-center gap-2 transform active:scale-95 transition-all"
                >
                  {isSubmitting ? 'Submitting...' : <><CheckCircle className="w-5 h-5" /> Submit Assessment</>}
                </button>
              ) : (
                <button
                  onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
                  disabled={isSubmitting}
                  className="px-8 py-3 rounded-lg font-bold bg-[#002147] text-white hover:bg-[#003366] shadow-lg shadow-blue-900/20 disabled:opacity-50 flex items-center gap-2 transform active:scale-95 transition-all"
                >
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </main>

      

        {/* Mobile Sidebar Overlay */}
        {isSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)} />
            <div className="bg-white w-64 h-full relative z-10 shadow-2xl flex flex-col animate-in slide-in-from-left duration-200">
              <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                <span className="font-bold text-gray-800">Questions</span>
                <button onClick={() => setIsSidebarOpen(false)} className="p-1 hover:bg-gray-200 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 grid grid-cols-4 gap-3 overflow-y-auto">
                {questions.map((_, idx) => {
                   const qId = questions[idx]._id;
                   const isAnswered = responses[qId]?.selected_option || responses[qId]?.answer_text;
                   return (
                    <button
                      key={idx}
                      onClick={() => { setCurrentQuestionIndex(idx); setIsSidebarOpen(false); }}
                      className={`aspect-square rounded flex items-center justify-center text-sm font-bold
                        ${currentQuestionIndex === idx ? 'bg-[#002147] text-white' : 
                          isAnswered ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}
                      `}
                    >
                      {idx + 1}
                    </button>
                   );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}