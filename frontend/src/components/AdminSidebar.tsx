import { NavLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import {
  User,
  Users,
  Calendar,
  Megaphone,
  BookOpen,
  Layers,
  LogOut,
  Menu,
  X,
  School
} from "lucide-react";

import college_icon from "../assets/images/college_icon.png";

interface AdminSidebarProps {
  userName: string;
  onLogout: () => void; // keep prop (not breaking parent)
}

const AdminSidebar: React.FC<AdminSidebarProps> = ({ userName }) => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `
    flex items-center gap-3 px-4 py-3 rounded-lg
    transition-all duration-200
    ${isActive ? "bg-[#4169e1]" : "hover:bg-[#4169e1]"}
  `;

  const handleLogout = () => {
    // Clear auth
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    // Close sidebar (mobile)
    setOpen(false);

    // Redirect to PUBLIC route
    navigate("/login", { replace: true });
  };

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setOpen(true)}
        className="md:hidden fixed top-4 left-4 z-50 bg-[#002754] text-white p-2 rounded"
      >
        <Menu size={22} />
      </button>

      {/* Overlay */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed z-50 md:z-auto
          top-0 left-0
          h-screen
          w-full md:w-64
          bg-[#002754] text-white
          flex flex-col
          transform transition-transform duration-300
          ${open ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0
        `}
      >
        {/* Close Button */}
        <button
          onClick={() => setOpen(false)}
          className="md:hidden absolute top-4 right-4 text-white"
        >
          <X size={24} />
        </button>

        {/* Header */}
        <div className="p-6 border-b border-blue-900 flex flex-col items-center">
          <img
            src={college_icon}
            alt="College Logo"
            className="w-20 h-20 object-contain mb-2"
          />
          <p className="text-xs text-gray-300">WELCOME</p>
          <p className="text-sm font-bold uppercase tracking-wide text-center">
            {userName || "ADMIN"}
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2 text-sm">
          <NavLink to="/admin/profile" className={linkClass}>
            <User size={18} />
            Profile
          </NavLink>

          <NavLink to="/admin/staffs" className={linkClass}>
            <Users size={18} />
            Staffs
          </NavLink>

          <NavLink to="/admin/classrooms" className={linkClass}>
            <School size={18} />
            Classes
          </NavLink>

          <NavLink to="/admin/events" className={linkClass}>
            <Calendar size={18} />
            Events
          </NavLink>

          <NavLink to="/admin/announcements" className={linkClass}>
            <Megaphone size={18} />
            Announcements
          </NavLink>

          <NavLink to="/admin/courses" className={linkClass}>
            <BookOpen size={18} />
            Subjects
          </NavLink>

          <NavLink to="/admin/fit" className={linkClass}>
            <Layers size={18} />
            FIT
          </NavLink>
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-blue-900">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2
                       py-2 rounded-lg
                       bg-red-600 hover:bg-red-700
                       transition-colors duration-200
                       text-sm font-semibold"
          >
            <LogOut size={18} />
            Signout
          </button>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
