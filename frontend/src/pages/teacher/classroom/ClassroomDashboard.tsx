import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Users, UserPlus, FileText, BarChart2, ChevronLeft } from 'lucide-react';
import StudentList from './StudentList';
import GroupManager from './GroupManager';
import AssignmentManager from './AssignmentManager';
import AssessmentManager from './AssessmentManager';

export default function ClassroomDashboard() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  
  // 1. USE SEARCH PARAMS INSTEAD OF USESTATE
  // This allows us to read/write ?tab=... to the URL
  const [searchParams, setSearchParams] = useSearchParams();

  // 2. DERIVE ACTIVE TAB
  // If ?tab= exists in URL use it, otherwise default to 'students'
  const activeTab = searchParams.get('tab') || 'students';

  // Safety check
  if (!courseId) return <div className="p-6 text-red-500">Error: No Course ID provided.</div>;

  // 3. HANDLER TO UPDATE URL
  const handleTabChange = (tabKey: string) => {
    // This updates the URL to /dashboard/123?tab=group without reloading the page
    // replace: true prevents cluttering history if they click the same tab twice (optional)
    setSearchParams({ tab: tabKey });
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'students':
        return <StudentList courseId={courseId} />;
      case 'groups':
        return <GroupManager courseId={courseId} />;
      case 'assignments':
        return <AssignmentManager courseId={courseId} />;
      case 'assessments':
        return <AssessmentManager courseId={courseId} />;
      default:
        return <StudentList courseId={courseId} />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50  font-sans">
      <div className="max-w-7xl mx-auto space-y-6 ">
        
        {/* Header with Back Button */}
        <div className="flex flex-col gap-4 p-4 sm:p-6 lg:p-8">
          <button 
            onClick={() => navigate(-1)} 
            className="flex items-center text-sm text-gray-500 hover:text-blue-600 w-fit transition-colors"
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Back to Subjects
          </button>
          
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Classroom Dashboard</h1>
            <p className="text-gray-500">Manage students, assignments, and performance.</p>
          </div>
        </div>

        {/* --- 4 MAIN BUTTONS --- */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 sm:p-6 lg:p-8  ">
          <TabButton 
            active={activeTab === 'students'} 
            onClick={() => handleTabChange('students')}
            icon={<Users size={24} />}
            label="Students"
            color="bg-blue-600"
          />
          <TabButton 
            active={activeTab === 'groups'} 
            onClick={() => handleTabChange('groups')}
            icon={<UserPlus size={24} />}
            label="Groups"
            color="bg-purple-600"
          />
          <TabButton 
            active={activeTab === 'assignments'} 
            onClick={() => handleTabChange('assignments')}
            icon={<FileText size={24} />}
            label="Assignments"
            color="bg-orange-500"
          />
          <TabButton 
            active={activeTab === 'assessments'} 
            onClick={() => handleTabChange('assessments')}
            icon={<BarChart2 size={24} />}
            label="Assessment"
            color="bg-teal-600"
          />
        </div>

        {/* --- DYNAMIC CONTENT AREA --- */}
        <div className="min-h-[500px] animate-fade-in">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}

// Helper for Cleaner Buttons
const TabButton = ({ active, onClick, icon, label, color }: any) => (
  <button 
    onClick={onClick}
    className={`p-4 rounded-xl border flex flex-col items-center gap-3 transition-all duration-200 ${
      active 
        ? `${color} text-white shadow-lg scale-105 border-transparent` 
        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50'
    }`}
  >
    <div className={active ? 'opacity-100' : 'opacity-70'}>{icon}</div>
    <span className="font-semibold text-sm">{label}</span>
  </button>
);