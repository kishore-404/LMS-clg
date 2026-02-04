import { useState } from "react";
import Cropper from "react-easy-crop";
import  {createTeacher}  from "../../api/AdminApi";
import { getCroppedImageBlob } from "../../utils/cropImage";


interface Props {
  onClose: () => void;
  onCreated: () => void;
}

const AddTeacherModal: React.FC<Props> = ({ onClose, onCreated }) => {
  /* ---------------- BASIC STATE ---------------- */
  const [loading, setLoading] = useState(false);

  /* ---------------- IMAGE STATE ---------------- */
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [croppedImage, setCroppedImage] = useState<File | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<any>(null);

  /* ---------------- IMAGE SELECT ---------------- */
  const onSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;

    const reader = new FileReader();
    reader.readAsDataURL(e.target.files[0]);
    reader.onload = () => {
      setImageSrc(reader.result as string);
    };
  };

  /* ---------------- SAVE CROPPED IMAGE ---------------- */
  const saveCroppedImage = async () => {
    if (!imageSrc || !croppedArea) return;

    const blob = await getCroppedImageBlob(imageSrc, croppedArea);
    const file = new File([blob], "profile.jpg", { type: "image/jpeg" });

    setCroppedImage(file);
    setImageSrc(null);
  };

  /* ---------------- FORM SUBMIT ---------------- */
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const form = e.currentTarget;
    const formData = new FormData(form);

    // FORCE ROLE
    formData.append("role", "teacher");

    // IMAGE
    if (croppedImage) {
      formData.append("image", croppedImage);
    }

    try {
      await createTeacher(formData);
      onCreated();
      onClose();
    } catch (err) {
      alert("Failed to create teacher");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center">
      <div className="bg-white w-full max-w-5xl rounded-xl shadow-xl overflow-y-auto max-h-[90vh]">

        {/* ---------------- HEADER ---------------- */}
        <div className="px-8 py-6 border-b flex justify-between items-center">
          <h2 className="text-2xl font-semibold text-gray-800">Add Teacher</h2>
          <button onClick={onClose} className="text-xl">✕</button>
        </div>

        {/* ---------------- FORM ---------------- */}
        <form onSubmit={handleSubmit} className="p-8 space-y-10">

        <section>
  <h3 className="text-lg font-semibold mb-4">Basic Information</h3>

  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

    {/* ✅ USER ID */}
    <input
      name="user_id"
      placeholder="User ID (eg: 23-UCS-001)"
      required
      className="border p-3 rounded"
    />

    <input
      name="name"
      placeholder="Full Name"
      required
      className="border p-3 rounded"
    />

    <input
      name="email"
      type="email"
      placeholder="Email Address"
      required
      className="border p-3 rounded"
    />

    <input
      name="phone_number"
      placeholder="Phone Number"
      className="border p-3 rounded"
    />

    <input
      name="designation"
      placeholder="Designation (HOD, Assistant Professor)"
      className="border p-3 rounded"
    />

    <select name="gender" className="border p-3 rounded">
      <option value="">Select Gender</option>
      <option value="Male">Male</option>
      <option value="Female">Female</option>
      <option value="Other">Other</option>
    </select>

    <input
      type="date"
      name="date_of_birth"
      className="border p-3 rounded"
    />

  </div>
</section>


          {/* DEPARTMENT */}
          <section>
            <h3 className="text-lg font-semibold mb-4">Department Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <input name="department_name" placeholder="Department Name" className="border p-3 rounded" />
              <input name="course" placeholder="Course" className="border p-3 rounded" />
              <input name="shift" placeholder="Shift" className="border p-3 rounded" />
            </div>
          </section>

          {/* EDUCATION */}
          <section>
            <h3 className="text-lg font-semibold mb-4">Educational Qualification</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <input name="degree" placeholder="Degree (M.Sc, PhD)" className="border p-3 rounded" />
              <input name="specialization" placeholder="Specialization" className="border p-3 rounded" />
              <input name="education_institution" placeholder="University / College" className="border p-3 rounded" />
              <input name="year_of_passing" placeholder="Year of Passing" className="border p-3 rounded" />
            </div>
          </section>

          {/* PROFILE IMAGE */}
          <section>
            <h3 className="text-lg font-semibold mb-4">Profile Image</h3>
            <input type="file" accept="image/*" onChange={onSelectImage} />

            {croppedImage && (
              <img
                src={URL.createObjectURL(croppedImage)}
                className="w-24 h-24 rounded-full mt-4 object-cover"
              />
            )}
          </section>

          {/* ACTIONS */}
          <div className="flex justify-end gap-4 pt-6 border-t">
            <button type="button" onClick={onClose} className="px-6 py-2 border rounded">Cancel</button>
            <button type="submit" disabled={loading} className="px-6 py-2 bg-blue-600 text-white rounded">
              {loading ? "Creating..." : "Create Teacher"}
            </button>
          </div>
        </form>
      </div>

      {/* IMAGE CROPPER */}
      {imageSrc && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-xl w-[90vw] max-w-md">
            <div className="relative w-full h-80">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, area) => setCroppedArea(area)}
              />
            </div>

            <input
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
              className="w-full mt-4"
            />

            <div className="flex justify-end gap-3 mt-4">
              <button onClick={() => setImageSrc(null)} className="px-4 py-2 border rounded">Cancel</button>
              <button onClick={saveCroppedImage} className="px-4 py-2 bg-green-600 text-white rounded">Crop & Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddTeacherModal;
