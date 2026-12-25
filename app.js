(() => {
  "use strict";

  const STORAGE_KEYS = {
    settings: "jarvis_settings_v1",
    history: "jarvis_history_v1",
    notes: "jarvis_notes_v1",
    reminders: "jarvis_reminders_v1",
    token: "jarvis_backend_token_v1"
  };

  const DEFAULT_SETTINGS = {
    languageTag: "en-US",
    voiceName: "",
    speechRate: 1.0,
    speechPitch: 0.95,
    autoSpeak: true,
    saveHistory: true,
    onlineModeEnabled: true,
    backendBaseUrl: ""
  };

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
    x: { label: "X", url: "https://x.com" },
    twitter: { label: "X", url: "https://x.com" },
    calculator: { label: "Calculator", action: "calc" },
    camera: { label: "Camera", action: "camera" },
    notes: { label: "Notes", action: "notes" },
    reminders: { label: "Reminders", action: "reminders" },
    settings: { label: "Settings", action: "settings" },
    history: { label: "History", action: "history" }
  };

  // Safe localStorage helpers
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage quota exceeded or private browsing
    }
  }

  // App state
  const state = {
    settings: { ...DEFAULT_SETTINGS, ...loadJson(STORAGE_KEYS.settings, {}) },
    backendToken: (() => { try { return localStorage.getItem(STORAGE_KEYS.token) || ""; } catch { return ""; } })(),
    history: loadJson(STORAGE_KEYS.history, []),
    notes: loadJson(STORAGE_KEYS.notes, []),
    reminders: loadJson(STORAGE_KEYS.reminders, []),
    assistantState: "IDLE", // IDLE | LISTENING | PROCESSING | SPEAKING | ERROR
    backendHealth: "NOT_CONFIGURED", // NOT_CONFIGURED | CHECKING | REACHABLE | UNREACHABLE | INVALID_URL
    backendDetail: "No secure AI backend configured",
    isOnline: navigator.onLine,
    selectedReminderMins: 15,
    deferredInstallPrompt: null,
    recognition: null,
    lastReplyText: ""
  };

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const el = {
    hudSubLabel: $("hudSubLabel"),
    micBadge: $("micBadge"),
    networkBadge: $("networkBadge"),
    networkBadgeText: $("networkBadgeText"),
    installBanner: $("installBanner"),
    installHint: $("installHint"),
    btnInstallApp: $("btnInstallApp"),
    btnInstallSettings: $("btnInstallSettings"),
    reactorButton: $("reactorButton"),
    reactorCanvas: $("reactorCanvas"),
    reactorStateText: $("reactorStateText"),
    waveCanvas: $("waveCanvas"),
    partialTranscript: $("partialTranscript"),
    statusBanner: $("statusBanner"),
    statusBannerText: $("statusBannerText"),
    btnDismissStatus: $("btnDismissStatus"),
    replySourceBadge: $("replySourceBadge"),
    replySourceText: $("replySourceText"),
    replyText: $("replyText"),
    btnReplaySpeech: $("btnReplaySpeech"),
    btnStopSpeech: $("btnStopSpeech"),
    citationsContainer: $("citationsContainer"),
    browserSearchLink: $("browserSearchLink"),
    cameraInput: $("cameraInput"),
    commandForm: $("commandForm"),
    commandInput: $("commandInput"),
    btnSendOrMic: $("btnSendOrMic"),
    actionFabIcon: $("actionFabIcon"),
    historyCount: $("historyCount"),
    historySearch: $("historySearch"),
    historyList: $("historyList"),
    privacyNotice: $("privacyNotice"),
    btnClearHistoryTop: $("btnClearHistoryTop"),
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
    langSelect: $("langSelect"),
    voiceSelect: $("voiceSelect"),
    rateSlider: $("rateSlider"),
    rateValue: $("rateValue"),
    pitchSlider: $("pitchSlider"),
    pitchValue: $("pitchValue"),
    autoSpeakToggle: $("autoSpeakToggle"),
    btnTestVoice: $("btnTestVoice"),
    onlineModeToggle: $("onlineModeToggle"),
    backendUrlInput: $("backendUrlInput"),
    backendTokenInput: $("backendTokenInput"),
    backendStatusPill: $("backendStatusPill"),
    backendStatusText: $("backendStatusText"),
    backendStatusDetail: $("backendStatusDetail"),
    btnSaveBackend: $("btnSaveBackend"),
    btnClearToken: $("btnClearToken"),
    btnRequestNotif: $("btnRequestNotif"),
    saveHistoryToggle: $("saveHistoryToggle"),
    btnWipeHistory: $("btnWipeHistory"),
    btnWipeWorkspace: $("btnWipeWorkspace"),
    deviceInfoText: $("deviceInfoText"),
    installModal: $("installModal"),
    installModalBody: $("installModalBody"),
    btnCloseInstallModal: $("btnCloseInstallModal")
  };

  // Escape HTML safely for user-entered strings
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
  }

  function showStatus(msg, isError = false) {
    el.statusBannerText.textContent = msg;
    el.statusBanner.style.borderColor = isError ? "rgba(255,82,82,0.6)" : "rgba(0,216,255,0.4)";
    el.statusBanner.classList.remove("hidden");
  }

  function hideStatus() {
    el.statusBanner.classList.add("hidden");
    if (state.assistantState === "ERROR") setAssistantState("IDLE");
  }

  function setAssistantState(next) {
    state.assistantState = next;
    el.micBadge.classList.toggle("hidden", next !== "LISTENING");
    const labelMap = {
      IDLE: state.isOnline && state.settings.onlineModeEnabled ? "TAP TO SPEAK" : "OFFLINE READY",
      LISTENING: "LISTENING",
      PROCESSING: "PROCESSING",
      SPEAKING: "SPEAKING",
      ERROR: "CHECK INPUT"
    };
    el.reactorStateText.textContent = labelMap[next] || "TAP TO SPEAK";
    el.btnStopSpeech.classList.toggle("hidden", next !== "SPEAKING");
  }

  function updateNetworkBadge() {
    state.isOnline = navigator.onLine;
    let label = "OFFLINE";
    let cls = "status-offline";
    let sub = "LOCAL OFFLINE MODE";

    if (!state.settings.onlineModeEnabled) {
      label = "OFFLINE MODE";
      cls = "status-offline";
      sub = "MANUAL OFFLINE LOCK";
    } else if (!state.isOnline) {
      label = "OFFLINE";
      cls = "status-offline";
      sub = "NO INTERNET DETECTED";
    } else if (state.backendHealth === "REACHABLE") {
      label = "ONLINE · AI READY";
      cls = "status-online";
      sub = "SECURE BACKEND ACTIVE";
    } else if (state.backendHealth === "INVALID_URL" || state.backendHealth === "UNREACHABLE") {
      label = "ONLINE · BACKEND ERR";
      cls = "status-error";
      sub = "CHECK BACKEND SETTINGS";
    } else {
      label = "ONLINE · LOCAL TOOLS";
      cls = "status-cyan";
      sub = "INTERNET CONNECTED";
    }

    el.networkBadge.className = `status-pill ${cls}`;
    el.networkBadgeText.textContent = label;
    el.hudSubLabel.textContent = sub;
    if (state.assistantState === "IDLE") {
      el.reactorStateText.textContent = state.isOnline && state.settings.onlineModeEnabled ? "TAP TO SPEAK" : "OFFLINE READY";
    }

    // Backend pill in Settings
    const pillMap = {
      REACHABLE: ["BACKEND READY", "status-online"],
      INVALID_URL: ["HTTPS REQUIRED", "status-error"],
      UNREACHABLE: ["UNREACHABLE", "status-error"],
      CHECKING: ["CHECKING...", "status-cyan"],
      NOT_CONFIGURED: ["NOT SET", "status-offline"]
    };
    const [bLabel, bCls] = pillMap[state.backendHealth] || pillMap.NOT_CONFIGURED;
    el.backendStatusPill.className = `status-pill ${bCls}`;
    el.backendStatusText.textContent = bLabel;
    el.backendStatusDetail.textContent = state.backendDetail;
  }

  function setReplyUI(text, source, citations = [], browserSearchUrl = "") {
    state.lastReplyText = text;
    el.replyText.textContent = text;
    const badgeMap = {
      OFFLINE_TOOL: ["OFFLINE TOOL", "status-offline"],
      ONLINE_AI: ["ONLINE AI", "status-online"],
      WEB_SEARCH: ["WEB SEARCH", "status-cyan"],
      SYSTEM: ["SYSTEM", "status-error"]
    };
    const [label, cls] = badgeMap[source] || badgeMap.SYSTEM;
    el.replySourceBadge.className = `status-pill ${cls}`;
    el.replySourceText.textContent = label;

    el.citationsContainer.innerHTML = "";
    citations.forEach((c) => {
      if (!c.url || !/^https?:\/\//i.test(c.url)) return;
      const a = document.createElement("a");
      a.className = "citation-item";
      a.href = c.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.innerHTML = `<strong>${escapeHtml(c.title || c.url)}</strong>${c.snippet ? `<span>${escapeHtml(c.snippet)}</span>` : ""}`;
      el.citationsContainer.appendChild(a);
    });

    if (browserSearchUrl) {
      el.browserSearchLink.href = browserSearchUrl;
      el.browserSearchLink.classList.remove("hidden");
    } else {
      el.browserSearchLink.classList.add("hidden");
    }
  }

  function addHistory(role, content, source, citations = []) {
    if (!state.settings.saveHistory) return;
    state.history.push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      role,
      content,
      source,
      citations,
      timestampMs: Date.now()
    });
    if (state.history.length > 200) state.history = state.history.slice(-200);
    saveJson(STORAGE_KEYS.history, state.history);
    renderHistory();
  }

  function formatTime(ms) {
    return new Date(ms).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  // Navigation
  function switchTab(tabName) {
    document.querySelectorAll(".tab-view").forEach((s) => s.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    const target = $(`tab-${tabName}`);
    if (target) target.classList.add("active");
    const btn = document.querySelector(`.nav-btn[data-tab="${tabName}"]`);
    if (btn) btn.classList.add("active");
    el.commandForm.classList.toggle("hidden", tabName !== "home");
    if (tabName === "history") renderHistory();
    if (tabName === "workspace") { renderNotes(); renderReminders(); }
    if (tabName === "settings") updateDeviceInfo();
  }

  // Renderers
  function renderHistory() {
    el.privacyNotice.classList.toggle("hidden", state.settings.saveHistory);
    el.historyCount.textContent = `${state.history.length} locally stored message(s)`;
    const q = el.historySearch.value.trim().toLowerCase();
    const list = state.history.slice().reverse().filter((m) => !q || m.content.toLowerCase().includes(q));
    if (!list.length) {
      el.historyList.innerHTML = `<div class="glass-card muted-copy">${state.history.length ? "No matching messages." : "No conversation history saved yet."}</div>`;
      return;
    }
    el.historyList.innerHTML = list.map((m) => {
      const isUser = m.role === "USER";
      const srcClass = m.source === "ONLINE_AI" ? "status-online" : m.source === "WEB_SEARCH" ? "status-cyan" : m.source === "OFFLINE_TOOL" ? "status-offline" : "status-error";
      return `
        <div class="glass-card">
          <div class="item-head">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="item-title" style="color:${isUser ? "var(--text)" : "var(--cyan)"}">${isUser ? "YOU" : "JARVIS"}</span>
              ${!isUser ? `<span class="status-pill ${srcClass}"><span class="dot"></span>${escapeHtml(m.source.replace("_", " "))}</span>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:4px">
              <span class="item-time">${escapeHtml(formatTime(m.timestampMs))}</span>
              <button class="icon-btn" data-del-msg="${m.id}" aria-label="Delete message">🗑</button>
            </div>
          </div>
          <p class="reply-text" style="font-size:0.88rem">${escapeHtml(m.content)}</p>
        </div>
      `;
    }).join("");
  }

  function renderNotes() {
    el.notesCount.textContent = String(state.notes.length);
    if (!state.notes.length) {
      el.notesList.innerHTML = `<div class="glass-card muted-copy">No notes yet. Add one above or say “Note: buy batteries”.</div>`;
      return;
    }
    el.notesList.innerHTML = state.notes.slice().reverse().map((n) => `
      <div class="glass-card">
        <div class="item-head">
          <span class="item-title">${escapeHtml(n.title)}</span>
          <button class="icon-btn" data-del-note="${n.id}" aria-label="Delete note">🗑</button>
        </div>
        <p class="reply-text" style="font-size:0.88rem">${escapeHtml(n.content)}</p>
        <span class="item-time">${escapeHtml(formatTime(n.updatedAtMs))}</span>
      </div>
    `).join("");
  }

  function renderReminders() {
    const pending = state.reminders.filter((r) => !r.isCompleted).length;
    el.remindersCount.textContent = String(pending);
    if (!state.reminders.length) {
      el.remindersList.innerHTML = `<div class="glass-card muted-copy">No reminders yet. Add one above or say “Remind me in 15 minutes to drink water”.</div>`;
      return;
    }
    const sorted = state.reminders.slice().sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted) || (a.triggerAtMs || 9e15) - (b.triggerAtMs || 9e15));
    el.remindersList.innerHTML = sorted.map((r) => {
      const meta = r.triggerAtMs ? (r.fired ? `Due ${formatTime(r.triggerAtMs)} · Alerted` : `Alarm: ${formatTime(r.triggerAtMs)}`) : "No scheduled time";
      return `
        <div class="glass-card">
          <div class="reminder-row ${r.isCompleted ? "done" : ""}">
            <input type="checkbox" data-toggle-rem="${r.id}" ${r.isCompleted ? "checked" : ""} aria-label="Toggle reminder" />
            <div class="item-text">
              ${escapeHtml(r.title)}
              <span class="item-meta">${escapeHtml(meta)}</span>
            </div>
            <button class="icon-btn" data-del-rem="${r.id}" aria-label="Delete reminder">🗑</button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Voice Output (Text-to-Speech)
  function populateVoices() {
    if (!("speechSynthesis" in window)) return;
    const voices = window.speechSynthesis.getVoices() || [];
    const prefix = state.settings.languageTag.split("-")[0].toLowerCase();
    const filtered = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    const list = filtered.length ? filtered : voices.slice(0, 20);
    el.voiceSelect.innerHTML = `<option value="">System Default Voice</option>` +
      list.map((v) => `<option value="${escapeHtml(v.name)}">${escapeHtml(v.name)} (${escapeHtml(v.lang)})${v.localService ? " · Local" : ""}</option>`).join("");
    el.voiceSelect.value = state.settings.voiceName;
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (state.assistantState === "SPEAKING") setAssistantState("IDLE");
  }

  function speak(text) {
    if (!("speechSynthesis" in window) || !text) return;
    const cleaned = text.replace(/https?:\/\/\S+/g, "").replace(/[•▪︎]/g, "").trim();
    if (!cleaned) return;
    stopSpeaking();
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = state.settings.languageTag;
    utter.rate = state.settings.speechRate;
    utter.pitch = state.settings.speechPitch;
    if (state.settings.voiceName) {
      const found = window.speechSynthesis.getVoices().find((v) => v.name === state.settings.voiceName);
      if (found) utter.voice = found;
    }
    utter.onstart = () => setAssistantState("SPEAKING");
    utter.onend = () => { if (state.assistantState === "SPEAKING") setAssistantState("IDLE"); };
    utter.onerror = () => { if (state.assistantState === "SPEAKING") setAssistantState("IDLE"); };
    window.speechSynthesis.speak(utter);
  }

  // Voice Input (Web Speech API)
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  function startOrStopVoice() {
    if (state.assistantState === "SPEAKING") {
      stopSpeaking();
      return;
    }
    if (state.assistantState === "LISTENING" && state.recognition) {
      state.recognition.stop();
      return;
    }
    if (!SpeechRec) {
      showStatus("Voice recognition is not supported by this browser. Use Chrome on Android or type a command below.", true);
      setAssistantState("ERROR");
      return;
    }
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
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += transcript;
        else interim += transcript;
      }
      el.partialTranscript.textContent = `“${(finalTranscript + interim).trim()}”`;
    };
    rec.onerror = (event) => {
      el.partialTranscript.classList.add("hidden");
      const msgMap = {
        "not-allowed": "Microphone permission denied. Allow mic access in browser settings.",
        "no-speech": "No speech detected. Try again closer to your phone mic.",
        network: "Browser voice recognition needs internet on this device. You can type all offline commands anytime.",
        aborted: "Listening canceled."
      };
      showStatus(msgMap[event.error] || `Speech error: ${event.error}`, event.error !== "aborted");
      setAssistantState(event.error === "aborted" ? "IDLE" : "ERROR");
    };
    rec.onend = () => {
      el.partialTranscript.classList.add("hidden");
      const spoken = finalTranscript.trim();
      state.recognition = null;
      if (spoken) {
        handlePrompt(spoken);
      } else if (state.assistantState === "LISTENING") {
        setAssistantState("IDLE");
      }
    };

    try {
      rec.start();
    } catch (err) {
      showStatus("Could not start microphone listener.", true);
      setAssistantState("ERROR");
    }
  }

  // Unit converter (real offline bonus)
  function tryUnitConvert(text) {
    const m = text.match(/^(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km|kilometers?|mi|miles?|kg|kilograms?|lb|lbs|pounds?|c|celsius|f|fahrenheit)\s+(?:to|in|into)\s+(km|kilometers?|mi|miles?|kg|kilograms?|lb|lbs|pounds?|c|celsius|f|fahrenheit)\??$/i);
    if (!m) return null;
    const val = parseFloat(m[1]);
    const from = m[2].toLowerCase();
    const to = m[3].toLowerCase();
    const norm = (u) => {
      if (u.startsWith("km") || u.startsWith("kilo")) return u.startsWith("kilog") ? "kg" : "km";
      if (u.startsWith("mi")) return "mi";
      if (u.startsWith("kg")) return "kg";
      if (u.startsWith("lb") || u.startsWith("pound")) return "lb";
      if (u.startsWith("c")) return "c";
      return "f";
    };
    const f = norm(from), t = norm(to);
    let out = null;
    if (f === "km" && t === "mi") out = val * 0.621371;
    else if (f === "mi" && t === "km") out = val * 1.60934;
    else if (f === "kg" && t === "lb") out = val * 2.20462;
    else if (f === "lb" && t === "kg") out = val * 0.453592;
    else if (f === "c" && t === "f") out = val * 9 / 5 + 32;
    else if (f === "f" && t === "c") out = (val - 32) * 5 / 9;
    if (out === null) return null;
    return `${val} ${f.toUpperCase()} = ${Number(out.toFixed(4))} ${t.toUpperCase()}.`;
  }

  // Offline Command Engine
  async function tryOfflineCommand(raw) {
    const text = raw.trim();
    const lower = text.toLowerCase();

    // Time & date
    if (/\b(what time|current time|time is it|tell me the time|what's the time|time\?|waqt|time kya)\b/i.test(lower) || lower === "time") {
      const now = new Date();
      return {
        text: `It is ${now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} on ${now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`,
        source: "OFFLINE_TOOL"
      };
    }
    if (/\b(what date|what's the date|today's date|what day is it|current date|tareekh)\b/i.test(lower) || lower === "date") {
      const now = new Date();
      return {
        text: `Today is ${now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`,
        source: "OFFLINE_TOOL"
      };
    }

    // Battery status (Android Chrome supports navigator.getBattery)
    if (/\b(battery|charge|charging)\b/i.test(lower)) {
      if (navigator.getBattery) {
        try {
          const bat = await navigator.getBattery();
          const pct = Math.round(bat.level * 100);
          return {
            text: `Battery level is ${pct}% (${bat.charging ? "charging" : "on battery"}).`,
            source: "OFFLINE_TOOL"
          };
        } catch {
          // fall through
        }
      }
      return { text: "Battery status API is not exposed by this browser.", source: "OFFLINE_TOOL" };
    }

    // Open apps / web shortcuts / camera
    const openMatch = lower.match(/^(?:open|launch|start|kholo)\s+(.+)$/i);
    if (openMatch) {
      const target = openMatch[1].trim().replace(/[.!]+$/, "");
      const foundKey = Object.keys(WEB_APPS).find((k) => target === k || target.includes(k));
      if (foundKey) {
        const entry = WEB_APPS[foundKey];
        if (entry.action === "camera") {
          el.cameraInput.click();
          return { text: "Opening your device camera.", source: "OFFLINE_TOOL" };
        }
        if (entry.action === "notes") {
          switchTab("workspace");
          activateSubtab("notes");
          return { text: "Opened your offline Notes workspace.", source: "OFFLINE_TOOL" };
        }
        if (entry.action === "reminders") {
          switchTab("workspace");
          activateSubtab("reminders");
          return { text: "Opened your offline Reminders workspace.", source: "OFFLINE_TOOL" };
        }
        if (entry.action === "settings") {
          switchTab("settings");
          return { text: "Opened System Settings.", source: "OFFLINE_TOOL" };
        }
        if (entry.action === "history") {
          switchTab("history");
          return { text: "Opened Conversation Log.", source: "OFFLINE_TOOL" };
        }
        if (entry.action === "calc") {
          return { text: "Calculator is ready! Type any expression like “Calculate (25 * 4) + 18” or “sqrt 144”.", source: "OFFLINE_TOOL" };
        }
        window.open(entry.url, "_blank", "noopener,noreferrer");
        return { text: `Opening ${entry.label} in a new tab.`, source: "OFFLINE_TOOL" };
      }
      return {
        text: `I can open YouTube, Google, Maps, Gmail, WhatsApp, Calendar, GitHub, Camera, Notes, Reminders, Settings, or History directly from the web app. (For arbitrary Android apps, use the native APK.)`,
        source: "OFFLINE_TOOL"
      };
    }

    // Notes
    const noteMatch = text.match(/^(?:note|take a note|save note|create note|add note)\s*[:\-]?\s+(.+)$/i);
    if (noteMatch) {
      const body = noteMatch[1].trim();
      addNote(body.split(/\s+/).slice(0, 5).join(" "), body);
      return { text: `Note saved locally: “${body}”.`, source: "OFFLINE_TOOL" };
    }
    if (/^(?:show|list|read|my|view)\s+(?:all\s+)?notes\??$/i.test(lower)) {
      if (!state.notes.length) {
        return { text: "You don't have any saved notes yet. Say “Note: check sensors” to create one.", source: "OFFLINE_TOOL" };
      }
      const list = state.notes.slice(-5).reverse().map((n, i) => `${i + 1}. ${n.content}`).join("\n");
      return { text: `Your latest notes:\n${list}`, source: "OFFLINE_TOOL" };
    }

    // Reminders
    const relRem = text.match(/^remind\s+(?:me\s+)?in\s+(\d+)\s+(second|seconds|sec|minute|minutes|min|hour|hours|hr|day|days)\s+(?:to\s+)?(.+)$/i);
    if (relRem) {
      const amount = parseInt(relRem[1], 10);
      const unit = relRem[2].toLowerCase();
      const task = relRem[3].trim().replace(/\.$/, "");
      const mult = unit.startsWith("sec") ? 1000 : unit.startsWith("min") ? 60000 : unit.startsWith("h") ? 3600000 : 86400000;
      const triggerAt = Date.now() + amount * mult;
      addReminder(task, triggerAt);
      return { text: `Reminder set for ${formatTime(triggerAt)}: “${task}”.`, source: "OFFLINE_TOOL" };
    }
    const plainRem = text.match(/^remind\s+(?:me\s+)?(?:to\s+)?(.+)$/i);
    if (plainRem) {
      const task = plainRem[1].trim().replace(/\.$/, "");
      addReminder(task, null);
      return { text: `Added reminder: “${task}”. You can manage it in the Workspace tab.`, source: "OFFLINE_TOOL" };
    }
    if (/^(?:show|list|read|my|view)\s+(?:all\s+)?reminders\??$/i.test(lower)) {
      const pending = state.reminders.filter((r) => !r.isCompleted);
      if (!pending.length) {
        return { text: "You have no pending reminders. Try “Remind me in 15 minutes to drink water”.", source: "OFFLINE_TOOL" };
      }
      const list = pending.slice(0, 5).map((r, i) => `${i + 1}. ${r.title}${r.triggerAtMs ? ` (${formatTime(r.triggerAtMs)})` : ""}`).join("\n");
      return { text: `Pending reminders:\n${list}`, source: "OFFLINE_TOOL" };
    }

    // Unit conversion
    const conv = tryUnitConvert(text);
    if (conv) return { text: conv, source: "OFFLINE_TOOL" };

    // Calculator
    if (window.JarvisMath && window.JarvisMath.looksLikeMath(text)) {
      const res = window.JarvisMath.evaluate(text);
      if (res.ok) return { text: `The result is ${res.formatted}.`, source: "OFFLINE_TOOL" };
      return { text: `I couldn't calculate that: ${res.error}`, source: "OFFLINE_TOOL" };
    }

    // Help / Greetings
    if (/^(?:help|commands|what can you do|offline commands)\??$/i.test(lower)) {
      return {
        text: [
          "JARVIS commands ready right now:",
          "• Time & date — “What time is it?”",
          "• Calculator — “Calculate (25 * 4) + 18” or “sqrt 144”",
          "• Unit converter — “Convert 10 km to miles”",
          "• Battery — “Battery status”",
          "• Open — “Open YouTube”, “Open Maps”, “Open Camera”",
          "• Notes — “Note: test plan” / “Show notes”",
          "• Reminders — “Remind me in 5 minutes to stretch” / “Show reminders”",
          "• Web Search — “Search latest Android news”",
          "• Online AI — Connects automatically when your secure HTTPS backend is configured in Settings."
        ].join("\n"),
        source: "OFFLINE_TOOL"
      };
    }

    if (/^(?:hi|hello|hey|salam|assalam\s*o?\s*alaikum|good morning|good afternoon|good evening|jarvis|hey jarvis)[!.?]*$/i.test(lower)) {
      return {
        text: "At your service. Offline tools are active and ready. Ask for time, calculations, notes, reminders, battery status, or open YouTube/Camera — or connect your secure HTTPS backend for full conversational AI.",
        source: "OFFLINE_TOOL"
      };
    }

    return null;
  }

  // Secure Backend API Client (HTTPS enforced, zero embedded keys)
  function validateBackendUrl(raw) {
    const trimmed = String(raw || "").trim().replace(/\/+$/, "");
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:") return null;
      return trimmed;
    } catch {
      return null;
    }
  }

  async function checkBackendHealth() {
    updateNetworkBadge();
    const raw = state.settings.backendBaseUrl;
    if (!raw) {
      state.backendHealth = "NOT_CONFIGURED";
      state.backendDetail = "No secure AI backend configured (API keys are never stored in this app).";
      updateNetworkBadge();
      return;
    }
    const base = validateBackendUrl(raw);
    if (!base) {
      state.backendHealth = "INVALID_URL";
      state.backendDetail = "Backend URL must start with https://";
      updateNetworkBadge();
      return;
    }
    if (!navigator.onLine) {
      state.backendHealth = "UNREACHABLE";
      state.backendDetail = "Device is offline.";
      updateNetworkBadge();
      return;
    }
    state.backendHealth = "CHECKING";
    state.backendDetail = "Checking backend health...";
    updateNetworkBadge();

    try {
      const headers = state.backendToken ? { Authorization: `Bearer ${state.backendToken}` } : {};
      const resp = await fetch(`${base}/health`, { method: "GET", headers });
      if (!resp.ok) {
        state.backendHealth = "UNREACHABLE";
        state.backendDetail = `Backend returned HTTP ${resp.status}`;
      } else {
        const data = await resp.json().catch(() => ({}));
        state.backendHealth = "REACHABLE";
        state.backendDetail = data.aiConfigured && data.searchConfigured
          ? "AI & web search ready"
          : data.aiConfigured
            ? "AI ready (web search unavailable)"
            : "Connected (AI key not configured on server)";
      }
    } catch (err) {
      state.backendHealth = "UNREACHABLE";
      state.backendDetail = `Cannot reach backend (${err.message || "CORS/network error"})`;
    }
    updateNetworkBadge();
  }

  async function handlePrompt(rawInput) {
    const text = String(rawInput || "").trim();
    if (!text) return;
    hideStatus();
    setAssistantState("PROCESSING");
    addHistory("USER", text, "SYSTEM");

    let reply = null;
    let browserSearchUrl = "";

    // 1. Web Search command
    const searchMatch = text.match(/^(?:search|search the web for|search for|google|look up|web search)\s+(.+)$/i);
    if (searchMatch && !text.toLowerCase().startsWith("search notes")) {
      const query = searchMatch[1].trim();
      browserSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      if (!state.settings.onlineModeEnabled) {
        reply = { text: "Web search requires online mode, which is currently disabled in Settings.", source: "SYSTEM" };
        browserSearchUrl = "";
      } else if (!navigator.onLine) {
        reply = { text: "You are offline. Internet search will work once connectivity returns.", source: "SYSTEM" };
        browserSearchUrl = "";
      } else if (!state.settings.backendBaseUrl) {
        reply = { text: `No secure backend URL is configured for in-app search. Tap the button below to search “${query}” in your browser.`, source: "SYSTEM" };
      } else {
        const base = validateBackendUrl(state.settings.backendBaseUrl);
        if (!base) {
          reply = { text: "Backend URL must use https://.", source: "SYSTEM" };
        } else {
          try {
            const resp = await fetch(`${base}/api/search`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(state.backendToken ? { Authorization: `Bearer ${state.backendToken}` } : {})
              },
              body: JSON.stringify({ query, maxResults: 5 })
            });
            if (!resp.ok) {
              reply = { text: `Search failed (HTTP ${resp.status}). Use the button below to open in browser.`, source: "SYSTEM" };
            } else {
              const data = await resp.json();
              reply = {
                text: data.summary || `Found ${(data.results || []).length} result(s) for “${query}”:`,
                source: "WEB_SEARCH",
                citations: data.results || []
              };
              browserSearchUrl = "";
            }
          } catch (err) {
            reply = { text: `Search error: ${err.message || "network failure"}.`, source: "SYSTEM" };
          }
        }
      }
    }

    // 2. Deterministic offline tools
    if (!reply) {
      reply = await tryOfflineCommand(text);
    }

    // 3. Online AI Backend (never fake AI offline)
    if (!reply) {
      if (!state.settings.onlineModeEnabled) {
        reply = { text: "Online mode is disabled in Settings. Offline commands (time, date, calculator, converter, notes, reminders, battery) are active. Type “Help” to see all commands.", source: "SYSTEM" };
      } else if (!navigator.onLine) {
        reply = { text: "No internet connection — online AI cannot run offline. Local commands (time, date, calculator, converter, notes, reminders) still work right now. Type “Help” to explore.", source: "SYSTEM" };
      } else if (!state.settings.backendBaseUrl) {
        reply = { text: "Internet is connected, but no secure AI backend URL is configured yet. Add your HTTPS proxy server in Settings → Online AI & Secure Backend (zero API keys are stored in this app). Offline tools work immediately — type “Help”.", source: "SYSTEM" };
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
              headers: {
                "Content-Type": "application/json",
                ...(state.backendToken ? { Authorization: `Bearer ${state.backendToken}` } : {})
              },
              body: JSON.stringify({
                message: text,
                language: state.settings.languageTag,
                history: historyTurns
              })
            });
            if (!resp.ok) {
              reply = {
                text: resp.status === 401 || resp.status === 403
                  ? "Unauthorized. Check your backend session token in Settings."
                  : `Online AI backend returned HTTP ${resp.status}.`,
                source: "SYSTEM"
              };
            } else {
              const data = await resp.json();
              reply = {
                text: data.reply || "No reply returned from backend.",
                source: "ONLINE_AI",
                citations: data.citations || []
              };
            }
          } catch (err) {
            reply = { text: `Cannot reach online AI backend: ${err.message || "network/CORS error"}. Offline tools remain ready.`, source: "SYSTEM" };
          }
        }
      }
    }

    setReplyUI(reply.text, reply.source, reply.citations || [], browserSearchUrl);
    addHistory("ASSISTANT", reply.text, reply.source, reply.citations || []);
    setAssistantState("IDLE");
    if (state.settings.autoSpeak) {
      speak(reply.text);
    }
  }

  // Notes & Reminders CRUD + Reminder Alert Loop
  function addNote(title, content) {
    const now = Date.now();
    state.notes.push({
      id: now + Math.floor(Math.random() * 1000),
      title: (title || content.split(/\s+/).slice(0, 4).join(" ")).trim(),
      content: content.trim(),
      updatedAtMs: now
    });
    saveJson(STORAGE_KEYS.notes, state.notes);
    renderNotes();
  }

  function addReminder(title, triggerAtMs) {
    state.reminders.push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      title: title.trim(),
      triggerAtMs,
      isCompleted: false,
      fired: false
    });
    saveJson(STORAGE_KEYS.reminders, state.reminders);
    renderReminders();
  }

  function chime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      // Ignore autoplay restrictions
    }
  }

  setInterval(() => {
    const now = Date.now();
    let changed = false;
    state.reminders.forEach((r) => {
      if (!r.isCompleted && !r.fired && r.triggerAtMs && now >= r.triggerAtMs) {
        r.fired = true;
        changed = true;
        chime();
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("JARVIS Reminder", { body: r.title, icon: "./icons/icon-192.png" });
        }
        showStatus(`⏰ Reminder due: ${r.title}`);
        if (state.settings.autoSpeak) speak(`Reminder: ${r.title}`);
      }
    });
    if (changed) {
      saveJson(STORAGE_KEYS.reminders, state.reminders);
      renderReminders();
    }
  }, 4000);

  function activateSubtab(which) {
    const isNotes = which === "notes";
    el.subtabNotes.classList.toggle("active", isNotes);
    el.subtabReminders.classList.toggle("active", !isNotes);
    el.panelNotes.classList.toggle("hidden", !isNotes);
    el.panelReminders.classList.toggle("hidden", isNotes);
  }

  // Device Capabilities
  function updateDeviceInfo() {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const lines = [
      `Platform: ${navigator.platform || "unknown"}`,
      `Online: ${navigator.onLine ? "Yes" : "No"}`,
      `Installed PWA Mode: ${standalone ? "Yes" : "Browser Tab"}`,
      `Service Worker: ${"serviceWorker" in navigator ? "Supported" : "Unsupported"}`,
      `Voice Input (Web Speech): ${SpeechRec ? "Supported" : "Unavailable"}`,
      `Voice Output (TTS): ${"speechSynthesis" in window ? "Supported" : "Unavailable"}`,
      `Notifications: ${"Notification" in window ? Notification.permission : "Unsupported"}`,
      `Device Memory: ${navigator.deviceMemory ? `${navigator.deviceMemory} GB` : "Not reported"}`,
      `Local On-Device LLM: Not bundled (uses real offline tools + optional HTTPS backend)`
    ];
    el.deviceInfoText.textContent = lines.join("\n");
  }

  // Animated Arc Reactor & Waveform Canvas
  const rCtx = el.reactorCanvas.getContext("2d");
  const wCtx = el.waveCanvas.getContext("2d");
  let outerRot = 0;
  let innerRot = Math.PI * 2;
  let tPhase = 0;

  function drawReactor() {
    const w = el.reactorCanvas.width;
    const h = el.reactorCanvas.height;
    const cx = w / 2, cy = h / 2, maxR = w * 0.48;
    rCtx.clearRect(0, 0, w, h);

    const isOnlineNow = navigator.onLine && state.settings.onlineModeEnabled;
    const accent = state.assistantState === "ERROR" ? "#FF5252"
      : state.assistantState === "SPEAKING" ? "#18FFFF"
        : state.assistantState === "LISTENING" ? "#6CEAFF"
          : state.assistantState === "PROCESSING" ? "#2979FF"
            : isOnlineNow ? "#00D8FF" : "#FFB300";

    const speed = state.assistantState === "PROCESSING" ? 0.032
      : state.assistantState === "LISTENING" ? 0.022
        : state.assistantState === "SPEAKING" ? 0.025 : 0.006;

    outerRot += speed;
    innerRot -= speed * 1.35;
    tPhase += state.assistantState === "LISTENING" || state.assistantState === "SPEAKING" ? 0.14 : 0.035;
    const pulse = 0.94 + Math.sin(tPhase) * (state.assistantState === "IDLE" ? 0.04 : 0.1);

    // Ambient radial glow
    const grad = rCtx.createRadialGradient(cx, cy, maxR * 0.1, cx, cy, maxR);
    grad.addColorStop(0, `${accent}55`);
    grad.addColorStop(0.55, "rgba(41,121,255,0.16)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    rCtx.fillStyle = grad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR, 0, Math.PI * 2);
    rCtx.fill();

    // Outer halo ring
    rCtx.strokeStyle = `${accent}40`;
    rCtx.lineWidth = 1.5;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 0.94, 0, Math.PI * 2);
    rCtx.stroke();

    // Outer rotating segmented arcs
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(outerRot);
    rCtx.strokeStyle = accent;
    rCtx.lineWidth = maxR * 0.042;
    rCtx.lineCap = "round";
    [[0, 1.05], [1.65, 0.72], [3.14, 1.1], [4.8, 0.65]].forEach(([s, len]) => {
      rCtx.beginPath();
      rCtx.arc(0, 0, maxR * 0.87, s, s + len);
      rCtx.stroke();
    });
    rCtx.restore();

    // Precision tick ring
    for (let i = 0; i < 36; i++) {
      const ang = (i * Math.PI * 2) / 36;
      const major = i % 3 === 0;
      const r1 = maxR * (major ? 0.71 : 0.74);
      const r2 = maxR * 0.80;
      rCtx.strokeStyle = `${accent}${major ? "BF" : "4D"}`;
      rCtx.lineWidth = major ? 2.6 : 1.3;
      rCtx.beginPath();
      rCtx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      rCtx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      rCtx.stroke();
    }

    // Counter-rotating energy ring
    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(innerRot);
    rCtx.lineWidth = maxR * 0.055;
    rCtx.lineCap = "butt";
    for (let i = 0; i < 10; i++) {
      rCtx.strokeStyle = i % 2 === 0 ? accent : "rgba(41,121,255,0.65)";
      const s = (i * Math.PI * 2) / 10;
      rCtx.beginPath();
      rCtx.arc(0, 0, maxR * 0.65, s, s + 0.38);
      rCtx.stroke();
    }
    rCtx.restore();

    // Inner coil
    rCtx.strokeStyle = "rgba(229,252,255,0.5)";
    rCtx.lineWidth = 2;
    rCtx.beginPath();
    rCtx.arc(cx, cy, maxR * 0.54, 0, Math.PI * 2);
    rCtx.stroke();

    // Stark triangle aperture
    rCtx.beginPath();
    for (let k = 0; k < 3; k++) {
      const ang = Math.PI / 2 + (k * Math.PI * 2) / 3;
      const px = cx + Math.cos(ang) * maxR * 0.44;
      const py = cy + Math.sin(ang) * maxR * 0.44;
      if (k === 0) rCtx.moveTo(px, py);
      else rCtx.lineTo(px, py);
    }
    rCtx.closePath();
    rCtx.fillStyle = `${accent}26`;
    rCtx.fill();
    rCtx.strokeStyle = `${accent}BB`;
    rCtx.lineWidth = 2.4;
    rCtx.stroke();

    // Pulsing plasma core
    const coreR = maxR * 0.31 * pulse;
    const cGrad = rCtx.createRadialGradient(cx, cy, 4, cx, cy, coreR * 1.45);
    cGrad.addColorStop(0, "rgba(229,252,255,0.92)");
    cGrad.addColorStop(0.5, `${accent}AA`);
    cGrad.addColorStop(1, "rgba(0,0,0,0)");
    rCtx.fillStyle = cGrad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, coreR * 1.45, 0, Math.PI * 2);
    rCtx.fill();

    // Wave visualizer
    const ww = el.waveCanvas.width, wh = el.waveCanvas.height;
    wCtx.clearRect(0, 0, ww, wh);
    const active = state.assistantState === "LISTENING" || state.assistantState === "SPEAKING";
    const bars = 28;
    const spacing = ww / bars;
    const bw = spacing * 0.48;
    for (let i = 0; i < bars; i++) {
      const env = Math.sin((Math.PI * i) / (bars - 1));
      const amp = active ? 0.22 + Math.abs(Math.sin(tPhase * 1.8 + i * 0.42)) * 0.78 * env : 0.1 + 0.12 * env;
      const bh = Math.max(3, wh * amp);
      wCtx.fillStyle = active ? `${accent}DD` : `${accent}44`;
      wCtx.beginPath();
      wCtx.roundRect(i * spacing + (spacing - bw) / 2, (wh - bh) / 2, bw, bh, bw / 2);
      wCtx.fill();
    }

    requestAnimationFrame(drawReactor);
  }

  // PWA Install Prompt
  function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }
  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }
  function triggerInstall() {
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      state.deferredInstallPrompt.userChoice.then((choice) => {
        if (choice.outcome === "accepted") {
          el.installBanner.classList.add("hidden");
        }
        state.deferredInstallPrompt = null;
      });
    } else if (isIos()) {
      el.installModalBody.textContent = "On iPhone/iPad Safari: tap the Share button (↑) at the bottom, then choose “Add to Home Screen” to install JARVIS AI as a full-screen app.";
      el.installModal.classList.remove("hidden");
    } else {
      el.installModalBody.textContent = "On Android Chrome: tap the 3-dot menu (⋮) in the top right and select “Install app” or “Add to Home screen” to install JARVIS AI with offline support.";
      el.installModal.classList.remove("hidden");
    }
  }

  // Wire events
  function bindEvents() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    el.reactorButton.addEventListener("click", startOrStopVoice);
    el.btnDismissStatus.addEventListener("click", hideStatus);
    el.btnReplaySpeech.addEventListener("click", () => speak(state.lastReplyText || el.replyText.textContent));
    el.btnStopSpeech.addEventListener("click", stopSpeaking);

    document.querySelectorAll(".cmd-chip").forEach((chip) => {
      chip.addEventListener("click", () => handlePrompt(chip.dataset.cmd));
    });

    // Dynamic send vs mic icon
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
      if (el.cameraInput.files && el.cameraInput.files.length > 0) {
        showStatus(`Photo captured: ${el.cameraInput.files[0].name}`);
      }
    });

    // History
    el.historySearch.addEventListener("input", renderHistory);
    el.historyList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-msg]");
      if (!btn) return;
      const id = Number(btn.dataset.delMsg);
      state.history = state.history.filter((m) => m.id !== id);
      saveJson(STORAGE_KEYS.history, state.history);
      renderHistory();
    });
    el.btnClearHistoryTop.addEventListener("click", () => {
      if (confirm("Clear all local conversation history?")) {
        state.history = [];
        saveJson(STORAGE_KEYS.history, state.history);
        renderHistory();
      }
    });

    // Workspace
    el.subtabNotes.addEventListener("click", () => activateSubtab("notes"));
    el.subtabReminders.addEventListener("click", () => activateSubtab("reminders"));

    el.noteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const content = el.noteContentInput.value.trim();
      if (!content) return;
      addNote(el.noteTitleInput.value.trim(), content);
      el.noteTitleInput.value = "";
      el.noteContentInput.value = "";
    });
    el.notesList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-note]");
      if (!btn) return;
      const id = Number(btn.dataset.delNote);
      state.notes = state.notes.filter((n) => n.id !== id);
      saveJson(STORAGE_KEYS.notes, state.notes);
      renderNotes();
    });

    document.querySelectorAll(".preset-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".preset-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        state.selectedReminderMins = Number(chip.dataset.mins);
      });
    });

    el.reminderForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = el.reminderTitleInput.value.trim();
      if (!title) return;
      const triggerAt = state.selectedReminderMins > 0 ? Date.now() + state.selectedReminderMins * 60000 : null;
      addReminder(title, triggerAt);
      el.reminderTitleInput.value = "";
    });

    el.remindersList.addEventListener("change", (e) => {
      const box = e.target.closest("[data-toggle-rem]");
      if (!box) return;
      const id = Number(box.dataset.toggleRem);
      const rem = state.reminders.find((r) => r.id === id);
      if (rem) {
        rem.isCompleted = box.checked;
        saveJson(STORAGE_KEYS.reminders, state.reminders);
        renderReminders();
      }
    });
    el.remindersList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-del-rem]");
      if (!btn) return;
      const id = Number(btn.dataset.delRem);
      state.reminders = state.reminders.filter((r) => r.id !== id);
      saveJson(STORAGE_KEYS.reminders, state.reminders);
      renderReminders();
    });

    // Settings
    el.langSelect.value = state.settings.languageTag;
    el.rateSlider.value = String(state.settings.speechRate);
    el.rateValue.textContent = `${state.settings.speechRate.toFixed(2)}×`;
    el.pitchSlider.value = String(state.settings.speechPitch);
    el.pitchValue.textContent = `${state.settings.speechPitch.toFixed(2)}×`;
    el.autoSpeakToggle.checked = state.settings.autoSpeak;
    el.onlineModeToggle.checked = state.settings.onlineModeEnabled;
    el.saveHistoryToggle.checked = state.settings.saveHistory;
    el.backendUrlInput.value = state.settings.backendBaseUrl;

    el.langSelect.addEventListener("change", () => {
      state.settings.languageTag = el.langSelect.value;
      state.settings.voiceName = "";
      saveJson(STORAGE_KEYS.settings, state.settings);
      populateVoices();
    });
    el.voiceSelect.addEventListener("change", () => {
      state.settings.voiceName = el.voiceSelect.value;
      saveJson(STORAGE_KEYS.settings, state.settings);
    });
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
    });
    el.btnTestVoice.addEventListener("click", () => {
      const sample = state.settings.languageTag.startsWith("ur")
        ? "السلام علیکم۔ جاروس سسٹم تیار ہے۔"
        : state.settings.languageTag.startsWith("ar")
          ? "مرحباً. أنظمة جارفيس جاهزة للخدمة."
          : "JARVIS voice synthesis online and ready at your service.";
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
      if (tok) {
        state.backendToken = tok;
        try { localStorage.setItem(STORAGE_KEYS.token, tok); } catch {}
        el.backendTokenInput.value = "";
      }
      checkBackendHealth();
    });
    el.btnClearToken.addEventListener("click", () => {
      state.backendToken = "";
      try { localStorage.removeItem(STORAGE_KEYS.token); } catch {}
      showStatus("Backend session token cleared.");
      checkBackendHealth();
    });
    el.btnRequestNotif.addEventListener("click", async () => {
      if (!("Notification" in window)) {
        showStatus("Browser notifications are not supported here.", true);
        return;
      }
      const perm = await Notification.requestPermission();
      el.btnRequestNotif.textContent = perm === "granted" ? "GRANTED" : "ENABLE";
      showStatus(`Notification permission: ${perm}`);
      updateDeviceInfo();
    });
    el.saveHistoryToggle.addEventListener("change", () => {
      state.settings.saveHistory = el.saveHistoryToggle.checked;
      saveJson(STORAGE_KEYS.settings, state.settings);
      renderHistory();
    });
    el.btnWipeHistory.addEventListener("click", () => {
      if (confirm("Permanently wipe all saved conversation history?")) {
        state.history = [];
        saveJson(STORAGE_KEYS.history, state.history);
        renderHistory();
        showStatus("Conversation history wiped.");
      }
    });
    el.btnWipeWorkspace.addEventListener("click", () => {
      if (confirm("Permanently wipe all notes and reminders?")) {
        state.notes = [];
        state.reminders = [];
        saveJson(STORAGE_KEYS.notes, state.notes);
        saveJson(STORAGE_KEYS.reminders, state.reminders);
        renderNotes();
        renderReminders();
        showStatus("All notes and reminders wiped.");
      }
    });

    // Install triggers
    el.btnInstallApp.addEventListener("click", triggerInstall);
    el.btnInstallSettings.addEventListener("click", triggerInstall);
    el.btnCloseInstallModal.addEventListener("click", () => el.installModal.classList.add("hidden"));

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      if (!isStandalone()) el.installBanner.classList.remove("hidden");
    });

    window.addEventListener("appinstalled", () => {
      el.installBanner.classList.add("hidden");
      showStatus("JARVIS AI installed on your mobile home screen!");
    });

    window.addEventListener("online", checkBackendHealth);
    window.addEventListener("offline", updateNetworkBadge);
  }

  // Init
  bindEvents();
  populateVoices();
  if ("speechSynthesis" in window) {
    window.speechSynthesis.onvoiceschanged = populateVoices;
  }
  renderHistory();
  renderNotes();
  renderReminders();
  updateDeviceInfo();
  if ("Notification" in window && Notification.permission === "granted") {
    el.btnRequestNotif.textContent = "GRANTED";
  }
  if (!isStandalone()) {
    el.installBanner.classList.remove("hidden");
    if (isIos()) el.installHint.textContent = "Tap Share → Add to Home Screen for full-screen mobile app.";
  }
  checkBackendHealth();
  requestAnimationFrame(drawReactor);

  // Register Service Worker for offline launch
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
