interface LoginPayload {
  user_id: string;
  password: string;
  captchaInput: string;
}
import { ENV } from "../env";
const BASE_URL = `${ENV.API_BASE_URL}/api/auth`;

const CommonApi = {
  // 🔐 Login
  login: async (payload: LoginPayload) => {
    const res = await fetch(`${BASE_URL}/login`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      let message = 'Login failed';
      try {
        const data = await res.json();
        message = data.message || message;
      } catch {
        // fallback for non-JSON error
      }
      throw new Error(message);
    }

    return res.json();
  },

  // 🔢 Captcha
  fetchCaptcha: async (): Promise<string> => {
    const res = await fetch(`${BASE_URL}/captcha`, {
      credentials: 'include'
    });

    if (!res.ok) {
      throw new Error('Failed to load captcha');
    }

    return res.text(); // plain text captcha
  },

  // 🚪 Logout (future-ready)
  logout: async () => {
    const res = await fetch(`${BASE_URL}/logout`, {
      method: 'POST',
      credentials: 'include'
    });

    if (!res.ok) {
      throw new Error('Logout failed');
    }
  }
};

export default CommonApi;
