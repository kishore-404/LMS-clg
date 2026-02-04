import axios from "axios";
import { ENV } from "../env";

export const getClassrooms = async () => {
  const token = localStorage.getItem("token");

  const res = await axios.get(
    `${ENV.API_BASE_URL}/api/admin/classrooms`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return res.data;
};
