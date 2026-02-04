import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {  ChevronLeft, Search, Mail, Phone,  Download } from 'lucide-react';
import { getEnrolledStudents } from '../../../api/TeacherApi';

interface Student {
  _id: string;
  user_id: string; // Roll No
  name: string;
  email: string;
  phone_number: string;
  profile_image?: string;
}

export default function ClassroomStudents() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (courseId) fetchStudents();
  }, [courseId]);

  const fetchStudents = async () => {
    try {
      const data = await getEnrolledStudents(courseId!);
      setStudents(data);
    } catch (error) {
      console.error("Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.user_id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 lg:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Navigation */}
        <button 
          onClick={() => navigate(-1)} 
          className="flex items-center text-sm text-gray-500 hover:text-blue-600 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> Back to Classes
        </button>

        {/* Header with Stats */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
           <div>
              <h1 className="text-2xl font-bold text-gray-900">Student Roster</h1>
              <p className="text-gray-500 mt-1">
                Total Enrolled: <span className="font-semibold text-gray-900">{students.length}</span>
              </p>
           </div>
           
           <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="relative flex-1 md:w-64">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input 
                  type="text" 
                  placeholder="Search by name or roll no..." 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 pr-4 py-2 w-full border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>
              <button className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600" title="Export List">
                <Download className="w-5 h-5" />
              </button>
           </div>
        </div>

        {/* Students Table/List */}
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          {loading ? (
             <div className="p-12 flex justify-center"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold tracking-wider">
                    <th className="px-6 py-4">Student</th>
                    <th className="px-6 py-4">Contact Info</th>
                    <th className="px-6 py-4">Roll Number</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredStudents.length > 0 ? filteredStudents.map((student) => (
                    <tr key={student._id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {student.profile_image ? (
                             <img src={student.profile_image} alt="" className="w-10 h-10 rounded-full object-cover border border-gray-200" />
                          ) : (
                             <div className="w-10 h-10 rounded-full bg-[#002147] text-white flex items-center justify-center font-bold">
                               {student.name.charAt(0)}
                             </div>
                          )}
                          <div>
                            <p className="font-semibold text-gray-900">{student.name}</p>
                            <p className="text-xs text-gray-500">Student</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                             <Mail className="w-3.5 h-3.5 text-gray-400" /> {student.email}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                             <Phone className="w-3.5 h-3.5 text-gray-400" /> {student.phone_number || 'N/A'}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                         <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-sm font-medium bg-gray-100 text-gray-800 border border-gray-200">
                           {student.user_id}
                         </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                         <button className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline">
                           View Profile
                         </button>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                        No students found matching your criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}