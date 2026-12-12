/* AI 비서실 — 피클 × 메타 뮤즈 (정적 페이지 · GitHub Pages) */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || {};
  var RELAY = (CFG.RELAY_URL || "").replace(/\/$/, "");
  var POLL_MS = CFG.POLL_MS || 25000;
  var SS = window.sessionStorage;

  var state = {
    session: null,
    messages: [],
    meetings: {},
    pendingIds: [],
    tab: SS.getItem("aiOffice.tab") || "office",
    mode: SS.getItem("aiOffice.mode") || "single",
    turns: parseInt(SS.getItem("aiOffice.turns") || "4", 10),
    busy: false,
    lastSig: "",
    lastPull: 0,
    timer: null
  };

  var $ = function (id) { return document.getElementById(id); };
  var gate = $("gate"), app = $("app"), feed = $("feed"), input = $("input"),
      sendBtn = $("send"), banner = $("banner"), conn = $("conn"), who = $("who");

  /* ------------------------------------------------------------------ */
  /* 세션                                                                */
  /* ------------------------------------------------------------------ */
  function loadSession() {
    try {
      var raw = SS.getItem("aiOffice.session");
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.token || !s.expires_at || s.expires_at * 1000 < Date.now()) return null;
      return s;
    } catch (e) { return null; }
  }

  function saveSession(s) {
    state.session = s;
    try { SS.setItem("aiOffice.session", JSON.stringify(s)); } catch (e) {}
  }

  function signOut(msg) {
    state.session = null;
    SS.removeItem("aiOffice.session");
    if (state.timer) clearInterval(state.timer);
    state.timer = null;
    app.hidden = true;
    gate.hidden = false;
    $("gate-msg").textContent = msg || "";
    renderGoogleButton();
  }

  /* ------------------------------------------------------------------ */
  /* API                                                                */
  /* ------------------------------------------------------------------ */
  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (opts.auth !== false && state.session) headers["Authorization"] = "Bearer " + state.session.token;
    return fetch(RELAY + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401) {
          signOut("세션이 만료됐습니다. 다시 로그인해 주세요.");
          throw new Error("unauthorized");
        }
        if (!res.ok) {
          var e = new Error(data.error || ("HTTP " + res.status));
          e.status = res.status;
          throw e;
        }
        return data;
      });
    });
  }

  function setConn(kind, text) {
    conn.className = "conn " + kind;
    conn.querySelector("span").textContent = text;
  }

  function showBanner(text) {
    if (!text) { banner.hidden = true; banner.textContent = ""; return; }
    banner.hidden = false;
    banner.textContent = text;
  }

  /* ------------------------------------------------------------------ */
  /* 로그인 (Google Identity Services)                                   */
  /* ------------------------------------------------------------------ */
  var gsiReady = false;
  function renderGoogleButton() {
    if (gsiReady) return;
    if (!window.google || !google.accounts || !google.accounts.id) return;
    try {
      google.accounts.id.initialize({
        client_id: CFG.GOOGLE_CLIENT_ID,
        callback: onCredential,
        auto_select: false,
        cancel_on_tap_outside: true
      });
      google.accounts.id.renderButton($("gsi-button"), {
        theme: "filled_black",
        size: "large",
        text: "signin_with",
        shape: "pill",
        logo_alignment: "left",
        width: 260
      });
      gsiReady = true;
    } catch (e) {
      $("gate-msg").textContent = "구글 로그인을 초기화하지 못했습니다: " + e.message;
    }
  }

  function onCredential(resp) {
    if (!resp || !resp.credential) return;
    $("gate-msg").textContent = "";
    fetch(RELAY + "/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_token: resp.credential })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
        return data;
      });
    }).then(function (data) {
      saveSession({ token: data.token, email: data.email, expires_at: data.expires_at });
      enterApp();
    }).catch(function (e) {
      $("gate-msg").textContent = "로그인 실패: " + e.message;
    });
  }

  /* ------------------------------------------------------------------ */
  /* 앱 시작                                                             */
  /* ------------------------------------------------------------------ */
  function enterApp() {
    gate.hidden = true;
    app.hidden = false;
    who.textContent = state.session.email;
    setTab(state.tab, true);
    pull(true);
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(function () { pull(false); }, POLL_MS);
  }

  function pull(scroll) {
    return api("/api/agent-chat/feed?limit=120").then(function (data) {
      state.messages = data.messages || [];
      state.pendingIds = data.pending_ids || [];
      state.lastPull = Date.now();
      setConn("ok", "실시간");
      showBanner("");
      render();
      ackShown();
      if (scroll) scrollToEnd();
    }).catch(function (e) {
      if (e.message === "unauthorized") return;
      setConn("bad", "끊김");
      showBanner("릴레이 연결 실패 — " + RELAY + " (" + e.message + "). 잠시 후 자동 재시도합니다.");
    });
  }

  function ackShown() {
    var ids = state.messages
      .filter(function (m) { return m.status === "done" && !m.acked && m.reply; })
      .map(function (m) { return m.id; });
    if (!ids.length) return;
    api("/api/muse-chat/ack", { method: "POST", body: { ids: ids } }).catch(function () {});
  }

  /* ------------------------------------------------------------------ */
  /* 렌더                                                                */
  /* ------------------------------------------------------------------ */
  function esc(t) { return t == null ? "" : String(t); }

  function timeLabel(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  function visibleMessages() {
    if (state.tab === "room") return state.messages.slice();
    return state.messages.filter(function (m) {
      return m.kind === "instruction" || m.author === "user" || m.author === "muse";
    });
  }

  function sigOf(list) {
    return list.map(function (m) {
      return [m.id, m.status, m.reply ? m.reply.length : 0, m.acked ? 1 : 0].join(":");
    }).join("|") + "#" + state.tab;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function bubble(author, text, when, pending) {
    var cls = author === "user" ? "me" : author === "pickle" ? "pickle ai" : "muse ai";
    var wrap = el("div", "msg " + cls + (pending ? " pending" : ""));
    var head = el("div", "who-line");
    head.appendChild(el("span", "dot"));
    head.appendChild(el("span", "", author === "user" ? "나" : author === "pickle" ? "피클" : "뮤즈"));
    if (when) head.appendChild(el("span", "", "· " + timeLabel(when)));
    wrap.appendChild(head);
    if (pending) {
      var b = el("div", "bubble");
      b.appendChild(document.createTextNode(author === "pickle" ? "피클이 검토 중 " : "뮤즈가 작성 중 "));
      var dots = el("span", "dots");
      for (var i = 0; i < 3; i++) dots.appendChild(el("i"));
      b.appendChild(dots);
      wrap.appendChild(b);
    } else {
      wrap.appendChild(el("div", "bubble", text));
    }
    return wrap;
  }

  function render() {
    var list = visibleMessages();
    var sig = sigOf(list);
    if (sig === state.lastSig) return;
    state.lastSig = sig;

    var atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120;
    feed.innerHTML = "";

    if (!list.length) {
      var empty = el("div", "empty");
      empty.innerHTML = state.tab === "office"
        ? "<b>아직 지시가 없습니다.</b><br />아래에 할 일을 던지면 뮤즈가 답합니다.<br />‘자동 회의’를 고르면 피클까지 불러 4·6·8턴 회의를 엽니다.<div class='swatches'><span class='swatch' style='background:#ffee00;color:#14130a'>나</span><span class='swatch' style='background:#7cf5c2;color:#06251a'>피클</span><span class='swatch' style='background:#cdb8ff;color:#1b1330'>뮤즈</span></div>"
        : "<b>에이전트 채팅방</b><br />피클과 뮤즈가 번갈아 말하는 회의 기록입니다.";
      feed.appendChild(empty);
      return;
    }

    var lastMeeting = null;
    list.forEach(function (m) {
      if (m.meeting_id && m.meeting_id !== lastMeeting) {
        lastMeeting = m.meeting_id;
        var label = el("div", "section-label",
          "자동 회의 · " + (m.topic || "주제") + (m.max_turns ? " · " + m.max_turns + "턴" : ""));
        feed.appendChild(label);
      }
      feed.appendChild(renderMessage(m));
    });
    if (atBottom) scrollToEnd();
  }

  function renderMessage(m) {
    if (m.kind === "meeting-turn") {
      var card = el("div", "turn" + (m.status === "done" || m.meeting_done ? " done" : ""));
      var head = el("div", "turn-head");
      head.appendChild(el("span", "chip", m.turn_index + "/" + m.max_turns));
      head.appendChild(el("span", "topic", m.topic || ""));
      if (m.status === "done") head.appendChild(el("span", "", "· 완료 " + (m.replied_at ? timeLabel(m.replied_at) : "")));
      card.appendChild(head);

      // 2턴 이후 중계문은 접어 둔다(1턴 프롬프트만 펼침).
      var relay = document.createElement("details");
      relay.className = "relay";
      if ((m.turn_index || 1) < 2) relay.open = true;
      relay.appendChild(el("summary", "", (m.turn_index > 1 ? "중계문 보기" : "회의 프롬프트")));
      relay.appendChild(el("pre", "", m.text || ""));
      card.appendChild(relay);

      card.appendChild(
        m.status === "done"
          ? bubble(m.author, m.reply, m.replied_at, false)
          : bubble(m.author, "", m.created_at, true)
      );
      return card;
    }

    var frag = document.createDocumentFragment();
    if (m.kind === "instruction") {
      frag.appendChild(bubble(m.author, m.text, m.created_at, false));
      return frag;
    }
    if (m.author === "user") {
      frag.appendChild(bubble("user", m.text, m.created_at, false));
      if (m.status === "pending") {
        frag.appendChild(bubble("muse", "", m.created_at, true));
      } else if (m.reply) {
        frag.appendChild(bubble(m.answered_by || "muse", m.reply, m.replied_at, false));
      }
      return frag;
    }
    // 뮤즈·피클이 스스로 건 슬롯: 본문은 요청 원문, reply 가 실제 발언.
    if (m.status === "pending") {
      frag.appendChild(bubble(m.author, "", m.created_at, true));
    } else {
      frag.appendChild(bubble(m.author, m.reply || m.text, m.replied_at || m.created_at, false));
      if (m.reply && m.text && m.text !== m.reply) {
        var relay = document.createElement("details");
        relay.className = "relay";
        relay.appendChild(el("summary", "", "요청 원문 보기"));
        relay.appendChild(el("pre", "", m.text));
        frag.appendChild(relay);
      }
    }
    return frag;
  }

  function scrollToEnd() {
    requestAnimationFrame(function () { feed.scrollTop = feed.scrollHeight; });
  }

  /* ------------------------------------------------------------------ */
  /* 탭 · 모드                                                           */
  /* ------------------------------------------------------------------ */
  function setTab(tab, silent) {
    state.tab = tab;
    SS.setItem("aiOffice.tab", tab);
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
      var on = b.dataset.tab === tab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    state.lastSig = "";
    render();
    scrollToEnd();
  }

  function setMode(mode) {
    state.mode = mode;
    SS.setItem("aiOffice.mode", mode);
    Array.prototype.forEach.call(document.querySelectorAll(".seg-btn"), function (b) {
      b.classList.toggle("active", b.dataset.mode === mode);
    });
    $("turns").hidden = mode !== "meeting";
    input.placeholder = mode === "meeting"
      ? "회의 주제를 던져보세요 (예: 이번 주 수익화 우선순위)"
      : "뮤즈에게 한 번 물어보기 (예: 내일 일정 정리해줘)";
    $("hint").textContent = mode === "meeting"
      ? "회의를 열면 뮤즈가 먼저 발언하고, 피클이 검토하는 식으로 선택한 턴만큼 이어집니다. 마지막 턴 발언이 나오면 끝."
      : "1회 질문은 뮤즈가 한 번 답합니다. 자동 회의는 4·6·8턴 동안 피클과 뮤즈가 번갈아 발언합니다.";
  }

  function setTurns(n) {
    state.turns = n;
    SS.setItem("aiOffice.turns", String(n));
    Array.prototype.forEach.call(document.querySelectorAll(".turn-btn"), function (b) {
      b.classList.toggle("active", Number(b.dataset.turns) === n);
    });
  }

  /* ------------------------------------------------------------------ */
  /* 전송                                                                */
  /* ------------------------------------------------------------------ */
  function autosize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 132) + "px";
  }

  function submit() {
    var text = input.value.trim();
    if (!text || state.busy) return;
    state.busy = true;
    sendBtn.disabled = true;
    var meeting = state.mode === "meeting";
    var body = { message: text, source: "web", meeting_turns: meeting ? state.turns : 1 };
    api("/api/muse-chat/send", { method: "POST", body: body }).then(function () {
      input.value = "";
      autosize();
      if (meeting) setTab("room", true);
      state.lastSig = "";
      return pull(true);
    }).catch(function (e) {
      if (e.message !== "unauthorized") showBanner("전송 실패: " + e.message);
    }).then(function () {
      state.busy = false;
      sendBtn.disabled = false;
      input.focus();
    });
  }

  /* ------------------------------------------------------------------ */
  /* 이벤트                                                              */
  /* ------------------------------------------------------------------ */
  document.getElementById("composer").addEventListener("submit", function (e) {
    e.preventDefault();
    submit();
  });
  input.addEventListener("input", autosize);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  });
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
    b.addEventListener("click", function () { setTab(b.dataset.tab); });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".seg-btn"), function (b) {
    b.addEventListener("click", function () { setMode(b.dataset.mode); });
  });
  Array.prototype.forEach.call(document.querySelectorAll(".turn-btn"), function (b) {
    b.addEventListener("click", function () { setTurns(Number(b.dataset.turns)); });
  });
  $("logout").addEventListener("click", function () {
    if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
    signOut("로그아웃했습니다.");
  });

  /* 미리보기용 로컬 개발: ?relay= 옵션으로 릴레이 주소 임시 변경 */
  var qs = new URLSearchParams(location.search);
  if (qs.get("relay")) RELAY = qs.get("relay").replace(/\/$/, "");

  setMode(state.mode);
  setTurns(state.turns);
  state.session = loadSession();
  if (state.session) {
    enterApp();
  } else {
    gate.hidden = false;
    var tries = 0;
    var waitGsi = setInterval(function () {
      tries++;
      renderGoogleButton();
      if (gsiReady || tries > 40) clearInterval(waitGsi);
    }, 250);
    window.addEventListener("load", renderGoogleButton);
  }
})();
