import  { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ChevronRight, AlertCircle, CheckCircle, Lock } from 'lucide-react';
import { fetchStudentAssessments } from '../../../api/StudentApi'; 

// Updated Interface to match the new Backend Response
interface AssessmentSummary {
  _id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_marks: number;
  course?: { name: string };
  submission?: {
    status: string; 
    obtained_marks: number;
    is_fully_graded: boolean;
  } | null;
}

export default function AssessmentList() {
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = await fetchStudentAssessments();
        setAssessments(data);
      } catch (err) {
        console.error("Failed to fetch assessments", err);
        setError("Could not load assessments.");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleCardClick = (assessment: AssessmentSummary) => {
    // ✅ CRITICAL FIX: If submission exists, Stop! Do not navigate.
    if (assessment.submission) {
      return; 
    }
    navigate(`/student/assessments/${assessment._id}/start`);
  };

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold text-[#002147] mb-6">My Assessments</h1>
      
      {assessments.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 bg-white rounded-xl border border-dashed border-gray-300">
          <AlertCircle className="w-10 h-10 text-gray-300 mb-2" />
          <p className="text-gray-500">No active assessments found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {assessments.map((assessment) => {
            // Check if submitted
            const isCompleted = !!assessment.submission;
            const score = assessment.submission?.obtained_marks;
            const isFullyGraded = assessment.submission?.is_fully_graded;

            return (
              <div 
                key={assessment._id} 
                className={`group bg-white rounded-xl shadow-sm border overflow-hidden transition-all relative
                  ${isCompleted 
                    ? 'border-gray-200 opacity-90 cursor-default' // Visual feedback that it's disabled
                    : 'border-gray-200 hover:shadow-md cursor-pointer hover:border-blue-300'}
                `}
                onClick={() => handleCardClick(assessment)}
              >
                <div className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    {/* @ts-ignore */}
                    <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded">
                      {/* @ts-ignore */}
                      {assessment.course?.name || "Subject"} 
                    </span>
                    
                    {isCompleted ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <Clock className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                  
                  <h3 className={`text-lg font-bold mb-2 ${isCompleted ? 'text-gray-600' : 'text-gray-900 group-hover:text-blue-600'}`}>
                    {assessment.title}
                  </h3>
                  
                  {/* SHOW SCORE IF COMPLETED */}
                  {isCompleted ? (
                    <div className="bg-green-50 border border-green-200 rounded p-3 mb-4 text-center">
                      <span className="text-xs text-green-700 font-bold uppercase tracking-wide">
                         {isFullyGraded ? "Final Result" : "Auto-Graded Score"}
                      </span>
                      <div className="text-xl font-bold text-green-800">
                        {score !== undefined ? score : 0} / {assessment.total_marks}
                      </div>
                      {!isFullyGraded && (
                        <p className="text-[10px] text-gray-500 mt-1">*Descriptive answers pending evaluation</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-sm mb-4 line-clamp-2">
                      {assessment.description}
                    </p>
                  )}
                  
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <div className="flex flex-col">
                      <span className="text-xs text-gray-500">Duration</span>
                      <span className="font-semibold text-gray-700">{assessment.duration_minutes} Mins</span>
                    </div>
                    
                    {!isCompleted && (
                      <div className="flex flex-col items-end">
                        <span className="text-xs text-gray-500">Total Marks</span>
                        <span className="font-semibold text-gray-700">{assessment.total_marks}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Footer Button */}
                <div className={`px-6 py-3 flex items-center justify-between transition-colors
                  ${isCompleted ? 'bg-gray-100' : 'bg-gray-50 group-hover:bg-blue-50'}
                `}>
                  <span className={`text-sm font-medium ${isCompleted ? 'text-gray-500' : 'text-gray-600 group-hover:text-blue-700'}`}>
                    {isCompleted ? "Submitted" : "Start Assessment"}
                  </span>
                  {isCompleted ? (
                    <Lock className="w-4 h-4 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-blue-700" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}