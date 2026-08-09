// src/components/ChatWidget.jsx
// A polished, free, rule-based support assistant for MMTI Jobs.
// - Understands common questions (apply, post a job, register, resume,
//   login/password, jobs & locations, contact, fees, timings).
// - Offers quick-reply chips and inline action buttons that navigate.
// - Falls back to WhatsApp / callback for anything it can't answer.
// No backend or API cost — matches intents against a small knowledge base.

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

const WHATSAPP = 'https://wa.me/919516422456?text=Hello%20I%20need%20help%20from%20MMTI%20Jobs';
const PHONES = '9993826661 / 9516422456';
const EMAIL = 'mmtijobs@gmail.com';

// Knowledge base: first entry whose any keyword appears in the message wins.
const KB = [
  {
    keywords: ['apply', 'applying', 'application', 'get a job', 'find job', 'find a job', 'want job', 'need job', 'job chahiye'],
    reply: "Applying is easy 👇\n1. Create a free candidate profile (2 mins).\n2. Open any job and tap Apply.\nThe company gets your details instantly.",
    actions: [{ label: 'Browse Jobs', to: '/jobs' }, { label: 'Create Profile', to: '/onboarding' }],
  },
  {
    keywords: ['post a job', 'post job', 'hire', 'hiring', 'recruiter', 'employer', 'need candidate', 'need employee', 'find candidate'],
    reply: "Hiring with us takes minutes 🚀\nRegister your company, then post a job. Our team reviews and activates it, and you'll see applicants in your dashboard.",
    actions: [{ label: 'Register Company', to: '/register-company' }, { label: 'Post a Job', to: '/post-job' }],
  },
  {
    keywords: ['register company', 'company account', 'company register', 'sign up company', 'create company'],
    reply: "You can register your company here — it's free. Once registered you can post jobs and manage applicants.",
    actions: [{ label: 'Register Company', to: '/register-company' }],
  },
  {
    keywords: ['resume', 'cv', 'biodata', 'resume builder'],
    reply: "Yes! Build a clean, ATS-friendly resume in minutes with our free Resume Builder — pick a template and export.",
    actions: [{ label: 'Open Resume Builder', to: '/resume-builder/start' }],
  },
  {
    keywords: ['forgot', 'reset password', 'change password', 'cant login', "can't login", 'password'],
    reply: "No worries — you can reset your password from the login screen. Click 'Forgot password?', enter your email, and we'll send you a secure reset link.",
    actions: [{ label: 'Reset Password', to: '/reset-password' }],
  },
  {
    keywords: ['login', 'log in', 'sign in', 'signin'],
    reply: "Use the Login button at the top. Jobseekers and companies both log in there. Forgot your password? I can help with that too.",
    actions: [{ label: 'Reset Password', to: '/reset-password' }],
  },
  {
    keywords: ['location', 'bhopal', 'indore', 'where', 'city', 'area'],
    reply: "Most of our current openings are in Bhopal, with some in Indore. Use the Location filter on the Jobs page to see roles near you.",
    actions: [{ label: 'Browse Jobs', to: '/jobs' }],
  },
  {
    keywords: ['job', 'jobs', 'vacancy', 'vacancies', 'opening', 'openings', 'work'],
    reply: "We have live openings across sales, real estate, solar, retail, design and more. Have a look and filter by title, location or experience.",
    actions: [{ label: 'Browse Jobs', to: '/jobs' }],
  },
  {
    keywords: ['fee', 'fees', 'price', 'pricing', 'cost', 'charge', 'charges', 'paisa', 'free'],
    reply: "Creating a profile and applying to jobs is completely free for candidates. For employers, reach out and our team will share posting options.",
    actions: [{ label: 'Talk on WhatsApp', href: WHATSAPP }],
  },
  {
    keywords: ['contact', 'phone', 'call', 'number', 'email', 'reach', 'talk to human', 'human', 'agent', 'support'],
    reply: `You can reach our team directly:\n📞 ${PHONES}\n✉️ ${EMAIL}\nOr tap below to chat on WhatsApp.`,
    actions: [{ label: 'Chat on WhatsApp', href: WHATSAPP }],
  },
  {
    keywords: ['time', 'timing', 'hours', 'office hour', 'open', 'kab'],
    reply: "Our team is available Monday–Saturday, 10:30 AM to 6:00 PM. Drop a message anytime and we'll get back to you.",
    actions: [{ label: 'WhatsApp Us', href: WHATSAPP }],
  },
  {
    keywords: ['hi', 'hello', 'hey', 'namaste', 'hii', 'helo'],
    reply: "Hi there! 👋 I'm the MMTI assistant. Ask me about applying for jobs, posting a job, building a resume, or getting in touch.",
    actions: [],
  },
  {
    keywords: ['thanks', 'thank', 'thankyou', 'thank you', 'ok', 'okay', 'great'],
    reply: "Happy to help! 😊 Is there anything else you'd like to know?",
    actions: [],
  },
];

const FALLBACK = {
  reply: "I'm not fully sure about that one, but our team can help you right away. Reach us on WhatsApp or request a callback.",
  actions: [{ label: 'Chat on WhatsApp', href: WHATSAPP }],
};

const QUICK_REPLIES = [
  'How do I apply?',
  'Post a job',
  'Build a resume',
  'Talk to a human',
];

function matchIntent(text) {
  const t = ` ${text.toLowerCase()} `;
  for (const entry of KB) {
    if (entry.keywords.some((k) => t.includes(k))) return entry;
  }
  return FALLBACK;
}

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function ChatWidget({ open, onClose }) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    { from: 'bot', text: "👋 Hi! I'm the MMTI assistant. How can I help you today?", time: now() },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, typing, open]);

  if (!open) return null;

  const respondTo = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((m) => [...m, { from: 'user', text: trimmed, time: now() }]);
    setInput('');
    setTyping(true);
    const intent = matchIntent(trimmed);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [
        ...m,
        { from: 'bot', text: intent.reply, actions: intent.actions, time: now() },
      ]);
    }, 650);
  };

  const runAction = (a) => {
    if (a.to) { onClose(); navigate(a.to); }
    else if (a.href) window.open(a.href, '_blank', 'noopener,noreferrer');
  };

  return createPortal((
    <div style={s.overlay} onClick={onClose}>
      <div style={s.box} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={s.header}>
          <div style={s.avatar}>M</div>
          <div style={{ flex: 1 }}>
            <div style={s.title}>MMTI Assistant</div>
            <div style={s.status}><span style={s.dot} /> Online — replies instantly</div>
          </div>
          <button style={s.close} onClick={onClose} aria-label="Close chat">✕</button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} style={s.messages}>
          {messages.map((m, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: m.from === 'bot' ? 'flex-start' : 'flex-end' }}>
              <div style={{ ...s.bubble, ...(m.from === 'bot' ? s.bot : s.user) }}>
                {m.text.split('\n').map((line, j) => <div key={j}>{line}</div>)}
              </div>
              {m.actions && m.actions.length > 0 && (
                <div style={s.actionRow}>
                  {m.actions.map((a, k) => (
                    <button key={k} style={s.actionBtn} onClick={() => runAction(a)}>{a.label}</button>
                  ))}
                </div>
              )}
              <div style={s.time}>{m.time}</div>
            </div>
          ))}
          {typing && (
            <div style={{ ...s.bubble, ...s.bot, display: 'inline-flex', gap: 4 }}>
              <span style={{ ...s.typingDot, animationDelay: '0s' }} />
              <span style={{ ...s.typingDot, animationDelay: '0.15s' }} />
              <span style={{ ...s.typingDot, animationDelay: '0.3s' }} />
            </div>
          )}
        </div>

        {/* Quick replies */}
        <div style={s.quickRow}>
          {QUICK_REPLIES.map((q) => (
            <button key={q} style={s.quickChip} onClick={() => respondTo(q)}>{q}</button>
          ))}
        </div>

        {/* Input */}
        <form style={s.inputRow} onSubmit={(e) => { e.preventDefault(); respondTo(input); }}>
          <input
            style={s.input}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message…"
            autoFocus
          />
          <button type="submit" style={s.send} aria-label="Send">➤</button>
        </form>

        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={s.whatsapp}>
          💬 Continue on WhatsApp
        </a>

        <style>{'@keyframes mmtiBlink{0%,80%,100%{opacity:.3}40%{opacity:1}}'}</style>
      </div>
    </div>
  ), document.body);
}

const s = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: 16 },
  box: { width: '100%', maxWidth: 400, height: 560, maxHeight: '90vh', background: '#fff', borderRadius: 18, display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', fontFamily: 'Inter, Arial, sans-serif' },
  header: { display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', background: 'linear-gradient(135deg,#0a66c2,#004182)', color: '#fff' },
  avatar: { width: 40, height: 40, borderRadius: '50%', background: '#fff', color: '#0a66c2', fontWeight: 800, fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: 700, fontSize: 16 },
  status: { fontSize: 12, opacity: 0.9, display: 'flex', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: '50%', background: '#4ade80', display: 'inline-block' },
  close: { background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', width: 30, height: 30, borderRadius: '50%', cursor: 'pointer', fontSize: 14 },
  messages: { flex: 1, overflowY: 'auto', padding: '16px 16px 8px', display: 'flex', flexDirection: 'column', gap: 10, background: '#f7f9fc' },
  bubble: { padding: '10px 14px', borderRadius: 16, maxWidth: '85%', fontSize: 14, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
  bot: { background: '#fff', color: '#111827', borderBottomLeftRadius: 4, boxShadow: '0 1px 2px rgba(0,0,0,0.08)' },
  user: { background: 'linear-gradient(135deg,#0a66c2,#004182)', color: '#fff', borderBottomRightRadius: 4 },
  actionRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  actionBtn: { background: '#eaf2fb', color: '#0a66c2', border: '1px solid #cfe0f5', borderRadius: 20, padding: '6px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  time: { fontSize: 10, color: '#9ca3af', margin: '3px 4px 0' },
  typingDot: { width: 7, height: 7, borderRadius: '50%', background: '#9ca3af', display: 'inline-block', animation: 'mmtiBlink 1s infinite' },
  quickRow: { display: 'flex', gap: 6, overflowX: 'auto', padding: '8px 12px', background: '#f7f9fc', borderTop: '1px solid #eef2f7' },
  quickChip: { whiteSpace: 'nowrap', background: '#fff', border: '1px solid #d7e3f3', color: '#0a66c2', borderRadius: 20, padding: '7px 12px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', flexShrink: 0 },
  inputRow: { display: 'flex', gap: 8, padding: '10px 12px', borderTop: '1px solid #eef2f7', background: '#fff' },
  input: { flex: 1, border: '1px solid #e5e7eb', borderRadius: 22, padding: '11px 16px', fontSize: 14, outline: 'none' },
  send: { width: 44, height: 44, borderRadius: '50%', border: 'none', background: 'linear-gradient(135deg,#0a66c2,#004182)', color: '#fff', fontSize: 16, cursor: 'pointer', flexShrink: 0 },
  whatsapp: { display: 'block', textAlign: 'center', padding: '11px', background: '#25D366', color: '#fff', fontWeight: 700, fontSize: 14, textDecoration: 'none' },
};
