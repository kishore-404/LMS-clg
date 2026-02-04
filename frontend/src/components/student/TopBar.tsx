import { Search, User, ChevronDown, Menu, LogOut, Settings } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStudentProfile } from '../../api/StudentApi';

// Use env variable or fallback to localhost
const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

interface TopBarProps {
  onMenuClick: () => void;
}

interface UserProfile {
  name: string;
  role?: string;
  profile_image?: string;
  email?: string;
}

export default function TopBar({ onMenuClick }: TopBarProps) {
  const [showProfile, setShowProfile] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const navigate = useNavigate();

  // 1. Determine Role & Fetch Profile on Mount
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        // Get user info from localStorage (assuming you store it on login)
        // Example structure: { role: 'student' | 'teacher', ... }
        const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
        const role = storedUser.role || 'student'; // Default fallback
        setUserRole(role);

        let data;
           
           data = await getStudentProfile();

        if (data && data.success) {
          setUserProfile({
            name: data.profile.name,
            role: data.profile.role || role,
            profile_image: data.profile.profile_image,
            email: data.profile.email
          });
        }
      } catch (error) {
        console.error("Failed to load user profile", error);
      }
    };

    fetchProfile();
  }, []);

  // 2. Handle Logout
  const handleLogout = () => {
    localStorage.removeItem('token'); 
    localStorage.removeItem('user');
    window.location.href = '/login'; 
  };

  // 3. Handle Navigation based on Role
  const handleSettingsClick = () => {
    setShowProfile(false);
    if (userRole === 'teacher' || userRole === 'admin') {
        navigate('/teacher/settings');
    } else {
        navigate('/student/settings');
    }
  };

  // Helper to construct full image URL
  const getProfileImageUrl = () => {
    if (userProfile?.profile_image) {
      if (userProfile.profile_image.startsWith('http')) {
        return userProfile.profile_image;
      }
      return `${BACKEND_URL}${userProfile.profile_image}`;
    }
    return null;
  };

  const profileImg = getProfileImageUrl();

  return (
    <header className="fixed top-0 right-0 left-0 z-40 h-16 bg-white border-b border-gray-200 transition-all duration-300 xl:left-64">
      <div className="relative flex h-full items-center justify-between px-4 sm:px-6">
        
        {/* ---------------- Left Section: Menu Toggle ---------------- */}
        <div className="flex items-center gap-4 z-10">
          <button
            onClick={onMenuClick}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 xl:hidden"
            aria-label="Toggle menu"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>

        {/* ---------------- Center Section: College Motto ---------------- */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 hidden md:block">
          <span className="text-lg font-serif italic font-medium text-[#137ec2] tracking-wide">
            "Let your light shine"
          </span>
        </div>

        {/* ---------------- Right Section: Actions & Profile ---------------- */}
        <div className="flex items-center gap-2 sm:gap-4 z-10">
          
          {/* Mobile Search Trigger */}
          <button className="rounded-lg p-2 hover:bg-gray-100 sm:hidden">
             <Search className="h-5 w-5 text-gray-600" />
          </button>

          {/* Profile Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center gap-2 sm:gap-3 rounded-lg py-1.5 pl-1.5 pr-2 hover:bg-gray-100 transition-colors"
            >
              {/* Profile Image / Avatar */}
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#137ec2] text-white shadow-sm ring-2 ring-gray-100 overflow-hidden">
                {profileImg ? (
                  <img 
                    src={profileImg} 
                    alt="Profile" 
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                      (e.target as HTMLImageElement).parentElement!.classList.add('fallback-icon');
                    }}
                  />
                ) : (
                  <User className="h-5 w-5" />
                )}
                {/* Ensure icon shows if img fails/missing (handled by CSS or logic above, simplified here) */}
                {!profileImg && <User className="h-5 w-5" />}
              </div>

              {/* Name & Role (Hidden on mobile) */}
              <div className="hidden text-left sm:block">
                <p className="text-sm font-semibold text-gray-800 leading-none capitalize truncate max-w-[120px]">
                  {userProfile?.name || 'User'}
                </p>
                <p className="text-xs text-gray-500 mt-1 capitalize">
                  {userProfile?.role || 'Student'}
                </p>
              </div>
              <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${showProfile ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {showProfile && (
              <>
                {/* Backdrop */}
                <div 
                  className="fixed inset-0 z-30" 
                  onClick={() => setShowProfile(false)} 
                />
                <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-lg border border-gray-200 bg-white py-2 shadow-lg ring-1 ring-black ring-opacity-5 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  {/* Mobile Only: Show Name inside dropdown */}
                  <div className="px-4 py-2 border-b border-gray-100 sm:hidden">
                    <p className="text-sm font-semibold text-gray-900 capitalize">
                      {userProfile?.name || 'User'}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">
                      {userProfile?.role || 'Student'}
                    </p>
                  </div>

                  <button 
                    onClick={handleSettingsClick}
                    className="flex w-full items-center gap-2 px-4 py-2 cursor-pointer text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <Settings className="h-4 w-4" />
                    Settings & Profile
                  </button>
                  
                  <div className="my-1 border-t border-gray-100" />
                  
                  {/* Logout Button */}
                  <button 
                    onClick={handleLogout}
                    className="flex w-full items-center cursor-pointer gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}