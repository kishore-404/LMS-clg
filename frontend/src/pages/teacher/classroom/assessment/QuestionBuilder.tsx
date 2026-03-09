import { useState, useEffect } from 'react';
import { 
  Plus, Trash2, Save, AlertCircle, 
  AlignLeft, CheckSquare, Type, Clock, FileText, X, Settings, CalendarClock
} from 'lucide-react';
import { createAssessment, updateAssessment } from '../../../../api/TeacherApi';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utility ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Interfaces ---
interface Question {
  _id?: string;
  question_text: string;
  question_type: 'MCQ' | 'DESCRIPTIVE' | 'FILL_IN_BLANKS';
  marks: number;
  options: string[];
  correct_answer: string;
}

interface QuestionBuilderProps {
  initialData: any | null; // Null = Create Mode, Object = Edit Mode
  courseId: string;
  onSaveSuccess: () => void;
}

export default function QuestionBuilder({ initialData, courseId, onSaveSuccess }: QuestionBuilderProps) {
  // --- State ---
  const [loading, setLoading] = useState(false);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number | null>(0); 
  
  // Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState<number | ''>(30);
  const [dueDate, setDueDate] = useState<string>('');
  const [questions, setQuestions] = useState<Question[]>([
    { question_text: '', question_type: 'MCQ', marks: 1, options: ['', ''], correct_answer: '' }
  ]);

  // Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});

  // --- Initialize Data (Edit Mode) ---
  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '');
      setDescription(initialData.description || '');
      setDuration(initialData.duration_minutes || '');
      
      if (initialData.dueDate) {
        // Convert ISO string to format required by datetime-local input (YYYY-MM-DDTHH:mm)
        const date = new Date(initialData.dueDate);
        date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
        setDueDate(date.toISOString().slice(0, 16));
      }
      
      if (initialData.questions && initialData.questions.length > 0) {
        const formattedQuestions = initialData.questions.map((q: any) => ({
          ...q,
          options: q.options && q.options.length > 0 ? q.options : ['', '']
        }));
        setQuestions(formattedQuestions);
      }
    }
  }, [initialData]);

  // --- Handlers ---
  const addQuestion = () => {
    const newQ: Question = { question_text: '', question_type: 'MCQ', marks: 1, options: ['', ''], correct_answer: '' };
    setQuestions([...questions, newQ]);
    setActiveQuestionIndex(questions.length);
  };

  const removeQuestion = (index: number) => {
    if (questions.length === 1) return alert("You must have at least one question.");
    setQuestions(questions.filter((_, i) => i !== index));
    if (activeQuestionIndex === index) setActiveQuestionIndex(Math.max(0, index - 1));
  };

  const updateQuestion = (index: number, field: keyof Question, value: any) => {
    const updated = [...questions];
    updated[index] = { ...updated[index], [field]: value };
    
    // Clear errors when user types
    if (errors[`q_${index}`]) {
      const newErrors = { ...errors };
      delete newErrors[`q_${index}`];
      setErrors(newErrors);
    }
    
    if (field === 'question_type') {
      if (value === 'MCQ') {
        updated[index].options = ['', ''];
        updated[index].correct_answer = '';
      } else {
        updated[index].options = [];
        updated[index].correct_answer = '';
      }
    }
    setQuestions(updated);
  };

  // MCQ Handlers
  const handleOptionChange = (qIndex: number, optIndex: number, val: string) => {
    const updated = [...questions];
    updated[qIndex].options[optIndex] = val;
    setQuestions(updated);
  };

  const addOption = (qIndex: number) => {
    const updated = [...questions];
    updated[qIndex].options.push('');
    setQuestions(updated);
  };

  const removeOption = (qIndex: number, optIndex: number) => {
    const updated = [...questions];
    // If we remove the correct answer, reset it
    if (updated[qIndex].correct_answer === updated[qIndex].options[optIndex]) {
      updated[qIndex].correct_answer = '';
    }
    updated[qIndex].options.splice(optIndex, 1);
    setQuestions(updated);
  };

  // --- Validation Logic ---
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // 1. Meta Data Validation
    if (!title.trim()) newErrors.title = "Assessment title is required.";
    if (duration === '' || Number(duration) <= 0) newErrors.duration = "Valid duration is required.";
    
    if (!dueDate) {
      newErrors.dueDate = "Due date and time are required.";
    } else {
      const selectedDate = new Date(dueDate);
      const currentDate = new Date();
      if (selectedDate <= currentDate) {
        newErrors.dueDate = "Due date must be set in the future.";
      }
    }

    // 2. Questions Validation
    questions.forEach((q, idx) => {
      let qError = '';
      
      if (!q.question_text.trim()) {
        qError = "Question text cannot be empty.";
      } else if (q.marks <= 0) {
        qError = "Marks must be greater than 0.";
      } else if (q.question_type === 'MCQ') {
        if (q.options.length < 2) {
          qError = "MCQ must have at least 2 options.";
        } else if (q.options.some(opt => !opt.trim())) {
          qError = "All MCQ options must contain text.";
        } else if (!q.correct_answer) {
          qError = "A correct answer must be selected for this MCQ.";
        }
      } else if (q.question_type === 'FILL_IN_BLANKS' && !q.correct_answer.trim()) {
        qError = "Please provide the correct answer key for auto-grading.";
      }

      if (qError) {
        newErrors[`q_${idx}`] = qError;
      }
    });

    setErrors(newErrors);

    // If there are question errors, auto-expand the first invalid question
    const firstInvalidQIndex = questions.findIndex((_, idx) => newErrors[`q_${idx}`]);
    if (firstInvalidQIndex !== -1) {
      setActiveQuestionIndex(firstInvalidQIndex);
    }

    return Object.keys(newErrors).length === 0;
  };

  // --- Save Handler ---
  const handleSave = async () => {
    if (!validateForm()) {
       // Optional: smoothly scroll to top if meta errors exist
       if (errors.title || errors.duration || errors.dueDate) {
         window.scrollTo({ top: 0, behavior: 'smooth' });
       }
       return; 
    }

    setLoading(true);
    
    // Ensure Date object format for backend
    const dateObj = new Date(dueDate);
    
    const payload = {
      title: title.trim(), 
      description: description.trim(), 
      duration_minutes: Number(duration), 
      dueDate: dateObj.toISOString(),
      questions, 
      course_id: courseId
    };

    try {
      if (initialData?._id) {
        await updateAssessment(initialData._id, payload);
      } else {
        await createAssessment(payload);
      }
      onSaveSuccess();
    } catch (error) {
      alert("Failed to save assessment. Please try again.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // --- Render Helpers ---
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'MCQ': return <CheckSquare className="w-4 h-4 text-indigo-500" />;
      case 'DESCRIPTIVE': return <AlignLeft className="w-4 h-4 text-amber-500" />;
      case 'FILL_IN_BLANKS': return <Type className="w-4 h-4 text-purple-500" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-20 sm:pb-10 animate-fade-in space-y-6 font-sans">
      
      {/* 1. Meta Data Card */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }} 
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-6 rounded-xl border shadow-sm"
      >
        <div className="flex items-center gap-2 mb-6 text-gray-800 font-bold text-lg border-b pb-4">
          <Settings className="w-5 h-5 text-indigo-600" />
          <h3>Assessment Configuration</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Title <span className="text-red-500">*</span>
            </label>
            <input 
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors({...errors, title: ''});
              }}
              placeholder="e.g. Mid-Semester Exam"
              className={cn(
                "w-full p-3 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition font-medium text-gray-800",
                errors.title ? "border-red-400 focus:border-red-500 focus:ring-red-200" : "focus:border-indigo-500"
              )}
            />
            {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Duration (Mins) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Clock className={cn("absolute left-3 top-3 w-5 h-5", errors.duration ? "text-red-400" : "text-gray-400")} />
              <input 
                type="number"
                min="1"
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value === '' ? '' : parseInt(e.target.value));
                  if (errors.duration) setErrors({...errors, duration: ''});
                }}
                className={cn(
                  "w-full pl-10 p-3 bg-gray-50 border rounded-lg focus:ring-2 outline-none transition font-bold text-gray-700",
                  errors.duration ? "border-red-400 focus:ring-red-200 focus:border-red-500" : "focus:ring-indigo-500 focus:border-indigo-500"
                )}
              />
            </div>
            {errors.duration && <p className="text-red-500 text-xs mt-1">{errors.duration}</p>}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Due Date & Time <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <CalendarClock className={cn("absolute left-3 top-3 w-5 h-5", errors.dueDate ? "text-red-400" : "text-gray-400")} />
              <input 
                type="datetime-local"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (errors.dueDate) setErrors({...errors, dueDate: ''});
                }}
                className={cn(
                  "w-full pl-10 p-3 bg-gray-50 border rounded-lg focus:ring-2 outline-none transition font-medium text-gray-700 text-sm",
                  errors.dueDate ? "border-red-400 focus:ring-red-200 focus:border-red-500" : "focus:ring-indigo-500 focus:border-indigo-500"
                )}
              />
            </div>
            {errors.dueDate && <p className="text-red-500 text-xs mt-1">{errors.dueDate}</p>}
          </div>

          <div className="md:col-span-3 space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Description (Optional)</label>
            <textarea 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Instructions for students..."
              rows={2}
              className="w-full p-3 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition text-sm text-gray-700 resize-none"
            />
          </div>
        </div>
      </motion.div>

      {/* 2. Questions List Header */}
      <div className="flex justify-between items-end px-1">
        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          Questions ({questions.length})
        </h3>
        <div className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
           Total Marks: <span className="text-indigo-600 font-bold">{questions.reduce((acc, q) => acc + (q.marks || 0), 0)}</span>
        </div>
      </div>

      {/* 3. Questions Container */}
      <AnimatePresence>
        {questions.map((q, idx) => (
          <motion.div 
            key={idx}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, height: 0 }}
            className={cn(
              "bg-white rounded-xl border shadow-sm overflow-hidden transition-all group",
              activeQuestionIndex === idx ? "ring-2 ring-indigo-500 border-transparent shadow-md" : "hover:border-indigo-200",
              errors[`q_${idx}`] && activeQuestionIndex !== idx ? "border-red-400 bg-red-50/20" : ""
            )}
            onClick={() => setActiveQuestionIndex(idx)}
          >
            {/* Question Header Bar */}
            <div className={cn(
              "px-4 py-3 border-b flex justify-between items-center gap-4",
              errors[`q_${idx}`] ? "bg-red-50/50" : "bg-gray-50/80"
            )}>
              <div className="flex items-center gap-3">
                <span className={cn(
                  "w-6 h-6 rounded text-xs font-bold flex items-center justify-center shrink-0",
                  errors[`q_${idx}`] ? "bg-red-100 text-red-700" : "bg-indigo-100 text-indigo-700"
                )}>
                  {idx + 1}
                </span>
                <div className="flex items-center gap-2">
                  {getTypeIcon(q.question_type)}
                  <select 
                    value={q.question_type}
                    onChange={(e) => updateQuestion(idx, 'question_type', e.target.value)}
                    className="bg-transparent text-sm font-bold text-gray-700 cursor-pointer outline-none hover:text-indigo-600 focus:text-indigo-600 transition-colors"
                  >
                    <option value="MCQ">Multiple Choice</option>
                    <option value="DESCRIPTIVE">Descriptive</option>
                    <option value="FILL_IN_BLANKS">Fill in Blanks</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 bg-white px-2 py-1 rounded border shadow-sm">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Marks</label>
                  <input 
                    type="number" 
                    min="1"
                    value={q.marks}
                    onChange={(e) => updateQuestion(idx, 'marks', parseInt(e.target.value) || 0)}
                    className="w-8 text-center font-bold text-sm outline-none text-gray-700"
                  />
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); removeQuestion(idx); }}
                  className="text-gray-400 hover:text-red-500 transition-colors p-1.5 rounded-full hover:bg-red-50"
                  title="Remove Question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Error banner inside question */}
            {errors[`q_${idx}`] && activeQuestionIndex === idx && (
               <div className="bg-red-50 px-6 py-2 border-b border-red-100 flex items-center gap-2 text-red-600 text-xs font-bold">
                 <AlertCircle className="w-4 h-4" />
                 {errors[`q_${idx}`]}
               </div>
            )}

            {/* Question Body */}
            <div className="p-4 sm:p-6 space-y-4">
              <textarea 
                value={q.question_text}
                onChange={(e) => updateQuestion(idx, 'question_text', e.target.value)}
                placeholder="Enter your question here..."
                className="w-full text-lg font-medium placeholder-gray-300 outline-none resize-none bg-transparent text-gray-800"
                rows={2}
              />

              {/* MCQ Options Area */}
              {q.question_type === 'MCQ' && (
                <div className="space-y-3 pl-2 sm:pl-4 border-l-2 border-indigo-100">
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-3 group/opt">
                      <button
                        onClick={() => updateQuestion(idx, 'correct_answer', opt)}
                        className={cn(
                          "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors shrink-0",
                          q.correct_answer === opt && opt !== '' 
                            ? "border-indigo-500 bg-indigo-50" 
                            : "border-gray-300 hover:border-indigo-300"
                        )}
                        title="Mark as Correct Answer"
                      >
                        {q.correct_answer === opt && opt !== '' && <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />}
                      </button>
                      
                      <input 
                        value={opt}
                        onChange={(e) => handleOptionChange(idx, optIdx, e.target.value)}
                        placeholder={`Option ${optIdx + 1}`}
                        className={cn(
                          "flex-1 bg-gray-50 border-b border-transparent focus:border-indigo-500 px-3 py-2 rounded text-sm outline-none focus:bg-white transition",
                          !opt.trim() && errors[`q_${idx}`] ? "border-red-300 bg-red-50" : ""
                        )}
                      />
                      
                      <button 
                        onClick={() => removeOption(idx, optIdx)}
                        className="opacity-0 group-hover/opt:opacity-100 text-gray-400 hover:text-red-400 transition-opacity"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button 
                    onClick={() => addOption(idx)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 mt-2 ml-8 transition-colors"
                  >
                    <Plus className="w-3 h-3" /> Add Option
                  </button>
                </div>
              )}

              {/* Blanks/Descriptive Hint */}
              {q.question_type !== 'MCQ' && (
                <div className="bg-gray-50 p-3 rounded-lg text-xs text-gray-500 flex items-center gap-2 border border-gray-100">
                  <AlertCircle className="w-4 h-4 text-gray-400" />
                  {q.question_type === 'DESCRIPTIVE' 
                    ? "Students will answer in a text paragraph. Requires manual grading." 
                    : "For auto-grading, ensure the correct answer matches exactly (case-insensitive)."
                  }
                </div>
              )}

              {/* Correct Answer Field for Non-MCQ */}
              {q.question_type !== 'MCQ' && q.question_type !== 'DESCRIPTIVE' && (
                <div className="mt-4">
                  <label className="text-xs font-bold text-emerald-600 uppercase mb-1 block">Correct Answer Key <span className="text-red-500">*</span></label>
                  <input 
                    value={q.correct_answer}
                    onChange={(e) => updateQuestion(idx, 'correct_answer', e.target.value)}
                    placeholder="Enter the exact answer key..."
                    className={cn(
                      "w-full p-3 border-2 rounded-lg outline-none font-medium text-gray-800",
                      errors[`q_${idx}`] && !q.correct_answer.trim() 
                        ? "border-red-400 bg-red-50 focus:border-red-500" 
                        : "border-emerald-100 focus:border-emerald-500 bg-emerald-50/30"
                    )}
                  />
                </div>
              )}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
      

      {/* Add Question Button */}
      <motion.button 
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        onClick={addQuestion}
        className="w-full py-4 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 font-bold hover:border-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 transition-all flex items-center justify-center gap-2"
      >
        <Plus className="w-5 h-5" /> Add New Question
      </motion.button>

      {/* Footer / Save Action */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t z-40 flex justify-end items-center gap-4 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] sm:static sm:border-0 sm:shadow-none sm:bg-transparent sm:p-0">
         <div className="text-sm text-gray-500 hidden sm:block mr-auto flex-1">
           {Object.keys(errors).length > 0 ? (
             <span className="text-red-500 font-medium flex items-center gap-1">
               <AlertCircle className="w-4 h-4" /> Please fix the highlighted errors before saving.
             </span>
           ) : (
             "Review your details before saving."
           )}
         </div>
         <button 
           onClick={handleSave}
           disabled={loading}
           className="w-full sm:w-auto px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 active:scale-95 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
         >
           {loading ? 'Saving...' : <><Save className="w-5 h-5" /> Save Assessment</>}
         </button>
      </div>

    </div>
  );
}