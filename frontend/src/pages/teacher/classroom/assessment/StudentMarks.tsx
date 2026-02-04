import  { useState } from 'react';
import { 
  Search, Download, RefreshCw, X, User, Calendar, 
  CheckCircle, AlertTriangle, ChevronRight, Trophy , Clock 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Types ---
interface StudentMarksProps {
  submissions: any[];
  assessment: any;
  onRefresh: () => void;
}

// --- Helper: Status Badge ---
const StatusBadge = ({ status }: { status: string }) => {
  const isTerminated = status === 'TERMINATED';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${
      isTerminated 
        ? 'bg-red-50 text-red-700 border-red-100' 
        : 'bg-emerald-50 text-emerald-700 border-emerald-100'
    }`}>
      {isTerminated ? <AlertTriangle size={12} /> : <CheckCircle size={12} />}
      {status}
    </span>
  );
};

export default function StudentMarks({ submissions, assessment, onRefresh }: StudentMarksProps) {
  // State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSub, setSelectedSub] = useState<any | null>(null);

  // Filter Logic
  const filteredSubmissions = submissions.filter(sub => 
    sub.student?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sub.student?.user_id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate Average Score
  const averageScore = submissions.length > 0 
    ? (submissions.reduce((acc, curr) => acc + (curr.total_score || 0), 0) / submissions.length).toFixed(1)
    : 0;

  return (
    <div className="bg-white rounded-xl border shadow-sm flex flex-col h-full animate-fade-in font-sans">
      
      {/* === HEADER & ACTIONS === */}
      <div className="p-4 sm:p-5 border-b bg-white sticky top-0 z-10 rounded-t-xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-800">Student Results</h3>
            <p className="text-sm text-gray-500 mt-1">
              Avg Score: <span className="font-bold text-teal-600">{averageScore}</span> / {assessment?.total_marks}
            </p>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
             <button onClick={onRefresh} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition" title="Refresh">
               <RefreshCw size={18} />
             </button>
             <button className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-lg transition">
               <Download size={16} /> <span className="hidden sm:inline">Export</span>
             </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input 
            type="text" 
            placeholder="Search student by name or ID..." 
            className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* === DESKTOP TABLE (Hidden on Mobile) === */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs font-semibold tracking-wider sticky top-0">
            <tr>
              <th className="p-4">Student Name</th>
              <th className="p-4">Submitted On</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Score</th>
              <th className="p-4 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredSubmissions.length === 0 ? (
               <tr><td colSpan={5} className="p-8 text-center text-gray-400">No students found matching your search.</td></tr>
            ) : filteredSubmissions.map(sub => (
              <tr key={sub._id} onClick={() => setSelectedSub(sub)} className="hover:bg-gray-50 transition cursor-pointer group">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs">
                      {sub.student?.name?.charAt(0) || 'S'}
                    </div>
                    <div>
                      <div className="font-medium text-gray-900">{sub.student?.name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">{sub.student?.user_id || 'No ID'}</div>
                    </div>
                  </div>
                </td>
                <td className="p-4 text-gray-500">
                  {new Date(sub.submittedAt).toLocaleDateString()} <span className="text-xs text-gray-400">{new Date(sub.submittedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                </td>
                <td className="p-4"><StatusBadge status={sub.status} /></td>
                <td className="p-4 text-right">
                  <span className="font-bold text-gray-900">{sub.total_score}</span>
                  <span className="text-gray-400 text-xs"> / {assessment?.total_marks}</span>
                </td>
                <td className="p-4 text-gray-300 group-hover:text-teal-600">
                  <ChevronRight size={18} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* === MOBILE LIST (Visible on Mobile) === */}
      <div className="md:hidden divide-y divide-gray-100">
        {filteredSubmissions.length === 0 ? (
           <div className="p-8 text-center text-gray-400 text-sm">No students found.</div>
        ) : filteredSubmissions.map(sub => (
          <div 
            key={sub._id} 
            onClick={() => setSelectedSub(sub)}
            className="p-4 flex justify-between items-center active:bg-gray-50 transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center font-bold text-sm">
                {sub.student?.name?.charAt(0) || <User size={16} />}
              </div>
              <div>
                <div className="font-semibold text-gray-900 text-sm">{sub.student?.name || 'Unknown'}</div>
                <div className="text-xs text-gray-500 mb-1">{new Date(sub.submittedAt).toLocaleDateString()}</div>
                <StatusBadge status={sub.status} />
              </div>
            </div>
            
            <div className="flex flex-col items-end gap-1">
              <div className="text-lg font-bold text-gray-800">
                {sub.total_score} <span className="text-xs text-gray-400 font-normal">/ {assessment?.total_marks}</span>
              </div>
              <ChevronRight size={16} className="text-gray-300" />
            </div>
          </div>
        ))}
      </div>

      {/* === MOBILE POP-UP MODAL (Bottom Sheet style) === */}
      <AnimatePresence>
        {selectedSub && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            onClick={() => setSelectedSub(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4"
          >
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="bg-teal-600 p-6 text-white relative">
                 <button onClick={() => setSelectedSub(null)} className="absolute top-4 right-4 p-1 bg-white/20 rounded-full hover:bg-white/30 transition">
                   <X size={20} />
                 </button>
                 
                 <div className="flex flex-col items-center text-center mt-2">
                   <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center text-teal-700 text-3xl font-bold mb-3 shadow-lg">
                      {selectedSub.student?.name?.charAt(0)}
                   </div>
                   <h2 className="text-xl font-bold">{selectedSub.student?.name}</h2>
                   <p className="text-teal-100 text-sm">{selectedSub.student?.user_id || 'ID: N/A'}</p>
                 </div>
              </div>

              {/* Modal Content */}
              <div className="p-6 space-y-6">
                
                {/* Score Big Display */}
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                   <div className="flex items-center gap-3">
                      <div className="p-2 bg-yellow-100 text-yellow-700 rounded-lg">
                        <Trophy size={24} />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase font-bold">Total Score</p>
                        <p className="text-sm text-gray-500">Out of {assessment?.total_marks}</p>
                      </div>
                   </div>
                   <div className="text-3xl font-bold text-gray-900">{selectedSub.total_score}</div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 border rounded-lg">
                    <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><Calendar size={12}/> Date</p>
                    <p className="font-semibold text-gray-800 text-sm">
                      {new Date(selectedSub.submittedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="p-3 border rounded-lg">
                    <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><Clock size={12}/> Time</p>
                    <p className="font-semibold text-gray-800 text-sm">
                      {new Date(selectedSub.submittedAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                </div>

                {/* Status Section */}
                <div>
                   <p className="text-xs text-gray-400 uppercase font-bold mb-2">Submission Status</p>
                   <div className={`p-3 rounded-lg flex items-start gap-3 ${selectedSub.status === 'TERMINATED' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
                      {selectedSub.status === 'TERMINATED' ? <AlertTriangle className="mt-0.5" size={18} /> : <CheckCircle className="mt-0.5" size={18} />}
                      <div>
                        <span className="font-bold text-sm block">{selectedSub.status}</span>
                        <span className="text-xs opacity-80 block mt-1">
                          {selectedSub.status === 'TERMINATED' 
                            ? "This student was flagged for violations during the exam." 
                            : "Assessment submitted successfully without issues."}
                        </span>
                      </div>
                   </div>
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t bg-gray-50">
                <button 
                  onClick={() => setSelectedSub(null)}
                  className="w-full py-3 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-50 transition shadow-sm"
                >
                  Close View
                </button>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}