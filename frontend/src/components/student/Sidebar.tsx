import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  MessageCircle,
  FileText,
  ClipboardCheck,
  ListTodo,
  Settings,
  Megaphone,
  X,
  Calendar,
} from "lucide-react";
import StudentLogo from "../../assets/images/college_icon.png";

interface SidebarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

const menuItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "subjects", label: "Subjects", icon: BookOpen },
  { id: "teachers", label: "Teachers", icon: GraduationCap },
  { id: "assignments", label: "Assignments", icon: FileText },
  { id: "assessments", label: "Assessments", icon: ClipboardCheck },
  { id: "todo", label: "To Do", icon: ListTodo },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "events", label: "Events", icon: Calendar },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Sidebar({
  currentPage,
  onNavigate,
  isOpen,
  onClose,
}: SidebarProps) {
  return (
    <>
      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-64 bg-[#002147] text-white
          transform transition-transform duration-300 ease-in-out shadow-xl
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
          xl:translate-x-0 xl:shadow-none
        `}
      >
        <div className="flex h-full flex-col">
          {/* Header / Logo */}
          <div className="relative flex items-center justify-center px-6 py-8">
            <img
              src={StudentLogo}
              alt="Smart LMS Student Portal"
              className="
                w-28 sm:w-32 xl:w-36
                h-auto
                object-contain
                mx-auto
              "
            />

            {/* Mobile Close Button */}
            <button
              onClick={onClose}
              className="absolute right-4 top-4 rounded-md p-1 hover:bg-[#003366] xl:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-6 w-6 text-gray-300" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-4 pb-4 scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-transparent">
            <ul className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentPage === item.id;

                return (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className={`
                        group flex w-full items-center gap-3 rounded-lg px-4 py-3
                        text-sm font-medium transition-all duration-200
                        ${
                          isActive
                            ? "bg-[#137ec2] text-white shadow-md"
                            : "text-gray-300 hover:bg-[#003366] hover:text-white"
                        }
                      `}
                    >
                      <Icon
                        className={`h-5 w-5 transition-colors ${
                          isActive
                            ? "text-white"
                            : "text-gray-400 group-hover:text-white"
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Footer */}
          {/* <div className="border-t border-[#003366] p-4 text-center text-xs text-gray-500">
            &copy; 2025 Smart LMS
          </div> */}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm xl:hidden"
          onClick={onClose}
        />
      )}
    </>
  );
}
