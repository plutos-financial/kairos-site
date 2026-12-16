// Homepage: the opening scene (one pinned stage scrubbed by scroll), the draw card, the waitlist (Google
// Sheet) and the footer field. Figures come from the app's public draw feed when the browser can reach it;
// otherwise the card stays a sample and says so. Nothing from core.js: the homepage never touches the demo's
// blockchain library.
import "./fresh.js"; // reloads a stale cached page after a site update, and refuses to run inside another site's frame
import built from "./site-config.json";
import Lenis from "lenis";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const usd = (c) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const dateOf = (ts) => new Date(ts * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const shortDate = (ts) => new Date(ts * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const daysUntil = (ts) => Math.max(0, Math.ceil((ts * 1000 - Date.now()) / 86400000));
const nice = (ticket) => { const n = Number(String(ticket).split(":").pop()); return Number.isFinite(n) ? n.toLocaleString("en-US") : String(ticket); };

// colours the canvas needs, read from the stylesheet so they live in one place
const style = getComputedStyle(document.documentElement);
const rgb = (name, fallback) => { const v = style.getPropertyValue(name).trim(); const m = /^#([0-9a-f]{6})$/i.exec(v); return m ? [1, 3, 5].map((i) => parseInt(m[1].slice(i - 1, i + 1), 16)).join(",") : fallback; };
const BONE = rgb("--bone", "255,253,245"), GOLD = rgb("--gold", "226,169,58"), NAVY = rgb("--navy", "31,42,68");

// ------------------------------------------------------------------ the field
// World units: accounts on a jittered grid, spacing 1. The camera has a focus (world) and a zoom (px per unit).
const SP = 64;
const YOU = { r: 0, c: 0 };
const WINS = [[3, 5], [-2, -6], [5, -3], [-5, 2], [1, 8], [-7, -2], [6, 4], [-3, 7], [2, -8], [-6, -6], [7, -1], [-1, -3], [4, -7], [-8, 5], [0, 6], [8, 2], [-4, -8], [3, -2]];
let nWins = WINS.length;
const WIN = { r: WINS[0][0], c: WINS[0][1] };
let winSet = new Map(WINS.map(([r, c], i) => [r * 1000 + c, i]));
const jit = (r, c) => { const i = r * 1000 + c + 50000; return [(rnd(i + 701) - 0.5) * 0.4, (rnd(i + 801) - 0.5) * 0.4]; };
const world = (r, c) => { const [jx, jy] = jit(r, c); return [c + jx, r + jy]; };

function drawField(cv, cam, t) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const z = cam.z * SP, [fx, fy] = cam.focus;
  const toS = (wx, wy) => [W / 2 + (wx - fx) * z, H / 2 + (wy - fy) * z];
  const span = Math.ceil(Math.max(W, H) / z / 2) + 2;
  const wave = cam.wave;
  for (let r = Math.floor(fy) - span; r <= Math.ceil(fy) + span; r++) for (let c = Math.floor(fx) - span; c <= Math.ceil(fx) + span; c++) {
    const [wx, wy] = world(r, c); const i = r * 1000 + c;
    const drift = Math.sin(t * 0.25 + i) * 0.025;
    const [x, y] = toS(wx + drift, wy - drift);
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    const you = r === YOU.r && c === YOU.c, win = winSet.has(i);
    const d = Math.hypot(wx, wy), hit = wave > 0 ? Math.max(0, 1 - Math.abs(d - wave) / 2.6) : 0;
    const pk = win ? cam.pickAt(d) : 0, picked = pk > 0;
    const near = (cam.z > 2 ? clamp(2.6 / cam.z, 0.08, 1) : 1) * (1 - cam.fadeAll);
    const base = (cam.dim + (1 - cam.dim) * hit) * (you ? 1 : near);
    const col = picked || (you && cam.youGold) ? GOLD : BONE;
    const a = (picked ? 1 : you ? Math.max(base, 0.9) : base) * (1 - cam.fadeAll);
    const rad = Math.min(1, cam.z) * (picked ? 6 + 4 * (1 - Math.min(1, pk / 0.5)) : you ? 4.5 : 2.6) * (cam.z > 1 ? Math.pow(cam.z, 0.6) : 1);
    g.fillStyle = `rgba(${col},${a})`; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    const nr = you ? Math.round(cam.rings * 3) : 1 + Math.floor(rnd(i + 1001) * 3);
    for (let j = 0; j < nr; j++) {
      g.strokeStyle = `rgba(${col},${(picked ? 0.9 : you ? 0.6 : (0.09 + 0.5 * hit) * near) * (1 - cam.fadeAll)})`;
      g.lineWidth = Math.min(2.5, Math.max(1, cam.z * 0.9)); g.beginPath();
      g.arc(x, y, (8 + j * 5) * Math.max(0.4, Math.min(cam.z, 1)) * (cam.z > 1 ? cam.z : 1), 0, 7); g.stroke();
    }
    if (picked) { const q = Math.min(1, pk / 0.7); g.strokeStyle = `rgba(${GOLD},${0.8 * (1 - q)})`; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, 8 + 48 * cam.z * (1 - Math.pow(1 - q, 3)), 0, 7); g.stroke(); }
  }
  const [syx, syy] = toS(...world(YOU.r, YOU.c));
  if (wave > 0) { g.strokeStyle = `rgba(${GOLD},${0.35 * (1 - clamp(wave / 16))})`; g.lineWidth = 1.5; g.beginPath(); g.arc(syx, syy, wave * z, 0, 7); g.stroke(); }
  return { tags: WINS.slice(0, 3).map(([r, c]) => toS(...world(r, c))) };
}

// ------------------------------------------------------------------ the scene: scroll progress k in [0,1] drives the camera and the captions
const lenis = calm ? null : new Lenis({ duration: 1.2, easing: (u) => Math.min(1, 1.001 - Math.pow(2, -10 * u)), smoothWheel: true });
const scene = $("scene"), cv = $("z"), acct = $("acct"), nav = $("nav"), paper = $("paper"), stage = $("stage"), cue = $("cue");
const caps = [...document.querySelectorAll("#cap .c")], prog = [...document.querySelectorAll("#prog i")];
const CH = [[0, 0.12], [0.12, 0.26], [0.26, 0.4], [0.4, 0.54], [0.54, 0.72], [0.72, 0.84], [0.84, 1]];
const youW = world(YOU.r, YOU.c), winW = world(WIN.r, WIN.c);
let tagData = [["41,208,113", "$10.22"], ["7,930,552", "$5.11"], ["66,017,480", "$3.40"]];
const tags = tagData.map(() => { const t = document.createElement("div"); t.className = "tag"; stage.appendChild(t); return t; });
function labelTags() {
  tags.forEach((t, i) => {
    const [e, p] = tagData[i] || [];
    t.replaceChildren();
    if (!e) return;
    const dot = document.createElement("span"); dot.className = "dot"; dot.textContent = "●";
    const won = document.createElement("span"); won.className = "won"; won.textContent = ` · won ${p}`;
    t.append(dot, ` Entry ${e} `, won);
  });
}
labelTags();

function cameraAt(k) {
  const z1 = lerp(14, 2.2, ss(0.05, 0.26, k)), z2 = lerp(z1, 1.25, ss(0.26, 0.4, k)), z3 = lerp(z2, 3.2, ss(0.72, 0.8, k)), z = lerp(z3, 14, ss(0.86, 0.99, k));
  const f = ss(0.72, 0.8, k) * (1 - ss(0.86, 0.96, k));
  const side = innerWidth > 900 ? ((1 - ss(0.1, 0.26, k)) * (innerWidth * 0.24)) / (z * SP) : 0;
  // desktop: the card rises a little at the end; phones: the account's dot sits under the card at the foot of the screen
  const lift = innerWidth > 900 ? (ss(0.88, 0.99, k) * (innerHeight * 0.13)) / (z * SP) : (-(1 - ss(0.05, 0.2, k)) * (innerHeight * 0.33)) / (z * SP);
  const focus = [lerp(youW[0], winW[0], f) - side, lerp(youW[1], winW[1], f) + lift];
  const wave = k > 0.56 && k < 0.72 ? ((k - 0.56) / 0.16) * 14 : -1;
  const pickAt = (d) => (k > 0.58 ? Math.max(0, (k - 0.58 - (d / 14) * 0.11) / 0.08) : 0);
  return { z, focus, wave, pickAt, dim: 0.38 * (1 - ss(0.88, 0.96, k)), rings: ss(0.12, 0.26, k) * (1 - ss(0.86, 0.92, k)), youGold: k < 0.54, fadeAll: ss(0.88, 0.96, k) };
}
function frame() {
  const r = scene.getBoundingClientRect(); const k = calm ? 1 : clamp(-r.top / (r.height - innerHeight));
  const cam = cameraAt(k); const pos = drawField(cv, cam, performance.now() / 1000);
  const sk = ss(0.03, 0.14, k) * (1 - ss(0.88, 0.99, k)); const s = Math.max(0.02, 1 - sk), o = 1 - ss(0.07, 0.13, k) + ss(0.9, 0.97, k);
  const sideP = innerWidth > 900 ? (1 - ss(0.1, 0.26, k)) * 24 : 0;
  if (innerWidth > 900) { acct.style.left = 50 + sideP + "%"; acct.style.top = 50 - 13 * ss(0.88, 0.99, k) + "%"; acct.style.transform = `translate(-50%,-50%) scale(${s})`; }
  else { // phones: the card sits under the words (orbit.css), and comes back at the top of the last screen
    const end = ss(0.86, 0.99, k) > 0; acct.style.left = "50%"; acct.style.top = end ? "14%" : "auto"; acct.style.bottom = end ? "auto" : ""; acct.style.transform = `translate(-50%,0) scale(${s})`;
  } acct.style.opacity = o; acct.style.visibility = o > 0.01 ? "visible" : "hidden";
  caps.forEach((c, i) => {
    const [a, b] = CH[i]; const w = 0.022; // each caption is fully readable for most of its chapter
    const v = i === 0 ? 1 - ss(b - 0.04, b, k) : i === caps.length - 1 ? ss(a, a + w, k) : ss(a, a + w, k) * (1 - ss(b - w, b, k));
    c.style.opacity = v; c.style.filter = `blur(${(1 - v) * 3}px)`; c.style.transform = `translateY(${(1 - v) * 10}px)`; c.style.pointerEvents = v > 0.5 && i === 0 ? "auto" : "none";
  });
  prog.forEach((p, i) => { const [a, b] = CH[i]; p.style.setProperty("--k", clamp((k - a) / (b - a))); });
  const showTags = k > 0.63 && k < 0.84;
  tags.forEach((t, i) => {
    const [x, y] = pos.tags[i]; const on = showTags && tagData[i] && x > 0 && x < cv.clientWidth && (i === 0 || k < 0.72);
    t.style.opacity = on ? 1 : 0; const flip = x > cv.clientWidth - 260;
    t.style.left = flip ? "auto" : x + 16 + "px"; t.style.right = flip ? cv.clientWidth - x + 16 + "px" : "auto"; t.style.top = y - 10 + "px";
  });
  nav.classList.toggle("light", paper.getBoundingClientRect().top < 70);
  cue.style.opacity = 1 - ss(0.005, 0.04, k);
  if (!calm) requestAnimationFrame(frame);
}
function raf(t) { lenis && lenis.raf(t); requestAnimationFrame(raf); }
requestAnimationFrame(raf); frame();
if (calm) addEventListener("resize", frame);

// anchors through lenis
document.querySelectorAll('a[href^="#"]').forEach((a) =>
  a.addEventListener("click", (e) => {
    const el = document.querySelector(a.getAttribute("href")); if (!el) return;
    e.preventDefault(); lenis ? lenis.scrollTo(el, { offset: -72 }) : el.scrollIntoView();
  })
);
// reveals
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.25 });
  document.querySelectorAll(".rv").forEach((el) => io.observe(el));
} else document.querySelectorAll(".rv").forEach((el) => el.classList.add("in"));

// ------------------------------------------------------------------ the draw card
const card = $("card");
const hidden = (el) => (el.textContent = el.dataset.settle.replace(/[0-9a-f]/g, "·"));
function settle(el, ms) {
  const text = el.dataset.settle; const pool = /[a-f]/.test(text) ? "0123456789abcdef" : "0123456789"; const t0 = performance.now();
  if (calm) return (el.textContent = text);
  (function tick(t) {
    const k = Math.min(1, (t - t0) / ms), fixed = Math.floor(k * text.length);
    el.textContent = text.slice(0, fixed) + text.slice(fixed).replace(/[0-9a-f]/g, () => pool[(Math.random() * pool.length) | 0]);
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
}
let played = false;
function play() {
  const li = card.querySelectorAll("li"), end = card.querySelector(".end"); const at = calm ? 0 : 1;
  card.querySelectorAll("[data-settle]").forEach(hidden);
  setTimeout(() => { li[0].classList.add("on"); settle(li[0].querySelector("[data-settle]"), 1400); }, 300 * at);
  setTimeout(() => { li[1].classList.add("on"); settle(li[1].querySelector("[data-settle]"), 1800); }, 2000 * at);
  const picks = li[2].querySelectorAll("[data-settle]"); setTimeout(() => li[2].classList.add("on"), 4200 * at);
  picks.forEach((b, i) => setTimeout(() => settle(b, 700), (4200 + i * 450) * at));
  setTimeout(() => end.classList.add("on"), (4200 + picks.length * 450 + 500) * at);
}
card.querySelectorAll("[data-settle]").forEach(hidden);
if ("IntersectionObserver" in window) new IntersectionObserver((es) => { if (!es[0].isIntersecting || played) return; played = true; play(); }, { threshold: 0.45 }).observe(card);
else play();
$("replay").addEventListener("click", () => { card.querySelectorAll("li,.end").forEach((x) => x.classList.remove("on")); play(); });

// ------------------------------------------------------------------ real figures, when the app's feed can be read from here
async function feed() {
  const base = String(built.settings?.appUrl || "https://app.winplutos.tech").replace(/\/$/, "");
  let data;
  try {
    const r = await fetch(`${base}/api/public/draws`, { headers: { Accept: "application/json" } });
    if (!r.ok) return;
    data = await r.json();
  } catch { return; } // the browser can't read it from this site: the sample stays, labelled as one
  const draws = (data?.draws || []).filter((d) => d.status === "drawn" && d.random_value);
  const next = data?.next;
  if (next?.end_ts) { $("acctNext").textContent = shortDate(next.end_ts); $("pNext").textContent = shortDate(next.end_ts); $("pNextSub").textContent = `in ${daysUntil(next.end_ts)} days`; }
  else { $("pNext").textContent = "Being prepared"; }
  $("pCount").textContent = String(draws.length);
  const last = draws[0];
  if (!last) { $("pLast").textContent = "Not yet"; $("pLastSub").textContent = "the first draw is still to come"; $("panel").hidden = false; return; }
  const total = last.prizes.reduce((s, p) => s + p.amount_cents, 0);
  const n = last.prizes.length;
  $("pLast").textContent = `${n} prize${n === 1 ? "" : "s"}`; $("pLastSub").textContent = `totalling ${usd(total)}`; $("panel").hidden = false;
  $("capWins").textContent = n > 1 ? `The last draw paid ${n} prizes.` : "";
  // the public number section: the drand round of the last draw, when the feed names it
  const m = /(\d{5,})/.exec(String(last.random_source || ""));
  if (m) { $("numRound").textContent = m[1]; $("numRound2").textContent = m[1]; $("numWhen").textContent = `# the first number published after the fingerprint of ${dateOf(last.end_ts)}`; }
  $("numRand").textContent = `"${last.random_value}"`;
  // the card plays the real draw
  const tagged = last.prizes.filter((p) => p.ticket);
  nWins = Math.max(1, Math.min(WINS.length, n));
  winSet = new Map(WINS.slice(0, nWins).map(([r, c], i) => [r * 1000 + c, i]));
  tagData = tagged.slice(0, 3).map((p) => [nice(p.ticket), usd(p.amount_cents)]); labelTags();
  $("cardTitle").textContent = `Draw of ${dateOf(last.end_ts)}`;
  $("cardPrint").dataset.settle = String(last.fingerprint); $("cardRand").dataset.settle = String(last.random_value);
  const picks = $("picks"); picks.replaceChildren();
  tagged.slice(0, 6).forEach((p) => {
    const row = document.createElement("div"); const l = document.createElement("span"); const b = document.createElement("b"); b.dataset.settle = nice(p.ticket);
    l.append("Entry ", b); const amt = document.createElement("span"); amt.textContent = usd(p.amount_cents); row.append(l, amt); picks.appendChild(row);
  });
  $("cardTotal").textContent = `${n} prize${n === 1 ? "" : "s"} totalling ${usd(total)}`; $("cardShown").textContent = tagged.length > 6 ? `6 of ${n} shown` : "";
  card.dataset.sample = "0";
  card.querySelectorAll("li,.end").forEach((x) => x.classList.remove("on")); card.querySelectorAll("[data-settle]").forEach(hidden);
  if (played) play();
}
feed();

// ------------------------------------------------------------------ the waitlist (the same Google Sheet as before)
let settingsPromise;
async function waitlistUrl() {
  settingsPromise ||= fetch("./kairos-settings.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const url = String((await settingsPromise).waitlistUrl || built.settings?.waitlistUrl || "").trim();
  return /^https:\/\//.test(url) ? url : "";
}
function waitlist() {
  const form = $("waitlistForm");
  const rules = [
    ["wlName", (v) => v.length > 0, "Please enter your name."],
    ["wlEmail", (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Please enter a valid email address."],
    ["wlPhone", (v) => v.replace(/\D/g, "").length >= 10, "Please enter a phone number with its area code."],
  ];
  const failed = (msg) => ($("wlError").textContent = msg);
  rules.forEach(([id]) => $(id).addEventListener("input", () => { $(id).removeAttribute("aria-invalid"); failed(""); }));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    failed("");
    const bad = rules.filter(([id, ok]) => !ok($(id).value.trim()));
    if (bad.length) { bad.forEach(([id]) => $(id).setAttribute("aria-invalid", "true")); failed(bad[0][2]); return $(bad[0][0]).focus(); }
    if (form["bot-field"]?.value) return; // filled in by a bot, not a person
    if (form.dataset.sent) return; // one sign-up per visit is plenty
    const name = form.name.value.trim();
    const btn = $("wlSubmit");
    const busy = (on) => { btn.disabled = on; $("wlSubmitText").textContent = on ? "Adding you" : "Get an invite"; };
    busy(true);
    try {
      const body = new URLSearchParams(new FormData(form)).toString();
      const headers = { "Content-Type": "application/x-www-form-urlencoded" };
      const url = await waitlistUrl();
      if (!url) throw new Error("no waitlist address");
      // Google doesn't let the page read the reply, so a sent request counts as success.
      await fetch(url, { method: "POST", mode: "no-cors", headers, body });
      form.dataset.sent = "1";
      $("wlFirst").textContent = name.split(" ")[0];
      form.hidden = true;
      $("wlDone").hidden = false;
      $("wlDoneTitle").focus({ preventScroll: true });
    } catch (x) {
      console.error(x);
      failed("That didn't send. Please try again in a moment.");
    } finally {
      busy(false);
    }
  });
}
waitlist();

// ------------------------------------------------------------------ footer: the field in navy ink under the wordmark
const mega = $("mega");
(function tickMega() {
  const dpr = Math.min(2, devicePixelRatio || 1), W = mega.clientWidth, H = mega.clientHeight;
  if (W && mega.width !== W * dpr) { mega.width = W * dpr; mega.height = H * dpr; }
  const g = mega.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const t = performance.now() / 1000;
  for (let r = 0; r < Math.ceil(H / 48) + 1; r++) for (let c = 0; c < Math.ceil(W / 48) + 1; c++) {
    const i = r * 1000 + c; const x = c * 48 + (rnd(i + 1) - 0.5) * 20, y = r * 48 + (rnd(i + 2) - 0.5) * 20 + Math.sin(t * 0.25 + i) * 1.5;
    const win = r === 2 && c === Math.floor((W / 48) * 0.72);
    g.fillStyle = win ? `rgba(${GOLD},1)` : `rgba(${NAVY},.35)`; g.beginPath(); g.arc(x, y, win ? 4 : 2.2, 0, 7); g.fill();
    g.strokeStyle = win ? `rgba(${GOLD},.8)` : `rgba(${NAVY},.14)`; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke();
  }
  if (!calm) requestAnimationFrame(tickMega);
})();

// ------------------------------------------------------------------ the field of hex behind the public number: decorative, random, redrawn slowly
const hexfield = $("hexfield");
if (hexfield) {
  const cell = () => Array.from({ length: 6 }, () => "0123456789ABCDEF"[(Math.random() * 16) | 0]).join("");
  const draw = () => { const cols = Math.ceil(hexfield.clientWidth / 66) || 12; let s = ""; for (let r = 0; r < 20; r++) s += Array.from({ length: cols }, cell).join("  ") + "\n"; hexfield.textContent = s; };
  draw(); if (!calm) setInterval(draw, 1100);
}
