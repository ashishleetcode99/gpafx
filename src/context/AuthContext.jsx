"use client";
import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getStoredToken, getStoredUser, isBorrowedLogin, saveLogin, saveUser, clearLogin } from "@/utils/authSession";

export { getStoredToken };

function roleHome(role) {
  return role === "admin"
    ? "/dashboard/admin"
    : role === "teacher"
    ? "/dashboard/teacher"
    : "/dashboard/student";
}

const AuthContext = createContext({
  user: null,
  authLoading: true,
  login: async () => ({ success: false }),
  register: async () => ({ success: false }),
  verifyRegistration: async () => ({ success: false }),
  sendOtp: async () => ({ success: false }),
  verifyOtpLogin: async () => ({ success: false }),
  resetPassword: async () => ({ success: false }),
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
      const token = getStoredToken();
      const savedUser = getStoredUser();
      if (!token) {
        if (active) {
          setUser(null);
          setAuthLoading(false);
        }
        return;
      }

      if (savedUser && active) setUser(savedUser);

      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (getStoredToken() !== token) return; // signed in as someone else meanwhile
        if (!res.ok) {
          clearLogin();
          if (active) setUser(null);
        } else {
          const json = await res.json();
          if (json.success && json.data) {
            saveUser(json.data);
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
    saveLogin(authUser, token);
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

  // Always resolves to { success, message, data, token }, so forms can show the server's own message
  const postAuth = async (path, body) => {
    try {
      const res = await fetch(`/api/auth/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      return { ...json, success: res.ok && Boolean(json.success), message: json.message || "Something went wrong. Please try again." };
    } catch (error) {
      console.error(`Request to ${path} failed:`, error);
      return { success: false, message: "Could not reach the server. Check your connection and try again." };
    }
  };

  /** Emails a code. The account is created by verifyRegistration. */
  const register = (name, email, password, phone = "") => postAuth("register", { name, email, password, phone });

  const verifyRegistration = async (signupId, otp) => {
    const res = await postAuth("register/verify", { signupId, otp });
    if (res.success) persistSession(res.data, res.token);
    return res;
  };

  /** purpose: "login" or "reset" */
  const sendOtp = (contact, purpose = "login") => postAuth("send-otp", { contact, purpose });

  const verifyOtpLogin = async (contact, otp) => {
    const res = await postAuth("verify-otp", { contact, otp });
    if (res.success) persistSession(res.data, res.token);
    return res;
  };

  const resetPassword = (email, otp, newPassword) => postAuth("reset-password", { email, otp, newPassword });

  const logout = async () => {
    const token = getStoredToken();
    if (token) {
      try {
        // A borrowed login still belongs to the tab it came from, so only this tab leaves it
        await fetch(`/api/auth/logout${isBorrowedLogin() ? "?thisTabOnly=1" : ""}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Proceed with local sign-out even if network call fails
      }
    }
    setUser(null);
    clearLogin();
    router.push("/login");
  };

  const updateUser = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      saveUser(next);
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
        verifyRegistration,
        sendOtp,
        verifyOtpLogin,
        resetPassword,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
