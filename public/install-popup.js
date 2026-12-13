/*! install-popup.js — "홈 화면에 추가" 설치 안내 팝업 (AK FORM InstallPrompt 공용판) */
(function () {
  "use strict";
  if (typeof window === "undefined" || window.__installPopupLoaded) return;
  window.__installPopupLoaded = true;

  var DEFAULTS = {
    appName: "이 앱",
    icon: "/icon-192.png",
    title: null,
    body: "홈 화면에 추가하면 앱처럼 바로 열 수 있어요.",
    iosStep: "아래 공유 버튼(네모에 위쪽 화살표)을 누르고 '홈 화면에 추가'를 선택하세요.",
    iosOtherBrowser: "주소창 옆 공유 버튼(네모에 위쪽 화살표)을 누르고 '홈 화면에 추가'를 선택하세요.",
    kakaoBody: "카카오톡 안에서는 설치가 안 돼요. 브라우저로 열어서 홈 화면에 추가하세요.",
    inAppBody: "이 앱 안의 브라우저에서는 설치가 안 돼요. 오른쪽 위 메뉴(⋯)에서 '브라우저로 열기'를 눌러 주세요.",
    installLabel: "홈 화면에 추가",
    openBrowserLabel: "브라우저로 열기",
    copyLabel: "주소 복사",
    copiedLabel: "복사됨",
    laterLabel: "나중에",
    snoozeDays: 7,
    delayMs: 1500,
    storageKey: "install-popup-dismissed",
    accent: "#d7262e",
    accentText: "#ffffff",
    background: "#1a1e29",
    border: "#2c3140",
    text: "#f2f3f6",
    subText: "#9aa1b1",
    bottomOffset: 16,
    zIndex: 2147483000,
    debug: false
  };

  var cfg = {};
  var user = window.InstallPopupConfig || {};
  for (var k in DEFAULTS) cfg[k] = Object.prototype.hasOwnProperty.call(user, k) ? user[k] : DEFAULTS[k];
  if (!cfg.title) cfg.title = cfg.appName + " 앱처럼 쓰기";

  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isMobile = isIOS || /Android/i.test(ua);
  var isKakao = /KAKAOTALK/i.test(ua);
  var isInApp = /Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|DaumApps|everytimeApp|BAND\/|Whale\/.*Mobile.*inapp/i.test(ua);
  var isIOSOtherBrowser = isIOS && /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);

  function standalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }
  function snoozed() {
    try { return Date.now() - Number(localStorage.getItem(cfg.storageKey) || 0) < cfg.snoozeDays * 864e5; }
    catch (e) { return false; }
  }

  if (standalone()) return;
  if (!cfg.debug && (!isMobile || snoozed())) return;

  var root = null, deferred = null, timer = null;

  function injectStyle() {
    if (document.getElementById("install-popup-style")) return;
    var s = document.createElement("style");
    s.id = "install-popup-style";
    s.textContent =
      ".ip-sheet{position:fixed;left:12px;right:12px;max-width:480px;margin:0 auto;bottom:calc(" + cfg.bottomOffset + "px + env(safe-area-inset-bottom));z-index:" + cfg.zIndex + ";" +
      "background:" + cfg.background + ";color:" + cfg.text + ";border:1px solid " + cfg.border + ";border-radius:20px;padding:16px;" +
      "display:grid;grid-template-columns:52px 1fr;gap:12px 14px;align-items:center;box-shadow:0 12px 40px rgba(0,0,0,.5);" +
      "font-family:'Pretendard','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;line-height:1.45;box-sizing:border-box;animation:ipUp .25s ease-out}" +
      ".ip-sheet *{box-sizing:border-box}" +
      ".ip-sheet img{width:52px;height:52px;border-radius:12px;object-fit:cover}" +
      ".ip-sheet b{display:block;font-size:15px}" +
      ".ip-sheet p{margin:2px 0 0;font-size:13px;color:" + cfg.subText + "}" +
      ".ip-btns{grid-column:1/-1;display:flex;gap:8px}" +
      ".ip-btn{flex:1;text-align:center;padding:11px 14px;border-radius:99px;font-weight:600;font-size:14px;cursor:pointer;text-decoration:none;border:0;" +
      "background:" + cfg.accent + ";color:" + cfg.accentText + ";font-family:inherit;touch-action:manipulation}" +
      ".ip-btn.ghost{background:transparent;color:" + cfg.text + ";border:1px solid currentColor}" +
      ".ip-btn:active{transform:scale(.97)}" +
      "@keyframes ipUp{from{transform:translateY(20px);opacity:0}to{transform:none;opacity:1}}";
    document.head.appendChild(s);
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (text) e.textContent = text;
    return e;
  }

  function close(remember) {
    if (remember !== false) { try { localStorage.setItem(cfg.storageKey, String(Date.now())); } catch (e) {} }
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
  }

  function render(mode) {
    if (root || standalone()) return;
    injectStyle();
    var msg = { android: cfg.body, ios: cfg.iosStep, iosOther: cfg.iosOtherBrowser, kakao: cfg.kakaoBody, inapp: cfg.inAppBody }[mode];

    root = el("div", { "class": "ip-sheet", role: "dialog", "aria-labelledby": "ip-title" });
    var img = el("img", { src: cfg.icon, alt: "" });
    var txt = el("div", {});
    txt.appendChild(el("b", { id: "ip-title" }, cfg.title));
    txt.appendChild(el("p", {}, msg));
    var btns = el("div", { "class": "ip-btns" });

    if (mode === "android") {
      var ins = el("button", { "class": "ip-btn", type: "button" }, cfg.installLabel);
      ins.onclick = function () {
        if (!deferred) return close();
        deferred.prompt();
        (deferred.userChoice || Promise.resolve()).then(function () { deferred = null; close(); }, function () { close(); });
      };
      btns.appendChild(ins);
    } else if (mode === "kakao") {
      btns.appendChild(el("a", { "class": "ip-btn", href: "kakaotalk://web/openExternal?url=" + encodeURIComponent(location.href) }, cfg.openBrowserLabel));
    } else if (mode === "inapp") {
      var cp = el("button", { "class": "ip-btn", type: "button" }, cfg.copyLabel);
      cp.onclick = function () {
        var done = function () { cp.textContent = cfg.copiedLabel; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(done, function () {});
        else { var t = el("textarea", {}); t.value = location.href; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); done(); } catch (e) {} document.body.removeChild(t); }
      };
      btns.appendChild(cp);
    }
    var later = el("button", { "class": "ip-btn ghost", type: "button" }, cfg.laterLabel);
    later.onclick = function () { close(); };
    btns.appendChild(later);

    root.appendChild(img); root.appendChild(txt); root.appendChild(btns);
    document.body.appendChild(root);
  }

  function show(mode) {
    clearTimeout(timer);
    var go = function () { timer = setTimeout(function () { render(mode); }, cfg.delayMs); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  }

  window.addEventListener("appinstalled", function () { deferred = null; close(false); });

  if (isKakao) show("kakao");
  else if (isInApp) show("inapp");
  else if (isIOS) show(isIOSOtherBrowser ? "iosOther" : "ios");
  else {
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferred = e;
      show("android");
    });
  }

  window.InstallPopup = {
    show: function (mode) { render(mode || (isKakao ? "kakao" : isInApp ? "inapp" : isIOS ? (isIOSOtherBrowser ? "iosOther" : "ios") : "android")); },
    close: function () { close(false); },
    canInstall: function () { return !!deferred; }
  };
})();
