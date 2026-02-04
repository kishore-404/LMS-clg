import {  useState, useEffect } from 'react';
import logo from '../assets/images/Login_page_logo.gif';
import { FcGoogle } from 'react-icons/fc';
import CommonApi from "../api/CommonApi";
import { useNavigate } from "react-router-dom";
import { ENV } from "../env";

import { useRef } from "react";

const LoginPage = () => {
    const navigate = useNavigate();

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaText, setCaptchaText] = useState('');

  const captchaLoaded = useRef(false);
console.log("API Base URL:", ENV.API_BASE_URL);

useEffect(() => {
  if (!captchaLoaded.current) {
    loadCaptcha();
    captchaLoaded.current = true;
  }
}, []);

  // Load captcha from backend
  const loadCaptcha = async () => {
  const res = await fetch("http://localhost:5000/api/auth/captcha", {
    credentials: "include",
  });
  const textCaptcha = await res.text();
  setCaptchaText(textCaptcha); // display in plain text
};


  

 const handleLogin = async (e: React.FormEvent) => {
  e.preventDefault();
  try {
    const data = await CommonApi.login({
      user_id: userId,
      password,
      captchaInput,
    });

    localStorage.setItem("token", data.token);

    // Navigate based on role
    switch (data.user.role) {
      case "admin":
        navigate("/admin");
        break;
      case "student":
        navigate("/student/dashboard");
        break;
      case "teacher":
        navigate("/teacher/dashboard");
        break;
      default:
        navigate("/");
    }
  } catch (err: any) {
    alert(err.message || "Login failed");
    loadCaptcha(); // reload captcha on failure
  }
};


  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000); // Update every second

    return () => clearInterval(timer); // Cleanup on unmount
  }, []);

  // Format date/time
  const formattedTime = currentTime.toLocaleString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const handleGoogleLogin = () => {
    window.location.href = 'http://localhost:5000/api/auth/google';
  };

  return (
    <div className="flex flex-col items-center justify-center">
      {/* Top Image */}
      <div className="w-full bg-[#002754] flex justify-center items-center mb-">
        <img src={logo} alt="College Logo" className="h-28 sm:h-32 md:h-46 object-contain" />
      </div>

      <div className="w-full max-w-xl px-4 m-4 bg-white overflow-hidden">
        <div className="bg-[#002754] text-white text-center py-3 font-semibold rounded-lg">
          Loyola User Log In
        </div>

        <form className="p-6 space-y-4" onSubmit={handleLogin}>
          <div className="flex items-center justify-between">
            <label className="font-semibold text-[#002754] w-1/3">User ID:</label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-2/3 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#002754]"
              required
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="font-semibold text-[#002754] w-1/3">Password:</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-2/3 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#002754]"
              required
            />
          </div>

          {/* Captcha */}
          <div className="flex items-center ">
            <label className="font-semibold text-[#002754] w-1/3">Captcha:</label>
        
  <span className="font-bold text-lg">{captchaText}</span>
  


          </div>
          
 <div className="flex items-center justify-between">
            <label className="font-semibold text-[#002754] w-1/3">Enter Captcha:</label>
            <input
             type="text"
            value={captchaInput}
            onChange={(e) => setCaptchaInput(e.target.value)}
            placeholder="Enter captcha"
              className="w-2/3 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#002754]"
              required
            />
          </div>
          <div className="text-right">
            <a href="#" className="text-sm text-blue-700 hover:underline">Forgot password?</a>
          </div>

          <button
            type="submit"
            className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded mt-2"
          >
            Log In
          </button>

          <div className="text-center mt-4 text-gray-600 text-sm">
            OR
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2 border border-gray-300 rounded py-2 mt-2 hover:bg-gray-100 transition"
          >
            <FcGoogle size={24} />
            Log in with Google
          </button>
        </form>
      </div>
<div className="mt-4 w-full bg-[#d9edf7] m-4 text-[#002754] text-xs md:text-md font-bold  py-2 rounded px-4">
  If you are a New User and this is your first login, you must use your Dept. number as your User ID, with your date of birth [Format ddmmyyyy E.g. 03121990] as your password.
</div>


      <div className="w-full bg-[#002754] text-xs text-white px-6 py-2 flex flex-wrap md:flex-nowrap justify-between items-center">
      <div>{formattedTime}</div>
      <div>eVarsity® ERP Developed by Firstline Infotech Pvt. Ltd., Chennai, INDIA.</div>
    </div>
    </div>
  );
};

export default LoginPage;
