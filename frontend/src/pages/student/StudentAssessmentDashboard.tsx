import  { useState, useEffect } from 'react';
import { Clock, FileText, AlertTriangle, CheckCircle, ChevronRight, Play } from 'lucide-react';
import { fetchStudentAssessments, startAssessment, submitAssessment } from '../../api/StudentApi';

// --- TYPES ---
interface AssessmentSummary {
  _id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_marks: number;
  questions: any[]; 
}

interface Question {
  _id: string;
  question_text: string;
  question_type: 'MCQ' | 'FILL_IN_BLANKS' | 'DESCRIPTIVE';
  options?: string[];
  marks: number;
}

interface FullAssessment extends AssessmentSummary {
  questions: Question[];
}

// ✅ Made courseId optional to prevent the TS error and handle it internally
export default function StudentAssessmentDashboard({ courseId: propCourseId }: { courseId?: string }) {
  const [view, setView] = useState<'LIST' | 'INSTRUCTIONS' | 'TEST' | 'RESULT'>('LIST');
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [activeTest, setActiveTest] = useState<FullAssessment | null>(null);
  const [loading, setLoading] = useState(false);
  
  // ✅ Initialize with propCourseId if available
  const [internalCourseId, setInternalCourseId] = useState<string | null>(propCourseId || null);
  
 
  const [timeLeft, setTimeLeft] = useState(0);
  const [result, setResult] = useState<any>(null);

  // --- 1. FIXED COURSE ID EXTRACTION ---
useEffect(() => {
  if (!internalCourseId) {
    // 1. Try to find the user data
    const rawData = localStorage.getItem('userInfo') || localStorage.getItem('user');
    
    if (rawData) {
      try {
        const parsed = JSON.parse(rawData);
        // 2. Based on your previous network log, the ID is in 'profile.course'
        const courseId = parsed.profile?.course || parsed.course;

        if (courseId) {
          setInternalCourseId(courseId);
        } else {
          console.error("Course ID not found in stored object:", parsed);
        }
      } catch (e) {
        console.error("JSON Parse Error:", e);
      }
    } else {
      // This is why no API call happens. If this executes, internalCourseId stays null.
      console.error("CRITICAL: User is logged out or localStorage is empty.");
    }
  }
}, [internalCourseId]);
  // --- 2. LOAD LIST ---
  useEffect(() => {
    if (internalCourseId) {
      loadList();
    }
  }, [internalCourseId]);

  const loadList = async () => {
    setLoading(true);
    try {
      
      const data = await fetchStudentAssessments();
      setAssessments(data);
    } catch (e) { 
      console.error("API Error fetching assessments:", e); 
    } finally { 
      setLoading(false); 
    }
  };
  // --- 3. TEST LOGIC ---
  const handleSelectTest = async (id: string) => {
    try {
      setLoading(true);
      const data = await startAssessment(id);
      setActiveTest(data);
      setView('INSTRUCTIONS');
    } catch (e) { alert("Failed to start test"); } finally { setLoading(false); }
  };

  const handleBeginTest = () => {
    if (!activeTest) return;
    
    const elem = document.documentElement;
   elem.requestFullscreen().catch(() => {
  console.log("Full screen denied");
});


    setTimeLeft(activeTest.duration_minutes * 60);
    setView('TEST');
  };

  if (!internalCourseId && !loading) {
    return <div className="p-6 text-center text-gray-500">Retrieving student enrollment data...</div>;
  }

  return (
    <div className="p-6">
      {view === 'LIST' && (
        <div className="max-w-5xl mx-auto space-y-6">
          <h1 className="text-2xl font-bold text-gray-800">Available Assessments</h1>
          {loading ? <p>Loading...</p> : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {assessments.map(test => (
                <div key={test._id} className="bg-white p-6 rounded-xl border hover:shadow-lg transition-all flex flex-col justify-between h-full">
                  <div>
                    <div className="flex items-start justify-between mb-4">
                      <div className="p-3 bg-blue-50 text-blue-600 rounded-lg"><FileText size={24} /></div>
                      <span className="text-xs font-bold bg-gray-100 px-2 py-1 rounded">{test.total_marks} Marks</span>
                    </div>
                    <h3 className="font-bold text-lg text-gray-800 mb-2 line-clamp-2">{test.title}</h3>
                    <p className="text-gray-500 text-sm mb-4 line-clamp-2">{test.description || "No description provided."}</p>
                  </div>
                  
                  <div className="mt-4 pt-4 border-t flex items-center justify-between">
                     <span className="flex items-center gap-1 text-sm text-gray-500"><Clock size={16} /> {test.duration_minutes} min</span>
                     <button 
                       onClick={() => handleSelectTest(test._id)}
                       className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-bold transition"
                     >
                       Take Test <ChevronRight size={16} />
                     </button>
                  </div>
                </div>
              ))}
              {assessments.length === 0 && <p className="text-gray-500 col-span-3 text-center py-10">No assessments available.</p>}
            </div>
          )}
        </div>
      )}

      {view === 'INSTRUCTIONS' && activeTest && (
        <div className="max-w-2xl mx-auto bg-white p-8 rounded-xl shadow-lg border text-center space-y-6 mt-10">
           <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto">
              <Play size={40} className="ml-2" />
           </div>
           <div>
             <h2 className="text-3xl font-bold text-gray-800">{activeTest.title}</h2>
             <p className="text-gray-500 mt-2">Duration: {activeTest.duration_minutes} Minutes • Total Marks: {activeTest.total_marks}</p>
           </div>
           
           <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg text-left text-sm text-yellow-800 space-y-2">
              <p className="font-bold flex items-center gap-2"><AlertTriangle size={16}/> Important Rules:</p>
              <ul className="list-disc pl-5 space-y-1">
                 <li>This test is monitored.</li>
                 <li><b>Do not switch tabs</b> or minimize the window.</li>
                 <li>If you leave the test screen, it will be <b>automatically submitted</b>.</li>
                 <li>Ensure you have a stable internet connection.</li>
              </ul>
           </div>

           <button 
             onClick={handleBeginTest}
             className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-lg shadow-lg transition transform active:scale-95"
           >
             I Understand, Start Test
           </button>
           <button onClick={() => setView('LIST')} className="text-gray-400 hover:text-gray-600 text-sm">Cancel</button>
        </div>
      )}

      {view === 'TEST' && activeTest && (
        <TestRunner 
          assessment={activeTest} 
          initialTime={timeLeft}
          onFinish={(data) => {
            setResult(data);
            setView('RESULT');
           
          }} 
        />
      )}

      {view === 'RESULT' && result && (
        <div className="max-w-md mx-auto bg-white p-8 rounded-xl shadow-lg border text-center space-y-6 mt-10 animate-fade-in">
           <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto ${result.status === 'TERMINATED' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
              {result.status === 'TERMINATED' ? <AlertTriangle size={40} /> : <CheckCircle size={40} />}
           </div>
           
           <div>
             <h2 className="text-2xl font-bold text-gray-800">
                {result.status === 'TERMINATED' ? 'Test Terminated' : 'Test Submitted!'}
             </h2>
             {result.status === 'TERMINATED' && (
               <p className="text-red-500 text-sm mt-2">You switched tabs during the test.</p>
             )}
           </div>

           <div className="bg-gray-50 p-6 rounded-xl border">
              <p className="text-gray-500 text-sm uppercase font-bold">Your Score</p>
              <p className="text-4xl font-extrabold text-blue-600 mt-2">{result.total_score} <span className="text-lg text-gray-400">/ {result.max_marks}</span></p>
           </div>

           <button 
             onClick={() => { setView('LIST'); setActiveTest(null); }}
             className="w-full py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition"
           >
             Back to Dashboard
           </button>
        </div>
      )}
    </div>
  );
}

// --- TEST RUNNER ---
const TestRunner = ({ assessment, initialTime, onFinish }: { assessment: FullAssessment, initialTime: number, onFinish: (data:any) => void }) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timer, setTimer] = useState(initialTime);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (timer <= 0) { handleSubmit(false); return; }
    const interval = setInterval(() => setTimer(t => t - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleSubmit(true); 
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const handleSubmit = async (terminated: boolean = false) => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    const formattedResponses = Object.entries(answers).map(([qId, ans]) => ({
       question_id: qId,
       student_answer: ans
    }));

    try {
      const res = await submitAssessment({
        assessment_id: assessment._id,
        responses: formattedResponses,
        is_terminated: terminated
      });
      onFinish(res.result);
    } catch (e) {
      alert("Submission failed. Check internet.");
      setIsSubmitting(false);
    }
  };

  const updateAnswer = (qId: string, val: string) => {
    setAnswers(prev => ({ ...prev, [qId]: val }));
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col h-screen overflow-hidden">
       <div className="bg-white border-b px-6 py-4 flex justify-between items-center shadow-sm z-10">
          <h2 className="font-bold text-gray-800 text-lg">{assessment.title}</h2>
          <div className={`flex items-center gap-2 font-mono text-xl font-bold px-4 py-2 rounded-lg ${timer < 60 ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-gray-100 text-gray-700'}`}>
             <Clock size={20} /> {formatTime(timer)}
          </div>
       </div>

       <div className="flex-1 overflow-y-auto p-4 md:p-8 max-w-4xl mx-auto w-full pb-24">
          <div className="space-y-6">
             {assessment.questions.map((q, idx) => (
                <div key={q._id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                   <div className="flex justify-between items-start mb-4">
                      <h3 className="text-lg font-medium text-gray-800"><span className="font-bold text-gray-400 mr-2">{idx + 1}.</span> {q.question_text}</h3>
                      <span className="text-xs font-bold bg-gray-100 text-gray-500 px-2 py-1 rounded">{q.marks} Pts</span>
                   </div>

                   {q.question_type === 'MCQ' && (
                      <div className="space-y-3">
                         {q.options?.map((opt, oIdx) => (
                            <label key={oIdx} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition ${answers[q._id] === opt ? 'bg-blue-50 border-blue-500' : 'hover:bg-gray-50 border-gray-200'}`}>
                               <input 
                                 type="radio" 
                                 name={q._id} 
                                 className="w-4 h-4 accent-blue-600"
                                 checked={answers[q._id] === opt}
                                 onChange={() => updateAnswer(q._id, opt)}
                               />
                               <span className="text-gray-700">{opt}</span>
                            </label>
                         ))}
                      </div>
                   )}

                   {(q.question_type === 'FILL_IN_BLANKS' || q.question_type === 'DESCRIPTIVE') && (
                      <textarea 
                        className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none bg-gray-50 focus:bg-white transition"
                        rows={q.question_type === 'DESCRIPTIVE' ? 4 : 1}
                        placeholder="Type your answer here..."
                        value={answers[q._id] || ''}
                        onChange={(e) => updateAnswer(q._id, e.target.value)}
                      />
                   )}
                </div>
             ))}
          </div>
       </div>

       <div className="bg-white border-t p-4 flex justify-end items-center sticky bottom-0 z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
           <button 
             onClick={() => { if(window.confirm("Are you sure you want to submit?")) handleSubmit(false); }}
             disabled={isSubmitting}
             className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-xl shadow-lg transition transform active:scale-95 disabled:opacity-50"
           >
             {isSubmitting ? 'Submitting...' : 'Submit Test'}
           </button>
       </div>
    </div>
  );
};