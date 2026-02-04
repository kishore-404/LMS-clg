export interface Department {
  department_name: string | null;
  department_code: string | null;
  course: string | null;
  shift: string | null;
}

export interface AdminProfile {
  _id: string;
  numeric_id?: number;

  user_id: string;
  name: string;
  email: string;

  role: "admin";

  phone_number?: string | null;
  profile_image?: string | null;
  date_of_birth?: string | null;

  googleId?: string | null;
  date_joined: string;

  createdAt: string;
  updatedAt: string;
}

export interface AdminDashboardResponse {
  dashboard: "admin";
  profile: AdminProfile;
}
