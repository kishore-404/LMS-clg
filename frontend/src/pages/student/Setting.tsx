import { useState, useEffect } from 'react';
import { 
  Settings as SettingsIcon, 
  User, 
  Shield, 
  Loader2, 
  Phone, 
  Mail, 
  Lock,
  BadgeInfo,
  AlertCircle
} from 'lucide-react';
// Import the new Student API functions
import { 
  getStudentProfile, 
  changeStudentPassword 
} from '../../api/StudentApi'; 

export default function StudentSettings() {
  const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

  // --- State ---
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    phone: '',
    roll_no: '', 
    date_of_birth: '', 
    avatarUrl: '', 
  });

  const [passwords, setPasswords] = useState({ current: '', new: '' });
  
  // Validation State for Passwords
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  // --- Load Profile on Mount ---
  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const data = await getStudentProfile();
      
      if (data.success && data.profile) {
        // Format Date for Display (DD-MM-YYYY)
        const dob = data.profile.date_of_birth
          ? (() => {
              const d = new Date(data.profile.date_of_birth);
              const day = String(d.getDate()).padStart(2, '0');
              const month = String(d.getMonth() + 1).padStart(2, '0');
              const year = d.getFullYear();
              return `${day}-${month}-${year}`;
            })()
          : '';

        setProfile({
          name: data.profile.name || '',
          email: data.profile.email || '',
          phone: data.profile.phone_number || '',
          roll_no: data.profile.user_id || '', // Assuming user_id is the Roll No/Student ID
          date_of_birth: dob,
          avatarUrl: data.profile.profile_image 
            ? `${API_BASE}${data.profile.profile_image}` 
            : ''
        });
      }
    } catch (error) {
      console.error("Failed to fetch profile", error);
    } finally {
      setLoading(false);
    }
  };

  // --- Validation ---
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

  // --- Handlers ---
  const handlePasswordInputChange = (field: keyof typeof passwords, value: string) => {
    setPasswords(prev => ({ ...prev, [field]: value }));
    // Clear error for the specific field when typing
    if (passwordErrors[field]) {
      setPasswordErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handlePasswordChange = async () => {
    if (!validatePassword()) return;

    try {
        setSaving(true);
        const res = await changeStudentPassword({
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
        setSaving(false);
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
    <div className="space-y-6 relative animate-fade-in p-2 md:p-0">
      <div>
        <h1 className="text-3xl font-bold text-[#202020]">My Settings</h1>
        <p className="text-gray-600 mt-1">View your profile details and manage security.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Column: Read-Only Profile */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-6">
            <User className="w-6 h-6 text-[#137ec2]" />
            <h2 className="text-xl font-bold text-[#202020]">Personal Profile</h2>
          </div>
          
          <div className="space-y-6">
            {/* Image Display (No Edit) */}
            <div className="flex flex-col items-center gap-4">
                <div className="relative">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-gray-100 shadow-sm bg-gray-50 flex items-center justify-center">
                        {profile.avatarUrl ? (
                            <img src={profile.avatarUrl} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <User className="w-10 h-10 text-gray-400" />
                        )}
                    </div>
                </div>
            </div>

            {/* Read-Only Fields */}
            <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   <div>
                       <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Student ID</label>
                       <div className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 font-mono text-sm">
                           {profile.roll_no || 'N/A'}
                       </div>
                   </div>
                   <div>
                       <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date of Birth</label>
                       <div className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 text-sm">
                           {profile.date_of_birth || 'N/A'}
                       </div>
                   </div>
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Full Name</label>
                    <div className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-medium">
                        {profile.name}
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email Address</label>
                    <div className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-gray-400" />
                        {profile.email}
                    </div>
                </div>
                
                <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Phone Number</label>
                    <div className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 flex items-center gap-2">
                        <Phone className="w-4 h-4 text-gray-400" />
                        {profile.phone || 'Not Provided'}
                    </div>
                </div>

                <div className="p-3 bg-yellow-50 border border-yellow-100 rounded-lg text-xs text-yellow-800 flex items-start gap-2">
                    <BadgeInfo className="w-4 h-4 shrink-0 mt-0.5" />
                    <p>To update your personal details or profile photo, please contact your class teacher or the system administrator.</p>
                </div>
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
                            <Lock className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                            <input
                                type="password"
                                placeholder="Enter current password"
                                value={passwords.current}
                                onChange={(e) => handlePasswordInputChange('current', e.target.value)}
                                className={`w-full pl-10 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-shadow ${
                                  passwordErrors.current ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                                }`}
                            />
                            {passwordErrors.current && <AlertCircle className="absolute right-3 top-2.5 w-4 h-4 text-red-500" />}
                        </div>
                        {passwordErrors.current && <p className="text-xs text-red-500 mt-1">{passwordErrors.current}</p>}
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                            <input
                                type="password"
                                placeholder="Enter new password"
                                value={passwords.new}
                                onChange={(e) => handlePasswordInputChange('new', e.target.value)}
                                className={`w-full pl-10 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-shadow ${
                                  passwordErrors.new ? 'border-red-400 focus:ring-red-200 focus:border-red-500 bg-red-50/50' : 'border-gray-300 focus:ring-[#137ec2]'
                                }`}
                            />
                        </div>
                        {passwordErrors.new ? (
                            <p className="text-xs text-red-500 mt-1">{passwordErrors.new}</p>
                        ) : (
                            <p className="text-xs text-gray-500 mt-1">Must be at least 6 characters long.</p>
                        )}
                    </div>
                    <button 
                        onClick={handlePasswordChange}
                        disabled={saving}
                        className="w-full bg-[#137ec2] text-white px-4 py-2.5 rounded-lg hover:bg-[#1068a0] transition-all font-medium flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-not-allowed mt-2"
                    >
                        {saving ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Shield className="w-4 h-4" />
                        )}
                        {saving ? 'Updating...' : 'Update Password'}
                    </button>
                </div>
            </div>

            {/* Support Section */}
            <div className="bg-gradient-to-r from-[#002147] to-[#137ec2] rounded-xl p-6 text-white relative overflow-hidden">
                {/* Background Pattern */}
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <SettingsIcon className="w-32 h-32" />
                </div>
                
                <div className="relative z-10">
                    <h2 className="text-xl font-bold mb-2">Need Assistance?</h2>
                    <p className="text-blue-100 mb-4 text-sm">
                        Contact support if you are facing login issues or need to correct your profile data.
                    </p>
                    <div className="flex flex-col gap-3">
                        <a 
                            href="tel:9500041579" 
                            className="flex items-center gap-3 bg-white/10 hover:bg-white/20 px-4 py-2.5 rounded-lg transition-colors backdrop-blur-sm border border-white/20 group"
                        >
                            <div className="bg-white/20 p-1.5 rounded-full group-hover:bg-white/30 transition">
                                <Phone className="w-3.5 h-3.5 text-[#fdc800]" />
                            </div>
                            <span className="font-medium text-sm">+91 95000 41579</span>
                        </a>
                        <a 
                            href="mailto:kishores.developer@gmail.com" 
                            className="flex items-center gap-3 bg-white/10 hover:bg-white/20 px-4 py-2.5 rounded-lg transition-colors backdrop-blur-sm border border-white/20 group"
                        >
                             <div className="bg-white/20 p-1.5 rounded-full group-hover:bg-white/30 transition">
                                <Mail className="w-3.5 h-3.5 text-[#fdc800]" />
                            </div>
                            <span className="font-medium text-sm">kishores.developer@gmail.com</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}