// src/components/toast.js
// Small, dependency-free toast notifications that replace blocking
// window.alert() calls. Uses the site's existing blue brand colour and
// follows the existing `html.dark-mode` theme class.
//
//   import { toast } from "../components/toast";
//   toast("Profile updated successfully!");            // success (default)
//   toast("Name & Email are required!", "error");

const STYLE_ID = "mmt-toast-style";
const HOST_ID = "mmt-toast-host";

function ensureHost() {
  if (typeof document === "undefined") return null;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${HOST_ID}{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);
        z-index:10000;display:flex;flex-direction:column;gap:8px;align-items:center;
        pointer-events:none;width:max-content;max-width:calc(100vw - 32px)}
      .mmt-toast{pointer-events:auto;display:flex;align-items:center;gap:10px;
        background:#ffffff;color:#0f172a;border:1px solid #dbeafe;border-left:4px solid #0a66c2;
        border-radius:10px;padding:12px 14px;box-shadow:0 10px 30px rgba(10,102,194,.18);
        font:500 14px/1.4 'Inter',sans-serif;max-width:100%;
        opacity:0;transform:translateY(8px);transition:opacity .2s ease,transform .2s ease;
        will-change:opacity,transform}
      .mmt-toast.show{opacity:1;transform:translateY(0)}
      .mmt-toast.error{border-left-color:#dc2626}
      .mmt-toast button{border:0;background:transparent;color:#64748b;cursor:pointer;
        font-size:16px;line-height:1;padding:0 0 0 4px}
      html.dark-mode .mmt-toast{background:#0f172a;color:#e2e8f0;border-color:#1e3a5f}
      @media (prefers-reduced-motion: reduce){.mmt-toast{transition:none}}
    `;
    document.head.appendChild(style);
  }
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement("div");
    host.id = HOST_ID;
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    document.body.appendChild(host);
  }
  return host;
}

export function toast(message, type = "success", { duration = 3500 } = {}) {
  const host = ensureHost();
  if (!host) return;
  const el = document.createElement("div");
  el.className = `mmt-toast${type === "error" ? " error" : ""}`;
  const text = document.createElement("span");
  text.textContent = String(message);
  const close = document.createElement("button");
  close.type = "button";
  close.setAttribute("aria-label", "Dismiss");
  close.textContent = "×";
  el.append(text, close);
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));

  const remove = () => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 220);
  };
  close.addEventListener("click", remove);
  setTimeout(remove, duration);
}
