import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from '../../components/admin/Sidebar'; // Adjust path if necessary, e.g. '../../components/Sidebar'
import TopBar from '../../components/admin/TopBar';   // Adjust path if necessary

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // 1. Determine active page ID based on URL
  // Example: "/admin/teachers" -> split gives ["", "admin", "teachers"] -> "teachers"
  const pathSegments = location.pathname.split('/');
  const currentPage = pathSegments[2] || 'dashboard';

  // 2. Handle Navigation
  const handleNavigate = (pageId: string) => {
    navigate(`/admin/${pageId}`);
    // Optional: Close sidebar on navigation (useful for mobile)
    setSidebarOpen(false);
  };

  // 3. Prevent scrolling when mobile sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      
      {/* Mobile Sidebar Overlay - Visible only when sidebar is open & screen is small */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-sm transition-opacity xl:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <Sidebar 
        currentPage={currentPage} 
        onNavigate={handleNavigate} 
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Top Header */}
      <TopBar
        // Notification feature removed (passing 0/empty to satisfy TopBar props)
        unreadNotifications={0}
        onNotificationClick={() => {}}
        onMenuClick={() => setSidebarOpen(true)}
      />

      {/* Main Content Area */}
      {/* pt-16: Pushes content down to account for the fixed TopBar 
          xl:ml-64: Pushes content right to account for the fixed Sidebar on large screens 
      */}
      <main className="flex-1 pt-16 transition-all duration-300 xl:ml-64">
        <div className="container mx-auto p-4 sm:p-6 lg:p-8 max-w-7xl">
          {/* Render the matched child route component here */}
          <Outlet />
        </div>
      </main>

    </div>
  );
}