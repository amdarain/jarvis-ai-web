(() => {
  "use strict";

  const STORAGE_KEYS = {
    settings: "jarvis_settings_v2",
    history: "jarvis_history_v1",
    notes: "jarvis_notes_v1",
    reminders: "jarvis_reminders_v1",
    token: "jarvis_backend_token_v1"
  };

  const DEFAULT_BACKEND_URL = "https://jarvis-ai-backend-251290716721.europe-west2.run.app";

  const DEFAULT_SETTINGS = {
    languageTag: "en-US",
    voiceName: "",
    speechRate: 1.0,
    speechPitch: 0.95,
    autoSpeak: true,
    saveHistory: true,
    onlineModeEnabled: true,
    backendBaseUrl: DEFAULT_BACKEND_URL,
    wakeLockEnabled: true
  };

  const VIEW_TITLES = {
    home: "JARVIS",
    workspace: "Workspace",
    history: "History",
    settings: "Settings",
    "settings-voice": "Voice & Language",
    "settings-wake": "Hey Jarvis Mode",
    "settings-backend": "Online AI Backend",
    "settings-privacy": "Permissions & Privacy",
    "settings-device": "Device Info"
  };

  const DOCK_ORDER = ["home", "workspace", "history"];

  const WEB_APPS = {
    youtube: { label: "YouTube", url: "https://m.youtube.com" },
    google: { label: "Google", url: "https://www.google.com" },
    maps: { label: "Google Maps", url: "https://maps.google.com" },
    gmail: { label: "Gmail", url: "https://mail.google.com" },
    whatsapp: { label: "WhatsApp", url: "https://web.whatsapp.com" },
    calendar: { label: "Google Calendar", url: "https://calendar.google.com" },
    github: { label: "GitHub", url: "https://github.com" },
    chatgpt: { label: "ChatGPT", url: "https://chatgpt.com" },
    gemini: { label: "Gemini", url: "https://gemini.google.com" },
    instagram: { label: "Instagram", url: "https://www.instagram.com" },
    facebook: { label: "Facebook", url: "https://m.facebook.com" },
    x: { label: "X", url: "https://x.com" },
    twitter: { label: "X", url: "https://x.com" },
    calculator: { label: "Calculator", action: "calc" },
    camera: { label: "Camera", action: "camera" },
    notes: { label: "Notes", action: "notes" },
    reminders: { label: "Reminders", action: "reminders" },
    settings: { label: "Settings", action: "settings" },
    history: { label: "History", action: "history" }
  };

  const JOKES = [
    "Why do programmers prefer dark mode? Because light attracts bugs.",
    "I told my Arc Reactor a joke — it gave me a glowing review.",
    "Why did the phone go to therapy? It lost its sense of touch.",
    "There are 10 types of people: those who understand binary, and those who don't."
  ];

  const QUOTES = [
    "Small consistent steps beat massive unstarted plans.",
    "Build something useful today — polish comes through iteration.",
    "Sometimes you have to run before you can walk."
  ];

  const WMO_WEATHER = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Foggy", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
    75: "Heavy snow", 80: "Rain showers", 81: "Moderate showers", 82: "Heavy showers",
    95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Severe thunderstorm"
  };

  const LANG_LABELS = {
    "en-US": "English (US)", "en-GB": "English (UK)", "ur-PK": "Urdu",
    "ar-BH": "Arabic", "hi-IN": "Hindi", "es-ES": "Español", "fr-FR": "Français", "de-DE": "Deutsch"
  };

  function loadJson(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }
  function saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  const savedSettings = loadJson(STORAGE_KEYS.settings, {});
  const state = {
    settings: {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      backendBaseUrl: savedSettings.backendBaseUrl || DEFAULT_BACKEND_URL
    },
    backendToken: (() => { try { return localStorage.getItem(STORAGE_KEYS.token) || ""; } catch { return ""; } })(),
    history: loadJson(STORAGE_KEYS.history, []),
    notes: loadJson(STORAGE_KEYS.notes, []),
    reminders: loadJson(STORAGE_KEYS.reminders, []),
    chatMessages: [], // Active session bubble stream on Home
    navStack: ["home"],
    currentView: "home",
    assistantState: "IDLE",
    backendHealth: "NOT_CONFIGURED",
    backendDetail: "Weather, Wikipedia & currency work without a backend.",
    isOnline: navigator.onLine,
    selectedReminderMins: 15,
    deferredInstallPrompt: null,
    recognition: null,
    menuOpen: false,
    wakeWordEnabled: false,
    wakeAwaitingCommand: false,
    wakeRecognition: null,
    wakeRestartTimer: null,
    wakeAwaitingTimer: null,
    wakeLockSentinel: null,
    isSpeakingNow: false,
    isProcessingNow: false,
    activeTimerEndMs: null,
    activeTimerInterval: null,
    toastTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    btnBack: $("btnBack"),
    homeBrand: $("homeBrand"),
    liveStatusDot: $("liveStatusDot"),
    liveStatusLabel: $("liveStatusLabel"),
    topTitle: $("topTitle"),
    btnMenu: $("btnMenu"),
    menuBackdrop: $("menuBackdrop"),
    popoverMenu: $("popoverMenu"),
    menuWakeState: $("menuWakeState"),
    menuInstallItem: $("menuInstallItem"),
    timerPill: $("timerPill"),
    timerPillText: $("timerPillText"),
    btnCancelTimer: $("btnCancelTimer"),
    toastBanner: $("toastBanner"),
    toastText: $("toastText"),
    btnDismissToast: $("btnDismissToast"),
    reactorButton: $("reactorButton"),
    reactorCanvas: $("reactorCanvas"),
    reactorStateText: $("reactorStateText"),
    micDot: $("micDot"),
    btnWakeToggle: $("btnWakeToggle"),
    wakeToggleLabel: $("wakeToggleLabel"),
    waveCanvas: $("waveCanvas"),
    partialTranscript: $("partialTranscript"),
    chatThread: $("chatThread"),
    cameraInput: $("cameraInput"),
    commandForm: $("commandForm"),
    commandInput: $("commandInput"),
    btnSendOrMic: $("btnSendOrMic"),
    actionFabIcon: $("actionFabIcon"),
    dockWrap: $("dockWrap"),
    subtabNotes: $("subtabNotes"),
    subtabReminders: $("subtabReminders"),
    panelNotes: $("panelNotes"),
    panelReminders: $("panelReminders"),
    notesCount: $("notesCount"),
    remindersCount: $("remindersCount"),
    noteForm: $("noteForm"),
    noteTitleInput: $("noteTitleInput"),
    noteContentInput: $("noteContentInput"),
    notesList: $("notesList"),
    reminderForm: $("reminderForm"),
    reminderTitleInput: $("reminderTitleInput"),
    remindersList: $("remindersList"),
    historySearch: $("historySearch"),
    btnClearHistoryTop: $("btnClearHistoryTop"),
    privacyNotice: $("privacyNotice"),
    historyCount: $("historyCount"),
    historyList: $("historyList"),
    summaryVoice: $("summaryVoice"),
    summaryWake: $("summaryWake"),
    summaryBackend: $("summaryBackend"),
    summaryPrivacy: $("summaryPrivacy"),
    langSelect: $("langSelect"),
    voiceSelect: $("voiceSelect"),
    rateSlider: $("rateSlider"),
    rateValue: $("rateValue"),
    pitchSlider: $("pitchSlider"),
    pitchValue: $("pitchValue"),
    autoSpeakToggle: $("autoSpeakToggle"),
    btnTestVoice: $("btnTestVoice"),
    wakeModeSettingsToggle: $("wakeModeSettingsToggle"),
    wakeLockToggle: $("wakeLockToggle"),
    onlineModeToggle: $("onlineModeToggle"),
    backendUrlInput: $("backendUrlInput"),
    backendTokenInput: $("backendTokenInput"),
    backendStatusPill: $("backendStatusPill"),
    backendStatusDetail: $("backendStatusDetail"),
    btnSaveBackend: $("btnSaveBackend"),
    btnClearToken: $("btnClearToken"),
    btnRequestNotif: $("btnRequestNotif"),
    btnInstallSettings: $("btnInstallSettings"),
    saveHistoryToggle: $("saveHistoryToggle"),
    btnWipeHistory: $("btnWipeHistory"),
    btnWipeWorkspace: $("btnWipeWorkspace"),
    deviceInfoText: $("deviceInfoText"),
    installModal: $("installModal"),
    installModalBody: $("installModalBody"),
    btnCloseInstallModal: $("btnCloseInstallModal")
  };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  function formatTime(ms) {
    return new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function showToast(msg, durationMs = 3400) {
    clearTimeout(state.toastTimer);
    el.toastText.textContent = msg;
    el.toastBanner.classList.remove("hidden");
    if (durationMs > 0) {
      state.toastTimer = setTimeout(() => el.toastBanner.classList.add("hidden"), durationMs);
    }
  }

  function hideToast() {
    clearTimeout(state.toastTimer);
    el.toastBanner.classList.add("hidden");
    if (state.assistantState === "ERROR") setAssistantState("IDLE");
  }

  // Three-Dot Popover Menu (top-right animation)
  function openMenu() {
    state.menuOpen = true;
    el.menuBackdrop.classList.remove("hidden");
    el.popoverMenu.classList.remove("hidden");
    el.btnMenu.setAttribute("aria-expanded", "true");
    // Force animation restart
    el.popoverMenu.style.animation = "none";
    void el.popoverMenu.offsetWidth;
    el.popoverMenu.style.animation = "";
  }

  function closeMenu() {
    state.menuOpen = false;
    el.menuBackdrop.classList.add("hidden");
    el.popoverMenu.classList.add("hidden");
    el.btnMenu.setAttribute("aria-expanded", "false");
  }

  // Navigation Stack with Back Arrow & Left/Right Slide Animations
  function applyViewTransition(nextView, direction = "right") {
    const prev = state.currentView;
    if (prev === nextView) return;

    document.querySelectorAll(".page-view").forEach((v) => {
      v.classList.remove("active", "slide-from-right", "slide-from-left");
    });

    const target = $(`view-${nextView}`);
    if (!target) return;
    target.classList.add("active", direction === "left" ? "slide-from-left" : "slide-from-right");
    state.currentView = nextView;

    // Header chrome: Back arrow vs Home live dot
    const isHome = nextView === "home";
    el.btnBack.classList.toggle("hidden", isHome);
    el.homeBrand.classList.toggle("hidden", !isHome);
    el.topTitle.textContent = VIEW_TITLES[nextView] || "JARVIS";

    // Composer visible only on Home; Dock visible on primary tabs
    el.commandForm.classList.toggle("hidden", !isHome);
    const showDock = DOCK_ORDER.includes(nextView);
    el.dockWrap.classList.toggle("hidden", !showDock);
    if (showDock) {
      document.querySelectorAll(".dock-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === nextView);
      });
    }

    if (nextView === "history") renderHistory();
    if (nextView === "workspace") { renderNotes(); renderReminders(); }
    if (nextView === "settings") updateSettingsSummaries();
    if (nextView === "settings-device") updateDeviceInfo();
  }

  function navigateTo(nextView, isPush = false) {
    closeMenu();
    if (nextView === state.currentView) return;

    if (isPush) {
      state.navStack.push(nextView);
      applyViewTransition(nextView, "right");
      return;
    }

    if (DOCK_ORDER.includes(nextView)) {
      const prevIdx = DOCK_ORDER.indexOf(state.currentView);
      const nextIdx = DOCK_ORDER.indexOf(nextView);
      const dir = prevIdx !== -1 && nextIdx < prevIdx ? "left" : "right";
      state.navStack = [nextView];
      applyViewTransition(nextView, dir);
      return;
    }

    // Settings root pushed from menu
    state.navStack = ["home", nextView];
    applyViewTransition(nextView, "right");
  }

  function goBack() {
    closeMenu();
    if (state.navStack.length > 1) {
      state.navStack.pop();
      const target = state.navStack[state.navStack.length - 1];
      applyViewTransition(target, "left");
    } else {
      state.navStack = ["home"];
      applyViewTransition("home", "left");
    }
  }

  // State & Indicators
  function setAssistantState(next) {
    state.assistantState = next;
    const micOn = next === "LISTENING" || state.wakeWordEnabled;
    el.micDot.classList.toggle("hidden", !micOn);
    el.micDot.textContent = next === "LISTENING" ? "LIVE" : "MIC";
    el.waveCanvas.classList.toggle("hidden", !(next === "LISTENING" || next === "SPEAKING"));

    const labelMap = {
      IDLE: state.wakeWordEnabled ? "Listening for Hey Jarvis" : "Tap orb to speak",
      LISTENING: state.wakeAwaitingCommand ? "Speak your command..." : "Listening...",
      PROCESSING: "Thinking...",
      SPEAKING: "Speaking...",
      ERROR: "Check mic or input"
    };
    el.reactorStateText.textContent = labelMap[next] || "Tap orb to speak";
  }

  function updateNetworkStatus() {
    state.isOnline = navigator.onLine;
    if (!state.settings.onlineModeEnabled) {
      el.liveStatusDot.className = "live-dot offline";
      el.liveStatusLabel.textContent = "Offline";
    } else if (!state.isOnline) {
      el.liveStatusDot.className = "live-dot offline";
      el.liveStatusLabel.textContent = "No Net";
    } else if (state.backendHealth === "REACHABLE") {
      el.liveStatusDot.className = "live-dot ai";
      el.liveStatusLabel.textContent = "AI Ready";
    } else {
      el.liveStatusDot.className = "live-dot online";
      el.liveStatusLabel.textContent = "Online";
    }

    const map = {
      REACHABLE: ["Connected", "online"],
      INVALID_URL: ["HTTPS only", "error"],
      UNREACHABLE: ["Unreachable", "error"],
      CHECKING: ["Checking...", "checking"],
      NOT_CONFIGURED: ["Not set", "offline"]
    };
    const [txt, cls] = map[state.backendHealth] || map.NOT_CONFIGURED;
    el.backendStatusPill.textContent = txt;
    el.backendStatusPill.className = `mini-status ${cls}`;
    el.backendStatusDetail.textContent = state.backendDetail;
    updateSettingsSummaries();
  }

  function updateSettingsSummaries() {
    const lang = LANG_LABELS[state.settings.languageTag] || state.settings.languageTag;
    el.summaryVoice.textContent = `${lang} · ${state.settings.autoSpeak ? "Auto-speak" : "Silent"}`;
    el.summaryWake.textContent = state.wakeWordEnabled ? "Active" : "Off";
    el.summaryBackend.textContent = state.backendHealth === "REACHABLE"
      ? "Connected"
      : state.settings.backendBaseUrl ? "Configured (check status)" : "Free tools only";
    el.summaryPrivacy.textContent = state.settings.saveHistory ? "History saved locally" : "Private (no history)";
  }

  // Chat Bubble Thread Rendering
  function appendBubble(role, text, source = "OFFLINE_TOOL", citations = [], actions = []) {
    const msg = {
      id: Date.now() + Math.floor(Math.random() * 10000),
      role, text, source, citations, actions, timestampMs: Date.now()
    };
    state.chatMessages.push(msg);
    if (state.chatMessages.length > 60) state.chatMessages = state.chatMessages.slice(-60);
    renderBubbleElement(msg);
    scrollChatToBottom();
  }

  function renderBubbleElement(msg) {
    const row = document.createElement("div");
    row.className = `bubble-row ${msg.role === "USER" ? "user" : "assistant"}`;

    const bubble = document.createElement("div");
    bubble.className = `bubble ${msg.role === "USER" ? "user" : "assistant"}`;
    bubble.textContent = msg.text;
    row.appendChild(bubble);

    if ((msg.citations && msg.citations.length) || (msg.actions && msg.actions.length)) {
      const actWrap = document.createElement("div");
      actWrap.className = "bubble-actions";
      (msg.citations || []).forEach((c) => {
        if (!c.url || !/^(https?:\/\/|tel:|sms:|mailto:)/i.test(c.url)) return;
        const a = document.createElement("a");
        a.className = "bubble-link-chip pressable";
        a.href = c.url;
        if (/^https?:\/\//i.test(c.url)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        a.textContent = `${c.title || "Open"} ↗`;
        actWrap.appendChild(a);
      });
      (msg.actions || []).forEach((act) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "bubble-link-chip pressable";
        b.textContent = act.label;
        b.addEventListener("click", act.onClick);
        actWrap.appendChild(b);
      });
      row.appendChild(actWrap);
    }

    if (msg.role === "ASSISTANT") {
      const meta = document.createElement("div");
      meta.className = "bubble-meta";
      const tagMap = {
        OFFLINE_TOOL: "Offline",
        LIVE_TOOL: "Live",
        ONLINE_AI: "AI",
        WEB_SEARCH: "Web",
        SYSTEM: "Info"
      };
      const tag = document.createElement("span");
      tag.className = "bubble-tag";
      tag.textContent = tagMap[msg.source] || "JARVIS";
      meta.appendChild(tag);

      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "bubble-speak-btn pressable";
      speakBtn.textContent = "🔊 Speak";
      speakBtn.addEventListener("click", () => {
        if (state.isSpeakingNow) stopSpeaking();
        else speak(msg.text);
      });
      meta.appendChild(speakBtn);
      row.appendChild(meta);
    }

    el.chatThread.appendChild(row);
  }

  function seedWelcomeBubble() {
    el.chatThread.innerHTML = "";
    state.chatMessages = [];
    appendBubble(
      "ASSISTANT",
      "Hello! Tap the orb to speak or toggle Hey Jarvis for hands-free voice. Ask about weather, currency, Wikipedia, timers, math, notes, or reminders.",
      "OFFLINE_TOOL"
    );
  }

  function scrollChatToBottom() {
    requestAnimationFrame(() => {
      el.chatThread.scrollTop = el.chatThread.scrollHeight;
    });
  }

  function addHistory(role, content, source, citations = []) {
    if (!state.settings.saveHistory) return;
    state.history.push({ id: Date.now() + Math.floor(Math.random() * 1000), role, content, source, citations, timestampMs: Date.now() });
    if (state.history.length > 250) state.history = state.history.slice(-250);
    saveJson(STORAGE_KEYS.history, state.history);
  }

  // Audio Chimes
  function playChime(kind = "wake") {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(kind === "wake" ? 540 : 880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(kind === "wake" ? 980 : 1320, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.075, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (kind === "wake" ? 0.24 : 0.5));
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + (kind === "wake" ? 0.24 : 0.5));
    } catch {}
  }

  // Wake Lock
  async function updateWakeLock(hold) {
    if (!("wakeLock" in navigator)) return;
    try {
      if (hold && state.settings.wakeLockEnabled && document.visibilityState === "visible") {
        if (!state.wakeLockSentinel) {
          state.wakeLockSentinel = await navigator.wakeLock.request("screen");
          state.wakeLockSentinel.addEventListener("release", () => { state.wakeLockSentinel = null; });
        }
      } else if (state.wakeLockSentinel) {
        await state.wakeLockSentinel.release();
        state.wakeLockSentinel = null;
      }
    } catch {}
  }

  // List Renderers
  function renderHistory() {
    el.privacyNotice.classList.toggle("hidden", state.settings.saveHistory);
    el.historyCount.textContent = `${state.history.length} saved message(s)`;
    const q = el.historySearch.value.trim().toLowerCase();
    const list = state.history.slice().reverse().filter((m) => !q || m.content.toLowerCase().includes(q));
    if (!list.length) {
      el.historyList.innerHTML = `<div class="glass-card item-card"><p class="tiny-hint">${state.history.length ? "No matching messages." : "No saved conversations yet."}</p></div>`;
      return;
    }
    el.historyList.innerHTML = list.map((m) => `
      <div class="glass-card item-card">
        <div class="item-head">
          <span class="item-title" style="color:${m.role === "USER" ? "var(--accent-bright)" : "var(--text)"}">${m.role === "USER" ? "You" : "JARVIS"}</span>
          <div>
            <span class="item-sub">${escapeHtml(formatTime(m.timestampMs))}</span>
            <button class="del-btn pressable" data-del-msg="${m.id}" aria-label="Delete">✕</button>
          </div>
        </div>
        <p class="item-body">${escapeHtml(m.content)}</p>
      </div>
    `).join("");
  }

  function renderNotes() {
    el.notesCount.textContent = String(state.notes.length);
    if (!state.notes.length) {
      el.notesList.innerHTML = `<div class="glass-card item-card"><p class="tiny-hint">No notes yet. Add one above or say “Note: buy cable”.</p></div>`;
      return;
    }
    el.notesList.innerHTML = state.notes.slice().reverse().map((n) => `
      <div class="glass-card item-card">
        <div class="item-head">
          <span class="item-title">${escapeHtml(n.title)}</span>
          <button class="del-btn pressable" data-del-note="${n.id}" aria-label="Delete">✕</button>
        </div>
        <p class="item-body">${escapeHtml(n.content)}</p>
        <span class="item-sub">${escapeHtml(formatTime(n.updatedAtMs))}</span>
      </div>
    `).join("");
  }

  function renderReminders() {
    const pending = state.reminders.filter((r) => !r.isCompleted).length;
    el.remindersCount.textContent = String(pending);
    if (!state.reminders.length) {
      el.remindersList.innerHTML = `<div class="glass-card item-card"><p class="tiny-hint">No reminders yet. Add one above or say “Remind me in 15 minutes…”.</p></div>`;
      return;
    }
    const sorted = state.reminders.slice().sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted) || (a.triggerAtMs || 9e15) - (b.triggerAtMs || 9e15));
    el.remindersList.innerHTML = sorted.map((r) => `
      <div class="glass-card item-card">
        <div class="rem-row ${r.isCompleted ? "done" : ""}">
          <input type="checkbox" data-toggle-rem="${r.id}" ${r.isCompleted ? "checked" : ""} aria-label="Done" />
          <div style="flex:1;min-width:0">
            <span class="rem-title">${escapeHtml(r.title)}</span>
            <span class="rem-meta">${r.triggerAtMs ? (r.fired ? `Alerted · ${escapeHtml(formatTime(r.triggerAtMs))}` : escapeHtml(formatTime(r.triggerAtMs))) : "No alarm"}</span>
          </div>
          <button class="del-btn pressable" data-del-rem="${r.id}" aria-label="Delete">✕</button>
        </div>
      </div>
    `).join("");
  }

  // Countdown Timer
  function startCountdownTimer(totalMs) {
    cancelCountdownTimer(true);
    state.activeTimerEndMs = Date.now() + totalMs;
    el.timerPill.classList.remove("hidden");
    const tick = () => {
      if (!state.activeTimerEndMs) return;
      const rem = state.activeTimerEndMs - Date.now();
      if (rem <= 0) {
        cancelCountdownTimer(true);
        playChime("alarm");
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("JARVIS Timer Done", { body: "Your countdown finished.", icon: "./icons/icon-192.png" });
        }
        showToast("⏱ Timer finished!");
        if (state.settings.autoSpeak) speak("Your timer is done!");
        return;
      }
      const secs = Math.ceil(rem / 1000);
      const hrs = Math.floor(secs / 3600);
      const mins = Math.floor((secs % 3600) / 60);
      const s = secs % 60;
      el.timerPillText.textContent = hrs > 0
        ? `${hrs}:${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}`
        : `${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    };
    tick();
    state.activeTimerInterval = setInterval(tick, 500);
  }

  function cancelCountdownTimer(silent = false) {
    if (state.activeTimerInterval) clearInterval(state.activeTimerInterval);
    state.activeTimerInterval = null;
    state.activeTimerEndMs = null;
    el.timerPill.classList.add("hidden");
    if (!silent) showToast("Timer canceled");
  }

  // TTS
  function populateVoices() {
    if (!("speechSynthesis" in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    const prefix = state.settings.languageTag.split("-")[0].toLowerCase();
    const filtered = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    const list = filtered.length ? filtered : voices.slice(0, 20);
    el.voiceSelect.innerHTML = `<option value="">System Default</option>` +
      list.map((v) => `<option value="${escapeHtml(v.name)}">${escapeHtml(v.name)} (${escapeHtml(v.lang)})${v.localService ? " · Local" : ""}</option>`).join("");
    el.voiceSelect.value = state.settings.voiceName;
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    state.isSpeakingNow = false;
    if (state.assistantState === "SPEAKING") setAssistantState("IDLE");
    if (state.wakeWordEnabled && !state.isProcessingNow) scheduleWakeRestart(350);
  }

  function speak(text) {
    if (!("speechSynthesis" in window) || !text) return;
    const cleaned = text.replace(/https?:\/\/\S+/g, "").replace(/[•▪︎]/g, "").trim();
    if (!cleaned) return;
    stopWakeRecognitionInstance();
    window.speechSynthesis.cancel();
    state.isSpeakingNow = true;
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = state.settings.languageTag;
    utter.rate = state.settings.speechRate;
    utter.pitch = state.settings.speechPitch;
    if (state.settings.voiceName) {
      const found = window.speechSynthesis.getVoices().find((v) => v.name === state.settings.voiceName);
      if (found) utter.voice = found;
    }
    const done = () => {
      state.isSpeakingNow = false;
      if (state.assistantState === "SPEAKING") setAssistantState("IDLE");
      if (state.wakeWordEnabled && !state.isProcessingNow) scheduleWakeRestart(350);
    };
    utter.onstart = () => setAssistantState("SPEAKING");
    utter.onend = done;
    utter.onerror = done;
    window.speechSynthesis.speak(utter);
  }

  // Wake Word Continuous Listener ("Hey Jarvis")
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  function parseWakePhrase(transcript) {
    const raw = String(transcript || "").trim();
    const re = /^(?:hey|hi|hello|ok|okay|yo|salam|السلام|ہی|اوکے)?\s*(?:jarvis|jarves|jervis|jarvish|جارویس|جاروس|जार्विस)[,.:!?\s]*(.*)$/i;
    const direct = raw.match(re);
    if (direct) return { matched: true, command: (direct[1] || "").trim() };
    const anywhere = raw.match(/\b(?:hey|hi|ok|okay|hello)\s+(?:jarvis|jarves|jervis|jarvish)[,.:!?\s]*(.*)$/i);
    if (anywhere) return { matched: true, command: (anywhere[1] || "").trim() };
    return { matched: false, command: "" };
  }

  function stopWakeRecognitionInstance() {
    clearTimeout(state.wakeRestartTimer);
    if (state.wakeRecognition) {
      const r = state.wakeRecognition;
      state.wakeRecognition = null;
      r.onend = null; r.onerror = null; r.onresult = null;
      try { r.stop(); } catch {}
    }
  }

  function scheduleWakeRestart(delayMs = 400) {
    clearTimeout(state.wakeRestartTimer);
    if (!state.wakeWordEnabled || state.isSpeakingNow || state.isProcessingNow) return;
    state.wakeRestartTimer = setTimeout(startWakeRecognitionLoop, delayMs);
  }

  function startWakeRecognitionLoop() {
    if (!state.wakeWordEnabled || !SpeechRec || state.isSpeakingNow || state.isProcessingNow) return;
    if (state.wakeRecognition || state.recognition) return;

    const rec = new SpeechRec();
    state.wakeRecognition = rec;
    rec.lang = state.settings.languageTag;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      if (state.wakeAwaitingCommand) {
        setAssistantState("LISTENING");
        el.partialTranscript.textContent = "Listening...";
        el.partialTranscript.classList.remove("hidden");
      } else {
        setAssistantState("IDLE");
      }
    };

    rec.onresult = (event) => {
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const spoken = (res[0]?.transcript || "").trim();
        if (!spoken) continue;
        if (!res.isFinal) {
          interimText += spoken + " ";
          if (state.wakeAwaitingCommand) {
            el.partialTranscript.textContent = `“${interimText.trim()}”`;
            el.partialTranscript.classList.remove("hidden");
          }
          continue;
        }
        if (state.wakeAwaitingCommand) {
          clearTimeout(state.wakeAwaitingTimer);
          state.wakeAwaitingCommand = false;
          el.partialTranscript.classList.add("hidden");
          const stripped = parseWakePhrase(spoken);
          stopWakeRecognitionInstance();
          handlePrompt(stripped.matched && stripped.command ? stripped.command : spoken);
          return;
        }
        const wake = parseWakePhrase(spoken);
        if (wake.matched) {
          playChime("wake");
          if (wake.command && wake.command.length >= 2) {
            el.partialTranscript.classList.add("hidden");
            stopWakeRecognitionInstance();
            handlePrompt(wake.command);
            return;
          }
          state.wakeAwaitingCommand = true;
          clearTimeout(state.wakeAwaitingTimer);
          state.wakeAwaitingTimer = setTimeout(() => {
            state.wakeAwaitingCommand = false;
            el.partialTranscript.classList.add("hidden");
            if (state.assistantState === "LISTENING") setAssistantState("IDLE");
          }, 9000);
          const ack = state.settings.languageTag.startsWith("ur")
            ? "جی فرمائیے، میں سن رہا ہوں۔"
            : state.settings.languageTag.startsWith("ar")
              ? "نعم، أسمعك."
              : "Yes, I'm listening.";
          appendBubble("ASSISTANT", ack, "OFFLINE_TOOL");
          speak(ack);
          return;
        }
      }
    };

    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setWakeWordMode(false);
        showToast("Mic permission denied. Allow mic in browser settings.");
      } else if (event.error === "network") {
        showToast("Continuous voice needs internet on this browser.");
      }
    };

    rec.onend = () => {
      state.wakeRecognition = null;
      if (state.wakeWordEnabled && !state.isSpeakingNow && !state.isProcessingNow) scheduleWakeRestart(450);
    };

    try { rec.start(); } catch { state.wakeRecognition = null; scheduleWakeRestart(1000); }
  }

  function setWakeWordMode(enabled) {
    if (enabled && !SpeechRec) {
      showToast("Hands-free voice requires Chrome on Android.");
      el.wakeModeSettingsToggle.checked = false;
      return;
    }
    state.wakeWordEnabled = enabled;
    state.wakeAwaitingCommand = false;
    clearTimeout(state.wakeAwaitingTimer);
    el.btnWakeToggle.classList.toggle("active", enabled);
    el.btnWakeToggle.setAttribute("aria-pressed", String(enabled));
    el.wakeToggleLabel.textContent = enabled ? "Hey Jarvis: On" : "Hey Jarvis: Off";
    el.menuWakeState.textContent = enabled ? "On" : "Off";
    el.menuWakeState.classList.toggle("on", enabled);
    el.wakeModeSettingsToggle.checked = enabled;

    if (enabled) {
      if (state.recognition) try { state.recognition.stop(); } catch {}
      playChime("wake");
      updateWakeLock(true);
      showToast("Say “Hey Jarvis” followed by any command");
      startWakeRecognitionLoop();
    } else {
      stopWakeRecognitionInstance();
      updateWakeLock(false);
      el.partialTranscript.classList.add("hidden");
      setAssistantState("IDLE");
    }
    updateSettingsSummaries();
  }

  function startOrStopVoice() {
    if (state.assistantState === "SPEAKING") { stopSpeaking(); return; }
    if (state.wakeWordEnabled) {
      playChime("wake");
      state.wakeAwaitingCommand = true;
      setAssistantState("LISTENING");
      el.partialTranscript.textContent = "Listening...";
      el.partialTranscript.classList.remove("hidden");
      startWakeRecognitionLoop();
      return;
    }
    if (state.assistantState === "LISTENING" && state.recognition) { state.recognition.stop(); return; }
    if (!SpeechRec) { showToast("Voice not supported here — type below."); return; }

    stopSpeaking();
    const rec = new SpeechRec();
    state.recognition = rec;
    rec.lang = state.settings.languageTag;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalTranscript = "";

    rec.onstart = () => {
      setAssistantState("LISTENING");
      el.partialTranscript.textContent = "Listening...";
      el.partialTranscript.classList.remove("hidden");
    };
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += t; else interim += t;
      }
      el.partialTranscript.textContent = `“${(finalTranscript + interim).trim()}”`;
    };
    rec.onerror = (event) => {
      el.partialTranscript.classList.add("hidden");
      if (event.error !== "aborted") {
        showToast(event.error === "not-allowed" ? "Microphone permission denied." : "Didn't catch that — try again.");
      }
      setAssistantState("IDLE");
    };
    rec.onend = () => {
      el.partialTranscript.classList.add("hidden");
      const spoken = finalTranscript.trim();
      state.recognition = null;
      if (spoken) {
        const stripped = parseWakePhrase(spoken);
        handlePrompt(stripped.matched && stripped.command ? stripped.command : spoken);
      } else if (state.assistantState === "LISTENING") setAssistantState("IDLE");
    };
    try { rec.start(); } catch { showToast("Could not start microphone."); setAssistantState("IDLE"); }
  }

  // Utilities & Free Live APIs
  function tryUnitConvert(text) {
    const m = text.match(/^(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|kg|kilograms?|lb|lbs|pounds?|cm|in|inches?|l|liters?|gal|gallons?|c|celsius|f|fahrenheit)\s+(?:to|in|into)\s+(km|kilometers?|mi|miles?|kg|kilograms?|lb|lbs|pounds?|cm|in|inches?|l|liters?|gal|gallons?|c|celsius|f|fahrenheit)\??$/i);
    if (!m) return null;
    const val = parseFloat(m[1]);
    const norm = (u) => {
      u = u.toLowerCase();
      if (u.startsWith("kilog") || u === "kg") return "kg";
      if (u.startsWith("km") || u.startsWith("kilom")) return "km";
      if (u.startsWith("mi")) return "mi";
      if (u.startsWith("lb") || u.startsWith("pound")) return "lb";
      if (u === "cm") return "cm";
      if (u.startsWith("in")) return "in";
      if (u.startsWith("l")) return "l";
      if (u.startsWith("gal")) return "gal";
      if (u.startsWith("c")) return "c";
      return "f";
    };
    const f = norm(m[2]), t = norm(m[3]);
    let out = null;
    if (f === "km" && t === "mi") out = val * 0.621371;
    else if (f === "mi" && t === "km") out = val * 1.60934;
    else if (f === "kg" && t === "lb") out = val * 2.20462;
    else if (f === "lb" && t === "kg") out = val * 0.453592;
    else if (f === "cm" && t === "in") out = val * 0.393701;
    else if (f === "in" && t === "cm") out = val * 2.54;
    else if (f === "l" && t === "gal") out = val * 0.264172;
    else if (f === "gal" && t === "l") out = val * 3.78541;
    else if (f === "c" && t === "f") out = val * 9 / 5 + 32;
    else if (f === "f" && t === "c") out = (val - 32) * 5 / 9;
    return out === null ? null : `${val} ${f.toUpperCase()} = ${Number(out.toFixed(4))} ${t.toUpperCase()}.`;
  }

  async function fetchWeather(cityQuery) {
    if (!navigator.onLine) return { text: "Weather needs internet connectivity.", source: "SYSTEM" };
    try {
      let lat = null, lon = null, label = "";
      if (cityQuery) {
        const gResp = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery)}&count=1`);
        const gData = await gResp.json();
        const place = gData.results && gData.results[0];
        if (!place) return { text: `Couldn't find “${cityQuery}”.`, source: "LIVE_TOOL" };
        lat = place.latitude; lon = place.longitude;
        label = `${place.name}${place.country ? `, ${place.country}` : ""}`;
      } else if (navigator.geolocation) {
        const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 }));
        lat = pos.coords.latitude; lon = pos.coords.longitude; label = "your area";
      } else {
        return { text: "Try “Weather in Bahrain” or any city name.", source: "LIVE_TOOL" };
      }
      const wResp = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`);
      const wData = await wResp.json();
      const cur = wData.current;
      return {
        text: `${label}: ${WMO_WEATHER[cur.weather_code] || "Current weather"}, ${cur.temperature_2m}°C · Humidity ${cur.relative_humidity_2m}% · Wind ${cur.wind_speed_10m} km/h.`,
        source: "LIVE_TOOL"
      };
    } catch {
      return { text: "Couldn't load live weather right now.", source: "SYSTEM" };
    }
  }

  async function fetchCurrency(amount, fromCode, toCode) {
    if (!navigator.onLine) return { text: "Currency rates need internet.", source: "SYSTEM" };
    try {
      const f = fromCode.toUpperCase(), t = toCode.toUpperCase();
      const resp = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(f)}`);
      const data = await resp.json();
      if (data.result !== "success" || !data.rates || !data.rates[t]) {
        return { text: `Rate unavailable for ${f} → ${t}.`, source: "LIVE_TOOL" };
      }
      const out = amount * data.rates[t];
      return { text: `${amount} ${f} = ${out.toLocaleString(undefined, { maximumFractionDigits: 3 })} ${t}`, source: "LIVE_TOOL" };
    } catch {
      return { text: "Couldn't fetch exchange rates right now.", source: "SYSTEM" };
    }
  }

  async function fetchWikiSummary(topic) {
    if (!navigator.onLine) return null;
    try {
      const resp = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic.trim())}`);
      if (!resp.ok) return null;
      const data = await resp.json();
      if (!data.extract || data.type === "disambiguation") return null;
      const pageUrl = data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(topic)}`;
      return {
        text: data.extract.length > 360 ? data.extract.slice(0, 357).trimEnd() + "..." : data.extract,
        source: "LIVE_TOOL",
        citations: [{ title: `Wikipedia: ${data.title}`, url: pageUrl }]
      };
    } catch { return null; }
  }

  async function tryBuiltInCommand(raw) {
    const text = raw.trim();
    const lower = text.toLowerCase();

    if (/^(?:hi|hello|hey|salam|assalam\s*o?\s*alaikum|good morning|good afternoon|good evening|jarvis|hey jarvis)[!.?]*$/i.test(lower)) {
      return { text: "Hey! What can I help you with?", source: "OFFLINE_TOOL" };
    }
    if (/(kya hal|kaise ho|how are you)/i.test(lower)) return { text: "All good and ready! How can I help?", source: "OFFLINE_TOOL" };
    if (/(shukriya|thank you|thanks)/i.test(lower)) return { text: "Anytime!", source: "OFFLINE_TOOL" };
    if (/(apna naam|who are you|what is your name|your name)/i.test(lower)) {
      return { text: "I'm JARVIS — your mobile assistant for voice commands, weather, currency, Wikipedia, timers, notes, and reminders.", source: "OFFLINE_TOOL" };
    }

    if (/\b(what time|current time|time is it|tell me the time|what's the time|waqt|time kya)\b/i.test(lower) || lower === "time") {
      const now = new Date();
      return { text: `${now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · ${now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}`, source: "OFFLINE_TOOL" };
    }
    if (/\b(what date|what's the date|today's date|what day is it|current date|tareekh)\b/i.test(lower) || lower === "date") {
      return { text: new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }), source: "OFFLINE_TOOL" };
    }

    if (/^(?:cancel|stop|clear)\s+timer$/i.test(lower)) {
      cancelCountdownTimer(false);
      return { text: "Timer canceled.", source: "OFFLINE_TOOL" };
    }
    const timerMatch = lower.match(/(?:set\s+(?:a\s+)?)?timer\s+(?:for\s+)?(\d+)\s*(second|seconds|sec|s|minute|minutes|min|m|hour|hours|hr|h)/i);
    if (timerMatch) {
      const amount = parseInt(timerMatch[1], 10);
      const unit = timerMatch[2].toLowerCase();
      const mult = unit.startsWith("s") ? 1000 : unit.startsWith("m") ? 60000 : 3600000;
      startCountdownTimer(amount * mult);
      return { text: `Timer started for ${amount} ${unit.startsWith("s") ? "sec" : unit.startsWith("m") ? "min" : "hr"}.`, source: "OFFLINE_TOOL" };
    }

    if (/\b(flip a coin|coin flip|toss a coin)\b/i.test(lower)) return { text: Math.random() < 0.5 ? "Heads" : "Tails", source: "OFFLINE_TOOL" };
    if (/\b(roll a dice|roll dice|roll a die)\b/i.test(lower)) return { text: `Rolled a ${Math.floor(Math.random() * 6) + 1}`, source: "OFFLINE_TOOL" };
    const randMatch = lower.match(/random number(?:\s+between)?\s+(\d+)\s+(?:and|to)\s+(\d+)/i);
    if (randMatch) {
      const a = parseInt(randMatch[1], 10), b = parseInt(randMatch[2], 10);
      const min = Math.min(a, b), max = Math.max(a, b);
      return { text: `Random number: ${Math.floor(Math.random() * (max - min + 1)) + min}`, source: "OFFLINE_TOOL" };
    }
    if (/\b(joke|make me laugh)\b/i.test(lower)) return { text: JOKES[Math.floor(Math.random() * JOKES.length)], source: "OFFLINE_TOOL" };
    if (/\b(quote|motivate me|motivation)\b/i.test(lower)) return { text: QUOTES[Math.floor(Math.random() * QUOTES.length)], source: "OFFLINE_TOOL" };

    if (/\b(battery|charge|charging)\b/i.test(lower)) {
      if (navigator.getBattery) {
        try {
          const bat = await navigator.getBattery();
          return { text: `Battery: ${Math.round(bat.level * 100)}% (${bat.charging ? "charging" : "on battery"})`, source: "OFFLINE_TOOL" };
        } catch {}
      }
      return { text: "Battery status isn't available in this browser.", source: "OFFLINE_TOOL" };
    }

    const callMatch = text.match(/^call\s+([+\d\s\-()]{3,})$/i);
    if (callMatch) {
      const num = callMatch[1].replace(/\s+/g, "");
      return { text: `Ready to call ${num}.`, source: "OFFLINE_TOOL", citations: [{ title: `Call ${num}`, url: `tel:${num}` }] };
    }
    const smsMatch = text.match(/^(?:sms|text)\s+([+\d\s\-()]{3,})(?:\s+(.+))?$/i);
    if (smsMatch) {
      const num = smsMatch[1].replace(/\s+/g, "");
      return { text: `Ready to message ${num}.`, source: "OFFLINE_TOOL", citations: [{ title: `SMS ${num}`, url: `sms:${num}${smsMatch[2] ? `?body=${encodeURIComponent(smsMatch[2])}` : ""}` }] };
    }
    const mailMatch = text.match(/^email\s+([^\s@]+@[^\s@]+\.[^\s@]+)$/i);
    if (mailMatch) {
      return { text: `Ready to email ${mailMatch[1]}.`, source: "OFFLINE_TOOL", citations: [{ title: `Email ${mailMatch[1]}`, url: `mailto:${mailMatch[1]}` }] };
    }

    const openMatch = lower.match(/^(?:open|launch|start|kholo)\s+(.+)$/i);
    if (openMatch) {
      const target = openMatch[1].trim().replace(/[.!]+$/, "");
      const foundKey = Object.keys(WEB_APPS).find((k) => target === k || target.includes(k));
      if (foundKey) {
        const entry = WEB_APPS[foundKey];
        if (entry.action === "camera") { el.cameraInput.click(); return { text: "Opening camera.", source: "OFFLINE_TOOL" }; }
        if (entry.action === "notes") { navigateTo("workspace"); activateSubtab("notes"); return { text: "Opened Notes.", source: "OFFLINE_TOOL" }; }
        if (entry.action === "reminders") { navigateTo("workspace"); activateSubtab("reminders"); return { text: "Opened Reminders.", source: "OFFLINE_TOOL" }; }
        if (entry.action === "settings") { navigateTo("settings"); return { text: "Opened Settings.", source: "OFFLINE_TOOL" }; }
        if (entry.action === "history") { navigateTo("history"); return { text: "Opened History.", source: "OFFLINE_TOOL" }; }
        if (entry.action === "calc") return { text: "Try any math like “15% of 240” or “sqrt 144”.", source: "OFFLINE_TOOL" };
        window.open(entry.url, "_blank", "noopener,noreferrer");
        return { text: `Opening ${entry.label}.`, source: "OFFLINE_TOOL" };
      }
      return { text: "I can open YouTube, Google, Maps, Gmail, WhatsApp, Calendar, GitHub, Camera, Notes, Reminders, History, or Settings.", source: "OFFLINE_TOOL" };
    }

    const noteMatch = text.match(/^(?:note|take a note|save note|create note|add note)\s*[:\-]?\s+(.+)$/i);
    if (noteMatch) {
      const body = noteMatch[1].trim();
      addNote(body.split(/\s+/).slice(0, 5).join(" "), body);
      return { text: `Saved note: “${body}”`, source: "OFFLINE_TOOL" };
    }
    if (/^(?:show|list|read|my|view)\s+(?:all\s+)?notes\??$/i.test(lower)) {
      if (!state.notes.length) return { text: "No notes yet. Say “Note: buy cable” to add one.", source: "OFFLINE_TOOL" };
      return { text: state.notes.slice(-5).reverse().map((n, i) => `${i + 1}. ${n.content}`).join("\n"), source: "OFFLINE_TOOL" };
    }

    const relRem = text.match(/^remind\s+(?:me\s+)?in\s+(\d+)\s+(second|seconds|sec|minute|minutes|min|hour|hours|hr|day|days)\s+(?:to\s+)?(.+)$/i);
    if (relRem) {
      const amount = parseInt(relRem[1], 10);
      const unit = relRem[2].toLowerCase();
      const task = relRem[3].trim().replace(/\.$/, "");
      const mult = unit.startsWith("sec") ? 1000 : unit.startsWith("min") ? 60000 : unit.startsWith("h") ? 3600000 : 86400000;
      const triggerAt = Date.now() + amount * mult;
      addReminder(task, triggerAt);
      return { text: `Reminder set for ${formatTime(triggerAt)}: “${task}”`, source: "OFFLINE_TOOL" };
    }
    const plainRem = text.match(/^remind\s+(?:me\s+)?(?:to\s+)?(.+)$/i);
    if (plainRem) {
      const task = plainRem[1].trim().replace(/\.$/, "");
      addReminder(task, null);
      return { text: `Added reminder: “${task}”`, source: "OFFLINE_TOOL" };
    }
    if (/^(?:show|list|read|my|view)\s+(?:all\s+)?reminders\??$/i.test(lower)) {
      const pending = state.reminders.filter((r) => !r.isCompleted);
      if (!pending.length) return { text: "No pending reminders.", source: "OFFLINE_TOOL" };
      return { text: pending.slice(0, 5).map((r, i) => `${i + 1}. ${r.title}${r.triggerAtMs ? ` (${formatTime(r.triggerAtMs)})` : ""}`).join("\n"), source: "OFFLINE_TOOL" };
    }

    const pctMatch = lower.match(/(?:calculate\s+)?(-?\d+(?:\.\d+)?)\s*%\s+of\s+(-?\d+(?:\.\d+)?)/i);
    if (pctMatch) {
      const out = (parseFloat(pctMatch[1]) / 100) * parseFloat(pctMatch[2]);
      return { text: `${pctMatch[1]}% of ${pctMatch[2]} = ${Number(out.toFixed(6))}`, source: "OFFLINE_TOOL" };
    }

    const conv = tryUnitConvert(text);
    if (conv) return { text: conv, source: "OFFLINE_TOOL" };

    if (window.JarvisMath && window.JarvisMath.looksLikeMath(text)) {
      const res = window.JarvisMath.evaluate(text);
      return res.ok ? { text: `= ${res.formatted}`, source: "OFFLINE_TOOL" } : { text: res.error, source: "OFFLINE_TOOL" };
    }

    const fxMatch = text.match(/^(?:convert\s+)?(\d+(?:\.\d+)?)\s*([a-z]{3})\s+(?:to|in|into)\s+([a-z]{3})\??$/i);
    if (fxMatch) return await fetchCurrency(parseFloat(fxMatch[1]), fxMatch[2], fxMatch[3]);

    const weatherMatch = lower.match(/(?:weather|temperature|forecast|mausam)(?:\s+(?:in|at|for)\s+(.+))?$/i);
    if (weatherMatch && /\b(weather|temperature|forecast|mausam)\b/i.test(lower)) {
      return await fetchWeather((weatherMatch[1] || "").trim().replace(/[?.!]+$/, ""));
    }

    if (/^(?:help|commands|what can you do|offline commands|madad)\??$/i.test(lower)) {
      return {
        text: [
          "Try saying or typing:",
          "• Weather in Bahrain",
          "• 100 USD to BHD",
          "• Tell me about Bahrain (Wikipedia)",
          "• Set a timer for 2 minutes",
          "• 15% of 240  or  sqrt 144",
          "• Note: buy cable  /  Show notes",
          "• Remind me in 5 min to stretch",
          "• Open YouTube / Camera / Maps",
          "• Flip a coin / Roll a dice / Joke"
        ].join("\n"),
        source: "OFFLINE_TOOL"
      };
    }

    const wikiMatch = text.match(/^(?:wiki|wikipedia|who is|who was|what is|what are|tell me about|define|explain)\s+(.+)$/i);
    if (wikiMatch && state.settings.onlineModeEnabled && navigator.onLine && !state.settings.backendBaseUrl) {
      const wikiRes = await fetchWikiSummary(wikiMatch[1].trim().replace(/[?.!]+$/, ""));
      if (wikiRes) return wikiRes;
    }

    return null;
  }

  // Secure Backend API
  function validateBackendUrl(raw) {
    const trimmed = String(raw || "").trim().replace(/\/+$/, "");
    if (!trimmed) return null;
    try { const u = new URL(trimmed); return u.protocol === "https:" ? trimmed : null; } catch { return null; }
  }

  async function checkBackendHealth() {
    updateNetworkStatus();
    const raw = state.settings.backendBaseUrl;
    if (!raw) {
      state.backendHealth = "NOT_CONFIGURED";
      state.backendDetail = "Weather, Wikipedia & currency work without a backend.";
      updateNetworkStatus();
      return;
    }
    const base = validateBackendUrl(raw);
    if (!base) {
      state.backendHealth = "INVALID_URL";
      state.backendDetail = "URL must start with https://";
      updateNetworkStatus();
      return;
    }
    if (!navigator.onLine) {
      state.backendHealth = "UNREACHABLE";
      state.backendDetail = "Device is offline.";
      updateNetworkStatus();
      return;
    }
    state.backendHealth = "CHECKING";
    state.backendDetail = "Checking connection...";
    updateNetworkStatus();
    try {
      const headers = state.backendToken ? { Authorization: `Bearer ${state.backendToken}` } : {};
      const resp = await fetch(`${base}/health`, { method: "GET", headers });
      if (!resp.ok) {
        state.backendHealth = "UNREACHABLE";
        state.backendDetail = `Server returned HTTP ${resp.status}`;
      } else {
        const d = await resp.json().catch(() => ({}));
        state.backendHealth = "REACHABLE";
        state.backendDetail = d.aiConfigured
          ? `AI backend ready (${d.provider || "LLM"})`
          : d.freeKnowledgeEnabled
            ? "Connected (live knowledge & search active)"
            : "Connected (server AI key not set)";
      }
    } catch {
      state.backendHealth = "UNREACHABLE";
      state.backendDetail = "Couldn't reach backend (check URL/CORS).";
    }
    updateNetworkStatus();
  }

  async function handlePrompt(rawInput) {
    const text = String(rawInput || "").trim();
    if (!text) return;
    hideToast();
    state.isProcessingNow = true;
    stopWakeRecognitionInstance();
    setAssistantState("PROCESSING");

    // Ensure Home view is visible when answering
    if (state.currentView !== "home") navigateTo("home");
    appendBubble("USER", text, "SYSTEM");
    addHistory("USER", text, "SYSTEM");

    let reply = null;
    let actions = [];
    let citations = [];

    const searchMatch = text.match(/^(?:search|search the web for|search for|google|look up|web search)\s+(.+)$/i);
    if (searchMatch && !text.toLowerCase().startsWith("search notes")) {
      const query = searchMatch[1].trim();
      const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      if (!state.settings.onlineModeEnabled || !navigator.onLine) {
        reply = { text: "Search needs an internet connection.", source: "SYSTEM" };
      } else if (!state.settings.backendBaseUrl) {
        reply = { text: `Here's a quick Google search for “${query}”.`, source: "WEB_SEARCH" };
        citations = [{ title: `Search “${query}”`, url: googleUrl }];
      } else {
        const base = validateBackendUrl(state.settings.backendBaseUrl);
        if (!base) {
          reply = { text: "Backend URL must use https://.", source: "SYSTEM" };
        } else {
          try {
            const resp = await fetch(`${base}/api/search`, {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(state.backendToken ? { Authorization: `Bearer ${state.backendToken}` } : {}) },
              body: JSON.stringify({ query, maxResults: 5 })
            });
            if (!resp.ok) {
              reply = { text: `Search failed (HTTP ${resp.status}).`, source: "SYSTEM" };
              citations = [{ title: "Open Google", url: googleUrl }];
            } else {
              const d = await resp.json();
              reply = { text: d.summary || `Found ${(d.results || []).length} result(s).`, source: "WEB_SEARCH" };
              citations = d.results || [];
            }
          } catch {
            reply = { text: "Couldn't reach search backend.", source: "SYSTEM" };
            citations = [{ title: "Open Google", url: googleUrl }];
          }
        }
      }
    }

    if (!reply) {
      reply = await tryBuiltInCommand(text);
      if (reply && reply.citations) citations = reply.citations;
    }

    if (!reply) {
      if (!state.settings.onlineModeEnabled) {
        reply = { text: "Online mode is off. Built-in offline tools still work.", source: "SYSTEM" };
        actions = [{ label: "Settings", onClick: () => navigateTo("settings-backend", true) }];
      } else if (!navigator.onLine) {
        reply = { text: "You're offline. Try time, math, timers, notes, or reminders.", source: "SYSTEM" };
      } else if (!state.settings.backendBaseUrl) {
        reply = {
          text: "No AI backend is connected yet. Try weather, currency, Wikipedia, or timers — or connect your HTTPS server in Settings.",
          source: "SYSTEM"
        };
        citations = [{ title: "Search Google", url: `https://www.google.com/search?q=${encodeURIComponent(text)}` }];
        actions = [{ label: "Connect Backend", onClick: () => navigateTo("settings-backend", true) }];
      } else {
        const base = validateBackendUrl(state.settings.backendBaseUrl);
        if (!base) {
          reply = { text: "Backend URL must use https://.", source: "SYSTEM" };
        } else {
          try {
            const historyTurns = state.history
              .filter((m) => m.role === "USER" || m.source === "ONLINE_AI")
              .slice(-10)
              .map((m) => ({ role: m.role === "USER" ? "user" : "assistant", content: m.content }));
            const resp = await fetch(`${base}/api/chat`, {
              method: "POST",
              headers: { "Content-Type": "application/json", ...(state.backendToken ? { Authorization: `Bearer ${state.backendToken}` } : {}) },
              body: JSON.stringify({ message: text, language: state.settings.languageTag, history: historyTurns })
            });
            if (!resp.ok) {
              reply = {
                text: resp.status === 401 || resp.status === 403
                  ? "Unauthorized — check your session token in Settings."
                  : `Backend returned HTTP ${resp.status}.`,
                source: "SYSTEM"
              };
            } else {
              const d = await resp.json();
              const isOpenKnowledge = d.model === "open-knowledge";
              reply = {
                text: d.reply || "No response received.",
                source: isOpenKnowledge ? "LIVE_TOOL" : "ONLINE_AI"
              };
              citations = d.citations || [];
            }
          } catch {
            reply = { text: "Couldn't reach your AI backend right now.", source: "SYSTEM" };
          }
        }
      }
    }

    appendBubble("ASSISTANT", reply.text, reply.source, citations, actions);
    addHistory("ASSISTANT", reply.text, reply.source, citations);
    state.isProcessingNow = false;
    setAssistantState("IDLE");
    if (state.settings.autoSpeak) speak(reply.text);
    else if (state.wakeWordEnabled) scheduleWakeRestart(400);
  }

  // Notes & Reminders
  function addNote(title, content) {
    const now = Date.now();
    state.notes.push({ id: now + Math.floor(Math.random() * 1000), title: (title || content.split(/\s+/).slice(0, 4).join(" ")).trim(), content: content.trim(), updatedAtMs: now });
    saveJson(STORAGE_KEYS.notes, state.notes);
    renderNotes();
  }
  function addReminder(title, triggerAtMs) {
    state.reminders.push({ id: Date.now() + Math.floor(Math.random() * 1000), title: title.trim(), triggerAtMs, isCompleted: false, fired: false });
    saveJson(STORAGE_KEYS.reminders, state.reminders);
    renderReminders();
  }

  setInterval(() => {
    const now = Date.now();
    let changed = false;
    state.reminders.forEach((r) => {
      if (!r.isCompleted && !r.fired && r.triggerAtMs && now >= r.triggerAtMs) {
        r.fired = true; changed = true;
        playChime("alarm");
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("JARVIS Reminder", { body: r.title, icon: "./icons/icon-192.png" });
        }
        showToast(`⏰ ${r.title}`, 6000);
        if (state.settings.autoSpeak) speak(`Reminder: ${r.title}`);
      }
    });
    if (changed) { saveJson(STORAGE_KEYS.reminders, state.reminders); renderReminders(); }
  }, 4000);

  function activateSubtab(which) {
    const isNotes = which === "notes";
    el.subtabNotes.classList.toggle("active", isNotes);
    el.subtabReminders.classList.toggle("active", !isNotes);
    el.panelNotes.classList.toggle("hidden", !isNotes);
    el.panelReminders.classList.toggle("hidden", isNotes);
  }

  function updateDeviceInfo() {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    el.deviceInfoText.textContent = [
      `Platform: ${navigator.platform || "unknown"}`,
      `Installed App: ${standalone ? "Yes (PWA)" : "Browser tab"}`,
      `Connection: ${navigator.onLine ? "Online" : "Offline"}`,
      `Service Worker: ${"serviceWorker" in navigator ? "Ready" : "Unavailable"}`,
      `Hands-Free Voice: ${SpeechRec ? "Supported (while open)" : "Unavailable"}`,
      `Wake Lock: ${"wakeLock" in navigator ? "Supported" : "Unavailable"}`,
      `Voice Synthesis: ${"speechSynthesis" in window ? "Supported" : "Unavailable"}`,
      `Notifications: ${"Notification" in window ? Notification.permission : "Unsupported"}`,
      `Built-in Live APIs: Open-Meteo, Wikipedia, FX Rates`
    ].join("\n");
  }

  // Refined Liquid Glass Blue AI Orb (clean, glassy, subtle Arc Reactor heritage)
  const rCtx = el.reactorCanvas.getContext("2d");
  const wCtx = el.waveCanvas.getContext("2d");
  let outerRot = 0;
  let innerRot = 0;
  let tPhase = 0;

  function drawOrb() {
    const w = el.reactorCanvas.width, h = el.reactorCanvas.height;
    const cx = w / 2, cy = h / 2, maxR = w * 0.45;
    rCtx.clearRect(0, 0, w, h);

    const isOnline = navigator.onLine && state.settings.onlineModeEnabled;
    const cMain = state.assistantState === "ERROR" ? "#ff453a"
      : state.assistantState === "SPEAKING" ? "#64d2ff"
        : state.assistantState === "LISTENING" ? "#7ec8ff"
          : state.wakeWordEnabled ? "#30d158"
            : isOnline ? "#3b9eff" : "#ffd60a";

    const speed = state.assistantState === "PROCESSING" ? 0.036
      : state.assistantState === "LISTENING" ? 0.026
        : state.assistantState === "SPEAKING" ? 0.022
          : state.wakeWordEnabled ? 0.012 : 0.007;

    outerRot += speed;
    innerRot -= speed * 1.4;
    tPhase += state.assistantState === "LISTENING" || state.assistantState === "SPEAKING" ? 0.14 : 0.04;
    const pulse = 0.95 + Math.sin(tPhase) * (state.assistantState === "IDLE" ? 0.03 : 0.08);

    // Outer ambient liquid glow
    const halo = rCtx.createRadialGradient(cx, cy, maxR * 0.25, cx, cy, maxR * 1.08);
    halo.addColorStop(0, `${cMain}50`);
    halo.addColorStop(0.65, `${cMain}16`);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    rCtx.fillStyle = halo;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 1.08, 0, Math.PI * 2);
    rCtx.fill();

    // Frosted glass sphere base
    const sphere = rCtx.createRadialGradient(cx - maxR * 0.22, cy - maxR * 0.24, maxR * 0.06, cx, cy, maxR * 0.86);
    sphere.addColorStop(0, "rgba(255,255,255,0.28)");
    sphere.addColorStop(0.35, `${cMain}55`);
    sphere.addColorStop(0.82, "rgba(10,36,74,0.86)");
    sphere.addColorStop(1, "rgba(6,18,38,0.92)");
    rCtx.fillStyle = sphere;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 0.82, 0, Math.PI * 2);
    rCtx.fill();

    // Glass rim highlight
    rCtx.strokeStyle = "rgba(255,255,255,0.34)";
    rCtx.lineWidth = 1.6;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 0.82, 0, Math.PI * 2);
    rCtx.stroke();

    // Subtle rotating luminous arc segments (refined Arc Reactor nod)
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(outerRot);
    rCtx.strokeStyle = cMain;
    rCtx.lineWidth = 3.2;
    rCtx.lineCap = "round";
    [[0.2, 1.3], [2.4, 1.0], [4.3, 1.25]].forEach(([s, len]) => {
      rCtx.beginPath();
      rCtx.arc(0, 0, maxR * 0.64, s, s + len);
      rCtx.stroke();
    });
    rCtx.restore();

    // Counter-rotating fine glass ring
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(innerRot);
    rCtx.strokeStyle = "rgba(225,246,255,0.68)";
    rCtx.lineWidth = 2;
    rCtx.lineCap = "round";
    [[0, 0.7], [2.1, 0.7], [4.2, 0.7]].forEach(([s, len]) => {
      rCtx.beginPath();
      rCtx.arc(0, 0, maxR * 0.44, s, s + len);
      rCtx.stroke();
    });
    rCtx.restore();

    // Inner pulsing liquid core
    const core = rCtx.createRadialGradient(cx, cy, 2, cx, cy, maxR * 0.34 * pulse);
    core.addColorStop(0, "rgba(255,255,255,0.96)");
    core.addColorStop(0.55, `${cMain}B0`);
    core.addColorStop(1, "rgba(0,0,0,0)");
    rCtx.fillStyle = core;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 0.34 * pulse, 0, Math.PI * 2);
    rCtx.fill();

    // Specular curved reflection on upper-left glass dome
    rCtx.save();
    rCtx.strokeStyle = "rgba(255,255,255,0.38)";
    rCtx.lineWidth = 3.5;
    rCtx.lineCap = "round";
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 0.73, Math.PI * 1.12, Math.PI * 1.48);
    rCtx.stroke();
    rCtx.restore();

    // Audio waveform when active
    if (!el.waveCanvas.classList.contains("hidden")) {
      const ww = el.waveCanvas.width, wh = el.waveCanvas.height;
      wCtx.clearRect(0, 0, ww, wh);
      const bars = 26, spacing = ww / bars, bw = spacing * 0.45;
      for (let i = 0; i < bars; i++) {
        const env = Math.sin((Math.PI * i) / (bars - 1));
        const bh = Math.max(3, wh * (0.2 + Math.abs(Math.sin(tPhase * 1.9 + i * 0.45)) * 0.76 * env));
        wCtx.fillStyle = `${cMain}CC`;
        wCtx.beginPath();
        wCtx.roundRect(i * spacing + (spacing - bw) / 2, (wh - bh) / 2, bw, bh, bw / 2);
        wCtx.fill();
      }
    }

    requestAnimationFrame(drawOrb);
  }

  // Install flow
  function isIos() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }
  function triggerInstall() {
    closeMenu();
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      state.deferredInstallPrompt.userChoice.then((c) => {
        if (c.outcome === "accepted") showToast("JARVIS installed on your mobile!");
        state.deferredInstallPrompt = null;
      });
    } else if (isIos()) {
      el.installModalBody.textContent = "In Safari: tap Share (↑) at the bottom, then choose “Add to Home Screen”.";
      el.installModal.classList.remove("hidden");
    } else {
      el.installModalBody.textContent = "In Android Chrome: tap the 3-dot menu (⋮) and choose “Install app” or “Add to Home screen”.";
      el.installModal.classList.remove("hidden");
    }
  }

  function bindEvents() {
    // Top bar Back arrow & 3-dot menu
    el.btnBack.addEventListener("click", goBack);
    el.btnMenu.addEventListener("click", () => (state.menuOpen ? closeMenu() : openMenu()));
    el.menuBackdrop.addEventListener("click", closeMenu);

    el.popoverMenu.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-menu]");
      if (!btn) return;
      const action = btn.dataset.menu;
      if (action === "wake") { closeMenu(); setWakeWordMode(!state.wakeWordEnabled); }
      else if (action === "settings") navigateTo("settings");
      else if (action === "history") navigateTo("history");
      else if (action === "workspace") navigateTo("workspace");
      else if (action === "install") triggerInstall();
      else if (action === "clearChat") { closeMenu(); seedWelcomeBubble(); showToast("Chat view cleared"); }
    });

    // Bottom Dock
    document.querySelectorAll(".dock-btn").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.tab));
    });

    // Settings grouped rows -> push sub-page with left/right slide
    document.querySelectorAll("[data-subpage]").forEach((row) => {
      row.addEventListener("click", () => navigateTo(row.dataset.subpage, true));
    });

    // Home Controls
    el.btnWakeToggle.addEventListener("click", () => setWakeWordMode(!state.wakeWordEnabled));
    el.wakeModeSettingsToggle.addEventListener("change", () => setWakeWordMode(el.wakeModeSettingsToggle.checked));
    el.wakeLockToggle.addEventListener("change", () => {
      state.settings.wakeLockEnabled = el.wakeLockToggle.checked;
      saveJson(STORAGE_KEYS.settings, state.settings);
      updateWakeLock(state.wakeWordEnabled);
    });
    el.btnCancelTimer.addEventListener("click", () => cancelCountdownTimer(false));
    el.btnDismissToast.addEventListener("click", hideToast);
    el.reactorButton.addEventListener("click", startOrStopVoice);

    document.querySelectorAll(".q-chip").forEach((chip) => {
      chip.addEventListener("click", () => handlePrompt(chip.dataset.cmd));
    });

    el.commandInput.addEventListener("input", () => {
      const hasText = el.commandInput.value.trim().length > 0;
      el.btnSendOrMic.classList.toggle("send-mode", hasText);
      el.actionFabIcon.innerHTML = hasText
        ? '<path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>'
        : '<path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/>';
    });

    el.commandForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = el.commandInput.value.trim();
      if (val) {
        el.commandInput.value = "";
        el.commandInput.dispatchEvent(new Event("input"));
        handlePrompt(val);
      } else {
        startOrStopVoice();
      }
    });

    el.cameraInput.addEventListener("change", () => {
      if (el.cameraInput.files && el.cameraInput.files.length > 0) showToast(`Captured: ${el.cameraInput.files[0].name}`);
    });

    // History
    el.historySearch.addEventListener("input", renderHistory);
    el.historyList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-msg]");
      if (!btn) return;
      state.history = state.history.filter((m) => m.id !== Number(btn.dataset.delMsg));
      saveJson(STORAGE_KEYS.history, state.history);
      renderHistory();
    });
    el.btnClearHistoryTop.addEventListener("click", () => {
      if (confirm("Clear all saved conversation history?")) {
        state.history = []; saveJson(STORAGE_KEYS.history, state.history); renderHistory();
        showToast("History cleared");
      }
    });

    // Workspace
    el.subtabNotes.addEventListener("click", () => activateSubtab("notes"));
    el.subtabReminders.addEventListener("click", () => activateSubtab("reminders"));
    el.noteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const c = el.noteContentInput.value.trim();
      if (!c) return;
      addNote(el.noteTitleInput.value.trim(), c);
      el.noteTitleInput.value = ""; el.noteContentInput.value = "";
      showToast("Note saved offline");
    });
    el.notesList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-note]");
      if (!btn) return;
      state.notes = state.notes.filter((n) => n.id !== Number(btn.dataset.delNote));
      saveJson(STORAGE_KEYS.notes, state.notes);
      renderNotes();
    });
    document.querySelectorAll(".p-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".p-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        state.selectedReminderMins = Number(chip.dataset.mins);
      });
    });
    el.reminderForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = el.reminderTitleInput.value.trim();
      if (!title) return;
      addReminder(title, state.selectedReminderMins > 0 ? Date.now() + state.selectedReminderMins * 60000 : null);
      el.reminderTitleInput.value = "";
      showToast("Reminder added");
    });
    el.remindersList.addEventListener("change", (e) => {
      const box = e.target.closest("[data-toggle-rem]");
      if (!box) return;
      const r = state.reminders.find((x) => x.id === Number(box.dataset.toggleRem));
      if (r) { r.isCompleted = box.checked; saveJson(STORAGE_KEYS.reminders, state.reminders); renderReminders(); }
    });
    el.remindersList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-rem]");
      if (!btn) return;
      state.reminders = state.reminders.filter((x) => x.id !== Number(btn.dataset.delRem));
      saveJson(STORAGE_KEYS.reminders, state.reminders);
      renderReminders();
    });

    // Settings Controls
    el.langSelect.value = state.settings.languageTag;
    el.rateSlider.value = String(state.settings.speechRate);
    el.rateValue.textContent = `${state.settings.speechRate.toFixed(2)}×`;
    el.pitchSlider.value = String(state.settings.speechPitch);
    el.pitchValue.textContent = `${state.settings.speechPitch.toFixed(2)}×`;
    el.autoSpeakToggle.checked = state.settings.autoSpeak;
    el.onlineModeToggle.checked = state.settings.onlineModeEnabled;
    el.saveHistoryToggle.checked = state.settings.saveHistory;
    el.wakeLockToggle.checked = state.settings.wakeLockEnabled;
    el.backendUrlInput.value = state.settings.backendBaseUrl;

    el.langSelect.addEventListener("change", () => {
      state.settings.languageTag = el.langSelect.value;
      state.settings.voiceName = "";
      saveJson(STORAGE_KEYS.settings, state.settings);
      populateVoices(); updateSettingsSummaries();
      if (state.wakeWordEnabled) { stopWakeRecognitionInstance(); scheduleWakeRestart(300); }
    });
    el.voiceSelect.addEventListener("change", () => { state.settings.voiceName = el.voiceSelect.value; saveJson(STORAGE_KEYS.settings, state.settings); });
    el.rateSlider.addEventListener("input", () => {
      state.settings.speechRate = Number(el.rateSlider.value);
      el.rateValue.textContent = `${state.settings.speechRate.toFixed(2)}×`;
      saveJson(STORAGE_KEYS.settings, state.settings);
    });
    el.pitchSlider.addEventListener("input", () => {
      state.settings.speechPitch = Number(el.pitchSlider.value);
      el.pitchValue.textContent = `${state.settings.speechPitch.toFixed(2)}×`;
      saveJson(STORAGE_KEYS.settings, state.settings);
    });
    el.autoSpeakToggle.addEventListener("change", () => {
      state.settings.autoSpeak = el.autoSpeakToggle.checked;
      saveJson(STORAGE_KEYS.settings, state.settings);
      updateSettingsSummaries();
    });
    el.btnTestVoice.addEventListener("click", () => {
      const sample = state.settings.languageTag.startsWith("ur") ? "السلام علیکم۔ جاروس تیار ہے۔"
        : state.settings.languageTag.startsWith("ar") ? "مرحباً. أنظمة جارفيس جاهزة."
          : "Hello! JARVIS voice is ready.";
      speak(sample);
    });
    el.onlineModeToggle.addEventListener("change", () => {
      state.settings.onlineModeEnabled = el.onlineModeToggle.checked;
      saveJson(STORAGE_KEYS.settings, state.settings);
      checkBackendHealth();
    });
    el.btnSaveBackend.addEventListener("click", () => {
      state.settings.backendBaseUrl = el.backendUrlInput.value.trim().replace(/\/+$/, "");
      saveJson(STORAGE_KEYS.settings, state.settings);
      const tok = el.backendTokenInput.value.trim();
      if (tok) { state.backendToken = tok; try { localStorage.setItem(STORAGE_KEYS.token, tok); } catch {} el.backendTokenInput.value = ""; }
      checkBackendHealth();
    });
    el.btnClearToken.addEventListener("click", () => {
      state.backendToken = ""; try { localStorage.removeItem(STORAGE_KEYS.token); } catch {}
      showToast("Token cleared"); checkBackendHealth();
    });
    el.btnRequestNotif.addEventListener("click", async () => {
      if (!("Notification" in window)) { showToast("Notifications not supported."); return; }
      const perm = await Notification.requestPermission();
      el.btnRequestNotif.textContent = perm === "granted" ? "Allowed" : "Enable";
      showToast(`Notifications: ${perm}`); updateDeviceInfo();
    });
    el.btnInstallSettings.addEventListener("click", triggerInstall);
    el.saveHistoryToggle.addEventListener("change", () => {
      state.settings.saveHistory = el.saveHistoryToggle.checked;
      saveJson(STORAGE_KEYS.settings, state.settings);
      updateSettingsSummaries(); renderHistory();
    });
    el.btnWipeHistory.addEventListener("click", () => {
      if (confirm("Wipe all saved conversation history?")) {
        state.history = []; saveJson(STORAGE_KEYS.history, state.history); renderHistory(); showToast("History wiped");
      }
    });
    el.btnWipeWorkspace.addEventListener("click", () => {
      if (confirm("Wipe all saved notes and reminders?")) {
        state.notes = []; state.reminders = [];
        saveJson(STORAGE_KEYS.notes, state.notes); saveJson(STORAGE_KEYS.reminders, state.reminders);
        renderNotes(); renderReminders(); showToast("Notes & reminders wiped");
      }
    });
    el.btnCloseInstallModal.addEventListener("click", () => el.installModal.classList.add("hidden"));

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && state.wakeWordEnabled) {
        updateWakeLock(true); scheduleWakeRestart(300);
      }
    });
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.deferredInstallPrompt = e; });
    window.addEventListener("appinstalled", () => showToast("JARVIS installed on Home Screen!"));
    window.addEventListener("online", checkBackendHealth);
    window.addEventListener("offline", updateNetworkStatus);
  }

  // Init
  bindEvents();
  seedWelcomeBubble();
  populateVoices();
  if ("speechSynthesis" in window) window.speechSynthesis.onvoiceschanged = populateVoices;
  if ("Notification" in window && Notification.permission === "granted") el.btnRequestNotif.textContent = "Allowed";
  renderHistory();
  renderNotes();
  renderReminders();
  updateDeviceInfo();
  updateSettingsSummaries();
  checkBackendHealth();
  requestAnimationFrame(drawOrb);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
