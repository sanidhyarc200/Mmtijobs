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
import { getReply, WELCOME, WHATSAPP } from './chatBrain';

const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function ChatWidget({ open, onClose }) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    { from: 'bot', text: WELCOME.reply, time: now() },
  ]);
  const [chips, setChips] = useState(WELCOME.chips);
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
    const res = getReply(trimmed);
    // Typing time scales a little with reply length, so it feels natural.
    const delay = Math.min(1200, 450 + res.reply.length * 4);
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [
        ...m,
        { from: 'bot', text: res.reply, actions: res.actions, time: now() },
      ]);
      setChips(res.chips && res.chips.length ? res.chips : WELCOME.chips);
    }, delay);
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

        {/* Quick replies (context-aware — change with the conversation) */}
        {chips && chips.length > 0 && (
          <div style={s.quickRow}>
            {chips.map((q) => (
              <button key={q} style={s.quickChip} onClick={() => respondTo(q)}>{q}</button>
            ))}
          </div>
        )}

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
