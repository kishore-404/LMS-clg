export interface Question {
  _id: string;
  question_text: string;
  question_type: 'MCQ' | 'DESCRIPTIVE' | 'FILL_IN_BLANKS';
  options: string[]; // Only for MCQ
  marks: number;
}

export interface AssessmentSummary {
  _id: string;
  title: string;
  description: string;
  subject: string;
  duration_minutes: number;
  total_marks: number;
  createdAt: string;
}

export interface AssessmentDetail extends AssessmentSummary {
  questions: Question[];
}

export interface AssessmentResponse {
  question_id: string;
  student_answer?: string; // For Descriptive/Fill in Blanks
  selected_option?: string; // For MCQ
}