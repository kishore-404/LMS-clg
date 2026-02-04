import  { useEffect, useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { format } from 'date-fns';
import { 
  Megaphone, Calendar, Pin,  AlertCircle, Bell
} from 'lucide-react';

// Import API
import { fetchStudentAnnouncements, type Announcement } from '../../api/StudentApi';

const API_BASE_URL = 'http://localhost:5000'; 

// --- ANIMATION VARIANTS ---
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 }
  }
};

const cardVariants : Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { type: "spring", stiffness: 50, damping: 15 }
  }
};

const StudentAnnouncements = () => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  // --- FETCH & SORT DATA ---
  useEffect(() => {
    const loadData = async () => {
      try {
        const data = await fetchStudentAnnouncements();
        // SORT: Pinned first, then Newest -> Oldest
        const sorted = data.sort((a, b) => {
          if (a.is_pinned === b.is_pinned) {
            return new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime();
          }
          return a.is_pinned ? -1 : 1;
        });
        setAnnouncements(sorted);
      } catch (err) {
        setError('Unable to load announcements feed.');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // --- HELPER: IMAGE URL ---
  const getImageUrl = (path: string | undefined) => {
    if (!path) return undefined;
    if (path.startsWith('http')) return path;
    // Ensure no double slash if path starts with /
    const cleanPath = path.startsWith('/') ? path.substring(1) : path;
    return `${API_BASE_URL}/${cleanPath}`;
  };

  // --- HELPER: ROLE BADGE COLOR ---
  const getRoleBadge = (role: string) => {
    switch(role.toLowerCase()) {
      case 'admin': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'teacher': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  // --- RENDER LOADING SKELETON ---
  if (loading) return (
    <div className="max-w-5xl mx-auto p-4 md:p-8 space-y-6">
       <div className="h-8 w-48 bg-gray-200 rounded-lg animate-pulse mb-8"></div>
       {[1, 2, 3].map(i => (
         <div key={i} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm animate-pulse">
           <div className="flex items-center gap-4 mb-4">
             <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
             <div className="space-y-2">
               <div className="h-4 w-32 bg-gray-200 rounded"></div>
               <div className="h-3 w-20 bg-gray-200 rounded"></div>
             </div>
           </div>
           <div className="h-6 w-3/4 bg-gray-200 rounded mb-3"></div>
           <div className="h-4 w-full bg-gray-200 rounded mb-2"></div>
           <div className="h-4 w-1/2 bg-gray-200 rounded"></div>
         </div>
       ))}
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-gray-500">
      <AlertCircle className="w-12 h-12 text-rose-400 mb-3" />
      <p className="font-medium">{error}</p>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8 min-h-screen bg-[#f8f9fc]">
      
      {/* PAGE HEADER */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200 text-white">
               <Megaphone className="w-6 h-6" />
            </div>
            Announcements
          </h1>
          <p className="text-gray-500 mt-2 font-medium">Stay updated with the latest news and notices.</p>
        </div>
        <div className="hidden md:block">
           <div className="bg-white border border-gray-200 text-gray-500 text-sm font-semibold px-4 py-2 rounded-lg shadow-sm">
              {announcements.length} Updates
           </div>
        </div>
      </div>

      {/* FEED */}
      {announcements.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Bell className="w-10 h-10 text-gray-300" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">All caught up!</h3>
          <p className="text-gray-500 mt-1">There are no new announcements at this time.</p>
        </div>
      ) : (
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-6"
        >
          {announcements.map((item) => (
            <motion.div 
              key={item._id} 
              variants={cardVariants}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className={`bg-white rounded-2xl p-6 md:p-8 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] border transition-all relative overflow-hidden group ${
                item.is_pinned ? 'border-indigo-100 ring-1 ring-indigo-50' : 'border-gray-100'
              }`}
            >
              {/* PINNED DECORATION */}
              {item.is_pinned && (
                <div className="absolute top-0 right-0 p-4">
                  <div className="bg-gradient-to-r from-indigo-500 to-blue-600 text-white text-[10px] uppercase font-bold px-3 py-1 rounded-full shadow-md flex items-center gap-1">
                    <Pin className="w-3 h-3 fill-current" /> Pinned
                  </div>
                </div>
              )}

              {/* CARD HEADER: AUTHOR INFO */}
              <div className="flex items-start gap-4 mb-5">
                {/* Avatar with Ring */}
                <div className="relative">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold overflow-hidden shadow-sm border-2 ${item.is_pinned ? 'border-indigo-100' : 'border-gray-100'}`}>
                    {item.created_by.profile_image ? (
                        <img 
                          src={getImageUrl(item.created_by.profile_image)} 
                          alt="Avatar" 
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                            (e.target as HTMLImageElement).parentElement!.classList.add('bg-gray-100', 'text-gray-400');
                            (e.target as HTMLImageElement).parentElement!.innerHTML = `<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>`;
                          }}
                        />
                    ) : (
                        <div className="bg-gray-100 w-full h-full flex items-center justify-center text-gray-500">
                           {item.created_by.name.charAt(0)}
                        </div>
                    )}
                  </div>
                  {/* Online/Role Indicator dot could go here */}
                </div>

                <div className="flex-1 min-w-0 pt-1">
                  <div className="flex flex-col md:flex-row md:items-center gap-2 mb-1">
                    <h4 className="text-base font-bold text-gray-900 leading-none">
                      {item.created_by.name}
                    </h4>
                    <span className={`text-[10px] px-2 py-0.5 rounded-md border font-bold uppercase tracking-wide w-fit ${getRoleBadge(item.created_by.role)}`}>
                      {item.created_by.role}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400 font-medium">
                    <Calendar className="w-3.5 h-3.5" />
                    {format(new Date(item.scheduled_at), 'MMMM d, yyyy')}
                    <span className="w-1 h-1 bg-gray-300 rounded-full mx-1"></span>
                    {format(new Date(item.scheduled_at), 'h:mm a')}
                  </div>
                </div>
              </div>

              {/* CARD BODY */}
              <div className="pl-0 md:pl-[4.5rem]">
                <h3 className={`text-xl font-bold text-gray-900 mb-3 leading-tight ${item.is_pinned ? 'text-indigo-900' : ''}`}>
                  {item.title}
                </h3>
                
                <div className="prose prose-sm max-w-none text-gray-600 leading-relaxed whitespace-pre-wrap">
                  {item.content}
                </div>

                {/* TARGET AUDIENCE TAGS */}
             
              </div>

            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
};

export default StudentAnnouncements;