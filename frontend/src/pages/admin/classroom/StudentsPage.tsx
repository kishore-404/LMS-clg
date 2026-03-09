import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  ArrowLeft, Search, Plus, Mail, Phone, MoreVertical, 
  Filter, Download, Loader2, Trash2, Edit,  
  Calendar, Camera,  X, TrendingUp, AlertCircle, Users,
  GraduationCap, ChevronRight, Upload, FileSpreadsheet
} from 'lucide-react';
import Cropper from 'react-easy-crop';
import type { Point, Area } from "react-easy-crop";
import type { Batch } from './Batches';
import type { Course } from './Courses';
import Modal from '../../../components/ui/Modal';

// API Imports
import { 
  createStudent, 
  updateStudent, 
  deleteStudent,
  DgetClassAnalytics,
  bulkUploadStudents 
} from '../../../api/AdminApi';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// --- Utilities ---
const getImageUrl = (path?: string | null): string | undefined => {
  if (!path) return undefined;
  return path.startsWith("http") ? path : `${API_BASE}${path}`;
};

const getCroppedImgBlob = async (imageSrc: string, pixelCrop: Area): Promise<Blob | null> => {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => { image.onload = resolve; });
  const canvas = document.createElement('canvas');
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height, 0, 0, pixelCrop.width, pixelCrop.height);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg'));
};

// --- Types (Matches Backend Response) ---
interface Student {
  _id: string;
  roll_no: string; 
  name: string;
  email: string;
  phone: string;
  profile_image?: string;
  date_of_birth?: string;
  overall_grade: number; // 0-100
  weak_subjects: string[]; // ["Math", "Physics"]
}

interface AnalyticsData {
  course_name: string;
  class_average: number;
  total_students: number;
  lagging_subjects: { name: string; avg_score: number }[];
}

interface StudentsProps {
  batch: Batch | null;
  course: Course | null;
  onBack: () => void;
}

export default function Students({ batch, course, onBack }: StudentsProps) {
  if (!batch || !course) return null;

  // --- State ---
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  
  // Derived State
  const [lowPerformers, setLowPerformers] = useState<Student[]>([]);

  // UI State
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false); 
  const [showAttentionModal, setShowAttentionModal] = useState(false);
  
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [activeTab, setActiveTab] = useState<'manual' | 'bulk'>('manual');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [mobileDetailStudent, setMobileDetailStudent] = useState<Student | null>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

  // Form State & Validation
  const [formData, setFormData] = useState({ user_id: '', full_name: '', email: '', phone: '', date_of_birth: '' });
  const [errors, setErrors] = useState<Record<string, string>>({}); // ✅ Added error state

  const [imageFile, setImageFile] = useState<Blob | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);

  useEffect(() => { if (toast) setTimeout(() => setToast(null), 4000); }, [toast]);

  // --- DATA FETCHING ---
  const fetchData = useCallback(async () => {
    if (!course?.id) return;
    setLoading(true);

    try {
      const data = await DgetClassAnalytics(course.id);

      setAnalytics({
        course_name: data.course_name,
        class_average: data.class_average,
        total_students: data.total_students,
        lagging_subjects: data.lagging_subjects
      });

      const studentList: Student[] = data.students || [];
      
      // Sort by Roll No naturally
      studentList.sort((a, b) => (a.roll_no || '').localeCompare(b.roll_no || '', undefined, { numeric: true }));

      setStudents(studentList);
      setFilteredStudents(studentList);
      
      // Filter Low Performers (< 30%)
      setLowPerformers(studentList.filter(s => s.overall_grade < 30));

    } catch (err) {
      console.error("Admin Analytics Error", err);
      setToast({ message: "Failed to load class data", type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [course?.id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // --- Search Logic ---
  useEffect(() => {
    if (!searchTerm) setFilteredStudents(students);
    else {
      const lower = searchTerm.toLowerCase();
      setFilteredStudents(students.filter(s => 
        s.name.toLowerCase().includes(lower) || 
        (s.roll_no && s.roll_no.toLowerCase().includes(lower)) || 
        s.email.toLowerCase().includes(lower)
      ));
    }
  }, [searchTerm, students]);

  // --- Validation Logic ---
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.user_id.trim()) {
        newErrors.user_id = 'Student ID is required';
    }

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Name is required';
    } else if (/\d/.test(formData.full_name)) {
      newErrors.full_name = 'Name cannot contain numbers';
    }

    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!formData.email.endsWith('@loyolacollege.edu')) {
      newErrors.email = 'Email must end with @loyolacollege.edu';
    }

    if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
      newErrors.phone = 'Phone number must be exactly 10 digits';
    }

    if (!formData.date_of_birth) {
      newErrors.date_of_birth = 'Date of birth is required';
    } else {
      const selectedDate = new Date(formData.date_of_birth);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (selectedDate > today) {
        newErrors.date_of_birth = 'Date of birth cannot be in the future';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // --- Handlers ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => { setCropImageSrc(reader.result as string); setShowCropModal(true); };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const handleCsvSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setCsvFile(e.target.files[0]);
    }
  };

  const handleCropComplete = async () => {
    if (cropImageSrc && croppedAreaPixels) {
      const blob = await getCroppedImgBlob(cropImageSrc, croppedAreaPixels);
      if (blob) { setImageFile(blob); setImagePreview(URL.createObjectURL(blob)); setShowCropModal(false); }
    }
  };

  const handleSubmit = async () => {
    // Check validation first
    if (!validateForm()) return;

    try {
      const data = new FormData();
      data.append('user_id', formData.user_id);
      data.append('full_name', formData.full_name);
      data.append('email', formData.email);
      data.append('phone', formData.phone);
      data.append('date_of_birth', formData.date_of_birth);
      data.append('course_id', course.id);
      data.append('batch_id', batch.id);
      if (imageFile) data.append('image', imageFile, 'profile.jpg');

      if (modalMode === 'add') {
        await createStudent(data);
        setToast({ message: "Student added", type: 'success' });
      } else if (selectedStudent) {
        await updateStudent(selectedStudent._id, data);
        setToast({ message: "Student updated", type: 'success' });
      }
      setShowModal(false); fetchData();
    } catch (e: any) {
      setToast({ message: e.response?.data?.message || "Error saving", type: 'error' });
    }
  };

  const handleBulkSubmit = async () => {
    if (!csvFile) return;
    try {
      const data = new FormData();
      data.append('file', csvFile);
      data.append('course_id', course.id);
      data.append('batch_id', batch.id);

      await bulkUploadStudents(data);
      
      setToast({ message: "Bulk upload successful", type: 'success' });
      setCsvFile(null);
      if (csvInputRef.current) csvInputRef.current.value = '';
      setShowModal(false); 
      fetchData();
    } catch (e: any) {
      setToast({ message: e.response?.data?.message || "Error uploading file", type: 'error' });
    }
  };

  const downloadCsvTemplate = () => {
    const headers = "Student ID,Full Name,Email,Phone,Date of Birth (YYYY-MM-DD)\n";
    const sampleData = "24-UCS-001,John Doe,john@example.com,9876543210,2005-08-15\n";
    const blob = new Blob([headers + sampleData], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'student_upload_template.csv');
    a.click();
  };

  const handleDelete = async (id: string) => {
    if(!confirm("Remove student?")) return;
    try { await deleteStudent(id); setToast({ message: "Removed", type: 'success' }); fetchData(); setMobileDetailStudent(null); }
    catch { setToast({ message: "Delete failed", type: 'error' }); }
  };

  const handleExport = () => {
    if (filteredStudents.length === 0) return setToast({ message: "No data", type: 'warning'});
    const headers = ["Student ID", "Name", "Email", "Phone", "Grade (%)", "Weak Subjects"];
    const rows = filteredStudents.map(s => [
        s.roll_no, 
        s.name, 
        s.email, 
        s.phone || 'N/A', 
        `${s.overall_grade}%`, 
        `"${(s.weak_subjects || []).join(', ')}"`
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `${course.name}_students.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  const openEdit = (s: Student) => {
    setModalMode('edit'); 
    setActiveTab('manual'); 
    setSelectedStudent(s);
    setErrors({}); // Clear old errors
    setFormData({ user_id: s.roll_no, full_name: s.name, email: s.email, phone: s.phone, date_of_birth: s.date_of_birth ? new Date(s.date_of_birth).toISOString().split('T')[0] : '' });
    setImagePreview(getImageUrl(s.profile_image)??null); setShowModal(true); setMobileDetailStudent(null);
  };

  if (loading) return <div className="h-[60vh] flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-[#137ec2]"/></div>;

  return (
    <div className="space-y-6 animate-fade-in pb-20 p-2 md:p-0 relative">
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2.5 hover:bg-gray-100 rounded-xl transition-colors"><ArrowLeft className="w-5 h-5" /></button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-[#202020]">{course.name}</h1>
              <span className="px-3 py-1 bg-blue-50 text-[#137ec2] text-xs font-bold rounded-full border border-blue-100">{batch.year}</span>
            </div>
            <p className="text-gray-500 text-sm mt-1">Manage Class & Grades</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2.5 border rounded-xl text-gray-700 font-medium hover:bg-gray-50 text-sm"><Download className="w-4 h-4"/> Export</button>
          <button onClick={() => { 
              setModalMode('add'); 
              setActiveTab('manual'); 
              setErrors({}); // Clear errors when opening
              setFormData({user_id:'', full_name:'', email:'', phone:'', date_of_birth:''}); 
              setImagePreview(null); 
              setCsvFile(null); 
              setShowModal(true); 
            }} className="flex items-center gap-2 bg-[#002147] text-white px-5 py-2.5 rounded-xl hover:bg-[#003366] text-sm font-medium">
            <Plus className="w-4 h-4"/> Add Student
          </button>
        </div>
      </div>

      {/* ANALYTICS CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-[#002147] to-[#004e92] rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10"><Users className="w-32 h-32" /></div>
          <h3 className="text-blue-200 font-medium text-xs uppercase tracking-wider mb-4">Class Strength</h3>
          <p className="text-4xl font-bold relative z-10">{students.length}</p>
          <p className="text-blue-200 text-sm mt-1 relative z-10">Enrolled Students</p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
          <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-5 h-5 text-green-600" /><h3 className="font-bold text-gray-800">Class Performance</h3></div>
          <p className="text-sm text-gray-500 mb-4">Overall class average</p>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 rounded-full transition-all duration-1000" style={{ width: `${analytics?.class_average || 0}%` }}></div>
          </div>
          <div className="mt-2 text-xs text-right text-gray-400">{analytics?.class_average || 0}% Avg. Score</div>
        </div>

        <div onClick={() => { if (lowPerformers.length > 0) setShowAttentionModal(true); }} className={`bg-white rounded-2xl p-6 shadow-sm border border-gray-200 relative overflow-hidden group ${lowPerformers.length > 0 ? 'cursor-pointer hover:border-red-200' : ''}`}>
          <div className="flex items-center gap-2 mb-2"><AlertCircle className={`w-5 h-5 ${lowPerformers.length > 0 ? 'text-red-500' : 'text-amber-500'}`} /><h3 className="font-bold text-gray-800">Needs Attention</h3></div>
          <p className={`text-3xl font-bold ${lowPerformers.length > 0 ? 'text-red-600' : 'text-gray-900'}`}>{lowPerformers.length}</p>
          <p className="text-xs text-gray-400 mt-1">Students below 30%</p>
          {lowPerformers.length > 0 && <div className="absolute right-4 top-1/2 -translate-y-1/2 bg-red-50 p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"><ChevronRight className="w-5 h-5 text-red-500" /></div>}
        </div>
      </div>

      {/* STUDENT GRID */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b flex justify-between items-center bg-gray-50/30">
          <div className="relative w-full max-w-md"><Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" /><input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-[#137ec2]" /></div>
          <button onClick={() => setShowFilterModal(!showFilterModal)} className="p-2.5 text-gray-500 hover:text-[#137ec2]"><Filter className="w-5 h-5" /></button>
        </div>

        {filteredStudents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
            {filteredStudents.map((student) => (
              <div key={student._id} onClick={() => setMobileDetailStudent(student)} className="group bg-white p-4 rounded-xl border border-gray-100 hover:border-blue-100 hover:shadow-md transition-all cursor-pointer flex items-center gap-4 relative">
                <div className="relative shrink-0">
                  {student.profile_image ? <img src={getImageUrl(student.profile_image)!} alt={student.name} className="w-12 h-12 rounded-full object-cover border" /> : <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-lg font-bold text-[#137ec2] border">{student.name.charAt(0)}</div>}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-900 text-sm truncate">{student.name}</h3>
                  <span className="text-xs font-mono text-gray-500 bg-gray-50 px-2 py-0.5 rounded mt-1 inline-block">{student.roll_no}</span>
                </div>
                <div className="text-gray-300 opacity-50 group-hover:opacity-100 transition-opacity"><MoreVertical className="w-5 h-5" /></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center text-gray-500">No Students Found</div>
        )}
      </div>

      {/* --- ATTENTION MODAL --- */}
      {showAttentionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 animate-fade-in">
           <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[80vh]">
              <div className="p-5 border-b flex justify-between items-center bg-red-50">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-red-100 rounded-lg"><AlertCircle className="w-5 h-5 text-red-600" /></div>
                    <div><h3 className="font-bold text-gray-900">Needs Attention</h3><p className="text-xs text-gray-500">Students &lt; 30% Grade</p></div>
                 </div>
                 <button onClick={() => setShowAttentionModal(false)} className="p-2 hover:bg-red-100 rounded-full"><X size={20} className="text-gray-500"/></button>
              </div>
              <div className="overflow-y-auto p-4 space-y-3 custom-scrollbar">
                 {lowPerformers.map(student => (
                    <div key={student._id} className="p-3 rounded-xl border border-gray-100 hover:border-red-100 hover:bg-red-50/30 transition-colors">
                        <div className="flex items-center gap-3 mb-2">
                           <div className="relative shrink-0 w-10 h-10 rounded-full bg-gray-200 overflow-hidden">
                              {student.profile_image ? <img src={getImageUrl(student.profile_image)!} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{student.name[0]}</div>}
                           </div>
                           <div className="flex-1">
                              <h4 className="font-bold text-gray-900 text-sm">{student.name}</h4>
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{student.roll_no}</span>
                                <span className="text-sm font-bold text-red-600">{student.overall_grade}% Overall</span>
                              </div>
                           </div>
                        </div>
                        {student.weak_subjects && student.weak_subjects.length > 0 && (
                           <div className="ml-12 mt-1">
                              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Lagging In:</p>
                              <div className="flex flex-wrap gap-1">
                                 {student.weak_subjects.map((sub, idx) => (
                                    <span key={idx} className="text-[10px] px-2 py-0.5 bg-red-100 text-red-700 rounded-md font-medium border border-red-200">
                                       {sub}
                                    </span>
                                 ))}
                              </div>
                           </div>
                        )}
                    </div>
                 ))}
              </div>
              <div className="p-4 border-t bg-gray-50"><button onClick={() => setShowAttentionModal(false)} className="w-full py-2.5 bg-white border border-gray-300 rounded-xl font-bold hover:bg-gray-100">Close List</button></div>
           </div>
        </div>
      )}

      {/* --- ADD/EDIT MODAL --- */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={modalMode === 'add' ? 'Enroll Student' : 'Edit Student'} maxWidth="lg">
        <div className="p-1">
            
            {modalMode === 'add' && (
              <div className="flex border-b mb-6">
                <button 
                  className={`flex-1 pb-3 font-semibold text-sm transition-colors ${activeTab === 'manual' ? 'border-b-2 border-[#137ec2] text-[#137ec2]' : 'text-gray-400 hover:text-gray-600'}`} 
                  onClick={() => setActiveTab('manual')}
                >
                  Manual Entry
                </button>
                <button 
                  className={`flex-1 pb-3 font-semibold text-sm transition-colors ${activeTab === 'bulk' ? 'border-b-2 border-[#137ec2] text-[#137ec2]' : 'text-gray-400 hover:text-gray-600'}`} 
                  onClick={() => setActiveTab('bulk')}
                >
                  Bulk Upload (CSV)
                </button>
              </div>
            )}

            {/* MANUAL TAB */}
            {activeTab === 'manual' ? (
              <div className="animate-fade-in">
                <div className="flex justify-center mb-6">
                    <div onClick={() => fileInputRef.current?.click()} className="relative w-24 h-24 rounded-full bg-gray-100 cursor-pointer overflow-hidden border-2 border-dashed border-gray-300 hover:border-[#137ec2]">
                      {imagePreview ? <img src={imagePreview} className="w-full h-full object-cover"/> : <div className="w-full h-full flex flex-col items-center justify-center text-gray-400"><Camera size={24}/><span className="text-[10px] mt-1">UPLOAD</span></div>}
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileSelect} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2">
                        <input className={`w-full p-3 border rounded-xl text-sm outline-none transition-all ${errors.user_id ? 'border-red-500 focus:border-red-500 bg-red-50/50' : 'focus:border-[#137ec2]'}`} placeholder="Student ID (Roll No) *" value={formData.user_id} onChange={e => { setFormData({...formData, user_id:e.target.value}); if(errors.user_id) setErrors({...errors, user_id: ''}); }} />
                        {errors.user_id && <p className="text-red-500 text-xs mt-1 ml-1">{errors.user_id}</p>}
                    </div>

                    <div className="col-span-2">
                        <input className={`w-full p-3 border rounded-xl text-sm outline-none transition-all ${errors.full_name ? 'border-red-500 focus:border-red-500 bg-red-50/50' : 'focus:border-[#137ec2]'}`} placeholder="Full Name *" value={formData.full_name} onChange={e => { setFormData({...formData, full_name:e.target.value}); if(errors.full_name) setErrors({...errors, full_name: ''}); }} />
                        {errors.full_name && <p className="text-red-500 text-xs mt-1 ml-1">{errors.full_name}</p>}
                    </div>

                    <div className="col-span-1">
                        <input className={`w-full p-3 border rounded-xl text-sm outline-none transition-all ${errors.email ? 'border-red-500 focus:border-red-500 bg-red-50/50' : 'focus:border-[#137ec2]'}`} placeholder="Email *" value={formData.email} onChange={e => { setFormData({...formData, email:e.target.value}); if(errors.email) setErrors({...errors, email: ''}); }} />
                        {errors.email && <p className="text-red-500 text-xs mt-1 ml-1">{errors.email}</p>}
                    </div>

                    <div className="col-span-1">
                        <input className={`w-full p-3 border rounded-xl text-sm outline-none transition-all ${errors.phone ? 'border-red-500 focus:border-red-500 bg-red-50/50' : 'focus:border-[#137ec2]'}`} placeholder="Phone" value={formData.phone} onChange={e => { setFormData({...formData, phone:e.target.value}); if(errors.phone) setErrors({...errors, phone: ''}); }} />
                        {errors.phone && <p className="text-red-500 text-xs mt-1 ml-1">{errors.phone}</p>}
                    </div>

                    <div className="col-span-2">
                        <input type="date" className={`w-full p-3 border rounded-xl text-sm text-gray-600 outline-none transition-all ${errors.date_of_birth ? 'border-red-500 focus:border-red-500 bg-red-50/50' : 'focus:border-[#137ec2]'}`} value={formData.date_of_birth} onChange={e => { setFormData({...formData, date_of_birth:e.target.value}); if(errors.date_of_birth) setErrors({...errors, date_of_birth: ''}); }} />
                        {errors.date_of_birth && <p className="text-red-500 text-xs mt-1 ml-1">{errors.date_of_birth}</p>}
                    </div>
                </div>
                <button onClick={handleSubmit} className="w-full mt-6 py-3 bg-[#002147] text-white rounded-xl font-medium text-sm hover:bg-[#003366] transition-colors">
                  {modalMode === 'add' ? 'Save Student' : 'Update Student'}
                </button>
              </div>
            ) : (
              /* BULK UPLOAD TAB */
              <div className="animate-fade-in space-y-4">
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-2xl p-8 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors cursor-pointer"
                  onClick={() => csvInputRef.current?.click()}
                >
                  <div className="w-12 h-12 bg-blue-50 text-[#137ec2] rounded-full flex items-center justify-center mb-4">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-gray-800 mb-1">Click to browse file</h4>
                  <p className="text-xs text-gray-500 max-w-[250px]">Upload a .csv or .xlsx file containing multiple student records.</p>
                  
                  <input 
                    type="file" 
                    ref={csvInputRef} 
                    className="hidden" 
                    accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
                    onChange={handleCsvSelect} 
                  />
                </div>

                {csvFile && (
                  <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-100 rounded-xl">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileSpreadsheet className="w-5 h-5 text-blue-600 shrink-0" />
                      <span className="text-sm font-medium text-blue-800 truncate">{csvFile.name}</span>
                    </div>
                    <button onClick={() => setCsvFile(null)} className="p-1 hover:bg-blue-100 rounded-full text-blue-600 shrink-0">
                      <X size={16} />
                    </button>
                  </div>
                )}

                <div className="flex justify-between items-center mt-2 px-1">
                  <span className="text-xs text-gray-500">Need help formatting?</span>
                  <button onClick={downloadCsvTemplate} className="text-xs font-bold text-[#137ec2] hover:underline flex items-center gap-1">
                    <Download size={14} /> Download Template
                  </button>
                </div>

                <button 
                  onClick={handleBulkSubmit} 
                  disabled={!csvFile} 
                  className="w-full mt-4 py-3 bg-[#002147] text-white rounded-xl font-medium text-sm hover:bg-[#003366] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Upload size={16} /> Upload Students
                </button>
              </div>
            )}
        </div>
      </Modal>

      {/* --- CROP MODAL --- */}
      {showCropModal && cropImageSrc && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
           <div className="bg-white p-4 rounded-xl w-full max-w-sm">
              <div className="relative h-64 bg-gray-100 rounded-lg mb-4 overflow-hidden">
                 <Cropper image={cropImageSrc} crop={crop} zoom={zoom} aspect={1} cropShape="round" onCropChange={setCrop} onCropComplete={(_, px) => setCroppedAreaPixels(px)} onZoomChange={setZoom} />
              </div>
              <button onClick={handleCropComplete} className="w-full py-2 bg-blue-600 text-white rounded-lg">Crop & Save</button>
           </div>
        </div>
      )}

      {/* --- PROFILE DETAIL MODAL --- */}
    {mobileDetailStudent && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-3 sm:p-4">
    
    <div className="bg-white w-full max-w-sm sm:max-w-md rounded-3xl shadow-2xl overflow-hidden relative max-h-[90vh] flex flex-col">

      {/* Header */}
      <div className="h-24 bg-gradient-to-r from-[#002147] to-[#003366] relative flex-shrink-0">
        <button
          onClick={() => setMobileDetailStudent(null)}
          className="absolute top-4 right-4 p-2 bg-white/20 rounded-full text-white hover:bg-white/30 transition"
        >
          <X size={20} />
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="px-5 sm:px-6 pb-6 -mt-10 overflow-y-auto">

        {/* Profile */}
        <div className="flex flex-col items-center">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-white shadow-md bg-gray-100 overflow-hidden z-100 mb-3">
            {mobileDetailStudent.profile_image ? (
              <img
                src={getImageUrl(mobileDetailStudent.profile_image)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-2xl sm:text-3xl font-bold text-gray-400 bg-gray-200">
                {mobileDetailStudent.name.charAt(0)}
              </div>
            )}
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-gray-900 text-center">
            {mobileDetailStudent.name}
          </h2>

          <p className="text-xs sm:text-sm text-gray-500 mb-4">
            {mobileDetailStudent.roll_no}
          </p>

          {/* Grade */}
          <div className="flex gap-2 mb-5">
            <div
              className={`px-3 sm:px-4 py-2 rounded-xl border flex items-center gap-2 text-sm ${
                (mobileDetailStudent.overall_grade || 0) < 30
                  ? "bg-red-50 text-red-700 border-red-100"
                  : "bg-green-50 text-green-700 border-green-100"
              }`}
            >
              <GraduationCap size={16} />
              <span className="font-bold">
                {mobileDetailStudent.overall_grade}% Overall
              </span>
            </div>
          </div>
        </div>

        {/* Info Section */}
        <div className="space-y-3 mb-6">
          <div className="flex items-center gap-3 text-gray-600 bg-gray-50 p-3 rounded-xl">
            <Mail size={18} />
            <span className="text-sm truncate">
              {mobileDetailStudent.email}
            </span>
          </div>

          <div className="flex items-center gap-3 text-gray-600 bg-gray-50 p-3 rounded-xl">
            <Phone size={18} />
            <span className="text-sm">
              {mobileDetailStudent.phone || "N/A"}
            </span>
          </div>

          <div className="flex items-center gap-3 text-gray-600 bg-gray-50 p-3 rounded-xl">
            <Calendar size={18} />
            <span className="text-sm">
              {mobileDetailStudent.date_of_birth
                ? new Date(
                    mobileDetailStudent.date_of_birth
                  ).toLocaleDateString()
                : "N/A"}
            </span>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={() => openEdit(mobileDetailStudent)}
            className="flex-1 py-3 border rounded-xl font-medium text-gray-700 hover:bg-gray-50 flex justify-center gap-2 text-sm"
          >
            <Edit size={16} />
            Edit
          </button>

          <button
            onClick={() => handleDelete(mobileDetailStudent._id)}
            className="flex-1 py-3 bg-red-50 text-red-600 rounded-xl font-medium hover:bg-red-100 flex justify-center gap-2 text-sm"
          >
            <Trash2 size={16} />
            Remove
          </button>
        </div>
      </div>
    </div>
  </div>
)}

    </div>
  );
}