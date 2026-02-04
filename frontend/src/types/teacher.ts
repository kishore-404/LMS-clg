export interface Teacher {
  user_seq_id: number | string;
  user_id: string;
  name: string;
  email: string;
  designation: string;

  gender?: string;
  date_of_birth?: string;
  institution?: string;
  profile_image?: string;

  department?: {
    department_name?: string;
    course?: string;
    shift?: string;
  };

  education?: {
    degree?: string;
    specialization?: string;
    institution?: string;
    year_of_passing?: string;
  };
}
