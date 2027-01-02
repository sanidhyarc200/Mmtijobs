// src/data/apiStore.js
// Bridges the localStorage-based frontend to the Django backend.
//
// On boot, initApiStore() pulls every synced collection from the API into
// localStorage (or seeds the server from localStorage on first ever run).
// It then patches localStorage.setItem/removeItem so any later write to a
// synced key is pushed to the API in the background. Page code keeps using
// localStorage exactly as before — no other changes needed.
//
// Device-local keys (currentUser, theme, seedVersion, pendingSignupType)
// are intentionally NOT synced: sessions stay per-browser.

// Collections are arrays of records synced record-by-record; the rest are
// single values synced as a whole.
const COLLECTION_KEYS = new Set(["users", "jobs", "jobApplications", "registeredCompanies"]);
const SECRET_FIELDS = new Set(["password", "confirmPassword", "confirm_password", "newPassword"]);
const TOKEN_KEY = "v2Token";

const SYNC_KEYS = [
  "users",
  "jobs",
  "jobApplications",
  "registeredCompanies",
  "registeredCompany",
  "savedJobs",
  "applicants",
  "customJobTitles",
  "customQualifications",
];

export const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://127.0.0.1:8000" : null);

const PUSH_DEBOUNCE_MS = 400;
const PUSH_RETRY_MS = 15000;
const BOOTSTRAP_TIMEOUT_MS = 6000;

// Retired demo/duplicate job ids. Stripped on every read and write so a
// browser with stale cache can never re-inject them into the shared data.
const DEAD_JOB_IDS = new Set([910001, 910002, "static-1", "static-2", 900001, 900002]);

// Remove retired records from a collection value before it is stored/synced.
function sanitize(key, value) {
  if (key === "jobs" && Array.isArray(value)) {
    return value.filter((j) => j && !DEAD_JOB_IDS.has(j.id));
  }
  return value;
}

let online = false;
let patched = false;
const pushTimers = {};
// What the server last confirmed for each key: { key: { recordKey: json } }
// for collections, { key: json } for single values. Pushes send only the
// difference, so two people saving at once never overwrite each other.
const lastSynced = {};
// Keys with local changes not yet confirmed by the server — a background
// refresh must not overwrite them.
const dirtyKeys = new Set();
let lastToken = null;
// Pushes are chained so only one request is in flight at a time — parallel
// writes to different keys otherwise race each other (and lock SQLite).
let pushChain = Promise.resolve();

// Bound originals so hydration writes don't loop back into queuePush()
const rawSetItem = localStorage.setItem.bind(localStorage);
const rawRemoveItem = localStorage.removeItem.bind(localStorage);

export function isApiOnline() {
  return online;
}

function authHeaders() {
  let token = "";
  try { token = localStorage.getItem(TOKEN_KEY) || ""; } catch { /* storage blocked */ }
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const low = (v) => String(v ?? "").trim().toLowerCase();
const sid = (v) => String(v ?? "").trim();
const present = (v) => v !== null && v !== undefined && v !== "";

// Must match backend core/access.py record_key().
export function recordKey(key, rec) {
  if (!rec || typeof rec !== "object") return null;
  switch (key) {
    case "users":
      if (present(rec.id)) return `id:${sid(rec.id)}`;
      return rec.email ? `email:${low(rec.email)}` : null;
    case "jobs":
      return present(rec.id) ? `id:${sid(rec.id)}` : null;
    case "jobApplications":
      return present(rec.jobId) && present(rec.userId) ? `${sid(rec.jobId)}|${sid(rec.userId)}` : null;
    case "registeredCompanies":
      if (rec.email) return `email:${low(rec.email)}`;
      return rec.name ? `name:${low(rec.name)}` : null;
    default:
      return null;
  }
}

function stripSecrets(value) {
  if (Array.isArray(value)) return value.map(stripSecrets);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (!SECRET_FIELDS.has(k)) out[k] = stripSecrets(v);
    return out;
  }
  return value;
}

function indexRecords(key, list) {
  const map = {};
  (Array.isArray(list) ? list : []).forEach((rec) => {
    const rk = recordKey(key, rec);
    if (rk && !(rk in map)) map[rk] = JSON.stringify(stripSecrets(rec));
  });
  return map;
}

function rememberSynced(key, value) {
  lastSynced[key] = COLLECTION_KEYS.has(key)
    ? indexRecords(key, value)
    : JSON.stringify(stripSecrets(value ?? null));
}

function notifyApp() {
  ["jobsChanged", "authChanged", "applicationsChanged", "storeHydrated"].forEach(
    (name) => {
      try {
        window.dispatchEvent(new Event(name));
      } catch {
        /* noop */
      }
    }
  );
}

async function pushKey(key) {
  const raw = localStorage.getItem(key);
  let value = null;
  if (raw !== null) {
    try {
      value = JSON.parse(raw);
    } catch {
      console.warn(`[apiStore] '${key}' is not valid JSON, skipping push`);
      return;
    }
  }
  value = sanitize(key, value);

  let body;
  let nextSynced;
  if (COLLECTION_KEYS.has(key)) {
    const before = lastSynced[key] || {};
    const now = indexRecords(key, value);
    const upsert = [];
    (Array.isArray(value) ? value : []).forEach((rec) => {
      const rk = recordKey(key, rec);
      if (rk && before[rk] !== now[rk]) upsert.push(stripSecrets(rec));
    });
    const del = Object.keys(before).filter((rk) => !(rk in now));
    if (!upsert.length && !del.length) { dirtyKeys.delete(key); return; }
    body = { upsert, delete: del };
    nextSynced = now;
  } else {
    const json = JSON.stringify(stripSecrets(value ?? null));
    if (lastSynced[key] === json) { dirtyKeys.delete(key); return; }
    body = { value: stripSecrets(value) };
    nextSynced = json;
  }

  if (!authHeaders().Authorization) {
    // Signed-out visitors can't save shared data; don't even try.
    lastSynced[key] = nextSynced;
    dirtyKeys.delete(key);
    return;
  }

  try {
    const res = await fetch(`${API_URL}/api/collections/${key}/sync/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(body),
    });
    if (res.status === 401 || res.status === 403 || res.status === 409) {
      // Not signed in / not allowed / refused as unsafe: the server keeps
      // its copy (the next refresh shows it). Don't retry.
      if (res.status !== 401) console.warn(`[apiStore] server refused '${key}' (HTTP ${res.status})`);
      lastSynced[key] = nextSynced;
      dirtyKeys.delete(key);
      return;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    lastSynced[key] = nextSynced;
    dirtyKeys.delete(key);
  } catch (err) {
    // Network / server hiccup: try again shortly (the key stays dirty so a
    // refresh can't overwrite the unsaved change meanwhile).
    console.warn(`[apiStore] failed to sync '${key}', retrying:`, err);
    setTimeout(() => queuePush(key), PUSH_RETRY_MS);
  }
}

function queuePush(key) {
  dirtyKeys.add(key);
  if (!online) return;
  clearTimeout(pushTimers[key]);
  pushTimers[key] = setTimeout(() => {
    pushChain = pushChain.then(() => pushKey(key));
  }, PUSH_DEBOUNCE_MS);
}

function patchLocalStorage() {
  if (patched) return;
  patched = true;
  localStorage.setItem = (key, value) => {
    // Strip retired records at the write boundary so stale callers (e.g.
    // seedOnce re-writing a cached array) can never persist them locally.
    let stored = value;
    if (key === "jobs") {
      try { stored = JSON.stringify(sanitize(key, JSON.parse(value))); } catch { /* keep as-is */ }
    }
    rawSetItem(key, stored);
    if (SYNC_KEYS.includes(key)) queuePush(key);
  };
  localStorage.removeItem = (key) => {
    rawRemoveItem(key);
    if (SYNC_KEYS.includes(key)) queuePush(key);
  };
}

function hydrateFromServer(collections) {
  SYNC_KEYS.forEach((key) => {
    if (!(key in collections)) return;
    // Never clobber local edits that are still on their way to the server.
    if (dirtyKeys.has(key)) return;
    const value = collections[key];
    if (value === null || value === undefined) {
      rememberSynced(key, null);
      return;
    }
    const clean = sanitize(key, value);
    rawSetItem(key, JSON.stringify(clean));
    rememberSynced(key, clean);
  });
}

// Re-fetch this visitor's view whenever they sign in / out, so e.g. an
// applicant sees their own applications right after logging in.
function watchAuth() {
  try { lastToken = localStorage.getItem(TOKEN_KEY) || ""; } catch { lastToken = ""; }
  window.addEventListener("authChanged", () => {
    let token = "";
    try { token = localStorage.getItem(TOKEN_KEY) || ""; } catch { /* storage blocked */ }
    if (token === lastToken) return;
    lastToken = token;
    refreshFromServer();
  });
}

async function pushLocalToServer() {
  // Sequential on purpose — see pushChain.
  for (const key of SYNC_KEYS) {
    if (localStorage.getItem(key) !== null) await pushKey(key);
  }
}

// Re-pull the latest server snapshot into localStorage without re-patching
// or re-uploading. Used when a screen wants fresh data on demand (e.g. the
// admin switching tabs) so the user never has to reload the whole page.
let refreshInFlight = null;

export function refreshFromServer() {
  // Concurrent callers (login + auth listener) share one request.
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

async function doRefresh() {
  if (!API_URL) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), BOOTSTRAP_TIMEOUT_MS);
    const res = await fetch(`${API_URL}/api/bootstrap/`, {
      signal: controller.signal,
      headers: authHeaders(),
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const snapshot = await res.json();
    online = true;
    if (snapshot.hasData) hydrateFromServer(snapshot.collections || {});
    notifyApp();
    return true;
  } catch (err) {
    console.warn("[apiStore] refresh failed:", err);
    return false;
  }
}

export async function initApiStore() {
  if (!API_URL) {
    console.warn("[apiStore] no VITE_API_URL configured — running offline");
    patchLocalStorage();
    return false;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), BOOTSTRAP_TIMEOUT_MS);
    const res = await fetch(`${API_URL}/api/bootstrap/`, {
      signal: controller.signal,
      headers: authHeaders(),
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const snapshot = await res.json();

    online = true;
    if (snapshot.hasData) {
      hydrateFromServer(snapshot.collections || {});
    } else {
      // First ever run against an empty server: publish local data
      // (including the demo seed) so it becomes the shared source of truth.
      await pushLocalToServer();
    }
    patchLocalStorage();
    watchAuth();
    notifyApp();
    return true;
  } catch (err) {
    console.warn("[apiStore] backend unreachable — running offline:", err);
    online = false;
    patchLocalStorage();
    return false;
  }
}
