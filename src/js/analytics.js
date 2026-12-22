const NAMESPACE = "jadentrig-smooth-groove";
const BASE = "/smooth-groove";

function pageKey(pathname) {
  let path = pathname || "/";
  if (path === BASE || path.startsWith(`${BASE}/`)) path = path.slice(BASE.length) || "/";
  const trimmed = path.replace(/^\/+|\/+$/g, "");
  if (!trimmed) return "home";
  return trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

function alreadyHit(key) {
  const storageKey = `sg_hit_${key}`;
  try {
    if (sessionStorage.getItem(storageKey) === "1") return true;
    sessionStorage.setItem(storageKey, "1");
  } catch {
    return false;
  }
  return false;
}

function hit(key) {
  const url = `https://abacus.jasoncameron.dev/hit/${NAMESPACE}/${key}`;
  fetch(url, { method: "GET", mode: "cors", keepalive: true }).catch(() => {});
}

export function trackPage() {
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return;
  const key = pageKey(window.location.pathname);
  if (!alreadyHit(key)) hit(key);
  if (key !== "all" && !alreadyHit("all")) hit("all");
}

trackPage();
