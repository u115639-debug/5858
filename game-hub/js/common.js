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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("無法儲存設定至 localStorage", e);
    }
  }

  function getPlayerName() {
    if (state.user && state.user.name && state.user.name !== "訪客玩家") {
      return state.user.name;
    }
    try {
      const saved = localStorage.getItem("gh_player_name");
      if (saved) return saved;
      const newName = "玩家" + Math.floor(100 + Math.random() * 900);
      localStorage.setItem("gh_player_name", newName);
      return newName;
    } catch {
      return "玩家" + Math.floor(100 + Math.random() * 900);
    }
  }

  function setPlayerName(name) {
    const clean = String(name || "").trim().slice(0, 16);
    if (!clean) return;
    state.user = { loggedIn: true, name: clean };
    saveState();
    try {
      localStorage.setItem("gh_player_name", clean);
    } catch {}
  }

  function init() {
    // 預留初始化介面供其他遊戲頁面呼叫
  }

  return {
    getState: () => state,
    saveState,
    getPlayerName,
    setPlayerName,
    init
  };
})();

window.CommonBase = CommonBase;

// ===== Socket.IO 即時連線擴充模組（完整獨立版） =====
(function initRealtimeBase() {
  let socket = null;
  let onlineCount = 1;
  let currentRoom = null;

  function ensureChatPanel() {
    if (document.getElementById("rt-chat-panel")) return;
    const panel = document.createElement("div");
    panel.id = "rt-chat-panel";
    panel.style.cssText = `
      position: fixed; right: 20px; bottom: 80px; width: 310px;
      max-width: calc(100vw - 40px); height: 380px;
      background: rgba(11, 36, 25, 0.96);
      border: 1px solid rgba(212, 175, 55, 0.45);
      border-radius: 14px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
      display: none; flex-direction: column; overflow: hidden;
      z-index: 99999; color: #f5f5f0; font-family: inherit;
      backdrop-filter: blur(10px);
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
        <button id="rt-chat-send" style="padding:6px 12px; font-size:0.88rem; border-radius:8px; border:none; background:#d4af37; color:#0b2419; font-weight:700; cursor:pointer;">送出</button>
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
      socket.emit("chat_message", { name: CommonBase.getPlayerName(), text });
      input.value = "";
    };
    document.getElementById("rt-chat-send").onclick = sendMsg;
    document.getElementById("rt-chat-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendMsg();
    });
  }

  function createFloatingButton() {
    // 確保任何舊的聊天室區塊都被隱藏，避免重疊
    const oldChat = document.getElementById("chat-root");
    if (oldChat) oldChat.style.display = "none";

    if (document.getElementById("rt-chat-fab")) return;
    const fab = document.createElement("button");
    fab.id = "rt-chat-fab";
    fab.textContent = "💬 聊天室";
    fab.style.cssText = `
      position: fixed; right: 20px; bottom: 20px; z-index: 100000;
      padding: 10px 18px; border-radius: 999px;
      border: 1px solid rgba(212, 175, 55, 0.7);
      background: linear-gradient(135deg, #d4af37, #f0d878);
      color: #0b2419; font-weight: 700; font-size: 0.95rem;
      cursor: pointer; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
    `;
    fab.onclick = () => {
      ensureChatPanel();
      const panel = document.getElementById("rt-chat-panel");
      panel.style.display = panel.style.display === "flex" ? "none" : "flex";
    };
    document.body.appendChild(fab);
  }

  function appendMessage(msg) {
    const box = document.getElementById("rt-chat-messages");
    if (!box) return;
    const item = document.createElement("div");
    item.style.cssText = "background:rgba(255,255,255,0.06); padding:6px 10px; border-radius:8px; line-height:1.4;";
    item.innerHTML = `
      <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:#f0d878; margin-bottom:2px;">
        <span>${msg.name}</span><span style="opacity:0.7;">${msg.time || ""}</span>
      </div>
      <div style="word-break:break-word;">${msg.text}</div>
    `;
    box.appendChild(item);
    box.scrollTop = box.scrollHeight;
  }

  function start() {
    createFloatingButton();
    ensureChatPanel();

    const script = document.createElement("script");
    script.src = "/socket.io/socket.io.js";
    script.onload = () => {
      socket = window.io();
      socket.on("online_count", (count) => {
        onlineCount = count;
        const badge = document.getElementById("rt-online-badge");
        if (badge) badge.textContent = `● ${count} 人在線`;
      });
      socket.on("chat_history", (history) => {
        const box = document.getElementById("rt-chat-messages");
        if (box) box.innerHTML = "";
        (history || []).forEach(appendMessage);
      });
      socket.on("chat_message", appendMessage);
      socket.on("room_joined", (room) => {
        currentRoom = room;
        alert(`已進入房間：${room.id}（目前人數：${room.players.length}）`);
      });
      socket.on("room_error", (err) => alert(err));

      window.GameHubRT = {
        getSocket: () => socket,
        getOnlineCount: () => onlineCount,
        getCurrentRoom: () => currentRoom,
        createRoom: (game) => socket.emit("create_room", { game, name: CommonBase.getPlayerName() }),
        joinRoom: (roomId) => socket.emit("join_room", { roomId, name: CommonBase.getPlayerName() }),
        sendAction: (action, payload) => {
          if (currentRoom) socket.emit("game_action", { roomId: currentRoom.id, action, payload });
        }
      };
    };
    document.head.appendChild(script);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
