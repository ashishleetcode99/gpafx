// The login belongs to a tab, so an admin and a student can be signed in side by side.
// sessionStorage holds this tab's login. localStorage holds the latest login in the
// browser, which a newly opened tab starts with.
const TOKEN_KEY = "gpa_auth_token";
const USER_KEY = "gpa_auth_user";
const BORROWED_KEY = "gpa_auth_borrowed"; // set when this tab started with another tab's login

const ownsLatestLogin = () => localStorage.getItem(TOKEN_KEY) === sessionStorage.getItem(TOKEN_KEY);

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  // null: a new tab. "": this tab signed out, so it must not pick up another tab's login.
  if (sessionStorage.getItem(TOKEN_KEY) === null) {
    const latest = localStorage.getItem(TOKEN_KEY);
    if (!latest) return null;
    sessionStorage.setItem(TOKEN_KEY, latest);
    sessionStorage.setItem(USER_KEY, localStorage.getItem(USER_KEY) || "null");
    sessionStorage.setItem(BORROWED_KEY, "1");
  }
  return sessionStorage.getItem(TOKEN_KEY) || null;
}

export function getStoredUser() {
  if (!getStoredToken()) return null;
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY));
  } catch (error) {
    console.warn("Could not read the signed-in user:", error);
    return null;
  }
}

export const isBorrowedLogin = () => sessionStorage.getItem(BORROWED_KEY) === "1";

export function saveLogin(user, token) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.removeItem(BORROWED_KEY);
  localStorage.setItem(TOKEN_KEY, token);
  saveUser(user);
}

export function saveUser(user) {
  const json = JSON.stringify(user);
  sessionStorage.setItem(USER_KEY, json);
  if (ownsLatestLogin()) localStorage.setItem(USER_KEY, json);
}

export function clearLogin() {
  if (ownsLatestLogin()) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
  sessionStorage.setItem(TOKEN_KEY, "");
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(BORROWED_KEY);
}
