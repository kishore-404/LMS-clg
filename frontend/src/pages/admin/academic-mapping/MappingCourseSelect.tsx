import React, { useState, useEffect, useMemo } from 'react';
import { 
  useNavigate, 
  useParams, 
  Link 
} from 'react-router-dom';
import { 
  motion, 
  AnimatePresence, 
} from 'framer-motion';
import type { Variants } from 'framer-motion';
import { 
  BookOpen, 
  ChevronRight, 
  ArrowLeft, 
  Search, 
  Filter, 
  Users, 
  GraduationCap, 
  AlertCircle,
  LayoutGrid,
  List as ListIcon,
  RefreshCw,
  School
} from 'lucide-react';

// Import your API function here
import { getCoursesByBatch } from '../../../api/AdminApi';

/* =========================================================================
   TYPES & INTERFACES
   ========================================================================= */

/**
 * Represents a Course object returned from the API.
 * Normalized to handle inconsistent backend naming (e.g. name vs course_name).
 */
interface Course {
  id: string;
  name: string;
  code: string;
  description?: string;
  students_count: number;
  teacher_in_charge?: string | null;
  status: 'active' | 'archived' | 'pending'; // Mock status for UI logic
  updatedAt?: string;
}

/**
 * Sort options for the dropdown menu.
 */
type SortOption = 'name_asc' | 'name_desc' | 'students_high' | 'students_low';

/**
 * View mode for the list (Grid vs List view).
 */
type ViewMode = 'grid' | 'list';

/* =========================================================================
   ANIMATION VARIANTS
   ========================================================================= */

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { y: 20, opacity: 0, scale: 0.98 },
  visible: { 
    y: 0, 
    opacity: 1, 
    scale: 1,
    transition: { type: 'spring', stiffness: 50, damping: 15 }
  },
};

/* =========================================================================
   SUB-COMPONENTS (ATOMIC UI)
   ========================================================================= */

/**
 * A reusable badge component for status or metadata.
 */
const Badge = ({ children, color = 'blue' }: { children: React.ReactNode; color?: 'blue' | 'green' | 'red' | 'gray' }) => {
  const colorStyles = {
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    red: 'bg-red-50 text-red-700 border-red-100',
    gray: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorStyles[color]} flex items-center gap-1.5`}>
      {children}
    </span>
  );
};

/**
 * Skeleton Loader for the Grid View.
 * Displays a shimmer effect while data is fetching.
 */
const SkeletonCard = () => (
  <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4 shadow-sm">
    <div className="flex justify-between items-start">
      <div className="w-12 h-12 bg-gray-100 rounded-lg animate-pulse" />
      <div className="w-8 h-8 bg-gray-50 rounded-full animate-pulse" />
    </div>
    <div className="space-y-2">
      <div className="h-6 bg-gray-100 rounded w-3/4 animate-pulse" />
      <div className="h-4 bg-gray-50 rounded w-1/2 animate-pulse" />
    </div>
    <div className="pt-4 border-t border-gray-50 flex gap-2">
      <div className="h-6 w-16 bg-gray-100 rounded-full animate-pulse" />
      <div className="h-6 w-16 bg-gray-100 rounded-full animate-pulse" />
    </div>
  </div>
);

/**
 * Empty State Component.
 * Displayed when filtering returns no results or batch has no courses.
 */
const EmptyState = ({ onReset }: { onReset?: () => void }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="col-span-full flex flex-col items-center justify-center py-16 px-4 text-center bg-white rounded-2xl border border-dashed border-gray-300"
  >
    <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mb-6">
      <School className="w-10 h-10 text-blue-500 opacity-60" />
    </div>
    <h3 className="text-xl font-bold text-gray-900 mb-2">No Classes Found</h3>
    <p className="text-gray-500 max-w-md mx-auto mb-8">
      We couldn't find any classes matching your current filters. Try adjusting your search or check if this batch has been initialized correctly.
    </p>
    {onReset && (
      <button 
        onClick={onReset}
        className="flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-all font-medium active:scale-95"
      >
        <RefreshCw className="w-4 h-4" />
        Clear Filters
      </button>
    )}
  </motion.div>
);

/* =========================================================================
   MAIN COMPONENT
   ========================================================================= */

export default function MappingCourseSelect() {
  const { batchId } = useParams<{ batchId: string }>();
 

  // -- State Management --
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // -- Filter/Sort State --
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('name_asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // -- Data Fetching --
  useEffect(() => {
    let isMounted = true;
    
    const fetchData = async () => {
      if (!batchId) return;
      setLoading(true);
      setError(null);
      
      try {
        const data = await getCoursesByBatch(batchId);
        
        // Normalize data structure
        const rawList = Array.isArray(data) ? data : (data.courses || data.data || []);
        
        const normalized: Course[] = rawList.map((c: any) => ({
          id: c.id || c._id,
          name: c.name || c.course_name || 'Untitled Class',
          code: c.code || c.course_code || 'N/A',
          description: c.description || '',
          students_count: c.students_count || 0,
          teacher_in_charge: c.teacher_in_charge || null,
          status: (c.students_count > 0 && c.teacher_in_charge) ? 'active' : 'pending',
          updatedAt: new Date().toISOString() // Mock date if API doesn't provide
        }));

        if (isMounted) setCourses(normalized);
      } catch (err) {
        console.error("Fetch Error:", err);
        if (isMounted) setError("Failed to load classes. Please try again later.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();
    return () => { isMounted = false; };
  }, [batchId]);

  // -- Derived State (Filtering & Sorting) --
  const filteredCourses = useMemo(() => {
    let result = [...courses];

    // 1. Filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c => 
        c.name.toLowerCase().includes(q) || 
        c.code.toLowerCase().includes(q)
      );
    }

    // 2. Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'name_asc': return a.name.localeCompare(b.name);
        case 'name_desc': return b.name.localeCompare(a.name);
        case 'students_high': return b.students_count - a.students_count;
        case 'students_low': return a.students_count - b.students_count;
        default: return 0;
      }
    });

    return result;
  }, [courses, searchQuery, sortBy]);

  // -- Statistics Calculation --
  const stats = useMemo(() => ({
    total: courses.length,
    active: courses.filter(c => c.status === 'active').length,
    totalStudents: courses.reduce((acc, curr) => acc + curr.students_count, 0)
  }), [courses]);

  // -- Render Helpers --
  if (error) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-red-50 p-4 rounded-full mb-4">
          <AlertCircle className="w-8 h-8 text-red-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Something went wrong</h2>
        <p className="text-gray-500 mb-6">{error}</p>
        <button 
          onClick={() => window.location.reload()} 
          className="px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
        >
          Reload Page
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        
        {/* ================= HEADER SECTION ================= */}
        <header className="space-y-6">
          {/* Breadcrumb / Back Navigation */}
          <nav>
            <Link 
              to="/admin/academic-mapping" 
              className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-[#002147] transition-colors group"
            >
              <div className="bg-white p-1.5 rounded-md border border-gray-200 mr-2 shadow-sm group-hover:border-[#002147]/20 transition-all">
                <ArrowLeft className="w-4 h-4" />
              </div>
              Back to Academic Years
            </Link>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-gray-900">
                  Select Class
                </h1>
               
              </div>
              {/* <p className="text-gray-500 max-w-2xl text-base leading-relaxed">
                Step 2 of 3: Choose a specific class to manage subject-teacher mappings, view enrollment analytics, or modify curriculum settings.
              </p> */}
            </div>

            {/* Quick Stats Summary */}
            {!loading && courses.length > 0 && (
              <div className="flex gap-4 p-1 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="px-5 py-2 border-r border-gray-100">
                  <span className="block text-xs font-semibold text-gray-400 uppercase tracking-wide">Total Classes</span>
                  <span className="text-xl font-bold text-gray-900">{stats.total}</span>
                </div>
                <div className="px-5 py-2 border-r border-gray-100">
                  <span className="block text-xs font-semibold text-gray-400 uppercase tracking-wide">Students</span>
                  <span className="text-xl font-bold text-gray-900">{stats.totalStudents}</span>
                </div>
              
              </div>
            )}
          </div>
        </header>

        {/* ================= TOOLBAR SECTION ================= */}
        <div className="sticky top-4 z-20 bg-white/80 backdrop-blur-md rounded-2xl border border-gray-200 shadow-sm p-4 flex flex-col md:flex-row gap-4 items-center justify-between transition-all">
          
          {/* Search Input */}
          <div className="relative w-full md:max-w-md group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400 group-focus-within:text-[#002147] transition-colors" />
            </div>
            <input
              type="text"
              className="block w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl leading-5 bg-gray-50 text-gray-900 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#002147]/20 focus:border-[#002147] transition-all duration-200 sm:text-sm"
              placeholder="Search by class name or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Filters & View Toggles */}
          <div className="flex items-center gap-3 w-full md:w-auto">
            {/* Sort Dropdown */}
            <div className="relative flex-1 md:flex-none">
              <div className="flex items-center px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl hover:bg-white hover:border-gray-300 transition-colors cursor-pointer group">
                <Filter className="w-4 h-4 text-gray-500 mr-2" />
                <select 
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent border-none text-sm font-medium text-gray-700 focus:ring-0 cursor-pointer w-full"
                >
                  <option value="name_asc">Name (A-Z)</option>
                  <option value="name_desc">Name (Z-A)</option>
                  <option value="students_high">Most Students</option>
                  <option value="students_low">Fewest Students</option>
                </select>
              </div>
            </div>

            <div className="h-8 w-px bg-gray-200 hidden md:block" />

            {/* View Mode Toggle */}
            <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
              <button 
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white shadow text-[#002147]' : 'text-gray-400 hover:text-gray-600'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button 
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-white shadow text-[#002147]' : 'text-gray-400 hover:text-gray-600'}`}
              >
                <ListIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ================= CONTENT GRID ================= */}
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div 
              key="loader"
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            >
              {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
            </motion.div>
          ) : filteredCourses.length === 0 ? (
            <EmptyState key="empty" onReset={() => setSearchQuery('')} />
          ) : (
            <motion.div 
              key="content"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className={`
                grid gap-6 
                ${viewMode === 'grid' 
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' 
                  : 'grid-cols-1'
                }
              `}
            >
              {filteredCourses.map((course) => (
                <CourseCard 
                  key={course.id} 
                  course={course} 
                  batchId={batchId || ''} 
                  viewMode={viewMode}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* =========================================================================
   COURSE CARD COMPONENT
   ========================================================================= */

/**
 * Individual Course Card.
 * Handles the display logic for a single item in the grid.
 */
function CourseCard({ course, batchId, viewMode }: { course: Course; batchId: string; viewMode: ViewMode }) {
  const navigate = useNavigate();

  // Color generator for consistent but varied avatars
  const getAvatarColor = (name: string) => {
    const colors = ['bg-blue-100 text-blue-600', 'bg-indigo-100 text-indigo-600', 'bg-purple-100 text-purple-600', 'bg-teal-100 text-teal-600'];
    const index = name.length % colors.length;
    return colors[index];
  };

  const handleCardClick = () => {
    navigate(`/admin/academic-mapping/${batchId}/${course.id}`);
  };

  if (viewMode === 'list') {
    // ---- LIST VIEW RENDER ----
    return (
      <motion.div 
        variants={itemVariants}
        whileHover={{ x: 4, backgroundColor: '#f8fafc' }}
        onClick={handleCardClick}
        className="group bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between cursor-pointer transition-colors shadow-sm hover:border-blue-200"
      >
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${getAvatarColor(course.name)}`}>
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 group-hover:text-blue-700 transition-colors">{course.name}</h3>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span className="font-mono bg-gray-100 px-1.5 py-0.5 rounded text-xs">{course.code}</span>
              <span>•</span>
              <span>{course.students_count} Students</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-6">
            {/* Status Indicator */}
            <div className="hidden sm:flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${course.status === 'active' ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                <span className="text-sm font-medium text-gray-600 capitalize">{course.status}</span>
            </div>
            <button className="p-2 rounded-full hover:bg-gray-100 text-gray-400 group-hover:text-blue-600 transition-colors">
                <ChevronRight className="w-5 h-5" />
            </button>
        </div>
      </motion.div>
    );
  }

  // ---- GRID VIEW RENDER ----
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
      onClick={handleCardClick}
      className="group bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl hover:shadow-blue-900/5 hover:border-blue-200 cursor-pointer flex flex-col justify-between transition-all duration-300 overflow-hidden relative"
    >
      {/* Top Decorative Line */}
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

      <div className="p-6">
        {/* Header: Icon & Options */}
        <div className="flex justify-between items-start mb-5">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner ${getAvatarColor(course.name)} transition-transform group-hover:scale-110 duration-300`}>
            <BookOpen className="w-7 h-7" />
          </div>
          
          <Badge color={course.status === 'active' ? 'green' : 'gray'}>
             {course.status === 'active' ? 'Ready' : 'Setup'}
          </Badge>
        </div>

        {/* Content: Title & Code */}
        <div className="mb-4">
          <h3 className="text-lg font-bold text-gray-900 leading-tight group-hover:text-[#002147] transition-colors line-clamp-2 mb-1">
            {course.name}
          </h3>
          <p className="text-xs font-mono text-gray-400 flex items-center gap-1">
            <span className="select-none text-gray-300">#</span>
            {course.code}
          </p>
        </div>

        {/* Metadata Grid */}
        <div className="space-y-3">
            {/* Teacher Row */}
            <div className="flex items-center gap-3 text-sm text-gray-600">
                <div className="p-1.5 bg-gray-50 rounded-md">
                    <GraduationCap className="w-4 h-4 text-gray-400" />
                </div>
                <span className="truncate">
                    {course.teacher_in_charge ? (
                        <span className="font-medium text-gray-800">{course.teacher_in_charge}</span>
                    ) : (
                        <span className="text-gray-400 italic text-xs">Unassigned</span>
                    )}
                </span>
            </div>
            
            {/* Students Row */}
            <div className="flex items-center gap-3 text-sm text-gray-600">
                <div className="p-1.5 bg-gray-50 rounded-md">
                    <Users className="w-4 h-4 text-gray-400" />
                </div>
                <span className="font-medium text-gray-800">{course.students_count} Enrolled</span>
            </div>
        </div>
      </div>

      {/* Footer: Action Area */}
      <div className="px-6 py-4 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between group-hover:bg-blue-50/30 transition-colors">
        <span className="text-xs font-medium text-gray-400 group-hover:text-blue-600 transition-colors">
            Manage Mappings
        </span>
        <div className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center shadow-sm group-hover:border-blue-200 group-hover:text-blue-600 transition-all">
            <ChevronRight className="w-4 h-4" />
        </div>
      </div>
    </motion.div>
  );
}