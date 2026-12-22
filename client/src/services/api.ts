import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 45000,
});
export const message = (e: unknown) =>
  axios.isAxiosError(e)
    ? e.response?.data?.error ||
      "Cannot reach CloudPulse. Check the API connection."
    : "Something went wrong";
