import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  motion, 
  AnimatePresence, 
  useMotionTemplate, 
  useMotionValue 
} from 'framer-motion';
import { 
  Calendar, 
  ChevronRight, 
  Search, 
  
  Layers, 
 
 
  AlertCircle,
  RefreshCw,
  Archive,
  BookOpen
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getBatches } from '../../../api/AdminApi'; // Update path as needed

// --- Utility: Class Merger ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types & Interfaces ---
interface Batch {
  id: string; // handling mapped _id or id
  year: string;
  status: 'Active' | 'Upcoming' | 'Completed' | 'Archived' | string;
  total_classes?: number;
  start_date?: string; // Optional metadata
  end_date?: string;   // Optional metadata
}

type FilterStatus = 'All' | 'Active' | 'Upcoming' | 'Completed';

// --- Constants ---
const STATUS_COLORS: Record<string, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
  Upcoming: 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/20',
  Completed: 'bg-gray-50 text-gray-600 border-gray-200 ring-gray-500/20',
  Archived: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
  Default: 'bg-slate-50 text-slate-600 border-slate-200 ring-slate-500/20',
};

// --- Component: Stat Card ---
// Displays summary metrics at the top of the page
const StatCard = ({ 
  title, 
  value, 
  icon: Icon, 
  delay 
}: { 
  title: string; 
  value: number | string; 
  icon: React.ElementType;
  delay: number;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay }}
    className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex items-center gap-4 relative overflow-hidden group"
  >
    <div className="absolute right-0 top-0 p-4 opacity-[0.03] transform scale-150 group-hover:scale-175 transition-transform duration-500">
      <Icon className="w-24 h-24" />
    </div>
    <div className="p-3 bg-[#002147]/5 rounded-lg text-[#002147]">
      <Icon className="w-6 h-6" />
    </div>
    <div>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <h3 className="text-2xl font-bold text-gray-900 mt-1">{value}</h3>
    </div>
  </motion.div>
);

// --- Component: Skeleton Loader ---
// Enterprise apps don't use spinners for content; they use skeletons
const BatchCardSkeleton = () => (
  <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm animate-pulse">
    <div className="flex justify-between items-start mb-6">
      <div className="w-12 h-12 bg-gray-100 rounded-lg" />
      <div className="w-20 h-6 bg-gray-100 rounded-full" />
    </div>
    <div className="space-y-3">
      <div className="w-16 h-4 bg-gray-100 rounded" />
      <div className="w-32 h-8 bg-gray-100 rounded" />
    </div>
    <div className="mt-6 pt-4 border-t border-gray-50 flex justify-between items-center">
      <div className="w-24 h-4 bg-gray-100 rounded" />
      <div className="w-8 h-8 bg-gray-100 rounded-full" />
    </div>
  </div>
);

// --- Component: Batch Card ---
// The main interactive element
const BatchCard = ({ 
  batch, 
  onClick 
}: { 
  batch: Batch; 
  onClick: (id: string) => void; 
}) => {
  // Mouse hover spotlight effect logic
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({ currentTarget, clientX, clientY }: React.MouseEvent) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  const statusStyle = STATUS_COLORS[batch.status] || STATUS_COLORS.Default;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      onMouseMove={handleMouseMove}
      onClick={() => onClick(batch.id)}
      className="group relative bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-xl hover:border-[#002147]/20 transition-all duration-300 cursor-pointer overflow-hidden"
    >
      {/* Spotlight Effect Gradient */}
      <motion.div
        className="pointer-events-none absolute -inset-px rounded-xl opacity-0 transition duration-300 group-hover:opacity-100"
        style={{
          background: useMotionTemplate`
            radial-gradient(
              650px circle at ${mouseX}px ${mouseY}px,
              rgba(19, 126, 194, 0.05),
              transparent 80%
            )
          `,
        }}
      />

      <div className="relative p-6 z-10">
        {/* Header: Icon & Status */}
        <div className="flex justify-between items-start mb-6">
          <div className="p-3 bg-gray-50 rounded-xl group-hover:bg-[#002147] group-hover:text-white transition-colors duration-300">
            <Calendar className="w-6 h-6" />
          </div>
          <span className={cn(
            "",
            statusStyle
          )}>
        
          </span>
        </div>

        {/* Content: Year */}
        <div className="mb-2">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Academic Year</p>
          <h3 className="text-2xl font-bold text-gray-900 mt-1 group-hover:text-[#002147] transition-colors">
            {batch.year}
          </h3>
        </div>

        {/* Footer: Metadata & Action */}
        <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Layers className="w-4 h-4" />
            <span>{batch.total_classes || 0} Classes</span>
          </div>
          
          <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 group-hover:bg-[#002147] group-hover:text-white transition-all duration-300">
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// --- Component: Empty State ---
const EmptyState = ({ 
  isFiltered, 
  resetFilters 
}: { 
  isFiltered: boolean; 
  resetFilters: () => void; 
}) => (
  <motion.div 
    initial={{ opacity: 0 }} 
    animate={{ opacity: 1 }}
    className="col-span-full flex flex-col items-center justify-center py-16 px-4 text-center bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200"
  >
    <div className="bg-white p-4 rounded-full shadow-sm mb-4">
      {isFiltered ? <Search className="w-8 h-8 text-gray-400" /> : <Archive className="w-8 h-8 text-gray-400" />}
    </div>
    <h3 className="text-lg font-bold text-gray-900">
      {isFiltered ? "No matching batches found" : "No academic batches yet"}
    </h3>
    <p className="text-gray-500 max-w-sm mt-2 mb-6">
      {isFiltered 
        ? "Try adjusting your search terms or filters to find what you're looking for." 
        : "Get started by creating your first academic batch in the master settings."}
    </p>
    {isFiltered && (
      <button
        onClick={resetFilters}
        className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
        Reset Filters
      </button>
    )}
  </motion.div>
);

// --- Main Page Component ---
export default function MappingBatchSelect() {
  const navigate = useNavigate();
  
  // -- State --
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // -- Filter State --
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('All');

  // -- Data Fetching --
  useEffect(() => {
    fetchBatches();
  }, []);

  const fetchBatches = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getBatches();
      
      // Robust Data Normalization
      let normalizedData: any[] = [];
      if (Array.isArray(data)) normalizedData = data;
      else if (data.batches && Array.isArray(data.batches)) normalizedData = data.batches;
      else if (data.data && Array.isArray(data.data)) normalizedData = data.data;

      // Map to strict Batch interface
      const mappedBatches: Batch[] = normalizedData.map((item: any) => ({
        id: item.id || item._id,
        year: item.year || item.batch_year || 'Unknown Year',
        status: item.status || 'Active',
        total_classes: item.total_classes || item.classes_count || 0,
      }));

      // Sort by newest year descending (simple string compare or parse logic)
      mappedBatches.sort((a, b) => b.year.localeCompare(a.year));
      
      setBatches(mappedBatches);
    } catch (err) {
      console.error("Batch Fetch Error:", err);
      setError("Unable to connect to the server. Please check your internet connection.");
    } finally {
      // Artificial delay to show off the skeleton (remove in production if desired)
      setTimeout(() => setLoading(false), 600);
    }
  };

  // -- Derived State (Filtering) --
  const filteredBatches = useMemo(() => {
    return batches.filter(batch => {
      const matchesSearch = batch.year.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'All' || 
                            batch.status.toLowerCase() === statusFilter.toLowerCase();
      return matchesSearch && matchesStatus;
    });
  }, [batches, searchQuery, statusFilter]);

  // -- Stats Calculation --
  const stats = useMemo(() => ({
    total: batches.length,
    active: batches.filter(b => b.status.toLowerCase() === 'active').length,
    upcoming: batches.filter(b => b.status.toLowerCase() === 'upcoming').length
  }), [batches]);

  // -- Handlers --
  const handleBatchClick = (id: string) => {
    navigate(`/admin/academic-mapping/${id}`);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
  };

  // --- Render ---
  return (
    <div className="min-h-screen bg-[#f8f9fc] pb-20">
      {/* 1. Header Section */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                <BookOpen className="w-4 h-4" />
                <span>/ Academic Mapping</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] tracking-tight">
                Select Academic Year
              </h1>
              <p className="text-gray-500 mt-1 max-w-xl text-sm sm:text-base">
                Choose a batch to configure class subjects, assign teachers, and manage the academic curriculum structure.
              </p>
            </div>
            
            {/* Quick Actions (Optional) */}
            <div className="flex items-center gap-3">
               <button 
                onClick={fetchBatches}
                className="p-2 text-gray-400 hover:text-[#002147] hover:bg-gray-50 rounded-lg transition-colors"
                title="Refresh Data"
               >
                 <RefreshCw className={cn("w-5 h-5", loading && "animate-spin")} />
               </button>
            </div>
          </div>

         
        </div>
      </div>
{/* Stats Section */}
<div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
  <StatCard
    title="Total Batches"
    value={stats.total}
    icon={Layers}
    delay={0}
  />
  <StatCard
    title="Active Batches"
    value={stats.active}
    icon={Calendar}
    delay={0.1}
  />
  <StatCard
    title="Upcoming Batches"
    value={stats.upcoming}
    icon={BookOpen}
    delay={0.2}
  />
</div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* 3. Filter Bar */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between sticky top-32 z-20">
          
          {/* Search Input */}
          <div className="relative w-full md:max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search by year (e.g., 2025)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg leading-5 bg-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#002147] focus:border-[#002147] sm:text-sm transition-shadow"
            />
          </div>

      
        </div>

        {/* 4. Main Content Area */}
        {error ? (
          // Error State
          <div className="rounded-xl bg-red-50 border border-red-200 p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mb-4">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="text-lg font-medium text-red-800">Connection Error</h3>
            <p className="mt-2 text-sm text-red-700">{error}</p>
            <button 
              onClick={fetchBatches}
              className="mt-6 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-red-700 bg-red-100 hover:bg-red-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Try Again
            </button>
          </div>
        ) : (
          <motion.div 
            layout 
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            <AnimatePresence mode='popLayout'>
              {loading ? (
                // Loading Skeletons
                Array.from({ length: 8 }).map((_, i) => (
                  <motion.div 
                    key={`skel-${i}`}
                    exit={{ opacity: 0 }}
                  >
                    <BatchCardSkeleton />
                  </motion.div>
                ))
              ) : filteredBatches.length > 0 ? (
                // Real Data Cards
                filteredBatches.map((batch) => (
                  <BatchCard 
                    key={batch.id} 
                    batch={batch} 
                    onClick={handleBatchClick} 
                  />
                ))
              ) : (
                // Empty State
                <EmptyState 
                  isFiltered={searchQuery !== '' || statusFilter !== 'All'} 
                  resetFilters={resetFilters} 
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
}