import { useState, useEffect, useRef } from 'react';
import { Plus, Search, Trash2, Edit, X, Calendar, Mail, Phone, Upload, Loader2, Camera, Check } from 'lucide-react';
import Cropper from 'react-easy-crop';
import type { Point, Area } from "react-easy-crop";
import Table from '../../components/ui/Table';
import Modal from '../../components/ui/Modal';
import { 
  getTeachers, 
  createTeacher, 
  updateTeacher, 
  deleteTeacher, 
} from '../../api/AdminApi'; 

// Access env variable for image display
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// --- Helper: Smart Image URL Handler ---
const getImageUrl = (path: string | undefined | null) => {
  if (!path) return null;
  if (path.startsWith('http') || path.startsWith('https')) {
    return path; // Cloudinary URL
  }
  return `${API_BASE}${path}`; // Local server path
};

// --- Helper: Generate Cropped Image Blob ---
const getCroppedImgBlob = async (imageSrc: string, pixelCrop: Area): Promise<Blob | null> => {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => { image.onload = resolve; });

  const canvas = document.createElement('canvas');
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext('2d');

  if (!ctx) return null;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob);
    }, 'image/jpeg');
  });
};

// --- Types ---
interface User {
  [key: string]: unknown;
  id: string; 
  email: string;
  full_name: string;
  role: 'student' | 'teacher' | 'admin';
  phone?: string;
  date_of_birth?: string;
  profile_image?: string;
  created_at: string;
}

export default function Teachers() {
  const [teachers, setTeachers] = useState<User[]>([]);
  const [filteredTeachers, setFilteredTeachers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [selectedTeacher, setSelectedTeacher] = useState<User | null>(null);
  const [mobileDetailUser, setMobileDetailUser] = useState<User | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    user_id: '',
    email: '',
    full_name: '',
    phone: '',
    date_of_birth: '',
    created_at: '', 
  });
  
  // Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // 1. Name Validation: Should not contain numbers
    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Name is required';
    } else if (/\d/.test(formData.full_name)) {
      newErrors.full_name = 'Name cannot contain numbers';
    }

    // 2. Email Validation: Must end with @loyolacollege.edu
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!formData.email.endsWith('@loyolacollege.edu')) {
      newErrors.email = 'Email must end with @loyolacollege.edu';
    }

    // 3. Phone Validation: Exactly 10 digits (if provided)
    if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
      newErrors.phone = 'Phone number must be exactly 10 digits';
    }

    // 4. DOB Validation: Should not be in the future
    if (!formData.date_of_birth) {
      newErrors.date_of_birth = 'Date of birth is required';
    } else {
      const selectedDate = new Date(formData.date_of_birth);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Reset time to compare just the date

      if (selectedDate > today) {
        newErrors.date_of_birth = 'Date of birth cannot be in the future';
      }
    }

    setErrors(newErrors);
    // Return true if there are no errors
    return Object.keys(newErrors).length === 0;
  };

  // --- Image & Cropping State ---
  const [imagePreview, setImagePreview] = useState<string | null>(null); 
  const [selectedBlob, setSelectedBlob] = useState<Blob | null>(null);   
  
  // Cropper specific state
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null); 
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- API Functions ---
  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const data = await getTeachers(); 

      const sortedData = [...data].sort((a, b) => {
        const idA = a.id || ''; 
        const idB = b.id || '';
        return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
      });

      setTeachers(sortedData);
      setFilteredTeachers(sortedData);
    } catch (error) {
      console.error("Failed to fetch teachers", error);
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    fetchTeachers();
  }, []);

  useEffect(() => {
    filterTeachers();
  }, [teachers, searchTerm]);

  const filterTeachers = () => {
    let filtered = teachers;
    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (t) =>
          t.full_name.toLowerCase().includes(lowerSearch) ||
          t.email.toLowerCase().includes(lowerSearch) ||
          t.id.toLowerCase().includes(lowerSearch)
      );
    }
    setFilteredTeachers(filtered);
  };

  // --- Handlers ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        setCropImageSrc(reader.result?.toString() || '');
        setZoom(1);
        setCrop({ x: 0, y: 0 });
      });
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handleCropSave = async () => {
    if (cropImageSrc && croppedAreaPixels) {
        try {
            const blob = await getCroppedImgBlob(cropImageSrc, croppedAreaPixels);
            if (blob) {
                setSelectedBlob(blob);
                setImagePreview(URL.createObjectURL(blob));
                setCropImageSrc(null); 
            }
        } catch (e) {
            console.error(e);
        }
    }
  };

  const handleAdd = () => {
    setModalMode('add');
    const today = new Date().toISOString().split('T')[0];
    setFormData({ 
      user_id: '', 
      email: '', 
      full_name: '', 
      phone: '', 
      date_of_birth: '',
      created_at: today 
    });
    setErrors({});
    setSelectedBlob(null);
    setImagePreview(null);
    setShowModal(true);
  };

  const handleEdit = (teacher: User) => {
    setModalMode('edit');
    setSelectedTeacher(teacher);
    setErrors({});
    const dob = teacher.date_of_birth ? new Date(teacher.date_of_birth).toISOString().split('T')[0] : '';
    const joined = teacher.created_at ? new Date(teacher.created_at).toISOString().split('T')[0] : '';

    setFormData({
      user_id: teacher.id,
      email: teacher.email,
      full_name: teacher.full_name,
      phone: teacher.phone || '',
      date_of_birth: dob,
      created_at: joined,
    });

    if (teacher.profile_image) {
      setImagePreview(getImageUrl(teacher.profile_image));
    } else {
      setImagePreview(null);
    }
    
    setSelectedBlob(null);
    setMobileDetailUser(null);
    setShowModal(true);
  };

  const handleSubmit = async () => {
    // --- THIS IS THE FIX ---
    // Check if the form is valid before doing anything else
    if (!validateForm()) {
      return; 
    }

    try {
      const data = new FormData();
      data.append('full_name', formData.full_name);
      data.append('email', formData.email);
      data.append('phone', formData.phone);
      data.append('date_of_birth', formData.date_of_birth);
      data.append('date_joined', formData.created_at);
      
      setErrors({});

      if (selectedBlob) {
        data.append('image', selectedBlob, 'profile.jpg');
      }

      if (modalMode === 'add') {
        data.append('user_id', formData.user_id);
        await createTeacher(data); 
      } else if (modalMode === 'edit' && selectedTeacher) {
        await updateTeacher(selectedTeacher.id, data);
      }

      setShowModal(false);
      fetchTeachers();
    } catch (error: any) {
      console.error('Error saving teacher:', error);
      alert(error.response?.data?.message || 'Operation failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this teacher?')) return;
    try {
      await deleteTeacher(id); 
      fetchTeachers();
      setMobileDetailUser(null);
    } catch (error: any) {
      console.error('Delete failed', error);
      alert('Delete failed: ' + (error.response?.data?.message || error.message));
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Delete ${selectedIds.size} teachers?`)) return;
    
    try {
        setLoading(true);
        const idsToDelete = Array.from(selectedIds);
        await Promise.all(idsToDelete.map((id) => deleteTeacher(id)));

        setTeachers((prev) => prev.filter((t) => !selectedIds.has(t.id)));
        setFilteredTeachers((prev) => prev.filter((t) => !selectedIds.has(t.id)));
        setSelectedIds(new Set());
    } catch (error: any) {
        console.error("Bulk delete failed", error);
        alert("Some deletions failed. Please try again.");
        fetchTeachers(); 
    } finally {
        setLoading(false);
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allIds = new Set(filteredTeachers.map(t => t.id));
      setSelectedIds(allIds);
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedIds(newSelected);
  };

  // --- Table Configuration ---
  const columns = [
    {
      key: 'select',
      label: (
        <div className="flex justify-center">
            <input 
            type="checkbox" 
            onChange={handleSelectAll}
            checked={filteredTeachers.length > 0 && selectedIds.size === filteredTeachers.length}
            className="w-4 h-4 rounded border-gray-300 text-[#002147] focus:ring-[#002147] cursor-pointer"
            />
        </div>
      ),
      render: (_: unknown, row: Record<string, unknown>) => (
        <div className="flex justify-center">
            <input 
            type="checkbox" 
            checked={selectedIds.has(row.id as string)}
            onChange={(e) => { e.stopPropagation(); handleSelectOne(row.id as string); }}
            className="w-4 h-4 rounded border-gray-300 text-[#002147] focus:ring-[#002147] cursor-pointer"
            />
        </div>
      ),
    },
    { key: 'id', label: 'Teacher ID', render: (val: unknown) => <span className="font-mono text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded">{String(val)}</span> },
    {
      key: 'full_name',
      label: 'Name',
      render: (_: unknown, row: Record<string, unknown>) => {
        const user = row as unknown as User;
        return (
          <div className="flex items-center gap-3">
            {user.profile_image ? (
               <img 
                 src={getImageUrl(user.profile_image) || ''} 
                 alt="avatar" 
                 className="w-9 h-9 rounded-full object-cover border border-gray-200 shadow-sm"
               />
            ) : (
              <div className="w-9 h-9 bg-gradient-to-br from-[#fdc800] to-[#e0b000] rounded-full flex items-center justify-center text-[#202020] text-sm font-bold shadow-sm">
                  {user.full_name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="font-medium text-gray-900">{user.full_name}</span>
          </div>
        );
      },
    },
    { key: 'email', label: 'Email', render: (val: unknown) => <span className="text-gray-600">{String(val)}</span> },
    { key: 'phone', label: 'Phone', render: (val: unknown) => <span className="text-gray-600">{String(val || 'N/A')}</span> },
    { 
      key: 'created_at', 
      label: 'Date Joined', 
      render: (val: unknown) => <span className="text-gray-600">{new Date(String(val)).toLocaleDateString()}</span> 
    },
    {
      key: 'actions', 
      label: 'Actions',
      render: (_: unknown, row: Record<string, unknown>) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); handleEdit(row as unknown as User); }}
            className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors"
            title="Edit"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleDelete(String(row.id)); }}
            className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
            <Loader2 className="animate-spin text-[#137ec2] w-10 h-10" />
            <p className="text-gray-500 text-sm font-medium">Loading Teachers...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#202020] tracking-tight">Teachers</h1>
          <p className="text-gray-500 mt-1 text-sm">Manage faculty profiles and permissions</p>
        </div>
        <div className="flex gap-3 w-full sm:w-auto">
          {selectedIds.size > 0 && (
            <button
              onClick={handleBulkDelete}
              className="flex-1 sm:flex-none justify-center bg-red-50 text-red-600 px-4 py-2.5 rounded-xl hover:bg-red-100 transition-colors flex items-center gap-2 font-medium text-sm"
            >
              <Trash2 className="w-4 h-4" />
              Delete ({selectedIds.size})
            </button>
          )}
          <button
            onClick={handleAdd}
            className="flex-1 sm:flex-none justify-center bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] transition-all shadow-md hover:shadow-lg flex items-center gap-2 font-medium text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Teacher</span>
          </button>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200/60 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50/30 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ID, name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all placeholder:text-gray-400"
            />
          </div>
        </div>

        {/* Table */}
        <div className="hidden md:block overflow-x-auto">
           <Table columns={columns} data={filteredTeachers as unknown as Record<string, unknown>[]} />
        </div>

        {/* Mobile List */}
        <div className="md:hidden">
          {filteredTeachers.length > 0 ? (
            <div className="divide-y divide-gray-100">
                {filteredTeachers.map((teacher) => (
                    <div 
                    key={teacher.id} 
                    onClick={() => setMobileDetailUser(teacher)}
                    className={`flex items-center gap-4 p-4 active:bg-gray-50 transition-colors cursor-pointer ${selectedIds.has(teacher.id) ? 'bg-blue-50/50' : ''}`}
                    >
                        
                        {teacher.profile_image ? (
                            <img src={getImageUrl(teacher.profile_image) || ''} alt="avatar" className="w-20 h-20 rounded-full object-cover border border-gray-100" />
                        ) : (
                            <div className="w-12 h-12 bg-gradient-to-br from-[#fdc800] to-[#e0b000] rounded-full flex items-center justify-center text-[#202020] font-bold text-lg shadow-sm">
                                {teacher.full_name.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-gray-900 truncate">{teacher.full_name}</h3>
                            <p className="text-xs text-gray-500 font-mono mt-0.5">{teacher.id}</p>
                            <p className="text-xs text-gray-500 truncate mt-0.5">{teacher.email}</p>
                        </div>
                        <div className="text-gray-400">
                            <span className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-600 font-medium">View</span>
                        </div>
                    </div>
                ))}
            </div>
          ) : (
            <div className="p-8 text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Search className="w-6 h-6 text-gray-400" />
                </div>
                <h3 className="text-gray-900 font-medium">No teachers found</h3>
                <p className="text-gray-500 text-sm mt-1">Try adjusting your search criteria</p>
            </div>
          )}
        </div>
      </div>

      {/* --- ADD / EDIT MODAL --- */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={modalMode === 'add' ? 'Add New Teacher' : 'Edit Teacher Profile'}
        maxWidth="lg"
        closeOnOverlayClick={false}
      >
        <div className="max-h-[75vh] overflow-y-auto px-1">
            <div className="space-y-6 py-2">
                
                {/* Image Upload Section */}
                <div className="flex flex-col items-center gap-4">
                    <div 
                        className="relative group cursor-pointer w-28 h-28"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <div className="w-full h-full rounded-full overflow-hidden bg-white border-4 border-white shadow-lg ring-1 ring-gray-200 transition-all group-hover:ring-[#137ec2]/50">
                            {imagePreview ? (
                                <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 bg-gray-50">
                                    <Upload className="w-8 h-8 mb-1 opacity-50" />
                                    <span className="text-[10px] font-medium uppercase tracking-wide opacity-70">Upload</span>
                                </div>
                            )}
                        </div>
                        
                        <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-[1px]">
                            <Camera className="w-8 h-8 text-white drop-shadow-sm" />
                        </div>

                        <div className="absolute bottom-1 right-1 bg-white p-2 rounded-full shadow-md border border-gray-100 text-[#137ec2]">
                            <Edit className="w-3.5 h-3.5" />
                        </div>
                    </div>
                    
                    <input 
                        type="file" 
                        ref={fileInputRef}
                        className="hidden" 
                        accept="image/*"
                        onChange={handleFileSelect}
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {modalMode === 'add' && (
                        <div className="md:col-span-2">
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Teacher ID <span className="text-red-500">*</span></label>
                            <input
                                type="text"
                                placeholder="e.g. TCH-2024-001"
                                value={formData.user_id}
                                onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm font-medium text-gray-900"
                            />
                        </div>
                    )}

                <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Full Name <span className="text-red-500">*</span></label>
                    <input
                        type="text"
                        placeholder="John Doe"
                        value={formData.full_name}
                        onChange={(e) => {
                            setFormData({ ...formData, full_name: e.target.value });
                            if (errors.full_name) setErrors({ ...errors, full_name: '' }); // Clear error on type
                        }}
                        className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm text-gray-900 ${errors.full_name ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'}`}
                    />
                    {errors.full_name && <p className="text-red-500 text-xs mt-1 ml-1">{errors.full_name}</p>}
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Email <span className="text-red-500">*</span></label>
                    <input
                        type="email"
                        placeholder="john@loyolacollege.edu"
                        value={formData.email}
                        onChange={(e) => {
                            setFormData({ ...formData, email: e.target.value });
                            if (errors.email) setErrors({ ...errors, email: '' });
                        }}
                        className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm text-gray-900 ${errors.email ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'}`}
                    />
                    {errors.email && <p className="text-red-500 text-xs mt-1 ml-1">{errors.email}</p>}
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Phone</label>
                    <input
                        type="tel"
                        placeholder="1234567890"
                        value={formData.phone}
                        onChange={(e) => {
                            setFormData({ ...formData, phone: e.target.value });
                            if (errors.phone) setErrors({ ...errors, phone: '' });
                        }}
                        className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm text-gray-900 ${errors.phone ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'}`}
                    />
                    {errors.phone && <p className="text-red-500 text-xs mt-1 ml-1">{errors.phone}</p>}
                </div>

                <div className="md:col-span-1">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Date Joined</label>
                    <input
                        type="date"
                        value={formData.created_at}
                        onChange={(e) => setFormData({ ...formData, created_at: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#137ec2]/20 focus:border-[#137ec2] transition-all text-sm text-gray-900"
                    />
                </div>

                <div className="md:col-span-1">
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 ml-1">Date of Birth <span className="text-red-500">*</span></label>
                    <input
                        type="date"
                        value={formData.date_of_birth}
                        onChange={(e) => {
                            setFormData({ ...formData, date_of_birth: e.target.value });
                            if (errors.date_of_birth) setErrors({ ...errors, date_of_birth: '' });
                        }}
                        className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition-all text-sm text-gray-900 ${errors.date_of_birth ? 'border-red-500 focus:ring-red-200' : 'border-gray-300 focus:ring-[#137ec2]/20 focus:border-[#137ec2]'}`}
                    />
                    {errors.date_of_birth ? (
                        <p className="text-red-500 text-xs mt-1 ml-1">{errors.date_of_birth}</p>
                    ) : (
                        <p className="text-[10px] text-gray-400 mt-1.5 ml-1 flex items-center gap-1">
                            <span className="w-1 h-1 rounded-full bg-blue-400"></span>
                            Sets password
                        </p>
                    )}
                </div>
                </div>
                
                <div className="flex gap-3 pt-6 border-t border-gray-100 mt-2">
                    <button
                        onClick={() => setShowModal(false)}
                        className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium text-sm"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        className="flex-1 px-4 py-2.5 bg-[#002147] text-white rounded-xl hover:bg-[#003366] transition-colors font-medium text-sm shadow-md shadow-blue-900/10 flex items-center justify-center gap-2"
                    >
                        {modalMode === 'add' ? (
                            <> <Check className="w-4 h-4" /> Create Teacher </>
                        ) : (
                            <> <Edit className="w-4 h-4" /> Save Changes </>
                        )}
                    </button>
                </div>
            </div>
        </div>
      </Modal>

      {/* --- CROPPER MODAL (Displays on top if cropImageSrc is set) --- */}
      {cropImageSrc && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
            <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-2xl animate-fade-in-up">
                <h3 className="text-lg font-bold mb-4 text-gray-900">Adjust Photo</h3>
                <div className="relative w-full h-72 bg-gray-100 rounded-xl overflow-hidden border border-gray-200">
                    <Cropper
                        image={cropImageSrc}
                        crop={crop}
                        zoom={zoom}
                        aspect={1}
                        cropShape="round"
                        showGrid={false}
                        onCropChange={setCrop}
                        onCropComplete={(_, croppedAreaPixels) => setCroppedAreaPixels(croppedAreaPixels)}
                        onZoomChange={setZoom}
                    />
                </div>
                
                <div className="mt-5 px-1">
                    <label className="flex justify-between text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                        <span>Zoom</span>
                        <span>{zoom.toFixed(1)}x</span>
                    </label>
                    <input
                        type="range"
                        value={zoom}
                        min={1}
                        max={3}
                        step={0.1}
                        aria-labelledby="Zoom"
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#137ec2]"
                    />
                </div>

                <div className="flex justify-end gap-3 mt-6">
                    <button
                        onClick={() => setCropImageSrc(null)}
                        className="px-5 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium text-sm"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleCropSave}
                        className="px-5 py-2.5 bg-[#137ec2] text-white rounded-xl hover:bg-[#1068a0] transition-colors font-medium text-sm shadow-md"
                    >
                        Apply Crop
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* --- MOBILE DETAIL MODAL --- */}
      {mobileDetailUser && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 md:hidden animate-fade-in">
            <div className="bg-white w-full rounded-2xl shadow-2xl overflow-hidden animate-slide-up max-w-sm mx-auto">
                <div className="bg-gradient-to-br from-[#002147] to-[#003366] p-6 text-white relative">
                    <button 
                        onClick={() => setMobileDetailUser(null)} 
                        className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-colors backdrop-blur-md"
                    >
                        <X className="w-5 h-5 text-white" />
                    </button>
                    <div className="flex flex-col items-center">
                        <div className="w-24 h-24 rounded-full p-1 bg-white/20 backdrop-blur-sm mb-4">
                            {mobileDetailUser.profile_image ? (
                                <img src={getImageUrl(mobileDetailUser.profile_image) || ''} className="w-full h-full rounded-full object-cover bg-white" />
                            ) : (
                                <div className="w-full h-full bg-[#fdc800] rounded-full flex items-center justify-center text-[#202020] text-3xl font-bold border-4 border-white">
                                    {mobileDetailUser.full_name.charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                        <h2 className="text-xl font-bold text-center">{mobileDetailUser.full_name}</h2>
                        <span className="inline-block mt-1 px-3 py-1 bg-white/10 rounded-full text-xs font-medium font-mono backdrop-blur-md">
                            {mobileDetailUser.id}
                        </span>
                    </div>
                </div>
                <div className="p-6 space-y-5">
                    <div className="flex items-center gap-4 text-gray-700">
                        <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-[#137ec2]"> <Mail className="w-5 h-5" /> </div>
                        <div> <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Email</p> <p className="font-medium text-sm">{mobileDetailUser.email}</p> </div>
                    </div>
                    <div className="flex items-center gap-4 text-gray-700">
                        <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600"> <Phone className="w-5 h-5" /> </div>
                        <div> <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Phone</p> <p className="font-medium text-sm">{mobileDetailUser.phone || 'N/A'}</p> </div>
                    </div>
                    <div className="flex items-center gap-4 text-gray-700">
                        <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600"> <Calendar className="w-5 h-5" /> </div>
                        <div> <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Joined Date</p> <p className="font-medium text-sm">{new Date(mobileDetailUser.created_at).toLocaleDateString()}</p> </div>
                    </div>
                </div>
                <div className="p-4 bg-gray-50 border-t border-gray-100 grid grid-cols-2 gap-3">
                    <button onClick={() => handleEdit(mobileDetailUser)} className="flex items-center justify-center gap-2 py-3 bg-white border border-gray-200 text-gray-700 font-medium rounded-xl hover:bg-gray-50 shadow-sm transition-colors"> <Edit className="w-4 h-4 text-[#137ec2]" /> Edit </button>
                    <button onClick={() => handleDelete(mobileDetailUser.id)} className="flex items-center justify-center gap-2 py-3 bg-red-50 text-red-600 font-medium rounded-xl hover:bg-red-100 transition-colors"> <Trash2 className="w-4 h-4" /> Delete </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}