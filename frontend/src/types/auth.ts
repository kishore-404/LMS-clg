export interface LoginPayload {
  user_id: string;
  password: string;
  captchaInput: string;
}

export interface User {
  user_id: string;
  name: string;
  role: 'admin' | 'student' | 'teacher';
}

export interface LoginResponse {
  token: string;
  user: User;
}
