/**
 * QBRIX AI — Main Application Script
 * Handles: Landing page logic, Auth modal, Chat page,
 *          Message rendering, Markdown, Streaming responses,
 *          Chat history (localStorage), Settings
 */

"use strict";

/* ═══════════════════════════════════════════════════════════════
   CONFIGURATION
   ═══════════════════════════════════════════════════════════════ */
const CONFIG = {
  BACKEND_URL:     localStorage.getItem('qbrix_backend_url')  || 'http://localhost:8000',
  API_KEY:         localStorage.getItem('qbrix_api_key')      || '',
  MAX_HISTORY:     40,   // max messages stored in localStorage per session
  STREAM:          true, // enable streaming responses
  MODELS:          ['gemini-2.5-flash', 'QBRIX-4o', 'QBRIX-3.5', 'QBRIX-Vision'],
  CURRENT_MODEL:   0,
};

/* ═══════════════════════════════════════════════════════════════
   STATE
   ═══════════════════════════════════════════════════════════════ */
let state = {
  sessions:       JSON.parse(localStorage.getItem('qbrix_sessions') || '[]'),
  currentSession: null,
  isLoading:      false,
  sessionCounter: parseInt(localStorage.getItem('qbrix_counter') || '0'),
};

/* ═══════════════════════════════════════════════════════════════
   DETECT PAGE
   ═══════════════════════════════════════════════════════════════ */
const IS_CHAT = document.getElementById('chatMessages') !== null;
const IS_LAND = document.getElementById('hero') !== null;

/* ═══════════════════════════════════════════════════════════════
   LANDING PAGE LOGIC
   ═══════════════════════════════════════════════════════════════ */
if (IS_LAND) {
  /* Navbar scroll effect */
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    navbar?.classList.toggle('scrolled', window.scrollY > 60);
  }, { passive: true });

  /* Smooth scroll for anchor links */
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
    });
  });

  /* Intersection Observer — fade-in cards */
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.style.opacity = '1';
        en.target.style.transform = 'translateY(0)';
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.feature-card, .stat-card').forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(30px)';
    card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(card);
  });
}

/* ═══════════════════════════════════════════════════════════════
   AUTH MODAL (Landing + chat pages share this)
   ═══════════════════════════════════════════════════════════════ */
function openModal(tab = 'login') {
  const overlay = document.getElementById('authModal');
  if (!overlay) return;
  overlay.classList.add('active');
  switchTab(tab);
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const overlay = document.getElementById('authModal');
  if (!overlay) return;
  overlay.classList.remove('active');
  document.body.style.overflow = '';
}

function switchTab(tab) {
  const loginForm  = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const tabLogin   = document.getElementById('tabLogin');
  const tabSignup  = document.getElementById('tabSignup');
  const modalTitle = document.getElementById('modalTitle');
  const modalSub   = document.getElementById('modalSub');

  if (!loginForm) return;

  if (tab === 'login') {
    loginForm.style.display  = '';
    signupForm.style.display = 'none';
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    tabLogin.setAttribute('aria-selected', 'true');
    tabSignup.setAttribute('aria-selected', 'false');
    if (modalTitle) modalTitle.textContent = 'Welcome back';
    if (modalSub)   modalSub.textContent   = 'Sign in to continue your AI journey';
  } else {
    loginForm.style.display  = 'none';
    signupForm.style.display = '';
    tabLogin.classList.remove('active');
    tabSignup.classList.add('active');
    tabLogin.setAttribute('aria-selected', 'false');
    tabSignup.setAttribute('aria-selected', 'true');
    if (modalTitle) modalTitle.textContent = 'Create your account';
    if (modalSub)   modalSub.textContent   = 'Join thousands of AI users for free';
  }
}

function handleAuth(e, type) {
  e.preventDefault();

  if (type === 'login') {
    const email = document.getElementById('loginEmail')?.value.trim();
    const pass  = document.getElementById('loginPassword')?.value;
    if (!email || !pass) { showFormError('loginEmailErr', 'Please fill all fields.'); return; }
    // Demo: store user and redirect
    localStorage.setItem('qbrix_user', JSON.stringify({ email, name: email.split('@')[0] }));
    closeModal();
    showToast('Signed in successfully! 👋');
  } else {
    const name  = document.getElementById('signupName')?.value.trim();
    const email = document.getElementById('signupEmail')?.value.trim();
    const pass  = document.getElementById('signupPassword')?.value;
    if (!name || !email || !pass) { showFormError('signupEmailErr', 'Please fill all fields.'); return; }
    if (pass.length < 8) { showFormError('signupPassErr', 'Password must be at least 8 characters.'); return; }
    localStorage.setItem('qbrix_user', JSON.stringify({ email, name }));
    closeModal();
    showToast('Account created! Welcome to QBRIX AI 🚀');
  }

  updateProfileUI();
}

function showFormError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 4000);
}

function socialAuth(provider) {
  showToast(`${provider === 'google' ? 'Google' : 'GitHub'} auth coming soon!`);
}

/* Close modal on backdrop click */
document.getElementById('authModal')?.addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

/* ═══════════════════════════════════════════════════════════════
   TOAST NOTIFICATION
   ═══════════════════════════════════════════════════════════════ */
function showToast(msg, type = 'info') {
  let toast = document.getElementById('qbrix-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'qbrix-toast';
    toast.style.cssText = `
      position:fixed; bottom:28px; right:28px; z-index:99999;
      background:rgba(15,35,70,0.95); border:1px solid rgba(59,130,246,0.4);
      backdrop-filter:blur(20px); border-radius:12px; padding:14px 20px;
      font-size:0.9rem; color:var(--text-primary); max-width:340px;
      box-shadow:0 8px 32px rgba(0,0,0,0.4); transition:opacity 0.3s, transform 0.3s;
      display:flex; align-items:center; gap:10px;
    `;
    document.body.appendChild(toast);
  }
  const icon = type === 'error' ? '❌' : type === 'success' ? '✅' : '💡';
  toast.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
  }, 3500);
}

/* ═══════════════════════════════════════════════════════════════
   PROFILE UI
   ═══════════════════════════════════════════════════════════════ */
function updateProfileUI() {
  const user = JSON.parse(localStorage.getItem('qbrix_user') || 'null');
  const nameEl   = document.getElementById('profileName');
  const avatarEl = document.getElementById('avatarEl');
  if (user) {
    if (nameEl)   nameEl.textContent   = user.name || user.email;
    if (avatarEl) avatarEl.textContent = (user.name || user.email)[0].toUpperCase();
  }
}

/* ═══════════════════════════════════════════════════════════════
   CHAT PAGE LOGIC — SESSIONS
   ═══════════════════════════════════════════════════════════════ */
if (IS_CHAT) {
  updateProfileUI();
  renderHistory();

  /* Load last session or start fresh */
  if (state.sessions.length > 0) {
    loadSession(state.sessions[0].id);
  }
}

function createSession(firstMsg = '') {
  const id = 'sess_' + (++state.sessionCounter);
  localStorage.setItem('qbrix_counter', state.sessionCounter);
  const session = {
    id,
    title:    firstMsg ? truncate(firstMsg, 38) : 'New Chat',
    messages: [],
    createdAt: Date.now(),
  };
  state.sessions.unshift(session);
  state.currentSession = session;
  saveSessions();
  renderHistory();
  updateChatTitle(session.title);
  return session;
}

function loadSession(id) {
  const sess = state.sessions.find(s => s.id === id);
  if (!sess) return;
  state.currentSession = sess;

  /* Clear & re-render */
  const container = document.getElementById('chatMessages');
  const welcome   = document.getElementById('welcomeState');
  if (!container) return;

  /* Remove all messages except welcome */
  Array.from(container.children).forEach(el => {
    if (el !== welcome) el.remove();
  });

  if (sess.messages.length === 0) {
    if (welcome) welcome.style.display = '';
  } else {
    if (welcome) welcome.style.display = 'none';
    sess.messages.forEach(m => appendMessageToDOM(m.role, m.content, m.time, false));
  }

  updateChatTitle(sess.title);
  highlightActiveSession(id);
}

function startNewChat() {
  /* Un-select all history items */
  highlightActiveSession(null);
  const container = document.getElementById('chatMessages');
  const welcome   = document.getElementById('welcomeState');
  if (container) {
    Array.from(container.children).forEach(el => { if (el !== welcome) el.remove(); });
  }
  if (welcome) welcome.style.display = '';
  state.currentSession = null;
  updateChatTitle('New Conversation');
}

function saveSessions() {
  // Store only last 30 sessions, trim each to 40 messages
  const trimmed = state.sessions.slice(0, 30).map(s => ({
    ...s,
    messages: s.messages.slice(-CONFIG.MAX_HISTORY),
  }));
  try {
    localStorage.setItem('qbrix_sessions', JSON.stringify(trimmed));
  } catch(e) {
    // If storage quota exceeded, trim older sessions
    state.sessions = state.sessions.slice(0, 10);
    localStorage.setItem('qbrix_sessions', JSON.stringify(state.sessions));
  }
}

function renderHistory() {
  const list = document.getElementById('historyList');
  if (!list) return;
  list.innerHTML = '';

  if (state.sessions.length === 0) {
    list.innerHTML = `<div style="padding:8px 12px;font-size:0.82rem;color:var(--text-muted);">No chats yet</div>`;
    return;
  }

  state.sessions.slice(0, 20).forEach(sess => {
    const item = document.createElement('button');
    item.className = 'sidebar-item';
    item.dataset.id = sess.id;
    item.setAttribute('role', 'listitem');
    item.setAttribute('aria-label', `Load chat: ${sess.title}`);
    item.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;text-align:left;">${escapeHtml(sess.title)}</span>
      <span class="history-del" title="Delete" aria-label="Delete chat" onclick="deleteSession(event,'${sess.id}')">✕</span>
    `;
    item.addEventListener('click', () => loadSession(sess.id));
    list.appendChild(item);
  });

  if (state.currentSession) highlightActiveSession(state.currentSession.id);
}

function highlightActiveSession(id) {
  document.querySelectorAll('#historyList .sidebar-item').forEach(el => {
    el.classList.toggle('active', el.dataset.id === id);
  });
}

function deleteSession(e, id) {
  e.stopPropagation();
  state.sessions = state.sessions.filter(s => s.id !== id);
  saveSessions();
  if (state.currentSession?.id === id) startNewChat();
  renderHistory();
}

function clearCurrentChat() {
  if (!state.currentSession) return;
  state.currentSession.messages = [];
  saveSessions();
  loadSession(state.currentSession.id);
  showToast('Chat cleared.');
}

function exportChat() {
  if (!state.currentSession || state.currentSession.messages.length === 0) {
    showToast('No messages to export.', 'info');
    return;
  }
  const text = state.currentSession.messages.map(m =>
    `[${m.role.toUpperCase()}] ${m.time}\n${m.content}\n`
  ).join('\n---\n\n');
  const blob = new Blob([text], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `qbrix-chat-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Chat exported!', 'success');
}

function updateChatTitle(title) {
  const el = document.getElementById('chatTitle');
  if (el) el.textContent = title;
}

/* ═══════════════════════════════════════════════════════════════
   QUICK PROMPTS
   ═══════════════════════════════════════════════════════════════ */
function usePrompt(btn) {
  const input = document.getElementById('chatInput');
  if (!input) return;
  // Strip leading emoji + space
  input.value = btn.textContent.trim().replace(/^[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F\u200D]+\s*/u, '');
  autoResize(input);
  input.focus();
  sendMessage();
}

/* ═══════════════════════════════════════════════════════════════
   MODEL CYCLING
   ═══════════════════════════════════════════════════════════════ */
function cycleModel() {
  CONFIG.CURRENT_MODEL = (CONFIG.CURRENT_MODEL + 1) % CONFIG.MODELS.length;
  const badge = document.getElementById('modelName');
  if (badge) badge.textContent = CONFIG.MODELS[CONFIG.CURRENT_MODEL];
  showToast(`Model: ${CONFIG.MODELS[CONFIG.CURRENT_MODEL]}`);
}

/* ═══════════════════════════════════════════════════════════════
   SETTINGS
   ═══════════════════════════════════════════════════════════════ */
function openSettings() {
  const modal = document.getElementById('settingsModal');
  if (!modal) return;
  document.getElementById('apiKeyInput').value    = CONFIG.API_KEY;
  document.getElementById('backendUrlInput').value = CONFIG.BACKEND_URL;
  modal.classList.add('active');
}

function closeSettings() {
  document.getElementById('settingsModal')?.classList.remove('active');
}

function saveSettings() {
  CONFIG.API_KEY     = document.getElementById('apiKeyInput')?.value.trim() || '';
  CONFIG.BACKEND_URL = document.getElementById('backendUrlInput')?.value.trim() || 'http://localhost:8000';
  localStorage.setItem('qbrix_api_key',     CONFIG.API_KEY);
  localStorage.setItem('qbrix_backend_url', CONFIG.BACKEND_URL);
  closeSettings();
  showToast('Settings saved!', 'success');
}

document.getElementById('settingsModal')?.addEventListener('click', function(e) {
  if (e.target === this) closeSettings();
});

/* ═══════════════════════════════════════════════════════════════
   INPUT HANDLING
   ═══════════════════════════════════════════════════════════════ */
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 160) + 'px';
}

function handleKeydown(e) {
  // Send on Enter (without Shift)
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

/* ═══════════════════════════════════════════════════════════════
   SIDEBAR (MOBILE)
   ═══════════════════════════════════════════════════════════════ */
function toggleSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  sidebar?.classList.toggle('open');
  backdrop?.classList.toggle('show');
}
function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('show');
}

/* ═══════════════════════════════════════════════════════════════
   MARKDOWN + CODE RENDERING
   ═══════════════════════════════════════════════════════════════ */

/* Configure marked */
if (typeof marked !== 'undefined') {
  marked.setOptions({
    breaks: true,
    gfm:    true,
  });
}

function renderMarkdown(text) {
  if (typeof marked === 'undefined') return escapeHtml(text);
  let html = marked.parse(text);
  // Wrap code blocks with copy-able header
  html = html.replace(/<pre><code(?: class="language-([^"]*)")?>([\s\S]*?)<\/code><\/pre>/g, (_, lang, code) => {
    const decodedLang = lang || 'code';
    const rawCode = code.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');
    const id = 'code_' + Math.random().toString(36).slice(2, 9);
    return `
      <div class="code-header">
        <span>${escapeHtml(decodedLang)}</span>
        <button class="copy-btn" id="${id}" onclick="copyCode('${id}')">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copy
        </button>
      </div>
      <pre data-raw="${encodeURIComponent(rawCode)}"><code class="language-${escapeHtml(decodedLang)}">${code}</code></pre>
    `;
  });
  return html;
}

function copyCode(btnId) {
  const btn = document.getElementById(btnId);
  const pre = btn?.closest('.code-header')?.nextElementSibling;
  if (!pre) return;
  const raw = decodeURIComponent(pre.dataset.raw || '');
  navigator.clipboard.writeText(raw).then(() => {
    if (btn) {
      btn.classList.add('copied');
      btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
      setTimeout(() => {
        btn.classList.remove('copied');
        btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy`;
      }, 2000);
    }
  }).catch(() => showToast('Failed to copy', 'error'));
}

/* Syntax highlight after rendering */
function applyHighlight(el) {
  if (typeof hljs === 'undefined') return;
  el.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
}

/* ═══════════════════════════════════════════════════════════════
   APPEND MESSAGE TO DOM
   ═══════════════════════════════════════════════════════════════ */
function appendMessageToDOM(role, content, time, animate = true) {
  const container = document.getElementById('chatMessages');
  const welcome   = document.getElementById('welcomeState');
  if (!container) return null;

  if (welcome) welcome.style.display = 'none';

  const isUser = role === 'user';
  const wrapper = document.createElement('div');
  wrapper.className = `message ${isUser ? 'user-message' : ''}`;
  if (!animate) wrapper.style.animation = 'none';

  const html = isUser ? escapeHtml(content) : renderMarkdown(content);

  wrapper.innerHTML = `
    <div class="msg-avatar ${isUser ? 'user-avatar' : 'ai-avatar'}" aria-hidden="true">
      ${isUser ? '👤' : '⚡'}
    </div>
    <div class="msg-body">
      <div class="msg-bubble ${isUser ? 'user-bubble' : 'ai-bubble'}">${html}</div>
      <span class="msg-time">${time || formatTime()}</span>
    </div>
  `;

  container.appendChild(wrapper);
  if (!isUser) applyHighlight(wrapper);
  scrollToBottom();
  return wrapper;
}

function scrollToBottom() {
  const c = document.getElementById('chatMessages');
  if (c) c.scrollTop = c.scrollHeight;
}

function formatTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/* ═══════════════════════════════════════════════════════════════
   TYPING INDICATOR
   ═══════════════════════════════════════════════════════════════ */
function showTypingIndicator() {
  const container = document.getElementById('chatMessages');
  const el = document.createElement('div');
  el.className = 'typing-indicator';
  el.id = 'typingIndicator';
  el.innerHTML = `
    <div class="msg-avatar ai-avatar" aria-hidden="true">⚡</div>
    <div class="typing-bubble" aria-label="AI is typing">
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
    </div>
  `;
  container?.appendChild(el);
  scrollToBottom();
  return el;
}

function removeTypingIndicator() {
  document.getElementById('typingIndicator')?.remove();
}

/* ═══════════════════════════════════════════════════════════════
   SEND MESSAGE
   ═══════════════════════════════════════════════════════════════ */
async function sendMessage() {
  const input   = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  if (!input) return;

  const text = input.value.trim();
  if (!text || state.isLoading) return;

  if (text.startsWith('/image ')) {
    const prompt = text.replace('/image ', '').trim();
    if (prompt) {
      handleImageGeneration(prompt);
      return;
    }
  }

  /* Init session if fresh */
  if (!state.currentSession) {
    createSession(text);
    renderHistory();
  }

  /* Append user message */
  const userTime = formatTime();
  appendMessageToDOM('user', text, userTime);
  state.currentSession.messages.push({ role: 'user', content: text, time: userTime });

  /* Clear input */
  input.value = '';
  input.style.height = 'auto';

  /* Update title from first message */
  if (state.currentSession.messages.length === 1) {
    state.currentSession.title = truncate(text, 38);
    updateChatTitle(state.currentSession.title);
    renderHistory();
  }

  /* Set loading state */
  state.isLoading = true;
  if (sendBtn) sendBtn.disabled = true;

  const typingEl = showTypingIndicator();

  try {
    let aiResponse;

    if (CONFIG.STREAM) {
      aiResponse = await streamResponse(text, typingEl);
    } else {
      aiResponse = await fetchResponse(text);
      removeTypingIndicator();
      appendMessageToDOM('assistant', aiResponse, formatTime());
    }

    /* Store in session */
    state.currentSession.messages.push({ role: 'assistant', content: aiResponse, time: formatTime() });
    saveSessions();

  } catch (err) {
    removeTypingIndicator();
    const errMsg = err.message || 'Something went wrong. Please try again.';
    appendMessageToDOM('assistant', `❌ **Error:** ${errMsg}`, formatTime());
  } finally {
    state.isLoading = false;
    if (sendBtn) sendBtn.disabled = false;
    input.focus();
  }
}

/* ═══════════════════════════════════════════════════════════════
   IMAGE GENERATION
   ═══════════════════════════════════════════════════════════════ */
async function handleImageGeneration(prompt) {
  const input = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }

  if (!state.currentSession) {
    createSession(`/image ${prompt}`);
    renderHistory();
  }

  const userTime = formatTime();
  appendMessageToDOM('user', `/image ${prompt}`, userTime);
  state.currentSession.messages.push({ role: 'user', content: `/image ${prompt}`, time: userTime });

  state.isLoading = true;
  if (sendBtn) sendBtn.disabled = true;

  const loadingWrapper = appendMessageToDOM('assistant', '🎨 Generating image...', formatTime());

  try {
    const res = await fetch(`${CONFIG.BACKEND_URL}/api/generate-image`, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${CONFIG.API_KEY}`,
      },
      body: JSON.stringify({ prompt }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.detail || `HTTP ${res.status}`);
    }

    const data = await res.json();
    const imgHtml = `
      <div class="generated-image-container" style="margin-top: 10px;">
        <img src="data:image/jpeg;base64,${data.b64_json}" alt="${escapeHtml(prompt)}" style="max-width: 100%; border-radius: 8px; cursor: zoom-in; box-shadow: 0 4px 12px rgba(0,0,0,0.3);" onclick="expandImage(this.src)" />
        <div style="margin-top: 8px;">
          <a href="data:image/jpeg;base64,${data.b64_json}" download="qbrix-image-${Date.now()}.jpg" class="btn btn-outline" style="font-size: 0.8rem; padding: 4px 10px; display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--cyan); border-radius: 4px; color: var(--cyan); text-decoration: none;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download
          </a>
        </div>
      </div>
    `;

    if (loadingWrapper) loadingWrapper.remove();
    appendMessageToDOM('assistant', imgHtml, formatTime());
    state.currentSession.messages.push({ role: 'assistant', content: imgHtml, time: formatTime() });
    saveSessions();

  } catch (err) {
    if (loadingWrapper) loadingWrapper.remove();
    appendMessageToDOM('assistant', `❌ **Error:** ${err.message}`, formatTime());
  } finally {
    state.isLoading = false;
    if (sendBtn) sendBtn.disabled = false;
    if (input) input.focus();
  }
}

function expandImage(src) {
  const win = window.open('', '_blank');
  win.document.write(`<body style="margin:0; background:#0e1628; display:flex; align-items:center; justify-content:center; height:100vh;"><img src="${src}" style="max-width:98%; max-height:98%; object-fit:contain; border-radius:8px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);" /></body>`);
}

function promptImageGeneration() {
  const input = document.getElementById('chatInput');
  if (input) {
    input.value = '/image ';
    input.focus();
  }
}

/* ═══════════════════════════════════════════════════════════════
   FETCH (NON-STREAMING)
   ═══════════════════════════════════════════════════════════════ */
async function fetchResponse(message) {
  const history = (state.currentSession?.messages || []).slice(-10).map(m => ({
    role:    m.role,
    content: m.content,
  }));

  const res = await fetch(`${CONFIG.BACKEND_URL}/api/chat`, {
    method:  'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${CONFIG.API_KEY}`,
    },
    body: JSON.stringify({
      message,
      history,
      model: CONFIG.MODELS[CONFIG.CURRENT_MODEL],
      session_id: state.currentSession?.id,
    }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `HTTP ${res.status}`);
  }

  const data = await res.json();
  return data.response || data.message || '';
}

/* ═══════════════════════════════════════════════════════════════
   STREAMING RESPONSE (SSE / ReadableStream)
   ═══════════════════════════════════════════════════════════════ */
async function streamResponse(message, typingEl) {
  const history = (state.currentSession?.messages || []).slice(-10).map(m => ({
    role:    m.role,
    content: m.content,
  }));

  let fullText = '';

  try {
    const res = await fetch(`${CONFIG.BACKEND_URL}/api/chat/stream`, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${CONFIG.API_KEY}`,
      },
      body: JSON.stringify({
        message,
        history,
        model: CONFIG.MODELS[CONFIG.CURRENT_MODEL],
        session_id: state.currentSession?.id,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    /* Remove typing indicator and create AI bubble */
    removeTypingIndicator();
    const msgWrapper = appendMessageToDOM('assistant', '', formatTime());
    const bubble     = msgWrapper?.querySelector('.msg-bubble');
    if (!bubble) return '';

    /* Read stream */
    const reader  = res.body.getReader();
    const decoder = new TextDecoder('utf-8');

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      // SSE format: "data: ...\n\n"
      chunk.split('\n').forEach(line => {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') return;
          try {
            const parsed = JSON.parse(data);
            const token = parsed.delta || parsed.token || parsed.content || '';
            fullText += token;
          } catch {
            // plain text streaming
            if (data && data !== '[DONE]') fullText += data;
          }
        }
      });

      /* Update bubble progressively */
      bubble.innerHTML = renderMarkdown(fullText) + '<span class="streaming-cursor" aria-hidden="true"></span>';
      scrollToBottom();
    }

    /* Remove streaming cursor and finalize */
    bubble.querySelector('.streaming-cursor')?.remove();
    bubble.innerHTML = renderMarkdown(fullText);
    applyHighlight(bubble);

  } catch (err) {
    /* Fallback to non-streaming */
    removeTypingIndicator();
    console.warn('Stream failed, falling back to non-stream:', err.message);
    fullText = await fetchResponse(message);
    appendMessageToDOM('assistant', fullText, formatTime());
  }

  return fullText;
}

/* ═══════════════════════════════════════════════════════════════
   UTILITIES
   ═══════════════════════════════════════════════════════════════ */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(str, len) {
  return str.length > len ? str.slice(0, len) + '…' : str;
}

/* ─── Keyboard shortcuts ───────────────────────────────────── */
document.addEventListener('keydown', e => {
  // Escape closes modals
  if (e.key === 'Escape') {
    closeModal();
    closeSettings();
    closeSidebar();
  }
  // Ctrl/Cmd + K → focus chat input
  if ((e.ctrlKey || e.metaKey) && e.key === 'k' && IS_CHAT) {
    e.preventDefault();
    document.getElementById('chatInput')?.focus();
  }
});
