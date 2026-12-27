export function websiteDomain(value: string) {
  const input = value.trim();
  if (!input || /[\s\\]/.test(input) || (/^[a-z]+:\/\//i.test(input) && !/^https?:\/\//i.test(input))) {
    throw new Error("Enter a domain or an HTTP or HTTPS website URL.");
  }
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : "https://" + input);
  } catch {
    throw new Error("Enter a valid website address, such as example.com.");
  }
  if (url.username || url.password || !url.hostname.includes(".")) {
    throw new Error("Enter a domain without login details, such as example.com.");
  }
  return url.hostname.toLowerCase().replace(/\.$/, "");
}

export function trackingCode(origin: string, siteId: string, format: "HTML" | "Next.js") {
  const src = new URL("/beacon.js", origin).href;
  // Historical site IDs may have been seeded outside the dashboard.
  const id = siteId
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return format === "HTML"
    ? `<script defer src="${src}" data-site="${id}"></script>`
    : `<Script src="${src}" data-site="${id}" strategy="afterInteractive" />`;
}
