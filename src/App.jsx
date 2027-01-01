// src/App.jsx
import React, { useState, useEffect, lazy, Suspense } from 'react';
import { seedOnce } from './data/seedData';
import { initApiStore } from './data/apiStore';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useLocation,
} from 'react-router-dom';

import Header from './components/header';
// The two most common entry pages load eagerly (no flash on first paint);
// every other route is split into its own chunk and fetched on demand.
import JobsPage from './pages/JobsPage';
import LandingPage from './pages/LandingPage';

// After a new deploy, an open tab may request chunk files that no longer
// exist. Reload once to pick up the fresh build instead of showing a crash.
function lazyPage(loader) {
  return lazy(() =>
    loader().catch((err) => {
      const KEY = 'chunkReloadedAt';
      let last = 0;
      try { last = Number(sessionStorage.getItem(KEY)) || 0; } catch { /* storage blocked */ }
      if (Date.now() - last > 10000) {
        try { sessionStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked */ }
        window.location.reload();
        return new Promise(() => {}); // keep Suspense pending until reload
      }
      throw err;
    })
  );
}

const MaintenancePage = lazyPage(() => import('./pages/Maintenance'));
const RegisterCompany = lazyPage(() => import('./pages/RegisterCompany'));
const AboutPage = lazyPage(() => import('./pages/AboutPage'));
const PostJob = lazyPage(() => import('./pages/PostJob'));
const UserOnboarding = lazyPage(() => import('./pages/UserOnboarding'));
const MapPage = lazyPage(() => import('./pages/Mappage'));
const Dashboard = lazyPage(() => import('./pages/Dasboard'));
const CompanyDashboard = lazyPage(() => import('./pages/CompanyDashboard'));
const JobApplicants = lazyPage(() => import('./pages/JobApplicants'));
const EditProfile = lazyPage(() => import('./pages/EditProfile'));
const AdminDashboard = lazyPage(() => import('./pages/AdminDashboard'));
const ResumeBuilder = lazyPage(() => import('./pages/ResumeBilder'));
const HRDashboard = lazyPage(() => import('./pages/HRDashboard'));
const HRRecruiterDashboard = lazyPage(() => import('./pages/HRRecruiterDashboard'));
const AdminLogin = lazyPage(() => import('./pages/auth/AdminLogin'));
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'));
const HRManagerLogin = lazyPage(() => import('./pages/auth/HRManagerLogin'));
const HRLogin = lazyPage(() => import('./pages/auth/HRLogin'));
const HRRecruiterLogin = lazyPage(() => import('./pages/auth/HRRecruiterLogin'));
const HRManagerDashboard = lazyPage(() => import('./pages/HRManagerDashboard'));

/* ------------------------------------------------------------------ */
/* -------------------------- Layout Wrapper ------------------------- */
/* ------------------------------------------------------------------ */

function Layout({ onPostJobClick, children }) {
  const location = useLocation();

  // 🔒 Routes where header must NOT appear
  const headerHiddenRoutes = [
    '/auth/admin',
    '/auth/hr-manager',
    '/auth/hr',
    '/auth/hr-recruiter',
  ];

  // Resume builder + reset password routes — always full screen, no header
  const hideHeader =
    headerHiddenRoutes.includes(location.pathname) ||
    location.pathname.startsWith('/resume-builder') ||
    location.pathname.startsWith('/reset-password');

  return (
    <>
      {!hideHeader && <Header onPostJobClick={onPostJobClick} />}
      {children}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* -------------------------- Modals Logic --------------------------- */
/* ------------------------------------------------------------------ */

const styles = {
  overlay: {
    position: 'fixed',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  modal: {
    backgroundColor: 'white',
    padding: '30px 25px',
    borderRadius: '10px',
    width: '350px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
    fontFamily: 'Arial, sans-serif',
  },
  title: {
    fontSize: '20px',
    fontWeight: 600,
    textAlign: 'center',
    color: '#0a66c2',
    marginBottom: 20,
  },
  input: {
    width: '100%',
    padding: '10px',
    marginBottom: '12px',
    borderRadius: '6px',
    border: '1px solid #ccc',
    fontSize: '14px',
  },
  primaryBtn: {
    width: '100%',
    padding: '12px',
    backgroundColor: '#0a66c2',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginBottom: '10px',
  },
  secondaryBtn: {
    width: '100%',
    padding: '12px',
    backgroundColor: '#198754',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginBottom: '10px',
  },
  cancelBtn: {
    width: '100%',
    padding: '10px',
    backgroundColor: '#f1f1f1',
    border: 'none',
    borderRadius: '6px',
    fontSize: '14px',
    cursor: 'pointer',
    color: '#333',
  },
  error: {
    color: 'red',
    fontSize: '14px',
    marginBottom: '10px',
    textAlign: 'center',
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    marginBottom: '10px',
  }
};

function PostJobModal({ onClose }) {
  const [registered, setRegistered] = useState(null);
  const navigate = useNavigate();

  const handleYes = () => setRegistered(true);
  const handleNo = () => {
    navigate('/register-company');
    onClose();
  };

  if (registered === true) return <CompanyLoginModal onClose={onClose} />;

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <h2 style={styles.title}>Are you already registered?</h2>
        <div style={styles.buttonGroup}>
          <button onClick={handleYes} style={styles.primaryBtn}>Yes, Log In</button>
          <button onClick={handleNo} style={styles.secondaryBtn}>No, Register</button>
        </div>
        <button onClick={onClose} style={styles.cancelBtn}>Cancel</button>
      </div>
    </div>
  );
}

function CompanyLoginModal({ onClose }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async () => {
    // Server-side login first (v2 API); legacy local check as offline fallback.
    setBusy(true);
    try {
      const { login: v2Login } = await import('./data/apiV2');
      const { user } = await v2Login(email, password);
      if (user.userType !== 'recruiter') {
        setError('This is not a company account.');
        setBusy(false);
        return;
      }
      onClose();
      navigate('/post-job');
      return;
    } catch (err) {
      setBusy(false);
      if (err && err.status === 401) {
        setError('Invalid email or password');
        return;
      }
      // API unreachable — fall through to local check.
    }

    // Check the synced list first (works across devices), then fall back to
    // the legacy single-company key.
    const companies = JSON.parse(localStorage.getItem('registeredCompanies')) || [];
    const legacy = JSON.parse(localStorage.getItem('registeredCompany'));
    const candidates = legacy ? [...companies, legacy] : companies;

    const savedCompany = candidates.find(
      (c) =>
        c &&
        c.email &&
        c.email.toLowerCase() === email.toLowerCase() &&
        c.password === password
    );

    if (savedCompany) {
      const users = JSON.parse(localStorage.getItem('users')) || [];
      const recruiter = {
        id: Date.now(),
        userType: 'recruiter',
        email: savedCompany.email,
        password: savedCompany.password,
        name: savedCompany.name,
        company: savedCompany.name,
        contact: savedCompany.contact,
        createdAt: new Date().toISOString(),
      };

      users.push(recruiter);
      localStorage.setItem('users', JSON.stringify(users));
      localStorage.setItem('currentUser', JSON.stringify(recruiter));
      window.dispatchEvent(new Event('authChanged'));

      onClose();
      navigate('/post-job');
    } else {
      setError('Invalid email or password');
    }
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <h2 style={styles.title}>Company Login</h2>
        <input
          type="email"
          placeholder="Company Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={styles.input}
        />
        <div style={{ position: 'relative' }}>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ ...styles.input, paddingRight: '42px' }}
          />
          <button
            type="button"
            onClick={() => setShowPassword(p => !p)}
            style={{
              position: 'absolute', right: '10px', top: '50%',
              transform: 'translateY(-50%)', background: 'none',
              border: 'none', cursor: 'pointer', color: '#6b7280', padding: '4px'
            }}
          >
            {showPassword ? '🙈' : '👁️'}
          </button>
        </div>
        {error && <p style={styles.error}>{error}</p>}
        <button
          onClick={handleLogin}
          disabled={busy}
          style={{ ...styles.primaryBtn, ...(busy ? { opacity: 0.7, cursor: 'wait' } : null) }}
        >
          {busy ? 'Logging in…' : 'Login'}
        </button>
        <button
          type="button"
          onClick={() => { onClose(); navigate('/reset-password'); }}
          style={{
            width: '100%', background: 'none', border: 'none', color: '#0a66c2',
            fontSize: 14, fontWeight: 600, cursor: 'pointer', marginBottom: 10, padding: 0,
          }}
        >
          Forgot password?
        </button>
        <button onClick={onClose} style={styles.cancelBtn}>Cancel</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ------------------------------ App -------------------------------- */
/* ------------------------------------------------------------------ */
export default function App() {
  const [showPostJobModal, setShowPostJobModal] = useState(false);
  const [storeReady, setStoreReady] = useState(false);

  // Hydrate localStorage from the backend API. Returning visitors already
  // have data cached, so they render instantly and the refresh happens in
  // the background (initApiStore dispatches jobsChanged etc. when done).
  // Only a first-ever visit blocks on the fetch.
  useEffect(() => {
    const hasCachedData = Boolean(localStorage.getItem('jobs'));
    initApiStore().finally(() => {
      seedOnce();
      setStoreReady(true);
    });
    if (hasCachedData) {
      seedOnce();
      setStoreReady(true);
    }
  }, []);

  if (!storeReady) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Arial, sans-serif',
          color: '#0a66c2',
        }}
      >
        <style>{'@keyframes mmtspin{to{transform:rotate(360deg)}}'}</style>
        <div
          style={{
            width: 44,
            height: 44,
            border: '4px solid #dbeafe',
            borderTopColor: '#0a66c2',
            borderRadius: '50%',
            animation: 'mmtspin 0.8s linear infinite',
          }}
        />
        <div style={{ fontWeight: 700 }}>MMTI Jobs</div>
        <div style={{ fontSize: 13, color: '#6b7280' }}>
          Waking up the server — first load can take a few seconds…
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Layout onPostJobClick={() => setShowPostJobModal(true)}>
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<LandingPage onPostJobClick={() => setShowPostJobModal(true)} />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/register-company" element={<RegisterCompany />} />
          <Route path="/onboarding" element={<UserOnboarding />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/mappage" element={<MapPage />} />
          <Route path="/post-job" element={<PostJob />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/edit-profile" element={<EditProfile />} />
          <Route path="/job-applicants/:jobId" element={<JobApplicants />} />
          <Route path="/company-dashboard" element={<CompanyDashboard />} />
          <Route path="/admin-dashboard" element={<AdminDashboard />} />
          <Route path="/resume-builder/start" element={<ResumeBuilder />} />
          <Route path="/hr-dashboard" element={<HRDashboard />} />
          <Route path="/hr-recruiter-dashboard" element={<HRRecruiterDashboard />} />
          <Route path="/hr-manager-dashboard" element={<HRManagerDashboard />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/auth/admin" element={<AdminLogin />} />
          <Route path="/auth/hr-manager" element={<HRManagerLogin />} />
          <Route path="/auth/hr" element={<HRLogin />} />
          <Route path="/auth/hr-recruiter" element={<HRRecruiterLogin />} />
        </Routes>
        </Suspense>

        {showPostJobModal && (
          <PostJobModal onClose={() => setShowPostJobModal(false)} />
        )}
      </Layout>
    </Router>
  );
}
