/* Beacon tracker — configure SITE_ID and ENDPOINT before deploying */
(function (w, d) {
  var SITE_ID = "blue-hour-backup.vercel.app";
  var ENDPOINT = "https://veracious-koala-524.convex.site/track";

  function post(payload) {
    var data = JSON.stringify(payload);
    try {
      if (w.navigator.sendBeacon) {
        w.navigator.sendBeacon(ENDPOINT, new Blob([data], { type: "application/json" }));
      } else {
        fetch(ENDPOINT, { method: "POST", body: data, keepalive: true, headers: { "Content-Type": "application/json" } });
      }
    } catch (e) {}
  }

  function getDevice() {
    // screen.width matches Beam's Mobile/Laptop/Desktop/Tablet categorization
    var touch = w.navigator.maxTouchPoints > 0;
    var sw = w.screen.width;
    if (touch) return sw > 1024 ? "Tablet" : "Mobile";
    return sw >= 1366 ? "Desktop" : "Laptop";
  }

  try {
    // Session ID stored in sessionStorage — tab-scoped, non-persistent (clears on tab close)
    var sid = w.sessionStorage.getItem("_b");
    if (!sid) { sid = w.crypto.randomUUID(); w.sessionStorage.setItem("_b", sid); }

    var url = new URL(d.URL);
    var payload = {
      siteId: SITE_ID,
      type: "pageview",
      path: url.pathname,
      sessionId: sid,
      timestamp: Date.now(),
      device: getDevice(),
    };

    if (d.title) payload.title = d.title;
    if (d.referrer) payload.referrer = d.referrer;
    if (w.navigator.language) payload.locale = w.navigator.language;

    var utms = ["source", "medium", "campaign", "content", "term"];
    for (var i = 0; i < utms.length; i++) {
      var v = url.searchParams.get("utm_" + utms[i]);
      if (v) payload["utm" + utms[i][0].toUpperCase() + utms[i].slice(1)] = v;
    }

    post(payload);
  } catch (e) {}

  // Custom events — Phase 5; wired here so sites can call it from day one
  w.beacon = function (name, data) {
    try {
      var s = w.sessionStorage.getItem("_b") || "";
      post({ siteId: SITE_ID, type: "custom", path: w.location.pathname, sessionId: s, timestamp: Date.now(), eventName: name, eventData: data || null });
    } catch (e) {}
  };
}(window, document));
