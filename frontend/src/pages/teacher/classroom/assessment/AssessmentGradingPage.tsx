import  { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ManualGrader from './ManualGrader'; // Adjust path to where your ManualGrader is
import api from '../../../../api/TeacherApi'; // Import your axios instance

export default function AssessmentGradingPage() {
  const { assessmentId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{ submissions: any[], assessment: any } | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      // 1. Fetch Submissions
      const subRes = await api.get(`/teacher/assessments/${assessmentId}/submissions`);
      
      // 2. Fetch Assessment Details (Questions, etc.)
      // We assume you have an endpoint for this, or we extract it from the first submission if populated
      // If you don't have a direct "get assessment by id" endpoint, add it to backend: router.get('/assessments/:id', ...)
      const assessRes = await api.get(`/teacher/assessments/${assessmentId}`);

      setData({
        submissions: subRes.data,
        assessment: assessRes.data
      });
    } catch (error) {
      console.error("Failed to load grading data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (assessmentId) loadData();
  }, [assessmentId]);

  if (loading) return <div className="p-10 text-center">Loading Assessment Data...</div>;
  if (!data) return <div className="p-10 text-center">Assessment not found</div>;

  return (
    <div className="p-6 h-screen bg-gray-50 flex flex-col">
        <div className="mb-4 flex items-center gap-4">
            <button onClick={() => navigate(-1)} className="text-sm text-gray-500 hover:text-gray-800">
                &larr; Back to Todo
            </button>
            <h1 className="text-2xl font-bold text-gray-900">Grading: {data.assessment.title}</h1>
        </div>
        <div className="flex-1 overflow-hidden border rounded-xl bg-white shadow">
            <ManualGrader 
                submissions={data.submissions} 
                assessment={data.assessment} 
                onUpdate={loadData} // Refresh data after grading
            />
        </div>
    </div>
  );
}