import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Clock, 
  Filter, 
  Search, 
  ArrowRight, 
  Loader2, 
  AlertCircle,
  Users
} from 'lucide-react';

// --- Types (Ideally import this from your types file) ---
interface Event {
  _id: string;
  title: string;
  description: string;
  event_type: 'workshop' | 'seminar' | 'webinar' | 'other';
  start_date: string;
  end_date: string;
  max_participants: number;
  registration_link?: string;
  status: 'published';
  target_courses: Array<{ _id: string; course_name: string }>;
}

// Mock API Call (Replace with your actual import)
// import { getStudentEvents } from '../../api/StudentApi';
// For this example, I'll assume you have the import working.
import { getStudentEvents } from '../../api/StudentApi'; 

const StudentEvents: React.FC = () => {
  // --- State ---
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  // Filter & Search State
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // --- Fetch Data ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const data = await getStudentEvents();
        setEvents(data as any);
      } catch (err: any) {
        setError(err.message || 'Failed to fetch events');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // --- Logic: Filtering ---
  const filteredEvents = events.filter((event) => {
    // 1. Filter by Type (Workshop, Seminar, etc.)
    const matchesType = filterType === 'all' || event.event_type.toLowerCase() === filterType;
    
    // 2. Filter by Search (Title)
    const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesType && matchesSearch;
  });

  // --- Helper: Date Formatter ---
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return {
      day: date.getDate(),
      month: date.toLocaleDateString('en-US', { month: 'short' }),
      full: date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    };
  };

  // --- Helper: Badge Colors ---
  const getBadgeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'workshop': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'seminar': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'webinar': return 'bg-green-100 text-green-700 border-green-200';
      default: return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-6 md:p-8">
      <div className="max-w-7xl mx-auto">
        
        {/* 1. Header Section */}
        <header className="mb-8 md:mb-10">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900">
            Student Events
          </h1>
          <p className="mt-2 text-slate-500 text-lg">
            Upcoming sessions, workshops, and seminars.
          </p>
        </header>

        {/* 2. Controls Section (Search & Filter) */}
        <div className="flex flex-col md:flex-row gap-4 mb-8 justify-between items-start md:items-center bg-white p-4 rounded-xl shadow-sm border border-slate-100">
          
          {/* Search Bar */}
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input 
              type="text" 
              placeholder="Search by title..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all"
            />
          </div>

          {/* Filter UI with Icon */}
          <div className="w-full md:w-auto flex items-center gap-3 overflow-x-auto pb-2 md:pb-0 no-scrollbar">
            
            {/* The Filter Icon Indicator */}
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 rounded-lg text-slate-500">
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium hidden sm:inline">Type:</span>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-2">
              {['all', 'workshop', 'seminar', 'webinar'].map((type) => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium capitalize whitespace-nowrap transition-all border ${
                    filterType === type
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Main Content Area */}
        {loading ? (
          <div className="h-64 flex flex-col items-center justify-center text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin mb-2" />
            <p>Loading events...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-100 text-red-600 p-4 rounded-xl flex items-center gap-3">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
        ) : (
          <motion.div 
            layout 
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            <AnimatePresence mode='popLayout'>
              {filteredEvents.length > 0 ? (
                filteredEvents.map((event) => {
                  const date = formatDate(event.start_date);
                  
                  return (
                    <motion.div
                      layout
                      key={event._id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full group"
                    >
                      {/* --- CARD HEADER (Date & Type) --- */}
                      <div className="h-32 bg-slate-900 relative overflow-hidden p-6 flex items-start justify-between">
                        {/* Decorative background element */}
                        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white opacity-5 rounded-full blur-2xl group-hover:opacity-10 transition-opacity" />
                        
                        {/* Date Box */}
                        <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-lg p-2 text-center min-w-[3.5rem] flex flex-col items-center justify-center text-white">
                          <span className="text-xs font-medium uppercase tracking-wider">{date.month}</span>
                          <span className="text-xl font-bold leading-none">{date.day}</span>
                        </div>

                        {/* Event Type Pill */}
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border shadow-sm ${getBadgeColor(event.event_type)}`}>
                          {event.event_type}
                        </span>
                      </div>

                      {/* --- CARD BODY --- */}
                      <div className="p-6 flex flex-col flex-grow">
                        <div className="mb-4">
                          <h3 className="text-xl font-bold text-slate-900 leading-snug mb-2 line-clamp-2">
                            {event.title}
                          </h3>
                          
                          {/* Metadata Row */}
                          <div className="flex flex-wrap items-center text-slate-500 text-sm gap-y-2 gap-x-4">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-4 h-4" />
                              {date.time}
                            </span>
                            {/* Target Course Indicator (Shows who this is for) */}
                            {event.target_courses.length > 0 && (
                               <span className="flex items-center gap-1.5 text-slate-400">
                                 <Users className="w-4 h-4" />
                                 For: {event.target_courses.map(c => c.course_name).join(', ')}
                               </span>
                            )}
                          </div>
                        </div>

                        <p className="text-slate-600 text-sm line-clamp-3 mb-6 flex-grow">
                          {event.description}
                        </p>

                        {/* --- CARD FOOTER --- */}
                        <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between">
                          
                          {/* Participants Count */}
                          <div className="flex items-center gap-2">
                             <div className="flex -space-x-2 overflow-hidden">
                                {[...Array(3)].map((_, i) => (
                                  <div key={i} className="w-7 h-7 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center text-[10px] text-slate-500 font-medium">
                                    {String.fromCharCode(65 + i)}
                                  </div>
                                ))}
                             </div>
                             <span className="text-xs text-slate-500 font-medium">
                               +{event.max_participants > 0 ? event.max_participants : 'Inf'}
                             </span>
                          </div>

                          {/* ACTION BUTTON (Opens in New Tab) */}
                          <a
                            href={event.registration_link || '#'}
                            target="_blank"             // Opens in new tab
                            rel="noopener noreferrer"   // Security best practice
                            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-blue-600 transition-colors"
                          >
                            {event.registration_link ? 'Register' : 'Details'} 
                            <ArrowRight className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              ) : (
                // Empty State
                <div className="col-span-full py-20 text-center">
                   <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-100 mb-4">
                      <Filter className="w-8 h-8 text-slate-400" />
                   </div>
                   <h3 className="text-lg font-medium text-slate-900">No events found</h3>
                   <p className="text-slate-500">Try adjusting your search or filters.</p>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default StudentEvents;