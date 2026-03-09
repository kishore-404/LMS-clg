import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  getStudentAssignments, 
  submitAssignment, 
  unsubmitAssignment, 
  uploadFile,
  type Assignment, 
  type AssignmentAttachment 
} from '../../../api/StudentApi';
import { 
  FileText, Upload, CheckCircle, X, File as FileIcon, 
  RefreshCw, Download, Calendar, Award, ArrowLeft, 
  ChevronRight, MessageSquare, AlertTriangle, Users,  AlertCircle 
} from 'lucide-react';
import { format, parseISO, isValid, isPast } from 'date-fns';

/* ==================================================================================
 * TYPES
 * ================================================================================== */

interface GroupMember {
  _id: string;
  name: string;
  profile_image?: string;
  user_id: string;
}

interface GroupData {
  _id: string;
  group_name: string;
  members: GroupMember[];
}

interface ExtendedAssignment extends Assignment {
  submission_status: 'PENDING' | 'SUBMITTED' | 'LATE' | 'GRADED' | 'RESUBMITTED';
  is_late: boolean;
  grade: number | null;
  feedback?: string;
  submitted_at?: string;
  group_data?: GroupData | null;
  submission_data?: {
    _id: string;
    attachments: AssignmentAttachment[];
    description: string;
    submitted_at: string;
  };
}

/* ==================================================================================
 * HELPER FUNCTIONS
 * ================================================================================== */

const handleDownload = (fileUrl: string, fileName: string) => {
  // 1. If it's a local preview (Blob), open it directly
  if (fileUrl.startsWith('blob:')) {
    window.open(fileUrl, '_blank');
    return;
  }

  // 2. Direct Download Strategy
  // We create a hidden link and click it. This lets the browser handle 
  // the download negotiation without triggering CORS errors in JS.
  try {
    const link = document.createElement('a');
    link.href = fileUrl;
    
    // Suggest a filename (browsers may ignore this for cross-origin, but it helps)
    link.setAttribute('download', fileName || 'download');
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer');
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error("Download trigger failed", error);
    // Fallback
    window.open(fileUrl, '_blank');
  }
};

/* ==================================================================================
 * HELPER COMPONENTS
 * ================================================================================== */

// 1. Status Badge
const StatusBadge = ({ status, isLate, isMissing }: { status: string, isLate: boolean, isMissing: boolean }) => {
  if (status === 'GRADED') return <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold border border-green-200 uppercase tracking-wide">Graded</span>;
  if (status === 'SUBMITTED' || status === 'RESUBMITTED') return <span className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wide flex items-center gap-1 ${isLate ? 'bg-yellow-100 text-yellow-700 border-yellow-200' : 'bg-blue-50 text-blue-600 border-blue-200'}`}>{isLate ? 'Done Late' : 'Handed In'}</span>;
  if (isMissing || isLate) return <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold border border-red-200 uppercase tracking-wide">Missed</span>;
  return <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-bold border border-gray-200 uppercase tracking-wide">Assigned</span>;
};

// 2. File Item
const FileItem = ({ 
  file, 
  onDelete, 
  readOnly = false 
}: { 
  file: AssignmentAttachment, 
  onDelete?: () => void, 
  readOnly?: boolean 
}) => {
  // --- FIX: Safely access file_url with fallback string ---
  const url = file.file_url || ''; 
  const isBrokenBlob = url.startsWith('blob:');

  return (
    <div className={`group flex items-center justify-between p-3 border rounded-lg transition-colors bg-white shadow-sm ${isBrokenBlob ? 'border-red-200 bg-red-50' : 'border-gray-200 hover:bg-gray-50'}`}>
      <div 
        className="flex items-center gap-3 overflow-hidden cursor-pointer" 
        // Only trigger download if we have a valid URL
        onClick={() => url && !isBrokenBlob && handleDownload(url, file.file_name)}
      >
        <div className={`p-2 rounded-md shrink-0 ${isBrokenBlob ? 'text-red-500' : (readOnly ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600')}`}>
          {isBrokenBlob ? <AlertTriangle size={20} /> : <FileIcon size={20} />}
        </div>
        <div className="flex flex-col min-w-0">
          <span className={`text-sm font-medium truncate hover:underline ${isBrokenBlob ? 'text-red-600' : 'text-gray-700 hover:text-blue-600'}`}>
            {file.file_name || 'Untitled File'}
          </span>
          <span className="text-xs text-gray-400 uppercase font-medium">
            {isBrokenBlob ? 'BROKEN FILE' : (file.file_type?.split('/')[1] || 'FILE')}
          </span>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
         {/* Only show download if URL exists */}
         {url && !isBrokenBlob && (
           <button 
             onClick={(e) => { 
               e.stopPropagation(); 
               handleDownload(url, file.file_name); 
             }}
             className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
             title="Download File"
           >
             <Download size={18} />
           </button>
         )}

         {!readOnly && onDelete && (
           <button onClick={(e) => { e.stopPropagation(); onDelete(); }} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100" title="Remove file">
             <X size={18} />
           </button>
         )}
      </div>
    </div>
  );
};

/* ==================================================================================
 * MAIN COMPONENT
 * ================================================================================== */

const SubjectAssignments: React.FC = () => {
  const { subjectId: routeParam } = useParams<{ subjectId: string }>(); 
  const navigate = useNavigate();

  // --- STATE ---
  const [loading, setLoading] = useState(true);
  
  const [assignments, setAssignments] = useState<ExtendedAssignment[]>([]);
  const [subjectName, setSubjectName] = useState('Classroom');
  const [selectedAssignment, setSelectedAssignment] = useState<ExtendedAssignment | null>(null);

  const [attachedFiles, setAttachedFiles] = useState<AssignmentAttachment[]>([]);
  const [description, setDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- SMART FETCH LOGIC ---
  useEffect(() => {
    if (routeParam) {
      resolveRouteAndFetch(routeParam);
    }
  }, [routeParam]);

  const resolveRouteAndFetch = async (paramId: string) => {
    setLoading(true);
    try {
      const allData = await getStudentAssignments() as ExtendedAssignment[];
      const foundAssignment = allData.find(a => a._id === paramId);

      if (foundAssignment) {
        const siblings = allData.filter(a => a.subject._id === foundAssignment.subject._id);
        setAssignments(siblings);
        setSubjectName(foundAssignment.subject.title);
        handleSelectAssignment(foundAssignment);
      } 
      else {
        const subjectAssignments = allData.filter(a => a.subject._id === paramId);
        if (subjectAssignments.length > 0) {
           setSubjectName(subjectAssignments[0].subject.title);
           setAssignments(subjectAssignments);
           setSelectedAssignment(null);
        } else {
           setAssignments([]); 
           setSubjectName("Class Assignments");
           setSelectedAssignment(null);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // --- HANDLERS ---

  const handleSelectAssignment = (assignment: ExtendedAssignment) => {
    setSelectedAssignment(assignment);
    if (assignment.submission_data) {
      setAttachedFiles(assignment.submission_data.attachments || []);
      setDescription(assignment.submission_data.description || '');
    } else {
      setAttachedFiles([]);
      setDescription('');
    }
    window.scrollTo(0,0);
  };

  const handleBackToStream = () => {
    setSelectedAssignment(null);
    setAttachedFiles([]);
    setDescription('');
  };

  // --- VALIDATION LOGIC ---
  const isAssignmentGraded = (assignment: ExtendedAssignment | null) => {
    if (!assignment) return false;
    return assignment.submission_status === 'GRADED' || assignment.grade !== null;
  };

  // Check if locked due to date or grade
  const isSubmissionLocked = (assignment: ExtendedAssignment | null) => {
    if (!assignment) return true;
    if (isAssignmentGraded(assignment)) return true; // Strictly lock if graded
    
    const dueDate = parseISO(assignment.due_date);
    // Locked if: Past Due AND Not Submitted/Resubmitted
    const isCompleted = ['SUBMITTED', 'GRADED', 'RESUBMITTED'].includes(assignment.submission_status);
    return !isCompleted && isValid(dueDate) && isPast(dueDate);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    if (isAssignmentGraded(selectedAssignment)) {
        alert("You cannot add files to an assignment that has already been graded.");
        if (fileInputRef.current) fileInputRef.current.value = ''; 
        return;
    }
    
    //  LOCK CHECK
    if (isSubmissionLocked(selectedAssignment)) {
        alert("Cannot submit after due date.");
        if (fileInputRef.current) fileInputRef.current.value = ''; 
        return;
    }

    setIsUploading(true);
    const files: File[] = Array.from(e.target.files);
    
    try {
      const uploadPromises = files.map(file => uploadFile(file));
      const rawResponses = await Promise.all(uploadPromises);

      // --- FIX: MAP API RESPONSE TO UI INTERFACE ---
      // The API returns { filePath, fileName }, but we need { file_url, file_name }
      const formattedAttachments: AssignmentAttachment[] = rawResponses.map(res => ({
        file_name: res.fileName || res.file_name, // Handle both cases
        file_url: res.filePath || res.file_url,   // Handle both cases
        file_type: res.fileName ? res.fileName.split('.').pop() : 'file'
      }));

      setAttachedFiles(prev => [...prev, ...formattedAttachments]);
    } catch (error) {
      alert("Error: Could not upload to server. Please check your backend connection.");
      console.error(error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = ''; 
    }
  };

  const removeFile = (index: number) => {
    if (isAssignmentGraded(selectedAssignment)) {
        alert("You cannot remove files from an assignment that has already been graded.");
        return;
    }
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!selectedAssignment) return;

    if (isAssignmentGraded(selectedAssignment)) {
        alert("This assignment has already been graded and cannot be turned in again.");
        return;
    }

    //  LOCK CHECK
    if (isSubmissionLocked(selectedAssignment)) {
        alert("Cannot submit after due date.");
        return;
    }

    setIsSubmitting(true);
    try {
      await submitAssignment({
        assignment_id: selectedAssignment._id,
        description: description,
        attachments: attachedFiles
      });
      await resolveRouteAndFetch(selectedAssignment._id); 
    } catch (error) {
      alert("Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnsubmit = async () => {
    if (!selectedAssignment) return;
    
    if (isAssignmentGraded(selectedAssignment)) {
        alert("You cannot unsubmit an assignment that has already been graded by the teacher.");
        return;
    }
    
    if (!confirm("Unsubmit to add or change files?")) return;
    
    setIsSubmitting(true);
    try {
      await unsubmitAssignment(selectedAssignment._id);
      await resolveRouteAndFetch(selectedAssignment._id);
    } catch (error) {
      alert("Could not unsubmit");
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- RENDER HELPERS ---

  if (loading) return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="flex flex-col items-center gap-4">
         <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
         <p className="text-gray-500 font-medium">Loading...</p>
      </div>
    </div>
  );

  // VIEW 1: SELECTED ASSIGNMENT
  if (selectedAssignment) {
    const isSubmitted = selectedAssignment.submission_status === 'SUBMITTED' || selectedAssignment.submission_status === 'GRADED' || selectedAssignment.submission_status === 'RESUBMITTED';
    const isGraded = selectedAssignment.grade !== null || selectedAssignment.submission_status === 'GRADED'; 
    const dueDate = parseISO(selectedAssignment.due_date);
    const submittedDate = selectedAssignment.submitted_at ? parseISO(selectedAssignment.submitted_at) : new Date();
    
    // Calculate Missing State
    const isMissing = !isSubmitted && (selectedAssignment.is_late || (isValid(dueDate) && isPast(dueDate)));

    return (
      <div className="min-h-screen bg-gray-50 font-sans text-gray-900 pb-20 animate-in fade-in slide-in-from-right-4 duration-300">
        
        {/* Header */}
        <div className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
           <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-4">
                 <button onClick={handleBackToStream} className="p-2 -ml-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors">
                    <ArrowLeft size={20} />
                 </button>
                 <div>
                    <h1 className="text-lg font-bold text-gray-800 truncate max-w-md leading-tight">{selectedAssignment.title}</h1>
                    <p className="text-xs text-gray-500 font-medium">{selectedAssignment.subject.title}</p>
                 </div>
              </div>
              <StatusBadge status={selectedAssignment.submission_status} isLate={selectedAssignment.is_late} isMissing={isMissing} />
           </div>
        </div>

        <div className="max-w-6xl mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-3 gap-8 mt-2">
           
           {/* --- LEFT: Description & Details --- */}
           <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden p-6 md:p-8">
                 {/* Meta Data */}
                 <div className="flex flex-wrap gap-6 mb-8 pb-6 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                       <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg"><Calendar size={20} /></div>
                       <div>
                          <p className="text-xs text-gray-500 uppercase font-bold tracking-wide">Due Date</p>
                          <p className="text-sm font-semibold text-gray-800">{isValid(dueDate) ? format(dueDate, 'MMM d, h:mm a') : 'No Due Date'}</p>
                       </div>
                    </div>
                    <div className="flex items-center gap-3">
                       <div className="p-2.5 bg-green-50 text-green-600 rounded-lg"><Award size={20} /></div>
                       <div>
                          <p className="text-xs text-gray-500 uppercase font-bold tracking-wide">Points</p>
                          <p className="text-sm font-semibold text-gray-800">{selectedAssignment.total_marks} Possible</p>
                       </div>
                    </div>
                 </div>

                 {/* GROUP MEMBERS DISPLAY */}
                 {selectedAssignment.group_data && (
                   <div className="mb-8 p-5 bg-purple-50 border border-purple-100 rounded-xl relative overflow-hidden">
                     <div className="absolute top-0 left-0 w-1 h-full bg-purple-500" />
                     <div className="flex items-center gap-2 mb-3">
                       <Users size={18} className="text-purple-600" />
                       <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
                         Group: {selectedAssignment.group_data.group_name}
                       </h3>
                     </div>
                     <div className="flex flex-wrap gap-3">
                       {selectedAssignment.group_data.members.map((member) => (
                         <div key={member._id} className="flex items-center gap-2 bg-white pl-1 pr-3 py-1 rounded-full border border-purple-100 shadow-sm">
                           <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden text-xs font-bold text-gray-500 border border-gray-100">
                             {member.profile_image ? (
                               <img src={member.profile_image} alt={member.name} className="w-full h-full object-cover" />
                             ) : (
                               member.name.charAt(0)
                             )}
                           </div>
                           <div className="flex flex-col">
                             <span className="text-xs font-bold text-gray-700 leading-none">{member.name}</span>
                             <span className="text-[9px] text-gray-400 font-mono leading-none mt-0.5">{member.user_id}</span>
                           </div>
                         </div>
                       ))}
                     </div>
                   </div>
                 )}

                 {/* Description */}
                 <div className="prose prose-blue max-w-none">
                    <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-3">Instructions</h3>
                    <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100 text-gray-700 leading-relaxed whitespace-pre-wrap">
                       {selectedAssignment.description || "No instructions provided."}
                    </div>
                 </div>

                 {/* Attachments */}
                 {selectedAssignment.attachments.length > 0 && (
                    <div className="mt-8">
                       <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-4">Reference Materials</h3>
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {selectedAssignment.attachments.map((file, idx) => (
                             <div key={idx} onClick={() => handleDownload(file.file_url, file.file_name)} className="cursor-pointer flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:border-blue-400 hover:shadow-md transition-all group">
                                <div className="bg-blue-50 p-2.5 rounded-lg text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors"><Download size={20} /></div>
                                <div className="min-w-0">
                                   <p className="font-semibold text-gray-800 truncate text-sm">{file.file_name}</p>
                                   <p className="text-xs text-gray-400 uppercase font-medium mt-0.5">{file.file_type || 'FILE'}</p>
                                </div>
                             </div>
                          ))}
                       </div>
                    </div>
                 )}
              </div>
           </div>

           {/* --- RIGHT: Submission (YOUR WORK) --- */}
           <div className="lg:col-span-1">
              <div className="sticky top-24 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                 <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                    <h2 className="font-bold text-lg text-gray-800">Your Work</h2>
                    {isSubmitted ? (
                      <span className="text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded-md">Submitted</span>
                    ) : isMissing ? (
                      <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-1 rounded-md">Missed</span>
                    ) : (
                      <span className="text-xs font-bold text-gray-600 bg-gray-100 px-2 py-1 rounded-md">Assigned</span>
                    )}
                 </div>

                 {isSubmitted ? (
                    <div className="p-6">
                       <div className="text-center mb-6">
                          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-3 ring-8 ${isGraded ? 'bg-green-50 ring-green-50/30' : 'bg-blue-50 ring-blue-50/30'}`}>
                            {isGraded ? <Award className="text-green-500" size={32} /> : <CheckCircle className="text-blue-500" size={32} />}
                          </div>
                          <h3 className="text-lg font-bold text-gray-900">{isGraded ? "Graded & Returned" : "Handed In"}</h3>
                       </div>
                       
                       <div className="bg-gray-50 rounded-xl border border-gray-100 p-4 space-y-4 mb-6">
                          <div className="grid grid-cols-2 gap-4 border-b border-gray-200 pb-4">
                             <div><p className="text-xs text-gray-400 font-bold uppercase mb-1">Due</p><p className="text-sm font-semibold text-gray-800">{isValid(dueDate) ? format(dueDate, 'MMM d') : '--'}</p></div>
                             <div>
                                <p className="text-xs text-gray-400 font-bold uppercase mb-1">Submitted</p>
                                <p className={`text-sm font-semibold ${selectedAssignment.is_late ? 'text-red-600' : 'text-green-600'}`}>
                                  {isValid(submittedDate) ? format(submittedDate, 'MMM d, h:mm a') : '--'}
                                </p>
                             </div>
                          </div>
                          
                          {/* GRADE DISPLAY */}
                          <div>
                             <p className="text-xs text-gray-400 font-bold uppercase mb-2">Grade</p>
                             <div className="flex items-center justify-between">
                                <div className="flex items-baseline gap-1">
                                  <span className="text-3xl font-extrabold text-gray-900">
                                    {isGraded ? selectedAssignment.grade : '--'}
                                  </span>
                                  <span className="text-sm text-gray-400 font-medium">/ {selectedAssignment.total_marks}</span>
                                </div>
                                <div className={`px-3 py-1 rounded-full text-xs font-bold ${isGraded ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
                                  {isGraded ? 'Final' : 'Pending'}
                                </div>
                             </div>
                          </div>
                       </div>

                       {/* TEACHER FEEDBACK */}
                       {isGraded && selectedAssignment.feedback && (
                         <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-xl">
                           <div className="flex items-center gap-2 mb-2">
                             <MessageSquare size={16} className="text-blue-600" />
                             <span className="text-xs font-bold text-blue-800 uppercase">Teacher Feedback</span>
                           </div>
                           <p className="text-sm text-blue-900 leading-relaxed">
                             "{selectedAssignment.feedback}"
                           </p>
                         </div>
                       )}

                       <div className="mb-6 space-y-2">
                         <p className="text-xs text-gray-400 font-bold uppercase">Submitted Files</p>
                         {attachedFiles.length > 0 ? (
                           attachedFiles.map((f, i) => (
                             <FileItem key={i} file={f} readOnly />
                           ))
                         ) : (
                           <div className="text-sm text-gray-400 italic p-2 border border-dashed rounded bg-gray-50 text-center">No files attached</div>
                         )}
                       </div>

                       {/* Only allow unsubmitting if NOT graded */}
                       {!isGraded && (
                         <button onClick={handleUnsubmit} className="w-full py-2.5 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors border border-red-100">Unsubmit Assignment</button>
                       )}
                    </div>
                 ) : isMissing ? (
                    // MISSING STATE (BLOCKED)
                    <div className="p-8 flex flex-col items-center justify-center text-center space-y-4">
                       <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
                          <AlertCircle size={32} className="text-red-500" />
                       </div>
                       <div>
                          <h3 className="text-lg font-bold text-gray-900">Missing Assignment</h3>
                          <p className="text-sm text-gray-500 mt-1 max-w-[200px] mx-auto">
                             The due date for this assignment has passed. You can no longer submit your work.
                          </p>
                       </div>
                       <div className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded border border-red-100">
                          Due: {isValid(dueDate) ? format(dueDate, 'PPP p') : 'Unknown'}
                       </div>
                    </div>
                 ) : (
                    /* PENDING FORM (OPEN) */
                    <div className="p-6 space-y-5">
                       <input type="file" multiple className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
                       {attachedFiles.length > 0 ? (
                          <div className="space-y-2">
                             {attachedFiles.map((file, idx) => (
                               <FileItem 
                                 key={idx} 
                                 file={file} 
                                 onDelete={() => removeFile(idx)} 
                               />
                             ))}
                             <button onClick={() => fileInputRef.current?.click()} className="w-full py-2 text-sm text-blue-600 font-medium hover:bg-blue-50 rounded-lg flex items-center justify-center gap-2 mt-2"><Upload size={16} /> Add more</button>
                          </div>
                       ) : (
                          <button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className={`w-full border-2 border-dashed border-gray-300 rounded-xl p-8 flex flex-col items-center justify-center text-gray-500 hover:border-blue-500 hover:bg-blue-50 group ${isUploading ? 'bg-gray-50 cursor-wait' : 'cursor-pointer'}`}>
                             {isUploading ? <RefreshCw className="animate-spin text-blue-500 mb-2" /> : <Upload className="mb-3 text-gray-400 group-hover:text-blue-600" size={32} />}
                             <span className="text-sm font-semibold text-gray-700 group-hover:text-blue-700">{isUploading ? "Uploading..." : "Upload Work"}</span>
                          </button>
                       )}
                       <div>
                          <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5 block">Private Comments</label>
                          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add a comment..." className="w-full text-sm border border-gray-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px] resize-none" />
                       </div>
                       <button onClick={handleSubmit} disabled={isSubmitting || isUploading} className={`w-full py-3 px-4 rounded-xl font-bold text-white shadow-lg shadow-blue-200 transition-all active:scale-95 ${(isSubmitting || isUploading) ? 'bg-blue-300 cursor-not-allowed shadow-none' : 'bg-blue-600 hover:bg-blue-700'}`}>{isSubmitting ? "Turning In..." : "Turn In Assignment"}</button>
                    </div>
                 )}
              </div>
           </div>
        </div>
      </div>
    );
  }

  // VIEW 2: STREAM
  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900 pb-20">
      <div className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
         <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-4">
            <button onClick={() => navigate('/student/assignments')} className="p-2 -ml-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors">
               <ArrowLeft size={20} />
            </button>
            <div>
               <h1 className="text-xl font-bold text-gray-800">{subjectName}</h1>
               <p className="text-xs text-gray-500 font-medium">Class Stream</p>
            </div>
         </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-4 mt-4">
         {assignments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-xl border border-gray-200 border-dashed">
               <div className="bg-gray-50 p-6 rounded-full mb-4"><MessageSquare className="text-gray-300" size={48} /></div>
               <h3 className="text-gray-800 font-bold text-lg">No assignments yet</h3>
               <p className="text-gray-500 font-medium mt-1">Check back later for new work.</p>
            </div>
         ) : (
            assignments.map((assign) => {
               // Calculate missing in list view as well for badge
               const due = parseISO(assign.due_date);
               const isMiss = !['SUBMITTED', 'GRADED', 'RESUBMITTED'].includes(assign.submission_status) && 
                              (assign.is_late || (isValid(due) && isPast(due)));

               return (
                 <div 
                    key={assign._id}
                    onClick={() => handleSelectAssignment(assign)}
                    className="group relative flex items-center gap-4 p-5 bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md hover:border-blue-300 transition-all cursor-pointer"
                 >
                    <div className={`p-3 rounded-full shrink-0 ${assign.submission_status === 'SUBMITTED' || assign.submission_status === 'GRADED' ? 'bg-green-50 text-green-600' : isMiss ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
                       {assign.submission_status === 'SUBMITTED' || assign.submission_status === 'GRADED' ? <CheckCircle size={24} /> : isMiss ? <AlertCircle size={24} /> : <FileText size={24} />}
                    </div>
                    <div className="flex-1 min-w-0">
                       <div className="flex items-center gap-2">
                         <h3 className="text-base font-bold text-gray-800 group-hover:text-blue-600 transition-colors mb-1">{assign.title}</h3>
                         {/* GROUP BADGE */}
                         {assign.group_data && (
                           <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-[10px] font-bold border border-purple-200 flex items-center gap-1 mb-1">
                             <Users size={10} /> Group
                           </span>
                         )}
                       </div>
                       <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span>{assign.teacher.name}</span>
                          <span className="text-gray-300">•</span>
                          <span className={isMiss ? 'text-red-600 font-bold' : ''}>
                             Due {isValid(parseISO(assign.due_date)) ? format(parseISO(assign.due_date), 'MMM d, h:mm a') : 'No Date'}
                          </span>
                       </div>
                    </div>
                    <div className="hidden sm:block">
                       <StatusBadge status={assign.submission_status} isLate={assign.is_late} isMissing={isMiss} />
                    </div>
                    <ChevronRight className="text-gray-300 group-hover:text-blue-500 transition-colors" size={20} />
                 </div>
               );
            })
         )}
      </div>
    </div>
  );
};

export default SubjectAssignments;