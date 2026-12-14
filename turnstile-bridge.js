/* BatteryChecker Phase 2.4 desktop handoff. No secret/site key, fetch, storage, or logging. */
(function () {
  "use strict";
  const allowedPage = "https://astralshade.github.io/BatteryChecker-Auth/";
  const webview = window.chrome && window.chrome.webview;
  if (window !== window.top || window.location.href !== allowedPage || !webview) return;

  let nonce = null;
  let pending = null;
  let finished = false;
  let expiring = false;
  let expirationTimer = 0;

  function sendPending() {
    if (finished || !nonce || window.location.href !== allowedPage) return;
    if (!expiring && !pending) return;
    finished = true;
    window.clearTimeout(expirationTimer);
    if (expiring || Date.now() >= pending.expires) {
      pending = null;
      webview.postMessage({ type: "batterychecker:turnstile-expired", nonce: nonce });
      return;
    }
    const message = { type: "batterychecker:turnstile-token", nonce: nonce, token: pending.token };
    pending = null;
    webview.postMessage(message);
  }

  webview.addEventListener("message", function (event) {
    const data = event.data;
    if (finished || nonce || !data || typeof data !== "object" ||
        data.type !== "batterychecker:turnstile-ready" ||
        typeof data.nonce !== "string" || !/^[0-9a-f]{32}$/.test(data.nonce)) return;
    nonce = data.nonce;
    sendPending();
  });

  window.BatteryCheckerTurnstileBridge = Object.freeze({
    success: function (token) {
      if (finished || expiring || pending || typeof token !== "string" ||
          !/^[\x21-\x7e]{1,2048}$/.test(token)) return;
      pending = { token: token, expires: Date.now() + 300000 };
      expirationTimer = window.setTimeout(window.BatteryCheckerTurnstileBridge.expired, 300000);
      sendPending();
    },
    expired: function () {
      if (finished) return;
      expiring = true;
      pending = null;
      window.clearTimeout(expirationTimer);
      sendPending();
    }
  });
})();
