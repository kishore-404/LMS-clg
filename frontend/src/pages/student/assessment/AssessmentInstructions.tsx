import { useNavigate, useParams } from 'react-router-dom';
import { ShieldAlert, Maximize, Clock } from 'lucide-react';

export default function AssessmentInstructions() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const handleStart = () => {
    navigate(`/student/assessments/${id}/take`);
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden border border-gray-100">
        <div className="bg-[#002147] p-6 text-white text-center">
          <h1 className="text-2xl font-bold">Assessment Instructions</h1>
          <p className="opacity-80 mt-2">Please read carefully before starting</p>
        </div>

        <div className="p-8 space-y-6">
          {/* Warning Box */}
          <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-bold text-amber-800">Anti-Cheating Enabled</h3>
                <p className="text-sm text-amber-700 mt-1">
                  This test is monitored. Switching tabs, minimizing the browser, or exiting fullscreen will result in <b>immediate termination</b> of the assessment.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
              <Maximize className="w-6 h-6 text-blue-600" />
              <div>
                <p className="font-semibold text-gray-900">Fullscreen Mode</p>
                <p className="text-xs text-gray-500">Required for duration of test</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
              <Clock className="w-6 h-6 text-blue-600" />
              <div>
                <p className="font-semibold text-gray-900">Timer cannot be paused</p>
                <p className="text-xs text-gray-500">Test auto-submits when time ends</p>
              </div>
            </div>
          </div>

          <button
            onClick={handleStart}
            className="w-full bg-[#fdc800] hover:bg-[#e0b100] text-[#002147] font-bold py-4 rounded-xl text-lg transition-transform active:scale-[0.98] shadow-lg"
          >
            I Agree & Start Assessment
          </button>
        </div>
      </div>
    </div>
  );
}