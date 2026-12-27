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
 function hookFloatingChatButton() {
    // 隱藏舊的聊天室區塊，避免兩個視窗重疊
    const oldChat = document.getElementById("chat-root");
    if (oldChat) oldChat.style.display = "none";

    // 建立新的右下角浮動聊天室按鈕
    if (!document.getElementById("rt-chat-fab")) {
      const fab = document.createElement("button");
      fab.id = "rt-chat-fab";
      fab.textContent = "💬 聊天室";
      fab.style.cssText = `
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 10000;
        padding: 10px 18px;
        border-radius: 999px;
        border: 1px solid rgba(212, 175, 55, 0.7);
        background: linear-gradient(135deg, #d4af37, #f0d878);
        color: #0b2419;
        font-weight: 700;
        font-size: 0.95rem;
        cursor: pointer;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
      `;
      fab.onclick = () => {
        ensureChatPanel();
        const panel = document.getElementById("rt-chat-panel");
        panel.style.display = panel.style.display === "flex" ? "none" : "flex";
      };
      document.body.appendChild(fab);
    }
 }}
                    
