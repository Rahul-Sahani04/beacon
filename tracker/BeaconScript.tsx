/** Copy this component into a Next.js site and mount once in the root layout. */
import Script from "next/script";

// Generated from beacon.js by npm run build:tracker.
const TRACKER = "(function(e,c,h,f){var n,o;function m(t){try{t.siteId=h,t.sessionId=n,t.path=e.location.pathname,t.timestamp=Date.now();var r=JSON.stringify(t);if(e.navigator.sendBeacon&&e.navigator.sendBeacon(f,r))return;e.fetch(f,{method:\"POST\",body:r,keepalive:!0,credentials:\"omit\",referrerPolicy:\"no-referrer\"}).catch(function(){})}catch(i){}}function s(){try{var t=new URL(e.location.href);if(o===t.pathname)return;var r=e.screen.width,i={type:\"pageview\",title:c.title,locale:e.navigator.language,device:e.navigator.maxTouchPoints>0?r>1024?\"Tablet\":\"Mobile\":r>=1366?\"Desktop\":\"Laptop\"};if(!o&&c.referrer)try{i.referrer=new URL(c.referrer).origin}catch(a){}o=t.pathname,[\"source\",\"medium\",\"campaign\",\"content\",\"term\"].forEach(function(a){var v=t.searchParams.get(\"utm_\"+a);v&&(i[\"utm\"+a[0].toUpperCase()+a.slice(1)]=v)}),m(i)}catch(a){}}try{try{n=e.sessionStorage.getItem(\"_b\")}catch(t){}if(!n){n=e.crypto.randomUUID();try{e.sessionStorage.setItem(\"_b\",n)}catch(t){}}e.beacon=function(t,r){m({type:\"custom\",eventName:t,eventData:r})},s(),e.navigation&&e.navigation.addEventListener(\"currententrychange\",s),e.addEventListener(\"popstate\",s)}catch(t){}})(window,document,\"__SITE_ID__\",\"__ENDPOINT__\");";

export function BeaconScript() {
  const siteId = process.env.NEXT_PUBLIC_BEACON_SITE_ID;
  const endpoint = process.env.NEXT_PUBLIC_BEACON_ENDPOINT;
  if (!siteId || !endpoint) return null;
  const code = TRACKER.replace(/"__(SITE_ID|ENDPOINT)__"/g, (_, key) =>
    JSON.stringify(key === "SITE_ID" ? siteId : endpoint).replaceAll("<", "\\u003c")
  );
  return <Script id="beacon" strategy="afterInteractive">{code}</Script>;
}
