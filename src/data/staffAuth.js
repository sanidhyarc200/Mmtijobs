// src/data/staffAuth.js
// Server-verified login + session checks for the staff consoles
// (admin / hr / hr_manager / hr_recruiter).
//
// Passwords are NEVER compared in the browser: the email + password go to
// the v2 API, which checks them against a hashed password and returns a
// token. The staff dashboards then confirm that token with the server
// before showing anything, so editing localStorage can't fake a login.

import { API_URL } from "./apiStore";
import { clearSession, getToken, login } from "./apiV2";

// Display names kept identical to what the consoles used before.
const STAFF_DISPLAY = {
  admin: { id: "admin-1", name: "Administrator" },
  hr: { id: "hr-1", name: "HR" },
  hr_manager: { id: "hr-manager-1", name: "HR Manager" },
  hr_recruiter: { id: "hr-recruiter-1", name: "HR Recruiter" },
};

function legacyStaffUser(role, email) {
  const d = STAFF_DISPLAY[role];
  return {
    id: d.id,
    name: d.name,
    email,
    role,
    userType: role,
    loggedInAt: new Date().toISOString(),
  };
}

/**
 * Log a staff member in through the server.
 * Resolves to the stored currentUser, or throws an Error with a
 * user-facing message.
 */
export async function staffLogin(email, password, allowedRoles) {
  let user;
  try {
    ({ user } = await login(email.trim(), password));
  } catch (err) {
    if (err && (err.status === 401 || err.status === 400)) {
      throw new Error("invalid");
    }
    if (err && err.status === 429) {
      throw new Error("Too many attempts. Please wait a minute and try again.");
    }
    throw new Error("Could not reach the server. Please try again in a moment.");
  }

  if (!allowedRoles.includes(user.userType)) {
    // Valid account, wrong console — don't leave a session behind.
    clearSession();
    try { localStorage.removeItem("currentUser"); } catch { /* ignore */ }
    throw new Error("invalid");
  }

  // Keep the exact currentUser shape the dashboards already rely on.
  const staffUser = legacyStaffUser(user.userType, user.email || email);
  localStorage.setItem("currentUser", JSON.stringify(staffUser));
  try { window.dispatchEvent(new Event("authChanged")); } catch { /* ignore */ }
  return staffUser;
}

/**
 * Ask the server whether the stored token belongs to one of `allowedRoles`.
 * Resolves to:
 *   "ok"      — server confirmed the role
 *   "denied"  — no token, token rejected, or wrong role
 *   "unknown" — server unreachable (don't log anyone out over a network blip)
 */
export async function verifyStaffSession(allowedRoles) {
  const token = getToken();
  if (!token) return "denied";
  if (!API_URL) return "unknown";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    const res = await fetch(`${API_URL}/api/v2/auth/me/`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.status === 401 || res.status === 403) return "denied";
    if (!res.ok) return "unknown";
    const data = await res.json();
    return allowedRoles.includes(data?.user?.user_type) ? "ok" : "denied";
  } catch {
    return "unknown";
  }
}

/**
 * Hook-free guard for the staff dashboards: verifies in the background and
 * calls `onDenied` only when the server explicitly says no.
 */
export function guardStaffConsole(allowedRoles, onDenied) {
  let cancelled = false;
  verifyStaffSession(allowedRoles).then((result) => {
    if (cancelled || result !== "denied") return;
    dropStaffSession();
    onDenied();
  });
  return () => { cancelled = true; };
}

/** Drop any local staff session (used when verification fails). */
export function dropStaffSession() {
  clearSession();
  try {
    localStorage.removeItem("currentUser");
    window.dispatchEvent(new Event("authChanged"));
  } catch { /* ignore */ }
}
