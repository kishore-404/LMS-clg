import { useState, useEffect, useRef } from 'react';
import { 
  Settings as SettingsIcon, 
  User, 
  Shield, 
  Save, 
  Upload, 
  Loader2, 
  Phone, 
  Mail,
  AlertCircle
} from 'lucide-react';
import Cropper from 'react-easy-crop';
import type { Point, Area } from "react-easy-crop";
// Import the new Teacher API functions
import { 
  getTeacherProfile, 
  updateTeacherProfile, 
  changeTeacherPassword 
} from '../../api/TeacherApi';

// Helper: Convert Image Source + Crop Data -> Blob (File)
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

export default function Settings() {
  const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

  // --- State ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    date_of_birth: '', 
    avatarUrl: '', 
  });

  const [passwords, setPasswords] = useState({ current: '', new: '' });
  
  // Validation State
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  // Image Upload State
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [selectedFileBlob, setSelectedFileBlob] = useState<Blob | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Load Profile on Mount ---
  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const data = await getTeacherProfile();
      
      if (data.success && data.profile) {
        // Format Date for Input (YYYY-MM-DD)
        const dob = data.profile.date_of_birth 
          ? new Date(data.profile.date_of_birth).toISOString().split('T')[0] 
          : '';

        setProfile({
          name: data.profile.name || '',
          email: data.profile.email || '',
          phone: data.profile.phone_number || '',
          date_of_birth: dob,
          avatarUrl: data.profile.profile_image 
            ? `${API_BASE}${data.profile.profile_image}` 
            : ''
        });
      }
    } catch (error) {
      console.error("Failed to fetch profile", error);
      alert("Failed to load profile data.");
    } finally {
      setLoading(false);
    }
  };

  // --- Handlers ---

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const reader = new FileReader();
      reader.addEventListener('load', () => setImageSrc(reader.result?.toString() || ''));
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const handleCropSave = async () => {
    if (imageSrc && croppedAreaPixels) {
      try {
        const blob = await getCroppedImgBlob(imageSrc, croppedAreaPixels);
        if (blob) {
            setSelectedFileBlob(blob);
            const previewUrl = URL.createObjectURL(blob);
            setProfile(prev => ({ ...prev, avatarUrl: previewUrl }));
        }
        setImageSrc(null);
      } catch (e) {
        console.error(e);
      }
    }
  };

  // --- Validation ---
  const validateProfile = () => {
    const errors: Record<string, string> = {};
    
    // 1. Name: Required & No numbers allowed
    if (!profile.name.trim()) {
      errors.name = "Full Name is required.";
    } else if (/\d/.test(profile.name)) {
      errors.name = "Name cannot contain numbers.";
    }

    // 2. Email: Required & Valid format
    if (!profile.email.trim()) {
      errors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
      errors.email = "Please enter a valid email address.";
    }

    // 3. Phone: Exactly 10 digits
    if (profile.phone && !/^\d{10}$/.test(profile.phone)) {
      errors.phone = "Phone number must be exactly 10 digits.";
    }

    // 4. DOB: Cannot be in the future
    if (profile.date_of_birth) {
      const selectedDate = new Date(profile.date_of_birth);
      const today = new Date();
      today.setHours(0, 0, 0, 0); 
      
      if (selectedDate > today) {
        errors.date_of_birth = "Date of birth cannot be in the future.";
      }
    }

    setProfileErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validatePassword = () => {
    const errors: Record<string, string> = {};

    if (!passwords.current) {
      errors.current = "Current password is required.";
    }

    if (!passwords.new) {
      errors.new = "New password is required.";
    } else if (passwords.new.length < 6) {
      errors.new = "Password must be at least 6 characters long.";
    }

    setPasswordErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProfileUpdate = async () => {
    if (!validateProfile()) return;

    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('name', profile.name.trim());
      formData.append('email', profile.email.trim());
      formData.append('phone_number', profile.phone.trim());
      formData.append('date_of_birth', profile.date_of_birth); 
      
      if (selectedFileBlob) {
        formData.append('profile_image', selectedFileBlob, 'profile.jpg');
      }

      const res = await updateTeacherProfile(formData);
      
      if (res.success) {
        alert("Profile updated successfully!");
        setProfile(prev => ({
            ...prev,
            avatarUrl: res.profile.profile_image 
                ? `${API_BASE}${res.profile.profile_image}` 
                : prev.avatarUrl
        }));
        setSelectedFileBlob(null);
      }
    } catch (error) {
      console.error(error);
      alert("Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    if (!validatePassword()) return;

    try {
        setPasswordSaving(true);
        const res = await changeTeacherPassword({
            current: passwords.current,
            new: passwords.new
        });

        if (res.success) {
            alert('Password changed successfully');
            setPasswords({ current: '', new: '' });
        }
    } catch (error: any) {
        console.error(error);
        const msg = error.response?.data?.message || 'Failed to change password. Please verify your current password.';
        setPasswordErrors({ current: msg });
    } finally {
        setPasswordSaving(false);
    }
  };

  // Helper for inline input clearing
  const handleProfileChange = (field: keyof typeof profile, value: string) => {
    setProfile(prev => ({ ...prev, [field]: value }));
    if (profileErrors[field]) {
      setProfileErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handlePasswordInputChange = (field: keyof typeof passwords, value: string) => {
    setPasswords(prev => ({ ...prev, [field]: value }));
    if (passwordErrors[field]) {
      setPasswordErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-[#137ec2]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 relative animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-[#202020]">Settings</h1>
        <p className="text-gray-600 mt-1">Manage system configuration and preferences</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Profile Settings */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-6">
            <User className="w-6 h-6 text-[#137ec2]" />
            <h2 className="text-xl font-bold text-[#202020]">Profile Settings</h2>
          </div>
          
          <div className="space-y-6">
            {/* Image Upload */}
            <div className="flex flex-col items-center gap-4">
                <div className="relative">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-gray-100 shadow-sm bg-gray-50 flex items-center justify-center">
                        {profile.avatarUrl ? (
                            <img src={profile.avatarUrl} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <User className="w-10 h-10 text-gray-400" />
                        )}
                    </div>
                    <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute bottom-0 right-0 p-1.5 bg-[#137ec2] text-white rounded-full shadow hover:bg-[#1068a0] transition-colors"
                    >
                        <Upload className="w-3.5 h-3.5" />
                    </button>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileSelect} 
                        accept="image/*" 
                        className="hidden" 
                    />
                </div>
                <p className="text-xs text-gray-500">Allowed *.jpeg, *.jpg, *.png</p>
            </div>

            {/* Form Fields */}
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="text"
                        value={profile.name}
                        onChange={(e) => handleProfileChange('name', e.target.value)}
                        className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                          profileErrors.name ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                        }`}
                    />
                    {profileErrors.name && <p className="text-xs text-red-500 mt-1">{profileErrors.name}</p>}
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="email"
                        value={profile.email}
                        onChange={(e) => handleProfileChange('email', e.target.value)}
                        className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                          profileErrors.email ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                        }`}
                    />
                    {profileErrors.email && <p className="text-xs text-red-500 mt-1">{profileErrors.email}</p>}
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                        <input
                            type="tel"
                            value={profile.phone}
                            onChange={(e) => handleProfileChange('phone', e.target.value)}
                            placeholder="1234567890"
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                              profileErrors.phone ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                            }`}
                        />
                        {profileErrors.phone && <p className="text-xs text-red-500 mt-1">{profileErrors.phone}</p>}
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                        <input
                            type="date"
                            value={profile.date_of_birth}
                            onChange={(e) => handleProfileChange('date_of_birth', e.target.value)}
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                              profileErrors.date_of_birth ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                            }`}
                        />
                        {profileErrors.date_of_birth && <p className="text-xs text-red-500 mt-1">{profileErrors.date_of_birth}</p>}
                    </div>
                </div>
                
                <button 
                    onClick={handleProfileUpdate}
                    disabled={saving}
                    className="w-full mt-2 bg-[#002147] text-white px-4 py-2.5 rounded-lg hover:bg-[#003366] transition-colors flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                    <Save className="w-4 h-4" />
                )}
                {saving ? 'Saving...' : 'Update Profile'}
                </button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
            
            {/* Security Settings */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <Shield className="w-6 h-6 text-[#137ec2]" />
                    <h2 className="text-xl font-bold text-[#202020]">Security Settings</h2>
                </div>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                        <div className="relative">
                           <input
                               type="password"
                               value={passwords.current}
                               onChange={(e) => handlePasswordInputChange('current', e.target.value)}
                               className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                                 passwordErrors.current ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                               }`}
                           />
                           {passwordErrors.current && <AlertCircle className="w-4 h-4 text-red-500 absolute right-3 top-2.5" />}
                        </div>
                        {passwordErrors.current && <p className="text-xs text-red-500 mt-1">{passwordErrors.current}</p>}
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                        <input
                            type="password"
                            value={passwords.new}
                            onChange={(e) => handlePasswordInputChange('new', e.target.value)}
                            className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
                              passwordErrors.new ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                            }`}
                        />
                        {passwordErrors.new && <p className="text-xs text-red-500 mt-1">{passwordErrors.new}</p>}
                    </div>
                    <button 
                        onClick={handlePasswordChange}
                        disabled={passwordSaving}
                        className="w-full bg-[#137ec2] text-white px-4 py-2 rounded-lg hover:bg-[#1068a0] transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {passwordSaving && <Loader2 className="w-4 h-4 animate-spin" /> }
                        {passwordSaving ? 'Updating...' : 'Change Password'}
                    </button>
                </div>
            </div>
        </div>
      </div>

      {/* Need Help Section */}
      <div className="bg-gradient-to-r from-[#002147] to-[#137ec2] rounded-xl p-6 text-white">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold mb-2">Need Help?</h2>
            <p className="text-blue-100 mb-4">
              Contact our support team directly for any issues or system configuration help.
            </p>
            <div className="flex flex-wrap gap-4">
                <a 
                    href="tel:9500041579" 
                    className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-colors backdrop-blur-sm border border-white/20"
                >
                    <Phone className="w-4 h-4 text-[#fdc800]" />
                    <span className="font-medium">+91 95000 41579</span>
                </a>
                <a 
                    href="mailto:kishores.developer@gmail.com" 
                    className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition-colors backdrop-blur-sm border border-white/20"
                >
                    <Mail className="w-4 h-4 text-[#fdc800]" />
                    <span className="font-medium">kishores.developer@gmail.com</span>
                </a>
            </div>
          </div>
          <SettingsIcon className="w-20 h-20 text-[#fdc800] opacity-80" />
        </div>
      </div>

      {/* Image Cropper Modal */}
      {imageSrc && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white p-6 rounded-xl w-full max-w-md shadow-2xl">
                <h3 className="text-lg font-bold mb-4">Edit Profile Image</h3>
                <div className="relative w-full h-64 sm:h-80 bg-gray-100 rounded-lg overflow-hidden">
                    <Cropper
                        image={imageSrc}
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
                
                <div className="mt-4">
                    <label className="text-xs text-gray-500 font-medium ml-1">Zoom</label>
                    <input
                        type="range"
                        value={zoom}
                        min={1}
                        max={3}
                        step={0.1}
                        aria-labelledby="Zoom"
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#137ec2]"
                    />
                </div>

                <div className="flex justify-end gap-3 mt-6">
                    <button
                        onClick={() => setImageSrc(null)}
                        className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleCropSave}
                        className="px-4 py-2 bg-[#137ec2] text-white rounded-lg hover:bg-[#1068a0] transition-colors font-medium text-sm"
                    >
                        Save Image
                    </button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}