/* Beacon tracker. Run npm run build:tracker after editing this source. */
(function (w, d, siteId, endpoint) {
  var sid, lastPath;

  function post(payload) {
    try {
      payload.siteId = siteId;
      payload.sessionId = sid;
      payload.path = w.location.pathname;
      payload.timestamp = Date.now();
      var data = JSON.stringify(payload);
      // A string is sent as text/plain, avoiding the JSON CORS preflight.
      if (w.navigator.sendBeacon && w.navigator.sendBeacon(endpoint, data)) return;
      w.fetch(endpoint, {
        method: "POST", body: data, keepalive: true, credentials: "omit", referrerPolicy: "no-referrer"
      }).catch(function () {});
    } catch (e) {}
  }

  function pageview() {
    try {
      var url = new URL(w.location.href);
      if (lastPath === url.pathname) return;
      var width = w.screen.width;
      var payload = {
        type: "pageview",
        title: d.title,
        locale: w.navigator.language,
        device: w.navigator.maxTouchPoints > 0
          ? (width > 1024 ? "Tablet" : "Mobile")
          : (width >= 1366 ? "Desktop" : "Laptop")
      };
      if (!lastPath && d.referrer) {
        try { payload.referrer = new URL(d.referrer).origin; } catch (e) {}
      }
      lastPath = url.pathname;
      ["source", "medium", "campaign", "content", "term"].forEach(function (key) {
        var value = url.searchParams.get("utm_" + key);
        if (value) payload["utm" + key[0].toUpperCase() + key.slice(1)] = value;
      });
      post(payload);
    } catch (e) {}
  }

  try {
    try { sid = w.sessionStorage.getItem("_b"); } catch (e) {}
    if (!sid) {
      sid = w.crypto.randomUUID();
      try { w.sessionStorage.setItem("_b", sid); } catch (e) {}
    }
    w.beacon = function (name, data) {
      post({ type: "custom", eventName: name, eventData: data });
    };
    pageview();
    // Observe client-side route changes without replacing the host's history methods.
    if (w.navigation) w.navigation.addEventListener("currententrychange", pageview);
    w.addEventListener("popstate", pageview);
  } catch (e) {}
}(window, document, "rsahani.vercel.app", "https://efficient-sheep-642.convex.site/track"));
