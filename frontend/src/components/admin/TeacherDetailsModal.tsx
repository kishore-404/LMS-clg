import { ENV } from "../../env";
import { deleteTeacher } from "../../api/AdminApi";
import type { Teacher } from "../../types/teacher";

interface Props {
  teacher: Teacher;
  onClose: () => void;
  onEdit: () => void;
  onDeleted?: () => void;
}

const TeacherDetailsModal: React.FC<Props> = ({
  teacher,
  onClose,
  onEdit,
  onDeleted,
}) => {
  const handleDelete = async (): Promise<void> => {
    const ok = window.confirm(
      `Are you sure you want to delete ${teacher.name}?`
    );

    if (!ok) return;

    try {
      await deleteTeacher(String(teacher.user_seq_id));

      onDeleted?.();
      onClose();
    } catch (error) {
      console.error("Delete teacher error:", error);
      alert("Failed to delete teacher");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white">

        {/* HEADER */}
        <div className="flex items-center justify-between bg-blue-900 p-6 text-white">
          <div className="flex items-center gap-5">
            <img
              src={
                teacher.profile_image
                  ? `${ENV.API_BASE_URL}${teacher.profile_image}`
                  : "/avatar.png"
              }
              alt={teacher.name}
              className="h-24 w-24 rounded-full border-4 border-white object-cover"
            />

            <div>
              <h1 className="text-2xl font-bold">{teacher.name}</h1>
              <p>{teacher.designation}</p>
              <p className="opacity-80">{teacher.email}</p>
            </div>
          </div>

          {/* ACTIONS */}
          <div className="flex items-center gap-3">
            <button
              onClick={onEdit}
              className="rounded bg-white px-4 py-2 text-blue-900"
            >
              Edit
            </button>

            <button
              onClick={handleDelete}
              className="rounded bg-red-600 px-4 py-2 text-white"
            >
              Delete
            </button>

            <button onClick={onClose} className="text-xl">
              ✕
            </button>
          </div>
        </div>

        {/* BODY */}
        <div className="space-y-8 p-8">

          <section>
            <h2 className="mb-3 border-b font-semibold">
              Basic Information
            </h2>
            <p><b>User ID:</b> {teacher.user_id}</p>
            <p><b>Gender:</b> {teacher.gender ?? "—"}</p>
            <p><b>Date of Birth:</b> {teacher.date_of_birth ?? "—"}</p>
            <p><b>Institution:</b> {teacher.institution ?? "—"}</p>
          </section>

          <section>
            <h2 className="mb-3 border-b font-semibold">
              Department
            </h2>
            <p><b>Name:</b> {teacher.department?.department_name ?? "—"}</p>
            <p><b>Course:</b> {teacher.department?.course ?? "—"}</p>
            <p><b>Shift:</b> {teacher.department?.shift ?? "—"}</p>
          </section>

          <section>
            <h2 className="mb-3 border-b font-semibold">
              Education
            </h2>
            <p><b>Degree:</b> {teacher.education?.degree ?? "—"}</p>
            <p><b>Specialization:</b> {teacher.education?.specialization ?? "—"}</p>
            <p><b>Institution:</b> {teacher.education?.institution ?? "—"}</p>
            <p><b>Year:</b> {teacher.education?.year_of_passing ?? "—"}</p>
          </section>

        </div>
      </div>
    </div>
  );
};

export default TeacherDetailsModal;
