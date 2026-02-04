import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const GoogleSuccess = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Parse query parameters
    const params = new URLSearchParams(location.search);
    const token = params.get("token");
    const role = params.get("role");

    if (token && role) {
      // Save token in localStorage
      localStorage.setItem("token", token);

      // Navigate based on role
      switch (role) {
        case "admin":
          navigate("/admin");
          break;
        case "teacher":
          navigate("/teacher/dashboard");
          break;
        case "student":
          navigate("/student/dashboard");
          break;
        default:
          navigate("/login");
      }
    } else {
      // If token/role missing, go to login
      navigate("/login");
    }
  }, [location, navigate]);

  return <div>Redirecting to your dashboard...</div>;
};

export default GoogleSuccess;
