import axios from "axios";
import {
  startGlobalLoading,
  stopGlobalLoading,
} from "./globalLoadingBus";


const GLOBAL_LOADER_FLAG = "__globalLoaderTracked";
const shouldTrackGlobalLoader = (config) => !config?.skipGlobalLoader;

const stopLoadingIfTracked = (config) => {
  if (config?.[GLOBAL_LOADER_FLAG]) {
    stopGlobalLoading();
  }
};

import { BASE_URL } from "../config";

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

// Add a request interceptor
api.interceptors.request.use(
  (config) => {
    if (shouldTrackGlobalLoader(config)) {
      config[GLOBAL_LOADER_FLAG] = true;
      startGlobalLoading();
    }

    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    stopLoadingIfTracked(error?.config);
    return Promise.reject(error);
  }
);

// Add a response interceptor
api.interceptors.response.use(
  (response) => {
    stopLoadingIfTracked(response?.config);
    return response;
  },
  (error) => {
    stopLoadingIfTracked(error?.config);

    const status = error.response?.status;

    if (status === 401 && typeof window !== "undefined") {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      const isAuthPage =
        window.location.pathname.startsWith("/login") ||
        window.location.pathname.startsWith("/forgot-password") ||
        window.location.pathname.startsWith("/reset-password") ||
        window.location.pathname.startsWith("/resetPassword") ||
        window.location.pathname.startsWith("/signup");

      const token = localStorage.getItem("token");
      if (!isAuthPage && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.setItem("postLoginRedirectPath", currentPath);
        window.location.assign(
          `/login?redirect=${encodeURIComponent(currentPath)}`
        );
      }
    }

    const message =
      error.response?.data?.message ||
      (error.code === "ECONNABORTED"
        ? "The request timed out. Check your connection and try again."
        : "An error occurred. Please try again.");

    error.message = message;
    return Promise.reject(error);
  }
);

export default api;
