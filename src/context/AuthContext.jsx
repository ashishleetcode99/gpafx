"use client";
import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";

const TOKEN_KEY = "gpa_auth_token";
const USER_KEY = "gpa_auth_user";

function roleHome(role) {
  return role === "admin"
    ? "/dashboard/admin"
    : role === "teacher"
    ? "/dashboard/teacher"
    : "/dashboard/student";
}

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

const AuthContext = createContext({
  user: null,
  authLoading: true,
  login: async () => ({ success: false }),
  register: async () => ({ success: false }),
  sendOtp: async () => ({ success: false }),
  verifyOtpLogin: async () => ({ success: false }),
  logout: async () => {},
  updateUser: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = localStorage.getItem(TOKEN_KEY);
      const savedUser = localStorage.getItem(USER_KEY);
      if (!token) {
        localStorage.removeItem(USER_KEY);
        if (active) {
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }

      if (savedUser) {
        try {
          if (active) setUser(JSON.parse(savedUser));
        } catch {
          localStorage.removeItem(USER_KEY);
        }
      }

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!res.ok) {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
          if (active) setUser(null);
        } else {
          const json = await res.json();
          if (json.success && json.data) {
            localStorage.setItem(USER_KEY, JSON.stringify(json.data));
            if (active) setUser(json.data);
          }
        }
      } catch {
        // Keep cached user only while token exists and network is temporarily unreachable
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const persistSession = (authUser, token) => {
    if (!authUser || !token) return false;
    setUser(authUser);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(authUser));
    router.push(roleHome(authUser.role));
    return true;
  };

  const login = async (email, password) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, message: json.message || "Invalid email or password." };
      }
      persistSession(json.data, json.token);
      return { success: true, data: json.data };
    } catch {
      return { success: false, message: "Unable to reach authentication server. Please try again." };
    }
  };

  const register = async (name, email, password, phone = "") => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, phone }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, message: json.message || "Registration failed." };
      }
      persistSession(json.data, json.token);
      return { success: true, data: json.data };
    } catch {
      return { success: false, message: "Unable to reach registration server. Please try again." };
    }
  };

  const sendOtp = async (contact) => {
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact }),
      });
      return await res.json();
    } catch {
      return { success: false, message: "Failed to dispatch verification code." };
    }
  };

  const verifyOtpLogin = async (contact, otp) => {
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contact, otp }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, message: json.message || "Invalid or expired OTP." };
      }
      persistSession(json.data, json.token);
      return { success: true, data: json.data };
    } catch {
      return { success: false, message: "Verification failed. Please try again." };
    }
  };

  const logout = async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Proceed with local sign-out even if network call fails
      }
    }
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    router.push("/login");
  };

  const updateUser = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        login,
        register,
        sendOtp,
        verifyOtpLogin,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
