import  { useState, useEffect } from 'react';
import { 
  Search, Filter, Calendar, Download, RefreshCw, 
  ChevronLeft, ChevronRight, LayoutList, List, 
  Activity, Shield, Trash2, Edit, UserPlus, LogIn, 
  Eye, FileText, Globe
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { getActivityLogs } from '../../api/AdminApi'; // Check path

// --- TYPES ---
interface LogUser {
  _id: string;
  name: string;
  role: string;
  user_id: string;
  profile_image?: string;
}

interface ActivityLog {
  _id: string;
  user: LogUser;
  action: string;
  description: string;
  target_model?: string;
  ip_address?: string;
  user_agent?: string;
  createdAt: string;
}

interface PaginationData {
  total: number;
  page: number;
  pages: number;
}

// --- CONSTANTS ---
const ACTION_TYPES = ['ALL', 'LOGIN', 'CREATE_USER', 'DELETE_USER', 'UPDATE_USER', 'CREATE_BATCH', 'DELETE_BATCH'];

const getActionColor = (action: string) => {
  if (action.includes('DELETE')) return 'bg-red-50 text-red-700 border-red-200';
  if (action.includes('CREATE')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (action.includes('UPDATE')) return 'bg-amber-50 text-amber-700 border-amber-200';
  if (action.includes('LOGIN')) return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-gray-50 text-gray-600 border-gray-200';
};

const getActionIcon = (action: string) => {
  if (action.includes('DELETE')) return <Trash2 className="w-3.5 h-3.5" />;
  if (action.includes('CREATE')) return <UserPlus className="w-3.5 h-3.5" />;
  if (action.includes('UPDATE')) return <Edit className="w-3.5 h-3.5" />;
  if (action.includes('LOGIN')) return <LogIn className="w-3.5 h-3.5" />;
  return <Activity className="w-3.5 h-3.5" />;
};

// ============================================================================
// COMPONENT: ACTIVITY LOGS
// ============================================================================
export default function ActivityLogs() {
  
  // State
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [pagination, setPagination] = useState<PaginationData>({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  
  // Filters
  const [filterAction, setFilterAction] = useState('ALL');
 
  
  useEffect(() => {
    fetchLogs();
  }, [pagination.page, filterAction]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await getActivityLogs({
        page: pagination.page,
        limit: 15,
        action: filterAction,
      });
      setLogs(data.logs);
      setPagination(data.pagination);
    } catch (error) {
      console.error("Failed to fetch logs", error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    // Simple CSV Export Logic
    const headers = ["Date", "User", "Action", "Description", "IP Address"];
    const rows = logs.map(log => [
      format(new Date(log.createdAt), 'yyyy-MM-dd HH:mm:ss'),
      log.user?.name || 'Unknown',
      log.action,
      `"${log.description}"`,
      log.ip_address || 'N/A'
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `activity_log_${new Date().toISOString()}.csv`);
    document.body.appendChild(link);
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#f8f9fc] p-4 sm:p-6 lg:p-8 font-sans text-[#202020]">
      
      {/* --- HEADER --- */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
              <Shield className="w-8 h-8 text-[#002147]" />
              Audit Log
            </h1>
            <p className="text-gray-500 mt-1 text-sm">
              Track and monitor all administrative actions and security events across the platform.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors shadow-sm"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button 
              onClick={fetchLogs}
              className="p-2 bg-[#002147] text-white rounded-lg hover:bg-[#003366] transition-colors shadow-md"
              title="Refresh Logs"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* --- CONTROLS --- */}
      <div className="max-w-7xl mx-auto mb-6 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex flex-col lg:flex-row gap-4 justify-between items-center">
          
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto">
            {/* Search */}
            <div className="relative group">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-[#002147] transition-colors" />
              <input 
                type="text" 
                placeholder="Search description..." 
                className="w-full sm:w-64 pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#002147]/20 focus:border-[#002147] transition-all"
              />
            </div>

            {/* Action Dropdown */}
            <div className="relative">
              <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select 
                value={filterAction}
                onChange={(e) => { setFilterAction(e.target.value); setPagination({...pagination, page: 1}); }}
                className="w-full sm:w-48 pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-[#002147]/20 focus:border-[#002147] cursor-pointer"
              >
                {ACTION_TYPES.map(action => (
                  <option key={action} value={action}>{action.replace('_', ' ')}</option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none border-l pl-2 border-gray-300">
                <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] border-t-gray-500"></div>
              </div>
            </div>
          </div>

          {/* View Toggles */}
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button 
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                viewMode === 'table' ? 'bg-white text-[#002147] shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <LayoutList className="w-4 h-4" /> List
            </button>
            <button 
              onClick={() => setViewMode('timeline')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                viewMode === 'timeline' ? 'bg-white text-[#002147] shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <List className="w-4 h-4" /> Timeline
            </button>
          </div>
        </div>
      </div>

      {/* --- CONTENT --- */}
      <div className="max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div 
              key="loader"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-gray-200 border-dashed"
            >
              <RefreshCw className="w-8 h-8 text-[#002147] animate-spin mb-4" />
              <p className="text-gray-500 font-medium">Retrieving audit trail...</p>
            </motion.div>
          ) : logs.length === 0 ? (
            <motion.div 
              key="empty"
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center py-20 bg-white rounded-xl border border-gray-200 border-dashed"
            >
              <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <FileText className="w-8 h-8 text-gray-300" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">No logs found</h3>
              <p className="text-gray-500 mt-1">Try adjusting your filters.</p>
            </motion.div>
          ) : viewMode === 'table' ? (
            // === TABLE VIEW ===
            <motion.div 
              key="table"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="px-6 py-4 w-48">User</th>
                      <th className="px-6 py-4 w-40">Action</th>
                      <th className="px-6 py-4">Description</th>
                      <th className="px-6 py-4 w-48">Date & Time</th>
                      <th className="px-6 py-4 w-32 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {logs.map((log) => (
                      <tr key={log._id} className="hover:bg-[#f8f9fc] transition-colors group">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#002147] flex items-center justify-center text-white text-xs font-bold">
                              {log.user?.name?.[0] || '?'}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{log.user?.name || 'Unknown'}</p>
                              <p className="text-xs text-gray-500">{log.user?.role || 'System'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${getActionColor(log.action)}`}>
                            {getActionIcon(log.action)}
                            {log.action}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {log.description}
                          {log.target_model && (
                            <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded border border-gray-200">
                              {log.target_model}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-gray-500 font-mono text-xs">
                          {format(new Date(log.createdAt), 'MMM dd, yyyy HH:mm:ss')}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button className="text-gray-400 hover:text-[#002147] transition-colors p-1 hover:bg-gray-100 rounded">
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          ) : (
            // === TIMELINE VIEW ===
            <motion.div 
              key="timeline"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative pl-8 space-y-8 before:absolute before:left-[19px] before:top-2 before:bottom-0 before:w-0.5 before:bg-gray-200"
            >
              {logs.map((log) => (
                <div key={log._id} className="relative group">
                  {/* Timeline Dot */}
                  <div className={`absolute -left-[27px] top-1.5 w-4 h-4 rounded-full border-2 border-white shadow-sm z-10 ${
                    log.action.includes('DELETE') ? 'bg-red-500' : 
                    log.action.includes('CREATE') ? 'bg-emerald-500' : 'bg-[#002147]'
                  }`}></div>
                  
                  <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-gray-900">{log.user?.name}</span>
                          <span className="text-gray-400 text-sm">performed</span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded ${getActionColor(log.action)} border-0`}>
                            {log.action}
                          </span>
                        </div>
                        <p className="text-gray-600 mb-3">{log.description}</p>
                        
                        <div className="flex items-center gap-4 text-xs text-gray-400">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(log.createdAt), 'PPpp')}
                          </span>
                          {log.ip_address && (
                            <span className="flex items-center gap-1">
                              <Globe className="w-3 h-3" />
                              {log.ip_address}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {/* Avatar for visual context */}
                      <div className="hidden sm:block">
                         <div className="w-10 h-10 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 border border-gray-100">
                            {getActionIcon(log.action)}
                         </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- PAGINATION --- */}
        {!loading && logs.length > 0 && (
          <div className="flex items-center justify-between mt-8 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="text-sm text-gray-500">
              Page <span className="font-bold text-gray-900">{pagination.page}</span> of {pagination.pages}
              <span className="mx-2">•</span>
              Total <span className="font-bold text-gray-900">{pagination.total}</span> events
            </div>
            
            <div className="flex gap-2">
              <button 
                onClick={() => setPagination(prev => ({...prev, page: Math.max(1, prev.page - 1)}))}
                disabled={pagination.page === 1}
                className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
              <button 
                onClick={() => setPagination(prev => ({...prev, page: Math.min(pagination.pages, prev.page + 1)}))}
                disabled={pagination.page === pagination.pages}
                className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}