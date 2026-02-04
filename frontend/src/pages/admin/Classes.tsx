import { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Batches, { type Batch } from './classroom/Batches';
import Courses, { type Course } from './classroom/Courses';
import Students from './classroom/StudentsPage';
import { getBatches, getCoursesByBatch } from '../../api/AdminApi'; // Import your APIs

// Helper: Recreate the slugify logic to match URL params back to Data
const slugify = (text: string) => {
  return text.toString().toLowerCase().trim()
    .replace(/\s+/g, '-').replace(/[^\w\-]+/g, '').replace(/\-\-+/g, '-');
};

export default function Classes() {
  return (
    <div className="min-h-screen pb-10">
      <Routes>
        {/* 1. Root: Batches List */}
        <Route index element={<Batches />} />

        {/* 2. Batch Selected: Courses List */}
        <Route path=":batchYear" element={<CoursesWrapper />} />

        {/* 3. Class Selected: Students List */}
        <Route path=":batchYear/:classSlug" element={<StudentsWrapper />} />
      </Routes>
    </div>
  );
}

// --- 1. COURSES WRAPPER (Handles Refresh on /classes/2026-2027) ---
function CoursesWrapper() {
  const navigate = useNavigate();
  const location = useLocation();
  const { batchYear } = useParams();
  
  // 1. Try to get data from navigation state
  const [batch, setBatch] = useState<Batch | null>(location.state?.batch || null);
  const [loading, setLoading] = useState(!location.state?.batch);

  useEffect(() => {
    // If we already have state (clicked from Batches list), stop here.
    if (batch) return;

    // RECOVERY LOGIC: Fetch batches and find the one matching the URL year
    const recoverBatch = async () => {
      try {
        const allBatches = await getBatches();
        // Loose comparison or strict depending on your API data types
        const found = allBatches.find((b: any) => 
          (b.year || b.batch_year) === batchYear
        );

        if (found) {
          // Normalizing data structure if necessary
          setBatch({
            id: found.id || found._id,
            year: found.year || found.batch_year,
            total_students: found.total_students,
            total_classes: found.total_classes,
            status: found.status
          });
        } else {
          // If invalid year in URL, go back to list
          navigate('/admin/classes', { replace: true });
        }
      } catch (error) {
        console.error("Recovery failed", error);
        navigate('/admin/classes', { replace: true });
      } finally {
        setLoading(false);
      }
    };

    recoverBatch();
  }, [batch, batchYear, navigate]);

  if (loading) return <LoadingScreen />;
  if (!batch) return null; // Will redirect via useEffect

  return (
    <Courses 
      batch={batch} 
      onBack={() => navigate('/admin/classes')} 
    />
  );
}

// --- 2. STUDENTS WRAPPER (Handles Refresh on /classes/2026-2027/bsc-cs) ---
function StudentsWrapper() {
  const navigate = useNavigate();
  const location = useLocation();
  const { batchYear, classSlug } = useParams();

  const [data, setData] = useState<{ batch: Batch; course: Course } | null>(() => {
    if (location.state?.batch && location.state?.course) {
      return { batch: location.state.batch, course: location.state.course };
    }
    return null;
  });
  
  const [loading, setLoading] = useState(!data);

  useEffect(() => {
    if (data) return;

    // DEEP RECOVERY: We need to find BOTH Batch and Course based on URL params
    const recoverDeepLink = async () => {
      try {
        // Step 1: Find Batch
        const allBatches = await getBatches();
        const foundBatch = allBatches.find((b: any) => 
          (b.year || b.batch_year) === batchYear
        );

        if (!foundBatch) throw new Error("Batch not found");

        const normalizedBatch: Batch = {
            id: foundBatch.id || foundBatch._id,
            year: foundBatch.year || foundBatch.batch_year,
            total_students: foundBatch.total_students,
            total_classes: foundBatch.total_classes,
            status: foundBatch.status
        };

        // Step 2: Find Course using Batch ID
        const allCourses = await getCoursesByBatch(normalizedBatch.id);
        const foundCourse = allCourses.find((c: Course) => 
          slugify(c.name) === classSlug
        );

        if (!foundCourse) throw new Error("Course not found");

        setData({ batch: normalizedBatch, course: foundCourse });

      } catch (error) {
        console.error("Deep recovery failed", error);
        // Fallback: Go to the Batch page if possible, otherwise root
        if (batchYear) {
             navigate(`/admin/classes/${batchYear}`, { replace: true });
        } else {
             navigate('/admin/classes', { replace: true });
        }
      } finally {
        setLoading(false);
      }
    };

    recoverDeepLink();
  }, [data, batchYear, classSlug, navigate]);

  if (loading) return <LoadingScreen />;
  if (!data) return null;

  return (
    <Students 
      batch={data.batch} 
      course={data.course} 
      onBack={() => {
        // Pass batch state back so the Course page doesn't crash either
        navigate(`/admin/classes/${data.batch.year}`, { 
          state: { batch: data.batch } 
        });
      }} 
    />
  );
}

// Simple Loading Component
function LoadingScreen() {
  return (
    <div className="flex h-[50vh] w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      <span className="ml-3 text-sm font-medium text-gray-500">Restoring session...</span>
    </div>
  );
}