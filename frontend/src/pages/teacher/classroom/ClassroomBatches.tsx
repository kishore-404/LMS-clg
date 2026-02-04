import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar,  ChevronRight, GraduationCap } from 'lucide-react';
import { getTeacherBatches } from '../../../api/TeacherApi';

interface Batch {
  _id: string;
  batch_year: string;
  status: string;
}

export default function ClassroomBatches() {
  const navigate = useNavigate();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBatches();
  }, []);

  const fetchBatches = async () => {
    try {
      const data = await getTeacherBatches();
      setBatches(data);
    } catch (error) {
      console.error("Failed to load batches");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <SkeletonLoader />;

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-gray-900">Academic Batches</h1>
          <p className="text-gray-500">Select an academic year to view associated classes.</p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {batches.map((batch) => (
            <div 
              key={batch._id}
              onClick={() => navigate(`/teacher/classroom/batch/${batch._id}`)}
              className="group bg-white rounded-xl border border-gray-200 p-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer relative overflow-hidden"
            >
              {/* Decorative Background Icon */}
              <Calendar className="absolute -right-4 -bottom-4 w-24 h-24 text-gray-50 opacity-50 group-hover:scale-110 transition-transform" />
              
              <div className="relative z-10 flex flex-col h-full">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-blue-50 text-blue-700 rounded-lg group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                    batch.status === 'Active' 
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                      : 'bg-gray-100 text-gray-600 border-gray-200'
                  }`}>
                    {batch.status || 'Archived'}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-gray-900 group-hover:text-blue-700 transition-colors">
                  Batch {batch.batch_year}
                </h3>
                <p className="text-sm text-gray-500 mt-1">View Classes & Students</p>
                
                <div className="mt-auto pt-6 flex items-center text-sm font-medium text-blue-600 group-hover:translate-x-1 transition-transform">
                  Browse Classes <ChevronRight className="w-4 h-4 ml-1" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {batches.length === 0 && (
          <div className="text-center py-20 bg-white rounded-xl border border-dashed border-gray-300">
            <p className="text-gray-500">No batches assigned yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}

const SkeletonLoader = () => (
  <div className="p-8 max-w-7xl mx-auto space-y-6">
    <div className="h-8 w-1/4 bg-gray-200 rounded animate-pulse" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[1, 2, 3, 4].map(i => <div key={i} className="h-48 bg-gray-100 rounded-xl animate-pulse" />)}
    </div>
  </div>
);