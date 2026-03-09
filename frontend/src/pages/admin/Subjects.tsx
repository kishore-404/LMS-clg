import { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit, 
  BookOpen, 
  Loader2, 
  FileText, 
  Hash, 
  Clock, 
  Tag,
  Check,
  CalendarDays,
  X,
} from 'lucide-react';
import Table from '../../components/ui/Table';
import Modal from '../../components/ui/Modal';
import { 
  getSubjects, 
  createSubject, 
  updateSubject, 
  deleteSubject 
} from '../../api/AdminApi';

// --- Types ---
interface Subject {
  [key: string]: unknown;
  _id: string; 
  subject_id: number; 
  visual_id?: number; 
  title: string;
  subject_code: string;
  subject_type: string;
  credit_hours: number;
  description?: string;
  createdAt?: string; 
}

interface SubjectFormData {
  title: string;
  subject_code: string;
  subject_type: string;
  credit_hours: string | number; 
  description: string;
}

type FormErrors = Partial<Record<keyof SubjectFormData, string>>;

export default function Subjects() {
  // --- State ---
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [filteredSubjects, setFilteredSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  
  // Mobile Detail Modal State
  const [mobileDetailSubject, setMobileDetailSubject] = useState<Subject | null>(null);

  // Form State
  const [formData, setFormData] = useState<SubjectFormData>({
    title: '',
    subject_code: '',
    subject_type: '',
    credit_hours: '', 
    description: '',
  });
  
  // Validation State
  const [errors, setErrors] = useState<FormErrors>({});

// --- Data Fetching ---
  const fetchSubjects = async () => {
    try {
      setLoading(true);
      const data = await getSubjects();
      
      // 1. SORT: Oldest items first, Newest items last
      const sortedData = data.sort((a: any, b: any) => {
        const dateA = new Date(a.createdAt || 0).getTime();
        const dateB = new Date(b.createdAt || 0).getTime();
        return dateA - dateB; // Ascending order
      });

      // 2. MAP: Assign visual IDs based on the sorted order
      const formattedData = sortedData.map((item: Subject, index: number) => ({
        ...item,
        visual_id: index + 1 
      }));

      setSubjects(formattedData);
      setFilteredSubjects(formattedData);
    } catch (error) {
      console.error("Failed to fetch subjects", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  // --- Search Filtering ---
  useEffect(() => {
    let filtered = subjects;
    if (searchTerm) {
      const lowerTerm = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.title.toLowerCase().includes(lowerTerm) ||
          (s.subject_code && s.subject_code.toLowerCase().includes(lowerTerm)) ||
          s.subject_type.toLowerCase().includes(lowerTerm)
      );
    }
    setFilteredSubjects(filtered);
  }, [subjects, searchTerm]);

  // --- Validation ---
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.title.trim()) {
      newErrors.title = "Subject title is required.";
    } else if (formData.title.length < 3) {
      newErrors.title = "Title must be at least 3 characters long.";
    }

    if (!formData.subject_code.trim()) {
      newErrors.subject_code = "Subject code is required.";
    } else if (formData.subject_code.length < 2) {
      newErrors.subject_code = "Subject code is too short.";
    }

    if (!formData.subject_type.trim()) {
      newErrors.subject_type = "Subject type is required.";
    }

    const credits = Number(formData.credit_hours);
    if (formData.credit_hours === '') {
      newErrors.credit_hours = "Credit hours are required.";
    } else if (isNaN(credits) || credits <= 0) {
      newErrors.credit_hours = "Credit hours must be a valid number greater than 0.";
    }

    if (!formData.description.trim()) {
      newErrors.description = "Description is required.";
    } else if (formData.description.length < 10) {
      newErrors.description = "Description must be at least 10 characters long.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Clear specific error on change
  const handleChange = (field: keyof SubjectFormData, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // --- Handlers ---
  const handleAdd = () => {
    setModalMode('add');
    setErrors({});
    setFormData({ 
      title: '', 
      subject_code: '', 
      subject_type: '', 
      credit_hours: '', 
      description: '',
    });
    setShowModal(true);
  };

  const handleEdit = (subject: Subject) => {
    setModalMode('edit');
    setErrors({});
    setSelectedSubject(subject);
    setFormData({
      title: subject.title,
      subject_code: subject.subject_code || '',
      subject_type: subject.subject_type,
      credit_hours: subject.credit_hours,
      description: subject.description || '',
    });
    setMobileDetailSubject(null); // Close detail modal if open
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setSaving(true);
      const payload = {
        title: formData.title.trim(),
        subject_code: formData.subject_code.trim().toUpperCase(),
        subject_type: formData.subject_type.trim().toUpperCase(),
        credit_hours: Number(formData.credit_hours),
        description: formData.description.trim(),
      };

      if (modalMode === 'add') {
        await createSubject(payload);
      } else if (modalMode === 'edit' && selectedSubject) {
        await updateSubject(selectedSubject.subject_id, payload);
      }

      setShowModal(false);
      fetchSubjects(); 
    } catch (error: any) {
      console.error('Error saving subject:', error);
      const msg = error.response?.data?.message || 'Operation failed';
      alert(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (subject_id: number) => {
    if (!confirm('Are you sure you want to delete this subject? This action cannot be undone.')) return;
    
    try {
      await deleteSubject(subject_id);
      fetchSubjects(); 
      setMobileDetailSubject(null);
    } catch (error: any) {
      console.error('Delete failed', error);
      alert(error.response?.data?.message || 'Failed to delete subject');
    }
  };

  // --- Table Configuration (Desktop) ---
  const columns = [
    { 
      key: 'visual_id', 
      label: 'ID', 
      render: (val: unknown) => (
        <span className="font-mono text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded border border-gray-200">
          #{String(val)}
        </span>
      ) 
    },
    {
      key: 'title',
      label: 'Subject Details',
      render: (_: unknown, row: Record<string, unknown>) => {
        const s = row as unknown as Subject;
        return (
          <div className="flex items-start gap-3">
            <div className="mt-1 w-10 h-10 bg-blue-50 text-[#137ec2] rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm border border-blue-100">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <p className="font-semibold text-gray-900">{s.title}</p>
              {s.description ? (
                <p className="text-xs text-gray-500 line-clamp-1 max-w-xs">{s.description}</p>
              ) : (
                <span className="text-xs text-gray-400 italic">No description</span>
              )}
            </div>
          </div>
        );
      },
    },
    { 
      key: 'subject_code', 
      label: 'Code',
      render: (val: unknown) => (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-purple-50 text-purple-700 border border-purple-100">
          <Hash className="w-3 h-3 mr-1" />
          {String(val || 'N/A')}
        </span>
      )
    },
    { 
      key: 'subject_type', 
      label: 'Type',
      render: (val: unknown) => (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
          <Tag className="w-3 h-3 mr-1" />
          {String(val)}
        </span>
      )
    },
    { 
      key: 'credit_hours', 
      label: 'Credits',
      render: (val: unknown) => (
        <div className="flex items-center gap-1.5 text-gray-700 font-medium text-sm">
          <Clock className="w-4 h-4 text-gray-400" />
          <span>{String(val)} Hrs</span>
        </div>
      )
    },
    { 
      key: 'createdAt', 
      label: 'Date Joined', 
      render: (val: unknown) => (
        <div className="flex items-center gap-1.5 text-gray-600 text-sm">
          <CalendarDays className="w-4 h-4 text-gray-400" />
          <span>{val ? new Date(String(val)).toLocaleDateString() : 'N/A'}</span>
        </div>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_: unknown, row: Record<string, unknown>) => {
        const s = row as unknown as Subject;
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={(e) => { e.stopPropagation(); handleEdit(s); }}
              className="p-2 hover:bg-blue-50 text-blue-600 rounded-lg transition-all hover:shadow-sm border border-transparent hover:border-blue-100"
              title="Edit Subject"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); handleDelete(s.subject_id); }}
              className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-all hover:shadow-sm border border-transparent hover:border-red-100"
              title="Delete Subject"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-200px)]">
        <div className="flex flex-col items-center gap-4 p-8 bg-white rounded-2xl shadow-sm border border-gray-100">
            <Loader2 className="w-10 h-10 animate-spin text-[#137ec2]" />
            <p className="text-gray-500 text-sm font-medium animate-pulse">Loading Subjects...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-200/60">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#137ec2]" />
            Subjects
          </h1>
          <p className="text-gray-500 text-sm mt-1 ml-8">
            Manage academic curriculum, modules, and credit hours.
          </p>
        </div>
        <button
          onClick={handleAdd}
          className="flex justify-center items-center gap-2 bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] transition-all shadow-md hover:shadow-lg active:scale-95 font-medium text-sm group"
        >
          <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* Main Content Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 overflow-hidden">
        
        {/* Toolbar */}
        <div className="p-4 border-b border-gray-100 bg-gray-50/30 flex flex-col sm:flex-row gap-4 justify-between items-center">
          <div className="relative max-w-md w-full">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search by title, code or type..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all placeholder:text-gray-400 hover:border-gray-300"
            />
          </div>
          <div className="text-xs text-gray-500 font-medium px-2">
            Total Subjects: <span className="text-[#137ec2] font-bold text-sm">{filteredSubjects.length}</span>
          </div>
        </div>

        {/* --- DESKTOP VIEW (Table) --- */}
        <div className="hidden md:block overflow-x-auto min-h-[400px]">
           <Table columns={columns} data={filteredSubjects as unknown as Record<string, unknown>[]} />
        </div>

        {/* --- MOBILE VIEW (Compact Cards) --- */}
        <div className="md:hidden bg-gray-50/50 p-4 space-y-3">
          {filteredSubjects.length > 0 ? (
            filteredSubjects.map((s) => (
              <div 
                key={s.subject_id} 
                onClick={() => setMobileDetailSubject(s)}
                className="bg-white rounded-xl p-4 shadow-sm border border-gray-200 active:scale-[0.98] transition-transform cursor-pointer flex justify-between items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 text-[#137ec2] rounded-lg flex items-center justify-center font-bold text-lg border border-blue-100">
                    {s.title.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 leading-tight text-sm">{s.title}</h3>
                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 border border-gray-200">
                      {s.subject_code || 'N/A'}
                    </span>
                  </div>
                </div>
                
                {/* Arrow Icon indicating clickable */}
                <div className="text-gray-300">
                   <span className="text-[10px] font-mono bg-gray-50 px-2 py-1 rounded-full">#{s.visual_id}</span>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 flex flex-col items-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Search className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-gray-900 font-bold text-lg">No subjects found</h3>
              <p className="text-gray-500 text-sm mt-1">Try creating a new subject</p>
            </div>
          )}
        </div>
      </div>

      {/* --- CREATE / EDIT MODAL --- */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={modalMode === 'add' ? 'Create New Subject' : 'Edit Subject Details'}
        maxWidth="lg"
        closeOnOverlayClick={false}
      >
        <div className="space-y-5 py-4">
          {/* Title Input */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
              Subject Title <span className="text-red-500">*</span>
            </label>
            <div className="relative group">
              <BookOpen className={`absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 transition-colors ${errors.title ? 'text-red-400' : 'text-gray-400 group-focus-within:text-[#137ec2]'}`} />
              <input
                type="text"
                placeholder="e.g. Advanced Mathematics"
                value={formData.title}
                onChange={(e) => handleChange('title', e.target.value)}
                className={`w-full pl-10 pr-4 py-3 bg-white border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm font-medium text-gray-900 placeholder:text-gray-400 ${
                  errors.title 
                    ? 'border-red-500 focus:ring-red-200 focus:border-red-500' 
                    : 'border-gray-300 hover:border-gray-400 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'
                }`}
              />
            </div>
            {errors.title && <p className="text-red-500 text-xs mt-1.5 ml-1">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Subject Code */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
                Subject Code <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <Hash className={`absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 transition-colors ${errors.subject_code ? 'text-red-400' : 'text-gray-400 group-focus-within:text-[#137ec2]'}`} />
                <input
                  type="text"
                  placeholder="e.g. CS101"
                  value={formData.subject_code}
                  onChange={(e) => handleChange('subject_code', e.target.value.toUpperCase())}
                  className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm uppercase placeholder:normal-case font-mono ${
                    errors.subject_code
                      ? 'border-red-500 focus:ring-red-200 focus:border-red-500'
                      : 'border-gray-300 hover:border-gray-400 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'
                  }`}
                />
              </div>
              {errors.subject_code && <p className="text-red-500 text-xs mt-1.5 ml-1">{errors.subject_code}</p>}
            </div>

            {/* Subject Type */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
                Type <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <Tag className={`absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 transition-colors ${errors.subject_type ? 'text-red-400' : 'text-gray-400 group-focus-within:text-[#137ec2]'}`} />
                <input
                  type="text"
                  placeholder="e.g. AR, ME, CORE"
                  value={formData.subject_type}
                  onChange={(e) => handleChange('subject_type', e.target.value.toUpperCase())}
                  className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm uppercase placeholder:normal-case ${
                    errors.subject_type
                      ? 'border-red-500 focus:ring-red-200 focus:border-red-500'
                      : 'border-gray-300 hover:border-gray-400 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'
                  }`}
                />
              </div>
              {errors.subject_type && <p className="text-red-500 text-xs mt-1.5 ml-1">{errors.subject_type}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Credits */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
                Credit Hours <span className="text-red-500">*</span>
              </label>
              <div className="relative group">
                <Clock className={`absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 transition-colors ${errors.credit_hours ? 'text-red-400' : 'text-gray-400 group-focus-within:text-[#137ec2]'}`} />
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 3"
                  value={formData.credit_hours}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleChange('credit_hours', val === '' ? '' : val);
                  }}
                  className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm ${
                    errors.credit_hours
                      ? 'border-red-500 focus:ring-red-200 focus:border-red-500'
                      : 'border-gray-300 hover:border-gray-400 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'
                  }`}
                />
              </div>
              {errors.credit_hours && <p className="text-red-500 text-xs mt-1.5 ml-1">{errors.credit_hours}</p>}
            </div>
            
            {/* Empty div for layout balance */}
            <div className="hidden sm:block"></div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">
              Description <span className="text-red-500">*</span>
            </label>
            <div className="relative group">
              <FileText className={`absolute left-3.5 top-3.5 w-4 h-4 transition-colors ${errors.description ? 'text-red-400' : 'text-gray-400 group-focus-within:text-[#137ec2]'}`} />
              <textarea
                rows={3}
                placeholder="Brief description of the subject..."
                value={formData.description}
                onChange={(e) => handleChange('description', e.target.value)}
                className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm resize-none ${
                  errors.description
                    ? 'border-red-500 focus:ring-red-200 focus:border-red-500'
                    : 'border-gray-300 hover:border-gray-400 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'
                }`}
              />
            </div>
            {errors.description && <p className="text-red-500 text-xs mt-1.5 ml-1">{errors.description}</p>}
          </div>

          {/* Modal Actions */}
          <div className="flex gap-3 pt-6 border-t border-gray-100 mt-2">
            <button
              onClick={() => setShowModal(false)}
              className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium text-sm"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 px-4 py-3 bg-[#002147] text-white rounded-xl hover:bg-[#003366] transition-colors font-medium text-sm shadow-md shadow-blue-900/10 flex justify-center items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {saving ? 'Saving...' : (modalMode === 'add' ? 'Create Subject' : 'Save Changes')}
            </button>
          </div>
        </div>
      </Modal>

      {/* --- MOBILE DETAIL MODAL --- */}
      {mobileDetailSubject && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 md:hidden animate-fade-in">
            <div className="bg-white w-full rounded-2xl shadow-2xl overflow-hidden animate-slide-up max-w-sm mx-auto">
                {/* Header */}
                <div className="bg-gradient-to-br from-[#002147] to-[#003366] p-6 text-white relative">
                    <button 
                        onClick={() => setMobileDetailSubject(null)} 
                        className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors backdrop-blur-md"
                    >
                        <X className="w-5 h-5 text-white" />
                    </button>
                    <div className="flex flex-col items-center">
                        <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-4xl font-bold mb-4 shadow-inner border border-white/30 text-white">
                            {mobileDetailSubject.title.charAt(0).toUpperCase()}
                        </div>
                        <h2 className="text-xl font-bold text-center leading-tight">{mobileDetailSubject.title}</h2>
                        <span className="inline-block mt-2 px-3 py-1 bg-white/10 rounded-full text-xs font-medium font-mono backdrop-blur-md border border-white/20">
                            {mobileDetailSubject.subject_code}
                        </span>
                    </div>
                </div>

                {/* Details Body */}
                <div className="p-6 space-y-5">
                    <div className="flex items-center gap-4 text-gray-700">
                        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0"> 
                            <Tag className="w-5 h-5" /> 
                        </div>
                        <div> 
                            <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Type</p> 
                            <p className="font-medium text-sm">{mobileDetailSubject.subject_type}</p> 
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-4 text-gray-700">
                        <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-[#137ec2] shrink-0"> 
                            <Clock className="w-5 h-5" /> 
                        </div>
                        <div> 
                            <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Credit Hours</p> 
                            <p className="font-medium text-sm">{mobileDetailSubject.credit_hours} Hours</p> 
                        </div>
                    </div>

                    <div className="flex items-center gap-4 text-gray-700">
                        <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600 shrink-0"> 
                            <CalendarDays className="w-5 h-5" /> 
                        </div>
                        <div> 
                            <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Date Joined</p> 
                            <p className="font-medium text-sm">
                                {mobileDetailSubject.createdAt ? new Date(mobileDetailSubject.createdAt).toLocaleDateString() : 'N/A'}
                            </p> 
                        </div>
                    </div>

                    {mobileDetailSubject.description && (
                        <div className="bg-gray-50 p-4 rounded-xl text-sm text-gray-600 border border-gray-100 leading-relaxed">
                            {mobileDetailSubject.description}
                        </div>
                    )}
                </div>

                {/* Action Buttons */}
                <div className="p-4 bg-gray-50 border-t border-gray-100 grid grid-cols-2 gap-3">
                    <button 
                        onClick={() => handleEdit(mobileDetailSubject)} 
                        className="flex items-center justify-center gap-2 py-3 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 shadow-sm transition-colors active:scale-95"
                    > 
                        <Edit className="w-4 h-4 text-[#137ec2]" /> Edit 
                    </button>
                    <button 
                        onClick={() => handleDelete(mobileDetailSubject.subject_id)} 
                        className="flex items-center justify-center gap-2 py-3 bg-red-50 text-red-600 font-medium rounded-xl hover:bg-red-100 transition-colors active:scale-95 border border-transparent"
                    > 
                        <Trash2 className="w-4 h-4" /> Delete 
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}