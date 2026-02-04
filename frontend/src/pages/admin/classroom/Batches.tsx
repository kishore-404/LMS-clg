import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ChevronRight, Users, Plus, Trash2, GraduationCap, Loader2, X, Check, Edit2 } from 'lucide-react';
import { getBatches, deleteBatch, createBatch, updateBatch } from '../../../api/AdminApi'; 

// --- Types ---

// 1. Expected format from API (MongoDB)
interface ApiBatchResponse {
  _id: string;
  id?: string;
  batch_year: string;
  year?: string;
  total_students?: number;
  total_classes?: number;
  status?: 'Upcoming' | 'Active' | 'Completed';
}

// 2. Internal Frontend Format
export interface Batch {
  id: string;
  year: string;
  total_students: number;
  total_classes: number;
  status: 'Upcoming' | 'Active' | 'Completed';
}

export default function Batches() {
  const navigate = useNavigate();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [batchYearInput, setBatchYearInput] = useState('');
  const [batchStatusInput, setBatchStatusInput] = useState<'Upcoming' | 'Active' | 'Completed'>('Upcoming'); 
  const [editingId, setEditingId] = useState<string | null>(null); 
  const [saving, setSaving] = useState(false);

  // --- Helpers ---

  // Helper: Normalize API data to Frontend format
  const normalizeBatch = (data: ApiBatchResponse): Batch => {
    return {
      id: data._id || data.id || '',           // Handle MongoDB _id
      year: data.batch_year || data.year || '', // Handle DB field naming
      total_students: data.total_students || 0,
      total_classes: data.total_classes || 0,
      status: data.status || 'Upcoming'
    };
  };

  // --- Fetch Data ---
  const fetchData = useCallback(async () => {
    try {
      // Only show full loader on initial load
      if (batches.length === 0) setLoading(true);
      
      const data = await getBatches();
      
      // Normalize Data
      const formatted = Array.isArray(data) ? data.map(normalizeBatch) : [];
      setBatches(formatted);
    } catch (error) {
      console.error("Failed to fetch batches", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- Handlers ---

  const handleSelectBatch = (batch: Batch) => {
    // Navigate to details page (e.g. /admin/batches/2024-2025)
    navigate(`${batch.year}`, { state: { batch } });
  };

  const openCreateModal = () => {
    setEditingId(null);
    setBatchYearInput('');
    setBatchStatusInput('Upcoming');
    setShowModal(true);
  };

  const openEditModal = (e: React.MouseEvent, batch: Batch) => {
    e.stopPropagation(); 
    setEditingId(batch.id);
    setBatchYearInput(batch.year);
    setBatchStatusInput(batch.status);
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!batchYearInput.trim()) return alert("Please enter a valid year (e.g., 2025-2026)");
    
    try {
      setSaving(true);
      
      const payload = { 
        batch_year: batchYearInput, 
        status: batchStatusInput 
      };
      
      if (editingId) {
        // UPDATE
        await updateBatch(editingId, payload);
      } else {
        // CREATE
        await createBatch(payload);
      }

      // Close and Refresh
      setShowModal(false);
      resetForm();
      fetchData(); 
    } catch (error: any) {
      console.error("Save Batch Error:", error);
      alert(error.response?.data?.message || "Operation failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    
    if (window.confirm('Are you sure? This will delete the batch and potentially unlink associated classes.')) {
      try {
        await deleteBatch(id);
        // Optimistic update: remove from UI immediately
        setBatches(prev => prev.filter(b => b.id !== id));
      } catch (error) {
        console.error("Delete Error:", error);
        alert("Failed to delete batch");
      }
    }
  };

  const resetForm = () => {
    setBatchYearInput('');
    setBatchStatusInput('Upcoming');
    setEditingId(null);
  };

  // --- Render Helpers ---

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'Active': return 'bg-green-100 text-green-700 border-green-200';
      case 'Completed': return 'bg-gray-100 text-gray-700 border-gray-200';
      default: return 'bg-blue-50 text-blue-700 border-blue-200'; // Upcoming
    }
  };

  if (loading) {
    return <div className="flex justify-center h-64 items-center"><Loader2 className="animate-spin text-[#137ec2] w-8 h-8" /></div>;
  }

  return (
    <div className="space-y-8 animate-fade-in relative min-h-screen">
      
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Academic Batches</h1>
          <p className="text-gray-500 text-sm mt-1">Manage academic years, enrollments, and curriculum cycles.</p>
        </div>
        <button 
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] transition-all shadow-sm hover:shadow-md active:scale-95 font-medium text-sm group"
        >
          <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
          <span>Create New Batch</span>
        </button>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        
        {batches.map((batch) => (
          <div 
            key={batch.id} 
            onClick={() => handleSelectBatch(batch)}
            className="bg-white rounded-xl p-5 shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group relative flex flex-col justify-between"
          >
            {/* Top Row */}
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-blue-50 text-[#137ec2] rounded-xl flex items-center justify-center border border-blue-100 group-hover:bg-[#137ec2] group-hover:text-white transition-colors duration-300">
                <Calendar className="w-6 h-6" />
              </div>
              
              {/* Actions */}
              <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={(e) => openEditModal(e, batch)}
                  className="p-2 text-gray-400 hover:text-[#137ec2] hover:bg-blue-50 rounded-lg transition-colors"
                  title="Edit Batch"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={(e) => handleDelete(e, batch.id)}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Delete Batch"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            {/* Content */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-lg font-bold text-gray-900">{batch.year}</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${getStatusBadge(batch.status)}`}>
                  {batch.status}
                </span>
              </div>
              <p className="text-gray-500 text-xs mb-4">Academic Cycle</p>
              
              <div className="grid grid-cols-2 gap-3 py-3 border-t border-b border-gray-50">
                <div className="flex flex-col">
                  <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">Students</span>
                  <div className="flex items-center gap-1.5 text-gray-700 font-semibold mt-0.5">
                    <Users className="w-3.5 h-3.5 text-gray-400" />
                    <span>{batch.total_students}</span>
                  </div>
                </div>
                <div className="flex flex-col border-l border-gray-50 pl-3">
                  <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">Classes</span>
                  <div className="flex items-center gap-1.5 text-gray-700 font-semibold mt-0.5">
                    <GraduationCap className="w-3.5 h-3.5 text-gray-400" />
                    <span>{batch.total_classes}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-4 flex items-center justify-between text-xs font-medium text-[#137ec2] group-hover:text-[#003366] transition-colors">
              <span>View Classes</span>
              <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        ))}
        
        {/* Empty State / Add Card */}
        <button 
          onClick={openCreateModal}
          className="border-2 border-dashed border-gray-300 rounded-xl p-6 flex flex-col items-center justify-center text-gray-400 hover:border-[#137ec2] hover:text-[#137ec2] hover:bg-blue-50/30 transition-all cursor-pointer min-h-[240px] group"
        >
          <div className="w-14 h-14 rounded-full bg-gray-50 flex items-center justify-center mb-3 group-hover:bg-white group-hover:shadow-sm transition-all">
            <Plus className="w-7 h-7" />
          </div>
          <span className="font-semibold text-sm">Add New Academic Year</span>
        </button>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 transform transition-all scale-100">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold text-gray-900">
                {editingId ? "Edit Batch" : "New Batch"}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-gray-100 rounded-full transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            
            <div className="space-y-5">
              {/* Year Input */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Academic Year</label>
                <input 
                  type="text" 
                  placeholder="e.g. 2026-2027"
                  value={batchYearInput}
                  onChange={(e) => setBatchYearInput(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#137ec2] focus:border-[#137ec2] outline-none transition-all"
                />
              </div>

              {/* Status Dropdown */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Status</label>
                <div className="relative">
                  <select
                    value={batchStatusInput}
                    onChange={(e) => setBatchStatusInput(e.target.value as any)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#137ec2] focus:border-[#137ec2] outline-none appearance-none bg-white transition-all cursor-pointer"
                  >
                    <option value="Upcoming">Upcoming</option>
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                    <ChevronRight className="h-4 w-4 rotate-90" />
                  </div>
                </div>
              </div>

              <button 
                onClick={handleSubmit}
                disabled={saving}
                className="w-full bg-[#002147] text-white py-2.5 rounded-lg font-medium hover:bg-[#003366] active:bg-[#001a38] flex justify-center items-center gap-2 mt-4 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {editingId ? "Update Batch" : "Create Batch"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}