import  { useState, useEffect } from "react";
import {
  Search,
  Download,
  Filter,
  Mail,
  Phone,
  MoreVertical,
  User as UserIcon,
  Calendar,
  X,
  Loader2,
  TrendingUp,
  Users,
  AlertCircle,
  ArrowLeft,
  GraduationCap,
  ChevronRight
} from "lucide-react";
import { 
  getEnrolledStudents, 
  fetchTeacherAssignments, 
  fetchAssessmentsByCourse, 
  getAssignmentSubmissions, 
  fetchSubmissionsByAssessment 
} from "../../../api/TeacherApi";

// Access env variable for image paths
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

// --- Types ---
interface Student {
  _id: string;
  user_id: string;
  name: string;
  email: string;
  phone_number?: string;
  profile_image?: string;
  date_of_birth?: string;
  overall_grade?: number;
  total_marks_obtained?: number;
  total_marks_possible?: number;
}

interface StudentListProps {
  courseId: string;
  courseName?: string;
  onBack?: () => void;
}

export default function StudentList({
  courseId,
  courseName = "Class Students",
  onBack,
}: StudentListProps) {
  // --- State ---
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Stats State
  const [classAverage, setClassAverage] = useState(0);
  const [lowPerformersList, setLowPerformersList] = useState<Student[]>([]);

  // Modal State
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [showAttentionModal, setShowAttentionModal] = useState(false); // New Modal State

  // --- Data Fetching ---
  useEffect(() => {
    const loadClassData = async () => {
      setLoading(true);
      try {
        // 1. Fetch Students
        const studentsData = await getEnrolledStudents(courseId);

        // 2. Fetch Course Work
        const [allAssignments, assessments] = await Promise.all([
          fetchTeacherAssignments(), 
          fetchAssessmentsByCourse(courseId)
        ]);

        const courseAssignments = allAssignments.filter((a: any) => a.course._id === courseId || a.course === courseId);

        // 3. Fetch Submissions
        const assignSubPromises = courseAssignments.map((a: any) => getAssignmentSubmissions(a._id).catch(() => []));
        const assessSubPromises = assessments.map((a: any) => fetchSubmissionsByAssessment(a._id).catch(() => []));

        const [assignSubsResults, assessSubsResults] = await Promise.all([
          Promise.all(assignSubPromises),
          Promise.all(assessSubPromises)
        ]);

        const allAssignSubs = assignSubsResults.flat();
        const allAssessSubs = assessSubsResults.flat();

        // 4. Calculate Grades
        const studentGrades: Record<string, { obtained: number; max: number }> = {};

        const processSubmissions = (subs: any[], tasks: any[], isAssessment: boolean) => {
            subs.forEach(sub => {
                const sId = sub.student?._id || sub.student; 
                if (!sId) return;

                if (!studentGrades[sId]) studentGrades[sId] = { obtained: 0, max: 0 };

                const taskId = isAssessment 
                    ? (typeof sub.assessment === 'object' ? sub.assessment._id : sub.assessment)
                    : (typeof sub.assignment === 'object' ? sub.assignment._id : sub.assignment);
                
                const task = tasks.find((t: any) => t._id === taskId);
                const maxMarks = task ? task.total_marks : 100; 

                const score = isAssessment ? sub.total_score : sub.grade;

                if (typeof score === 'number') {
                    studentGrades[sId].obtained += score;
                    studentGrades[sId].max += maxMarks;
                }
            });
        };

        processSubmissions(allAssignSubs, courseAssignments, false);
        processSubmissions(allAssessSubs, assessments, true);

        // 5. Merge
        const studentsWithGrades = studentsData.map((student: any) => {
            const gradeData = studentGrades[student._id] || { obtained: 0, max: 0 };
            const percentage = gradeData.max > 0 
                ? Math.round((gradeData.obtained / gradeData.max) * 100) 
                : 0; 
            
            return {
                ...student,
                overall_grade: percentage,
                total_marks_obtained: gradeData.obtained,
                total_marks_possible: gradeData.max
            };
        });

        // 6. Stats
        const totalGrade = studentsWithGrades.reduce((acc: number, curr: any) => acc + (curr.overall_grade || 0), 0);
        const avg = studentsWithGrades.length > 0 ? Math.round(totalGrade / studentsWithGrades.length) : 0;
        
        // Find Low Performers (< 30%)
        const lowPerfList = studentsWithGrades.filter((s: any) => (s.overall_grade || 0) < 30);

        setClassAverage(avg);
        setLowPerformersList(lowPerfList);

        // Sorting
        const sortedData = studentsWithGrades.sort((a: any, b: any) => {
          const getLastPart = (id: string) => {
            const parts = id.split("-");
            return parseInt(parts[parts.length - 1], 10) || 0;
          };
          const numA = getLastPart(a.user_id);
          const numB = getLastPart(b.user_id);
          if (numA !== numB) return numA - numB;
          return a.user_id.localeCompare(b.user_id);
        });

        setStudents(sortedData);
        setFilteredStudents(sortedData);

      } catch (error) {
        console.error("Failed to load class data", error);
      } finally {
        setLoading(false);
      }
    };

    if (courseId) {
      loadClassData();
    }
  }, [courseId]);

  // Search
  useEffect(() => {
    if (!searchTerm) {
      setFilteredStudents(students);
    } else {
      const lower = searchTerm.toLowerCase();
      setFilteredStudents(
        students.filter(
          (s) =>
            s.name.toLowerCase().includes(lower) ||
            s.user_id.toLowerCase().includes(lower) ||
            s.email.toLowerCase().includes(lower)
        )
      );
    }
  }, [searchTerm, students]);

  // Export
  const handleExport = () => {
    if (filteredStudents.length === 0) return alert("No data to export");
    const headers = ["Student ID", "Name", "Email", "Grade (%)"];
    const rows = filteredStudents.map((s) => [
      s.user_id,
      s.name,
      s.email,
      s.overall_grade ? `${s.overall_grade}%` : "0%",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${courseName.replace(/\s+/g, "_")}_students.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center flex-col gap-4 animate-fade-in">
        <Loader2 className="w-12 h-12 text-[#137ec2] animate-spin" />
        <p className="text-gray-500 font-medium">Calculating Performance...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 md:space-y-8 animate-fade-in pb-20 md:p-0 p-4 sm:p-6 lg:p-8">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-3 md:gap-4 w-full md:w-auto">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2.5 hover:bg-gray-100 rounded-xl text-gray-600 transition-colors border border-transparent hover:border-gray-200 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl md:text-2xl font-bold text-[#202020] tracking-tight truncate">
                {courseName}
              </h1>
              <span className="px-3 py-1 bg-blue-50 text-[#137ec2] text-[10px] md:text-xs font-bold rounded-full border border-blue-100 uppercase tracking-wide">
                Active
              </span>
            </div>
            <p className="text-gray-500 text-xs md:text-sm mt-1 truncate">
              View and manage enrolled students
            </p>
          </div>
        </div>

        <div className="flex w-full md:w-auto gap-3 mt-2 md:mt-0">
          <button
            onClick={handleExport}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-300 rounded-xl text-gray-700 font-medium hover:bg-gray-50 transition-colors text-sm"
          >
            <Download className="w-4 h-4" />{" "}
            <span className="hidden sm:inline">Export List</span>
          </button>
        </div>
      </div>

      {/* DASHBOARD CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
        
        {/* Card 1: Total Count */}
        <div className="bg-gradient-to-br from-[#002147] to-[#004e92] rounded-2xl p-5 md:p-6 text-white shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Users className="w-32 h-32" />
          </div>
          <h3 className="text-blue-200 font-medium text-xs md:text-sm uppercase tracking-wider mb-4">
            Class Strength
          </h3>
          <div className="relative z-10">
            <p className="text-3xl md:text-4xl font-bold">{students.length}</p>
            <p className="text-blue-200 text-sm mt-1">Enrolled Students</p>
          </div>
        </div>

        {/* Card 2: Performance */}
        <div className="bg-white rounded-2xl p-5 md:p-6 shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-5 h-5 text-green-600" />
            <h3 className="font-bold text-gray-800">Class Performance</h3>
          </div>
          <p className="text-sm text-gray-500 mb-4">Overall class average</p>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div 
                className="h-full bg-green-500 rounded-full transition-all duration-1000" 
                style={{ width: `${classAverage}%` }}
            ></div>
          </div>
          <div className="mt-2 text-xs text-right text-gray-400">
            {classAverage}% Avg. Score
          </div>
        </div>

        {/* Card 3: Needs Attention (CLICKABLE) */}
        <div 
            onClick={() => {
                if (lowPerformersList.length > 0) setShowAttentionModal(true);
            }}
            className={`bg-white rounded-2xl p-5 md:p-6 shadow-sm border border-gray-200 relative overflow-hidden group 
                ${lowPerformersList.length > 0 ? 'cursor-pointer hover:shadow-md hover:border-red-200 transition-all' : ''}
            `}
        >
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className={`w-5 h-5 ${lowPerformersList.length > 0 ? 'text-red-500' : 'text-amber-500'}`} />
            <h3 className="font-bold text-gray-800">Needs Attention</h3>
          </div>
          <p className={`text-3xl font-bold ${lowPerformersList.length > 0 ? 'text-red-600' : 'text-gray-900'}`}>
            {lowPerformersList.length}
          </p>
          <p className="text-xs text-gray-400 mt-1">Students below 30% mark</p>
          
          {/* Hover Indicator */}
          {lowPerformersList.length > 0 && (
             <div className="absolute right-4 top-1/2 -translate-y-1/2 bg-red-50 p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronRight className="w-5 h-5 text-red-500" />
             </div>
          )}
        </div>
      </div>

      {/* STUDENT LIST GRID */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Search Bar */}
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row gap-4 justify-between items-center bg-gray-50/30">
          <div className="relative w-full sm:max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search student by name or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all"
            />
          </div>
          <button
            onClick={() => setShowFilterModal(!showFilterModal)}
            className="w-full sm:w-auto p-2.5 text-gray-500 hover:bg-white hover:text-[#137ec2] hover:shadow-sm rounded-lg transition-all border border-transparent hover:border-gray-200 flex items-center justify-center gap-2"
          >
            <Filter className="w-5 h-5" />
            <span className="sm:hidden text-sm">Filters</span>
          </button>
        </div>

        {showFilterModal && (
          <div className="p-4 bg-gray-50 border-b border-gray-200 animate-in slide-in-from-top-2">
            <p className="text-xs font-bold text-gray-500 uppercase mb-2">Filter By</p>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => { setSearchTerm(""); setShowFilterModal(false); }}
                className="px-3 py-1 bg-white border border-gray-300 rounded-lg text-xs font-medium hover:border-[#137ec2] text-gray-600"
              >
                Clear All
              </button>
            </div>
          </div>
        )}

        {filteredStudents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">
            {filteredStudents.map((student) => (
              <div
                key={student._id}
                onClick={() => setSelectedStudent(student)}
                className="group bg-white p-4 rounded-xl border border-gray-100 hover:border-blue-100 hover:shadow-md transition-all cursor-pointer flex items-center gap-4 relative"
              >
                <div className="relative shrink-0">
                  {student.profile_image ? (
                    <img
                      src={student.profile_image.startsWith("http") ? student.profile_image : `${API_BASE}${student.profile_image}`}
                      alt={student.name}
                      className="w-12 h-12 md:w-14 md:h-14 rounded-full object-cover border border-gray-100"
                    />
                  ) : (
                    <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center text-lg md:text-xl font-bold text-[#137ec2] border border-gray-100">
                      {student.name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-900 text-sm truncate">{student.name}</h3>
                  <span className="text-xs font-mono text-gray-500 bg-gray-50 px-2 py-0.5 rounded mt-1 inline-block">
                    {student.user_id}
                  </span>
                </div>
                <div className="text-gray-300 opacity-50 group-hover:opacity-100 transition-opacity">
                  <MoreVertical className="w-5 h-5" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center flex flex-col items-center">
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
              <UserIcon className="w-10 h-10 text-gray-300" />
            </div>
            <h3 className="text-gray-900 font-bold text-lg">No Students Found</h3>
            <p className="text-gray-500 max-w-xs mx-auto mt-1 text-sm">No students match your search criteria.</p>
          </div>
        )}
      </div>

      {/* --- STUDENT DETAIL MODAL --- */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden relative">
            <div className="h-24 bg-gradient-to-r from-[#002147] to-[#003366]">
              <button
                onClick={() => setSelectedStudent(null)}
                className="absolute top-4 right-4 p-2 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 pb-6 -mt-12 flex flex-col items-center">
              <div className="w-24 h-24 rounded-full border-4 border-white shadow-md bg-gray-100 overflow-hidden mb-3">
                {selectedStudent.profile_image ? (
                  <img
                    src={selectedStudent.profile_image.startsWith("http") ? selectedStudent.profile_image : `${API_BASE}${selectedStudent.profile_image}`}
                    alt={selectedStudent.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-gray-400 bg-gray-200">
                    {selectedStudent.name.charAt(0)}
                  </div>
                )}
              </div>
              <h2 className="text-xl font-bold text-gray-900 text-center leading-tight">{selectedStudent.name}</h2>
              <p className="text-sm text-gray-500 mb-4">{selectedStudent.user_id}</p>

              {/* OVERALL GRADE */}
              <div className="flex gap-4 w-full justify-center mb-6">
                <div className={`text-center px-4 py-2 rounded-xl border flex flex-col items-center justify-center min-w-[100px]
                    ${(selectedStudent.overall_grade || 0) < 30 
                        ? 'bg-red-50 border-red-100 text-red-700' 
                        : (selectedStudent.overall_grade || 0) < 60
                        ? 'bg-amber-50 border-amber-100 text-amber-700'
                        : 'bg-emerald-50 border-emerald-100 text-emerald-700'
                    }
                `}>
                  <p className="text-[10px] uppercase font-bold opacity-70 mb-0.5">Overall Grade</p>
                  <div className="flex items-center gap-1">
                    <GraduationCap className="w-4 h-4" />
                    <p className="text-lg font-bold">{selectedStudent.overall_grade || 0}%</p>
                  </div>
                </div>
              </div>

              <div className="w-full space-y-3 mb-6">
                <div className="flex items-center gap-3 text-gray-700 bg-gray-50 p-3 rounded-xl">
                  <Mail className="w-5 h-5 text-gray-400 shrink-0" />
                  <span className="text-sm truncate">{selectedStudent.email}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-700 bg-gray-50 p-3 rounded-xl">
                  <Phone className="w-5 h-5 text-gray-400 shrink-0" />
                  <span className="text-sm">{selectedStudent.phone_number || "No phone provided"}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-700 bg-gray-50 p-3 rounded-xl">
                  <Calendar className="w-5 h-5 text-gray-400 shrink-0" />
                  <span className="text-sm">{selectedStudent.date_of_birth ? new Date(selectedStudent.date_of_birth).toLocaleDateString("en-GB") : "DOB not available"}</span>
                </div>
              </div>
              <div className="flex gap-3 w-full">
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="w-full py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- LOW PERFORMANCE ALERT MODAL --- */}
      {showAttentionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 animate-fade-in">
           <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[80vh]">
              {/* Modal Header */}
              <div className="p-5 border-b flex justify-between items-center bg-red-50">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-red-100 rounded-lg">
                       <AlertCircle className="w-5 h-5 text-red-600" />
                    </div>
                    <div>
                       <h3 className="font-bold text-gray-900">Needs Attention</h3>
                       <p className="text-xs text-gray-500">Students performing below 30%</p>
                    </div>
                 </div>
                 <button onClick={() => setShowAttentionModal(false)} className="p-2 hover:bg-red-100 rounded-full text-gray-500 hover:text-red-700 transition-colors">
                    <X className="w-5 h-5" />
                 </button>
              </div>

              {/* List */}
              <div className="overflow-y-auto p-4 space-y-3">
                 {lowPerformersList.map(student => (
                    <div key={student._id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-red-100 hover:bg-red-50/30 transition-colors">
                        <div className="relative shrink-0">
                           {student.profile_image ? (
                              <img
                                 src={student.profile_image.startsWith("http") ? student.profile_image : `${API_BASE}${student.profile_image}`}
                                 alt={student.name}
                                 className="w-10 h-10 rounded-full object-cover border border-gray-200"
                              />
                           ) : (
                              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center text-red-600 font-bold text-sm">
                                 {student.name.charAt(0)}
                              </div>
                           )}
                        </div>
                        <div className="flex-1">
                           <h4 className="font-bold text-gray-900 text-sm">{student.name}</h4>
                           <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{student.user_id}</span>
                        </div>
                        <div className="text-right">
                           <span className="text-lg font-bold text-red-600">{student.overall_grade}%</span>
                           <p className="text-[10px] text-gray-400">Score</p>
                        </div>
                    </div>
                 ))}
              </div>

              {/* Footer */}
              <div className="p-4 border-t bg-gray-50">
                 <button onClick={() => setShowAttentionModal(false)} className="w-full py-2.5 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors">
                    Close List
                 </button>
              </div>
           </div>
        </div>
      )}

    </div>
  );
}