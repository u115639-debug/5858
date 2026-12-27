const CommonBase = (() => {
  const STORAGE_KEY = "gamehub_common_state_v1";

  const defaultState = {
    user: { loggedIn: false, name: "訪客玩家" },
    soundEnabled: true,
    hintsEnabled: true,
    chatMuted: false,
    messages: [
      { sender: "系統", text: "歡迎來到 GameHub！共用資信模組已就緒。", self: false }
    ]
  };

  let state = loadState();

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...defaultState, ...JSON.parse(saved) } : { ...defaultState };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  /* 簡易提示音（Web Audio API） */
  function playBeep(freq = 600, duration = 0.06) {
    if (!state.soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // 忽略自動播放限制
    }
  }

  /* 1. 頂部共用列 */
  function renderTopbar() {
    const el = document.getElementById("topbar");
    if (!el) return;
    el.className = "topbar";
    el.innerHTML = `
      <div class="topbar-brand">
        <span>🀄 GameHub</span>
        <span class="topbar-tag">共用資信 v1.0</span>
      </div>
      <div class="topbar-actions">
        <button class="btn btn-outline" onclick="CommonBase.toggleSound()">
          ${state.soundEnabled ? "🔊 音效開" : "🔇 音效關"}
        </button>
        <button class="btn btn-outline" onclick="CommonBase.openRulesModal('平台說明')">
          ❓ 規則與提示
        </button>
        <button class="btn btn-gold" onclick="CommonBase.openAuthModal()">
          ${state.user.loggedIn ? `👤 ${state.user.name}` : "🔑 登入 / 存檔"}
        </button>
      </div>
    `;
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    renderTopbar();
    if (state.soundEnabled) playBeep(720);
  }

  /* 通用彈窗 */
  function showModal(title, bodyHtml) {
    playBeep(520);
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this) CommonBase.closeModal()">
        <div class="modal-box">
          <div class="modal-header">
            <h3>${title}</h3>
            <button class="modal-close" onclick="CommonBase.closeModal()">×</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  function closeModal() {
    document.getElementById("modal-root").innerHTML = "";
  }

  /* 2. 對戰與連線彈窗 */
  function openMatchModal(gameName) {
    showModal(`${gameName} · 選擇模式`, `
      <p style="color:var(--text-muted);font-size:0.9rem;">請選擇遊玩方式：</p>
      <button class="btn btn-gold" onclick="CommonBase.startGame('${gameName}', 'ai')">🤖 人機對戰</button>
      <button class="btn btn-outline" onclick="CommonBase.startGame('${gameName}', 'create')">🌐 建立連線房間</button>
      <div style="display:flex;gap:8px;margin-top:4px;">
        <input id="roomCodeInput" class="form-input" placeholder="輸入房號加入對戰" />
        <button class="btn btn-outline" onclick="CommonBase.joinRoom('${gameName}')">加入</button>
      </div>
    `);
  }

  function startGame(gameName, mode) {
    const label = mode === "ai" ? "人機對戰" : `連線房號 #${Math.floor(1000 + Math.random() * 9000)}`;
    addChatMessage("系統", `已選擇【${gameName}】- ${label}（待串接遊戲頁面）`, false);
    closeModal();
    alert(`準備進入【${gameName}】(${label})`);
  }

  function joinRoom(gameName) {
    const code = document.getElementById("roomCodeInput").value.trim();
    if (!code) return alert("請輸入房號");
    addChatMessage("系統", `嘗試加入【${gameName}】房間：${code}`, false);
    closeModal();
  }

  /* 3. 帳號與雲端存檔彈窗 */
  function openAuthModal() {
    const isLogin = state.user.loggedIn;
    showModal("帳號與雲端存檔", `
      <p>目前狀態：<strong>${isLogin ? `已登入（${state.user.name}）` : "訪客模式（僅本機儲存）"}</strong></p>
      ${
        isLogin
          ? `<button class="btn btn-outline" onclick="CommonBase.logout()">登出並切回訪客</button>`
          : `<input id="loginNameInput" class="form-input" placeholder="輸入暱稱（模擬 Google 登入）" value="玩家一號" />
             <button class="btn btn-gold" onclick="CommonBase.login()">以 Google 帳號登入</button>`
      }
    `);
  }

  function login() {
    const name = document.getElementById("loginNameInput").value.trim() || "玩家一號";
    state.user = { loggedIn: true, name };
    saveState();
    renderTopbar();
    closeModal();
  }

  function logout() {
    state.user = { loggedIn: false, name: "訪客玩家" };
    saveState();
    renderTopbar();
    closeModal();
  }

  /* 4. 規則與提示彈窗 */
  function openRulesModal(title) {
    showModal(`規則與提示 · ${title}`, `
      <p style="font-size:0.92rem;color:var(--text-muted);">
        所有遊戲皆共用此規則彈窗與輔助提示設定，各遊戲只需注入自己的規則說明與提示邏輯。
      </p>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-top:8px;">
        <input type="checkbox" ${state.hintsEnabled ? "checked" : ""} onchange="CommonBase.toggleHints(this.checked)" />
        <span>💡 開啟遊戲內自動提示（自動記憶設定）</span>
      </label>
    `);
  }

  function toggleHints(checked) {
    state.hintsEnabled = checked;
    saveState();
    playBeep(checked ? 680 : 420);
  }

  /* 5. 統一互動聊天室 */
  function renderChat() {
    const root = document.getElementById("chat-root");
    if (!root) return;
    root.innerHTML = `
      <div class="chat-drawer" id="chatDrawer">
        <div class="chat-header">
          <span>💬 統一聊天室</span>
          <button class="modal-close" style="font-size:1.1rem;" onclick="CommonBase.toggleChat()">−</button>
        </div>
        <div class="chat-messages" id="chatMessages"></div>
        <div class="chat-quick">
          <button class="btn btn-outline" style="padding:4px 8px;font-size:0.75rem;" onclick="CommonBase.sendChat('你好！')">你好！</button>
          <button class="btn btn-outline" style="padding:4px 8px;font-size:0.75rem;" onclick="CommonBase.sendChat('打得不錯！')">打得不錯！</button>
          <button class="btn btn-outline" style="padding:4px 8px;font-size:0.75rem;" onclick="CommonBase.sendChat('謝謝指教')">謝謝指教</button>
        </div>
        <div class="chat-input-row">
          <input id="chatInput" placeholder="輸入訊息..." onkeydown="if(event.key==='Enter') CommonBase.sendChat()" />
          <button class="btn btn-gold" style="padding:6px 10px;" onclick="CommonBase.sendChat()">送出</button>
        </div>
      </div>
      <button class="btn btn-gold chat-toggle-btn" onclick="CommonBase.toggleChat()">💬 聊天室</button>
    `;
    renderMessages();
  }

  function renderMessages() {
    const box = document.getElementById("chatMessages");
    if (!box) return;
    box.innerHTML = state.messages
      .map(m => `<div class="chat-msg ${m.self ? "self" : ""}"><strong>${m.sender}：</strong>${m.text}</div>`)
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  function toggleChat() {
    playBeep(560);
    document.getElementById("chatDrawer").classList.toggle("open");
  }

  function addChatMessage(sender, text, self) {
    state.messages.push({ sender, text, self });
    if (state.messages.length > 50) state.messages.shift();
    saveState();
    renderMessages();
  }

  function sendChat(quickText) {
    const input = document.getElementById("chatInput");
    const text = (quickText ?? input.value).trim();
    if (!text) return;
    addChatMessage(state.user.name, text, true);
    if (!quickText) input.value = "";
    playBeep(640);

    // 模擬 AI 回應
    setTimeout(() => {
      addChatMessage("AI 小幫手", `收到：「${text}」`, false);
    }, 500);
  }

  /* 初始化 */
  document.addEventListener("DOMContentLoaded", () => {
    renderTopbar();
    renderChat();
  });

  return {
    toggleSound,
    openMatchModal,
    startGame,
    joinRoom,
    openAuthModal,
    login,
    logout,
    openRulesModal,
    toggleHints,
    toggleChat,
    sendChat,
    closeModal
  };
})();
// ===== Socket.IO 即時連線擴充模組 =====
(function initRealtimeBase() {
  let socket = null;
  let onlineCount = 1;
  let currentRoom = null;

  function loadSocketScript(callback) {
    if (window.io) {
      callback();
      return;
    }
    const script = document.createElement("script");
    script.src = "/socket.io/socket.io.js";
    script.onload = callback;
    script.onerror = () => console.warn("Socket.IO 客戶端載入失敗，請確認 server.js 已更新。");
    document.head.appendChild(script);
  }

  function getPlayerName() {
    try {
      const saved = localStorage.getItem("gh_player_name");
      if (saved) return saved;
    } catch (e) {}
    return "玩家" + Math.floor(100 + Math.random() * 900);
  }

  function ensureChatPanel() {
    if (document.getElementById("rt-chat-panel")) return;
    const panel = document.createElement("div");
    panel.id = "rt-chat-panel";
    panel.style.cssText = `
      position: fixed;
      right: 20px;
      bottom: 80px;
      width: 310px;
      max-width: calc(100vw - 40px);
      height: 380px;
      background: rgba(11, 36, 25, 0.96);
      border: 1px solid var(--border-gold, rgba(212, 175, 55, 0.45));
      border-radius: 14px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
      display: none;
      flex-direction: column;
      overflow: hidden;
      z-index: 9999;
      backdrop-filter: blur(10px);
      color: #f5f5f0;
      font-family: inherit;
    `;
    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; background:rgba(212,175,55,0.14); border-bottom:1px solid rgba(212,175,55,0.3);">
        <div style="font-weight:700; color:#f0d878;">💬 全站即時聊天室</div>
        <div style="display:flex; align-items:center; gap:8px;">
          <span id="rt-online-badge" style="font-size:0.8rem; color:#4ade80;">● 1 人在線</span>
          <button id="rt-chat-close" style="background:none; border:none; color:#f5f5f0; font-size:1.1rem; cursor:pointer;">✕</button>
        </div>
      </div>
      <div id="rt-chat-messages" style="flex:1; padding:10px 12px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; font-size:0.9rem;"></div>
      <div style="display:flex; gap:6px; padding:10px; border-top:1px solid rgba(212,175,55,0.25);">
        <input id="rt-chat-input" type="text" placeholder="輸入訊息..." maxlength="200"
          style="flex:1; padding:8px 10px; border-radius:8px; border:1px solid rgba(212,175,55,0.4); background:rgba(0,0,0,0.25); color:#fff; outline:none;" />
        <button id="rt-chat-send" class="btn btn-gold" style="padding:6px 12px; font-size:0.88rem;">送出</button>
      </div>
    `;
    document.body.appendChild(panel);

    document.getElementById("rt-chat-close").onclick = () => {
      panel.style.display = "none";
    };

    const sendMsg = () => {
      const input = document.getElementById("rt-chat-input");
      const text = input.value.trim();
      if (!text || !socket) return;
      socket.emit("chat_message", { name: getPlayerName(), text });
      input.value = "";
    };

    document.getElementById("rt-chat-send").onclick = sendMsg;
    document.getElementById("rt-chat-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendMsg();
    });
  }

  function appendMessage(msg) {
    const box = document.getElementById("rt-chat-messages");
    if (!box) return;
    const item = document.createElement("div");
    item.style.cssText = "background:rgba(255,255,255,0.06); padding:6px 10px; border-radius:8px; line-height:1.4;";
    item.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:#f0d878; margin-bottom:2px;">
        <span>${msg.name}</span>
        <span style="opacity:0.7;">${msg.time || ""}</span>
      </div>
      <div style="word-break:break-word;">${msg.text}</div>
    `;
    box.appendChild(item);
    box.scrollTop = box.scrollHeight;
  }

  function hookFloatingChatButton() {
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a");
      if (!btn) return;
      if (btn.textContent && btn.textContent.includes("聊天室") && btn.id !== "rt-chat-close") {
        ensureChatPanel();
        const panel = document.getElementById("rt-chat-panel");
        panel.style.display = panel.style.display === "flex" ? "none" : "flex";
      }
    });
  }

  loadSocketScript(() => {
    socket = window.io();

    socket.on("online_count", (count) => {
      onlineCount = count;
      const badge = document.getElementById("rt-online-badge");
      if (badge) badge.textContent = `● ${count} 人在線`;
    });

    socket.on("chat_history", (history) => {
      ensureChatPanel();
      const box = document.getElementById("rt-chat-messages");
      if (box) box.innerHTML = "";
      (history || []).forEach(appendMessage);
    });

    socket.on("chat_message", (msg) => {
      ensureChatPanel();
      appendMessage(msg);
    });

    socket.on("room_joined", (room) => {
      currentRoom = room;
      alert(`已進入房間：${room.id}（目前人數：${room.players.length}）`);
    });

    socket.on("room_error", (err) => alert(err));

    window.GameHubRT = {
      getSocket: () => socket,
      getOnlineCount: () => onlineCount,
      getCurrentRoom: () => currentRoom,
      createRoom: (game) => socket.emit("create_room", { game, name: getPlayerName() }),
      joinRoom: (roomId) => socket.emit("join_room", { roomId, name: getPlayerName() }),
      sendAction: (action, payload) => {
        if (currentRoom) {
          socket.emit("game_action", { roomId: currentRoom.id, action, payload });
        }
      }
    };
  });

  document.addEventListener("DOMContentLoaded", () => {
    ensureChatPanel();
    hookFloatingChatButton();
  });
})();
