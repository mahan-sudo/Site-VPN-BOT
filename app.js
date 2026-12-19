"use strict";

/*
 * Storefront logic.
 *   apiBaseUrl set   -> live mode: catalog, login, purchase, payments, services and tickets
 *                       all come from the bot's backend (assets/js/api.js).
 *   apiBaseUrl empty -> demo mode: the original static demo data, nothing is sent anywhere.
 * The markup and styles are unchanged; this file only fills them with real data.
 */

const cfg = Object.assign({}, window.STORE_CONFIG || {}, window.STORE_RUNTIME || {});
const API = window.StoreAPI;
const LIVE = !!(API && API.enabled);

/* ---------- demo data (demo mode only) ---------- */
const DEMO_COUNTRIES = [
  { id: "tr", name: "ترکیه", tag: "تانل پرسرعت • V2ray • Wireguard" },
  { id: "de", name: "آلمان", tag: "تانل پرسرعت • V2ray • Wireguard" },
  { id: "nl", name: "هلند", tag: "تانل پرسرعت • V2ray" },
  { id: "us", name: "آمریکا", tag: "تانل پرسرعت • V2ray • Ai" },
  { id: "pl", name: "لهستان", tag: "تانل پرسرعت • V2ray • Ai" },
  { id: "ua", name: "اوکراین", tag: "تانل پرسرعت • V2ray • Web" },
  { id: "ca", name: "کانادا", tag: "تانل پرسرعت • V2ray" },
  { id: "gb", name: "بریتانیا", tag: "تانل پرسرعت • V2ray" },
  { id: "fr", name: "فرانسه", tag: "تانل پرسرعت • V2ray" },
  { id: "al", name: "آلبانی", tag: "تانل پرسرعت • V2ray • Web" },
];
const DEMO_CATEGORIES = [
  {
    id: "volume", title: "حجمی ویژه", icon: "bolt", color: "orange",
    desc: "هم وایرگارد، هم ویتوری و هم پروکسی تلگرام توی ساب‌تون هست.",
    plans: [
      { id: "v10", badge: "10", unit: "گیگ", name: "۱۰ گیگ", note: "۳۰ روزه", price: 50000 },
      { id: "v20", badge: "20", unit: "گیگ", name: "۲۰ گیگ", note: "۳۰ روزه", price: 90000, tag: "پیشنهاد ما" },
      { id: "v50", badge: "50", unit: "گیگ", name: "۵۰ گیگ", note: "۶۰ روزه", price: 200000 },
      { id: "v100", badge: "100", unit: "گیگ", name: "۱۰۰ گیگ", note: "۹۰ روزه", price: 360000 },
    ],
  },
  {
    id: "time", title: "زمانی نامحدود", icon: "infinity", color: "purple",
    desc: "حجم نامحدود برای استفاده روزمره؛ مدت رو خودت انتخاب کن.",
    plans: [
      { id: "t30", badge: "30", unit: "روز", name: "یک ماهه نامحدود", note: "مناسب استفاده روزانه", price: 150000 },
      { id: "t90", badge: "90", unit: "روز", name: "سه ماهه نامحدود", note: "به‌صرفه‌تر", price: 390000, tag: "پیشنهاد ما" },
    ],
  },
  {
    id: "gaming", title: "گیمینگ", icon: "game", color: "green",
    desc: "سرورهای کم‌پینگ آلمان و ترکیه برای بازی آنلاین.",
    plans: [
      { id: "g10", badge: "10", unit: "گیگ", name: "گیمینگ ۱۰ گیگ", note: "پینگ پایین", price: 65000 },
      { id: "g30", badge: "30", unit: "گیگ", name: "گیمینگ ۳۰ گیگ", note: "پینگ پایین", price: 170000, tag: "پیشنهاد ما" },
    ],
  },
];

/* ---------- state ---------- */
const catalog = { countries: [], error: "", loaded: false };
const state = {
  view: "home", countryId: null, categoryId: null, planId: null,
  wallet: 0, discount: 0, discountCode: "",
  user: null, botUsername: "", widgetEnabled: false, infoLoaded: false,
  pay: null, op: null, servicesPage: 1,
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const faNum = (n) => Number(n).toLocaleString("fa-IR");
const faPrice = (n) => Number(n).toLocaleString("en-US");
const escapeHtml = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.textContent; btn.disabled = true; if (label) btn.textContent = label; }
  else { btn.disabled = false; if (btn.dataset.label) { btn.textContent = btn.dataset.label; delete btn.dataset.label; } }
}

function botUrl() {
  if (cfg.telegramBotUrl && cfg.telegramBotUrl !== "#") return cfg.telegramBotUrl;
  return state.botUsername ? "https://t.me/" + state.botUsername : "";
}
function openBot() {
  const url = botUrl();
  if (url) window.open(url, "_blank", "noopener");
  else toast("لینک ربات هنوز تنظیم نشده.");
}

/* ---------- catalog model ---------- */
const FLAGS = {
  "ترکیه": "tr", "آلمان": "de", "هلند": "nl", "آمریکا": "us", "ایالات متحده": "us", "لهستان": "pl",
  "اوکراین": "ua", "کانادا": "ca", "بریتانیا": "gb", "انگلیس": "gb", "انگلستان": "gb", "فرانسه": "fr", "آلبانی": "al",
};
function flagFor(name) {
  const n = String(name || "");
  const hit = Object.keys(FLAGS).find((k) => n.includes(k));
  return "assets/img/" + (hit ? "flags/" + FLAGS[hit] + ".webp" : "logo.webp");
}

const CAT_STYLES = [["bolt", "orange"], ["infinity", "purple"], ["game", "green"], ["bolt", "blue"], ["infinity", "grey"]];

function mapPlan(p) {
  const gb = Number(p.traffic_gb) || 0;
  const days = Number(p.time_days) || 0;
  const note = [days > 0 ? faNum(days) + " روزه" : "بدون محدودیت زمانی", String(p.description || "").trim()].filter(Boolean).join(" • ");
  return {
    id: String(p.id),
    badge: gb > 0 ? String(gb) : "∞",
    unit: gb > 0 ? "گیگ" : "نامحدود",
    name: String(p.name),
    note: note.length > 72 ? note.slice(0, 69) + "…" : note,
    price: Math.round(Number(p.price) || 0),
    fxQuote: p.fx_quote || "",
  };
}

function mapCountry(c) {
  const cats = (c.categories && c.categories.length) ? c.categories : [{ id: "all", name: "همه پلن‌ها", plans: c.plans || [] }];
  return {
    id: String(c.id),
    name: String(c.name),
    tag: cfg.serverTag || "تانل پرسرعت",
    askUsername: !!c.is_username,
    usernameRequired: !!c.is_username_required,
    categories: cats.map((cat, i) => ({
      id: String(cat.id),
      title: String(cat.name),
      icon: CAT_STYLES[i % CAT_STYLES.length][0],
      color: CAT_STYLES[i % CAT_STYLES.length][1],
      desc: "پلن‌های موجود برای سرور " + c.name,
      plans: (cat.plans || []).map(mapPlan),
    })),
  };
}

async function loadCatalog() {
  if (!LIVE) {
    catalog.countries = DEMO_COUNTRIES.map((c) => Object.assign({}, c, { categories: DEMO_CATEGORIES }));
    catalog.loaded = true;
    if (!state.countryId) state.countryId = catalog.countries[0].id;
    return;
  }
  try {
    const env = await API.web("catalog");
    catalog.countries = ((env.obj && env.obj.countries) || []).map(mapCountry);
    catalog.error = "";
  } catch (e) {
    catalog.countries = [];
    catalog.error = e.message || "دریافت لیست سرورها ناموفق بود.";
  }
  catalog.loaded = true;
  if (!catalog.countries.find((c) => c.id === state.countryId)) state.countryId = catalog.countries[0] ? catalog.countries[0].id : null;
}

const currentCountry = () => catalog.countries.find((c) => c.id === state.countryId) || catalog.countries[0] || null;
const currentCategory = () => { const c = currentCountry(); return c ? c.categories.find((x) => x.id === state.categoryId) || null : null; };
const currentPlan = () => { const c = currentCategory(); return c ? c.plans.find((p) => p.id === state.planId) || null : null; };
function payable() {
  const p = currentPlan();
  return p ? Math.max(0, p.price - state.discount) : 0;
}

/* ---------- navigation ---------- */
function showView(view) {
  state.view = view;
  if (view === "buy") showCategories();
  $$("[data-view]").forEach((el) => {
    const active = el.dataset.view === view;
    el.hidden = !active;
    el.classList.toggle("is-active", active);
  });
  $$("[data-nav]").forEach((el) => el.classList.toggle("is-active", el.dataset.nav === view));
  window.scrollTo({ top: 0, behavior: "smooth" });
  history.replaceState(null, "", "#" + view);
  if (view === "services") loadServices(true);
  if (view === "support") loadTickets();
}
document.addEventListener("click", (e) => {
  const nav = e.target.closest("[data-nav]");
  if (nav) { e.preventDefault(); showView(nav.dataset.nav); }
});

/* ---------- home ---------- */
function renderServers() {
  const list = catalog.countries;
  const grid = $("#serverGrid");
  const n = list.length;
  if (n) {
    const text = faNum(n) + " سرور پرقدرت آنلاین";
    $("#serverCountText").textContent = text;
    $("#serverSubtitle").textContent = text;
    $("#factLocations").textContent = faNum(n);
  }
  if (!n) {
    grid.innerHTML = `<p class="muted">${escapeHtml(catalog.error || "فعلاً سروری برای نمایش نیست.")}</p>`;
    return;
  }
  grid.innerHTML = list.map((s) => `
    <button class="server-card" type="button" data-server="${escapeHtml(s.id)}" style="--flag:url('${flagFor(s.name)}')">
      <span class="server-text"><strong>${escapeHtml(s.name)}</strong><small>${escapeHtml(s.tag)}</small></span>
    </button>`).join("");
  $$("[data-server]").forEach((el) => el.addEventListener("click", () => {
    state.countryId = el.dataset.server;
    state.categoryId = null;
    showView("buy");
    renderBuy();
  }));
}

/* ---------- buy ---------- */
const CAT_ICONS = {
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z"/></svg>',
  infinity: '<span class="cat-infinity" aria-hidden="true">∞</span>',
  game: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M7 8h10a5 5 0 0 1 4.9 6l-.7 3a3 3 0 0 1-5.3 1.6L14.5 17h-5l-1.4 1.6A3 3 0 0 1 2.8 17l-.7-3A5 5 0 0 1 7 8zm1 3v2H6v2h2v2h2v-2h2v-2h-2v-2H8zm9.5.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm2.5 2.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/></svg>',
};

function renderCountryChips() {
  const box = $("#countryChips");
  const list = catalog.countries;
  box.hidden = list.length < 2;
  if (list.length < 2) return;
  const cur = currentCountry();
  box.innerHTML = list.map((c) => `<button class="topic-chip ${cur && c.id === cur.id ? "is-active" : ""}" type="button" data-country="${escapeHtml(c.id)}">${escapeHtml(c.name)}</button>`).join("");
  $$("[data-country]", box).forEach((el) => el.addEventListener("click", () => {
    state.countryId = el.dataset.country;
    state.categoryId = null;
    showCategories();
    renderBuy();
  }));
}

function renderCategories() {
  const country = currentCountry();
  const cats = country ? country.categories.filter((c) => c.plans.length) : [];
  const empty = $("#catalogEmpty");
  empty.hidden = cats.length > 0;
  if (!cats.length) {
    $("#catalogEmptyTitle").textContent = catalog.error ? "دریافت پلن‌ها ناموفق بود" : "پلنی موجود نیست";
    $("#catalogEmptyText").textContent = catalog.error || "به‌زودی پلن‌های جدید اضافه می‌شن.";
  }
  $("#categoryList").innerHTML = cats.map((c) => {
    const from = Math.min(...c.plans.map((x) => x.price));
    return `
    <button class="category-row" type="button" data-category="${escapeHtml(c.id)}">
      <span class="cat-icon cat-icon-${c.color}" aria-hidden="true">${CAT_ICONS[c.icon] || ""}</span>
      <span class="cat-main"><strong>${escapeHtml(c.title)}</strong>
      <small>${faNum(c.plans.length)} پلن • از ${faPrice(from)} تومان</small></span>
      <span class="chevron" aria-hidden="true">‹</span>
    </button>`;
  }).join("");
  $$("[data-category]").forEach((el) => el.addEventListener("click", () => openCategory(el.dataset.category)));
}
function openCategory(id) {
  state.categoryId = id;
  const cat = currentCategory();
  if (!cat || !cat.plans.length) return;
  state.planId = cat.plans[0].id;
  state.discount = 0;
  state.discountCode = "";
  $("#buyCategories").hidden = true;
  $("#buyPlans").hidden = false;
  renderPlans(); renderSummary();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function showCategories() {
  $("#buyCategories").hidden = false;
  $("#buyPlans").hidden = true;
}
function renderPlans() {
  const cat = currentCategory();
  if (!cat) return;
  $("#categoryTitle").textContent = cat.title;
  $("#categoryDesc").textContent = cat.desc;
  $("#planList").innerHTML = cat.plans.map((p) => `
    <button class="plan-card ${p.id === state.planId ? "is-selected" : ""}" type="button"
      data-plan="${escapeHtml(p.id)}" aria-pressed="${p.id === state.planId}">
      <span class="plan-badge"><strong>${escapeHtml(p.badge)}</strong><small>${escapeHtml(p.unit)}</small></span>
      <span class="plan-main"><strong>${escapeHtml(p.name)}${p.tag ? `<span class="plan-tag">${escapeHtml(p.tag)}</span>` : ""}</strong><small>${escapeHtml(p.note)}</small></span>
      <span class="plan-price"><strong>${faPrice(p.price)}</strong><small>تومان</small></span>
      <span class="plan-radio" aria-hidden="true"></span>
    </button>`).join("");
  $$("[data-plan]").forEach((el) => el.addEventListener("click", () => {
    state.planId = el.dataset.plan;
    state.discount = 0;
    state.discountCode = "";
    renderPlans(); renderSummary();
  }));
}
function renderSummary() {
  const p = currentPlan();
  $("#summaryPlan").textContent = p ? p.name : "—";
  $("#summaryPrice").textContent = faPrice(payable());
}
function renderBuy() {
  renderCountryChips();
  renderCategories();
  if (!$("#buyPlans").hidden) { renderPlans(); renderSummary(); }
}
$("#backToCategories").addEventListener("click", showCategories);

/* ---------- sheet ---------- */
const STEPS = ["checkout", "payment", "login", "success", "service", "ticket"];
function openSheet(step) {
  $("#sheetBackdrop").hidden = false;
  $("#sheet").hidden = false;
  STEPS.forEach((s) => { const el = $("#" + s + "Step"); if (el) el.hidden = s !== step; });
  document.body.style.overflow = "hidden";
}
function closeSheet() {
  abandonPayment();
  $("#sheetBackdrop").hidden = true;
  $("#sheet").hidden = true;
  document.body.style.overflow = "";
}
$("#sheetClose").addEventListener("click", closeSheet);
$("#sheetBackdrop").addEventListener("click", closeSheet);
$("#checkoutCancel").addEventListener("click", closeSheet);
$("#paymentCancel").addEventListener("click", closeSheet);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  const text = b.dataset.copy;
  try { await navigator.clipboard.writeText(text); toast("کپی شد."); } catch (_) { toast(text); }
});
$$("[data-copy-target]").forEach((btn) => btn.addEventListener("click", async () => {
  const text = document.getElementById(btn.dataset.copyTarget).textContent.trim();
  try { await navigator.clipboard.writeText(text); toast("کپی شد."); }
  catch (_) { toast(text); }
}));

/* ---------- auth ---------- */
const isAuthed = () => !LIVE || !!API.token.get();

function updateWalletPill() {
  const authed = isAuthed();
  $("#walletBalance").textContent = authed ? faNum(state.wallet) : "ورود";
  const unit = $("#walletPill small");
  if (unit) unit.hidden = !authed;
}

async function refreshUser() {
  if (!LIVE || !API.token.get()) return;
  try {
    const env = await API.call("user_info");
    state.user = env.obj || {};
    state.wallet = Number(state.user.balance) || 0;
  } catch (e) {
    if (e.code !== "AUTH") toast(e.message);
  }
  updateWalletPill();
}

let loginAfter = null;
function requireAuth(after) {
  if (isAuthed()) return true;
  openLogin(after);
  return false;
}

function resetLoginForm() {
  $("#loginIdForm").hidden = false;
  $("#loginCodeForm").hidden = true;
  $("#loginGate").hidden = true;
  $("#loginCode").value = "";
}

async function loadWebInfo() {
  if (!LIVE || state.infoLoaded) return;
  try {
    const env = await API.web("info");
    state.infoLoaded = true;
    state.botUsername = env.bot_username || "";
    state.widgetEnabled = !!env.widget_enabled;
    if (botUrl()) $("#loginBotLink").href = botUrl();
    mountTelegramWidget();
  } catch (_) { /* login by code still works */ }
}

function mountTelegramWidget() {
  const host = $("#tgWidget");
  if (!state.widgetEnabled || !state.botUsername || host.childElementCount) return;
  window.onTelegramAuth = async (user) => {
    try { handleLoginResult(await API.telegramLogin(user)); }
    catch (e) { toast(e.message); }
  };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://telegram.org/js/telegram-widget.js?22";
  s.setAttribute("data-telegram-login", state.botUsername);
  s.setAttribute("data-size", "large");
  s.setAttribute("data-radius", "12");
  s.setAttribute("data-onauth", "onTelegramAuth(user)");
  s.setAttribute("data-request-access", "write");
  host.appendChild(s);
}

function openLogin(after) {
  loginAfter = after || null;
  resetLoginForm();
  openSheet("login");
  loadWebInfo();
  if (botUrl()) $("#loginBotLink").href = botUrl();
}

let loginIdentifier = "";
$("#loginSend").addEventListener("click", async () => {
  const id = $("#loginId").value.trim();
  if (!id) { toast("آیدی عددی یا یوزرنیم تلگرامت رو بنویس."); return; }
  const btn = $("#loginSend");
  setBusy(btn, true, "در حال ارسال…");
  try {
    const env = await API.otpRequest(id);
    loginIdentifier = id;
    $("#loginIdForm").hidden = true;
    $("#loginCodeForm").hidden = false;
    $("#loginCodeHint").textContent = env.msg || "کد ۶ رقمی توی تلگرام برات فرستاده شد.";
    $("#loginCode").focus();
  } catch (e) { toast(e.message); }
  finally { setBusy(btn, false); }
});
$("#loginId").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#loginSend").click(); });
$("#loginBack").addEventListener("click", resetLoginForm);
$("#loginCode").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#loginVerify").click(); });
$("#loginVerify").addEventListener("click", async () => {
  const code = $("#loginCode").value.trim();
  if (code.length < 6) { toast("کد ۶ رقمی رو کامل وارد کن."); return; }
  const btn = $("#loginVerify");
  setBusy(btn, true, "در حال بررسی…");
  try { handleLoginResult(await API.otpVerify(loginIdentifier, code)); }
  catch (e) { toast(e.message); }
  finally { setBusy(btn, false); }
});

function handleLoginResult(r) {
  if (r.ok) { afterLogin(); return; }
  const box = $("#loginGate");
  box.hidden = false;
  if (r.gate === "force_join") {
    box.innerHTML = escapeHtml(r.msg || "برای ادامه توی کانال‌های زیر عضو شو و دوباره وارد شو.") + "<br>" +
      (r.channels || []).map((c) => `<a class="text-link" href="${escapeHtml(c.link)}" target="_blank" rel="noopener">${escapeHtml(c.title)}</a>`).join(" • ");
  } else {
    box.textContent = (r.msg || "برای ادامه، شماره موبایلت باید تأیید بشه.") + " این مرحله فقط داخل ربات تلگرام انجام می‌شه؛ بعدش دوباره وارد شو.";
  }
}

async function afterLogin() {
  const next = loginAfter;
  loginAfter = null;
  closeSheet();
  await Promise.all([refreshUser(), loadCatalog()]);
  renderServers(); renderBuy(); updateWalletPill(); refreshFreeTest();
  if (state.view === "services") loadServices(true);
  if (state.view === "support") loadTickets();
  toast("وارد شدی.");
  if (next) next();
}

function logout() {
  API.token.clear();
  state.wallet = 0; state.user = null;
  updateWalletPill();
  loadCatalog().then(() => { renderServers(); renderBuy(); });
  showView("home");
  toast("از حساب خارج شدی.");
}
$("#logoutBtn").addEventListener("click", logout);
$("#servicesLoginBtn").addEventListener("click", () => openLogin(() => loadServices(true)));
window.addEventListener("store:auth-lost", () => {
  state.wallet = 0; state.user = null;
  updateWalletPill();
  if (state.view === "services") loadServices(true);
});

/* ---------- checkout ---------- */
function renderCheckout() {
  const p = currentPlan();
  const due = payable();
  const shortfall = Math.max(0, due - state.wallet);
  $("#checkoutPrice").textContent = faPrice(due);
  $("#checkoutPlan").textContent = p ? p.name : "—";
  $("#checkoutWallet").textContent = faPrice(state.wallet);
  $("#checkoutShortfall").textContent = faPrice(shortfall);
  $("#payBtn").textContent = shortfall > 0 ? "شارژ کیف پول و خرید" : "پرداخت از کیف پول و خرید";
  const country = currentCountry();
  const ask = LIVE && country && country.askUsername;
  $("#usernameBox").hidden = !ask;
  if (ask) $("#usernameBox .form-label").textContent = country.usernameRequired ? "نام کاربری سرویس" : "نام کاربری سرویس (اختیاری)";
  if (!LIVE) {
    $("#paymentShortfall").textContent = faPrice(shortfall) + " تومان";
    $("#payAmount").textContent = faPrice(shortfall);
    $("#payAmountRial").textContent = faPrice(shortfall * 10) + " ریال";
    $("#payAmountRaw").textContent = String(shortfall * 10);
    $("#cardNumber").textContent = cfg.cardNumber || "شماره کارت فروشگاه";
    $("#cardHolder").textContent = "به نام: " + (cfg.cardHolder || "...");
  }
}

$("#checkoutBtn").addEventListener("click", () => {
  if (!requireAuth(() => $("#checkoutBtn").click())) return;
  renderCheckout();
  openSheet("checkout");
});

$("#discountToggle").addEventListener("click", () => {
  const box = $("#discountBox");
  box.hidden = !box.hidden;
  $("#discountToggle").setAttribute("aria-expanded", String(!box.hidden));
  if (!box.hidden) $("#discountInput").focus();
});
$("#discountApply").addEventListener("click", async () => {
  if (!LIVE) { toast("در نسخه متصل، کد تخفیف از ربات بررسی می‌شود."); return; }
  const code = $("#discountInput").value.trim();
  const p = currentPlan();
  const country = currentCountry();
  if (!code || !p || !country) { toast("کد تخفیف رو وارد کن."); return; }
  const btn = $("#discountApply");
  setBusy(btn, true);
  try {
    const env = await API.call("discount_validate", { method: "POST", body: { code, context: "buy", product_code: p.id, code_panel: country.id, base_price: p.price } });
    const final = Number(env.obj && env.obj.final_price);
    state.discount = Number.isFinite(final) ? Math.max(0, p.price - final) : 0;
    state.discountCode = code;
    renderCheckout(); renderSummary();
    toast((env.obj && env.obj.message) || "کد تخفیف اعمال شد.");
  } catch (e) {
    state.discount = 0; state.discountCode = "";
    renderCheckout(); renderSummary();
    toast(e.message);
  } finally { setBusy(btn, false); }
});

function operationId(sig) {
  if (!state.op || state.op.sig !== sig) {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    state.op = { sig, id: Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") };
  }
  return state.op.id;
}

$("#payBtn").addEventListener("click", async () => {
  if (!LIVE) {
    if (payable() <= state.wallet) { toast("در نسخه نمایشی، خرید انجام نمی‌شود."); closeSheet(); }
    else { renderCheckout(); openSheet("payment"); }
    return;
  }
  await purchaseFlow();
});

let purchasing = false;
async function purchaseFlow() {
  if (purchasing) return;
  const p = currentPlan();
  const country = currentCountry();
  if (!p || !country) return;

  const username = $("#customUsername").value.trim();
  if (country.askUsername && (country.usernameRequired || username)) {
    if (!/^[A-Za-z0-9_.-]{3,40}$/.test(username)) {
      toast("نام کاربری معتبر نیست؛ فقط حروف انگلیسی، عدد و _ . - (۳ تا ۴۰ کاراکتر).");
      $("#customUsername").focus();
      return;
    }
  }

  const body = { country_id: country.id, service_id: p.id };
  if (username) body.custom_username = username;
  if (state.discountCode) body.discount_code = state.discountCode;
  if (p.fxQuote) body.fx_quote = p.fxQuote;
  body.operation_id = operationId(JSON.stringify([body.country_id, body.service_id, body.custom_username, body.discount_code]));

  const btn = $("#payBtn");
  purchasing = true;
  setBusy(btn, true, "در حال پردازش…");
  try {
    const res = await API.call("purchase", { method: "POST", body });
    if (res.requires_payment) { await startShortfallPayment(res); return; }
    state.op = null;
    await refreshUser();
    showSuccess(res.service, "سرویست ساخته شد و از کیف پولت پرداخت شد.");
  } catch (e) {
    handlePurchaseError(e, p);
  } finally {
    purchasing = false;
    setBusy(btn, false);
  }
}

function handlePurchaseError(e, plan) {
  const data = e.data && e.data.obj ? e.data.obj : {};
  if (e.status === 409 && data.code === "price_changed") {
    plan.price = Math.round(Number(data.price) || plan.price);
    plan.fxQuote = data.fx_quote || "";
    state.op = null;
    renderPlans(); renderSummary(); renderCheckout();
    toast((e.message || "قیمت تغییر کرده.") + " مبلغ جدید: " + faPrice(plan.price) + " تومان");
    return;
  }
  if (e.status === 409 && data.operation_id) {
    toast("این خرید قبلاً ثبت شده؛ از بخش سرویس‌ها پیگیری کن.");
    closeSheet(); showView("services");
    return;
  }
  if (e.code === "AUTH") { openLogin(); return; }
  toast(e.message || "خطا در انجام خرید");
}

/* ---------- payment (card to card / gateways) ---------- */
async function startShortfallPayment(res) {
  let ck = res.checkout || {};
  let external = Number(res.amount_due || ck.external_amount || 0);
  if (res.requires_wallet_choice) {
    const choice = ck.can_use_wallet ? "use" : "none";
    const amounts = (choice === "use" ? ck.use_wallet : ck.no_wallet) || {};
    const conf = await API.call("checkout_confirm", {
      method: "POST",
      body: {
        checkout_id: ck.checkout_id, choice,
        expected_wallet_amount: Number(amounts.wallet_amount || 0),
        expected_external_amount: Number(amounts.external_amount || 0),
      },
    });
    ck = (conf.obj && conf.obj.checkout) || ck;
    external = Number(ck.external_amount || 0);
  }
  state.pay = { mode: "purchase", checkoutId: ck.checkout_id || "", username: res.username || "", amount: external, orderId: null, receiptSent: false, methods: [], limits: null, last4: "", cardPhoto: null, verifyRequired: false };
  await openPayment();
}

$("#walletPill").addEventListener("click", () => {
  if (!LIVE) { renderCheckout(); openSheet("payment"); return; }
  if (!requireAuth(() => $("#walletPill").click())) return;
  state.pay = { mode: "topup", checkoutId: "", username: "", amount: 0, orderId: null, receiptSent: false, methods: [], limits: null, last4: "", cardPhoto: null, verifyRequired: false };
  openPayment();
});

function paymentBoxes({ methods, topup, card }) {
  $("#methodBox").hidden = !methods;
  $("#topupBox").hidden = !topup;
  $("#payCard").hidden = !card;
}

async function openPayment() {
  const pay = state.pay;
  $("#paymentSub").innerHTML = pay.mode === "purchase"
    ? `<strong>${faPrice(pay.amount)} تومان</strong> کم داری؛ شارژ که بشه، خریدت خودکار انجام می‌شه.`
    : "مبلغ شارژ رو بنویس و روش پرداخت رو انتخاب کن.";
  paymentBoxes({ methods: false, topup: false, card: false });
  $("#verifiedBox").hidden = true;
  $("#cardVerifyBox").hidden = true;
  openSheet("payment");

  try {
    const env = await API.call("payment_methods");
    const obj = env.obj || {};
    pay.methods = (obj.methods || []).filter((m) => m.kind !== "crypto_offline");
    pay.limits = obj.limits || null;
  } catch (e) {
    toast(e.message);
    closeSheet();
    return;
  }
  if (!pay.methods.length) {
    toast("فعلاً روش پرداختی فعال نیست؛ با پشتیبانی در تماس باش.");
    closeSheet();
    return;
  }
  pay.method = (pay.methods.find((m) => m.id === "carttocart") || pay.methods[0]).id;
  renderMethodChips();

  if (pay.mode === "topup") {
    paymentBoxes({ methods: pay.methods.length > 1, topup: true, card: false });
  } else {
    paymentBoxes({ methods: pay.methods.length > 1, topup: false, card: false });
    await initPayment();
  }
}

function renderMethodChips() {
  const pay = state.pay;
  $("#methodChips").innerHTML = pay.methods.map((m) => `<button class="topic-chip ${m.id === pay.method ? "is-active" : ""}" type="button" data-method="${escapeHtml(m.id)}">${escapeHtml(String(m.label || m.id).replace(/^[^\p{L}\p{N}]+/u, ""))}</button>`).join("");
  $$("[data-method]", $("#methodChips")).forEach((el) => el.addEventListener("click", async () => {
    pay.method = el.dataset.method;
    renderMethodChips();
    await resetPendingOrder();
    if (pay.mode === "purchase") await initPayment();
    else paymentBoxes({ methods: pay.methods.length > 1, topup: true, card: false });
  }));
}

$("#topupGo").addEventListener("click", async () => {
  const pay = state.pay;
  const amount = parseInt(String($("#topupAmount").value).replace(/[^\d]/g, "") || "0", 10);
  if (!amount) { toast("مبلغ شارژ رو بنویس."); return; }
  const lim = pay.limits;
  if (lim && (amount < Number(lim.min) || amount > Number(lim.max))) {
    toast("مبلغ باید بین " + faPrice(lim.min) + " و " + faPrice(lim.max) + " تومان باشد.");
    return;
  }
  await resetPendingOrder();
  pay.amount = amount;
  await initPayment();
});

async function initPayment() {
  const pay = state.pay;
  const body = { method: pay.method, amount: pay.amount };
  if (pay.mode === "purchase") { body.purchase_username = pay.username; body.checkout_id = pay.checkoutId; }
  const btn = pay.mode === "topup" ? $("#topupGo") : null;
  setBusy(btn, true, "در حال آماده‌سازی…");
  try {
    const env = await API.call("payment_init", { method: "POST", body });
    handleInit(env.obj || {});
  } catch (e) {
    toast(e.message);
    if (pay.mode === "purchase") closeSheet();
  } finally { setBusy(btn, false); }
}

function handleInit(obj) {
  const pay = state.pay;
  if (obj.kind === "carttocart") { showCardInfo(obj); return; }
  if (obj.kind === "url" && obj.url) {
    toast("به صفحه‌ی پرداخت منتقل می‌شی؛ بعد از پرداخت برگرد.");
    pay.receiptSent = true; // gateway orders confirm themselves; nothing to reset
    const w = window.open(obj.url, "_blank", "noopener");
    if (!w) window.location.href = obj.url;
    return;
  }
  if (obj.kind === "manual") {
    toast(obj.message || "درخواستت ثبت شد؛ بعد از بررسی ادمین کیف پولت شارژ می‌شه.");
    pay.receiptSent = true;
    closeSheet();
    return;
  }
  toast("این روش پرداخت فعلاً فقط داخل ربات تلگرام در دسترس است.");
  if (obj.order_id) pay.orderId = obj.order_id;
  openBot();
}

function fillCard(obj) {
  const rial = Number(obj.amount_rial) || Number(obj.amount) * 10;
  $("#paymentShortfall").textContent = faPrice(Math.round(rial / 10)) + " تومان";
  $("#payAmount").textContent = faPrice(Math.round(rial / 10));
  $("#payAmountRial").textContent = faPrice(rial) + " ریال";
  $("#payAmountRaw").textContent = String(rial);
  $("#cardNumber").textContent = obj.card_number || "—";
  $("#cardHolder").textContent = "به نام: " + (obj.name_card || "...");
}

function showCardInfo(obj) {
  const pay = state.pay;
  pay.orderId = obj.order_id;
  pay.cardPhoto = null;
  pay.last4 = "";
  $("#receiptFile").value = "";
  $("#receiptLabel").textContent = "+ از اینجا عکس رسید اپلود کن";
  $("#cardPhotoFile").value = "";
  $("#cardLast4").value = "";
  $("#cardPhotoLabel").textContent = "+ عکس کارت رو اینجا بذار";
  paymentBoxes({ methods: pay.methods.length > 1, topup: pay.mode === "topup", card: true });
  fillCard(obj);

  if (obj.card_verify_required) {
    pay.verifyRequired = true;
    $("#cardRow").hidden = true;
    const known = Array.isArray(obj.verified_cards) ? obj.verified_cards : [];
    $("#verifiedBox").hidden = !known.length;
    $("#cardVerifyBox").hidden = !!known.length;
    if (known.length) renderVerifiedChips(known, obj);
    $("#receiptSubmit").disabled = true;
  } else {
    pay.verifyRequired = false;
    $("#cardRow").hidden = false;
    $("#verifiedBox").hidden = true;
    $("#cardVerifyBox").hidden = true;
    $("#receiptSubmit").disabled = false;
  }
}

function renderVerifiedChips(known, obj) {
  $("#verifiedChips").innerHTML = known.map((l4) => `<button class="topic-chip" type="button" data-last4="${escapeHtml(l4)}">•••• ${escapeHtml(l4)}</button>`).join("") +
    `<button class="topic-chip" type="button" data-last4="">کارت جدید</button>`;
  $$("[data-last4]", $("#verifiedChips")).forEach((el) => el.addEventListener("click", async () => {
    const l4 = el.dataset.last4;
    if (!l4) { $("#verifiedBox").hidden = true; $("#cardVerifyBox").hidden = false; return; }
    const fd = new FormData();
    fd.append("order_id", state.pay.orderId);
    fd.append("last4", l4);
    try {
      const env = await API.call("card_select", { form: fd });
      state.pay.last4 = l4;
      $("#cardRow").hidden = false;
      fillCard(Object.assign({}, obj, env.obj || {}));
      $("#receiptSubmit").disabled = false;
      $$("[data-last4]", $("#verifiedChips")).forEach((c) => c.classList.toggle("is-active", c === el));
    } catch (e) { toast(e.message); }
  }));
}

function checkCardVerifyReady() {
  const pay = state.pay;
  if (!pay || !pay.verifyRequired || $("#cardVerifyBox").hidden) return;
  const last4 = $("#cardLast4").value.trim();
  const photo = $("#cardPhotoFile").files[0];
  if (/^\d{4}$/.test(last4) && photo) {
    pay.last4 = last4;
    pay.cardPhoto = photo;
    $("#cardRow").hidden = false;
    $("#receiptSubmit").disabled = false;
  }
}
$("#cardLast4").addEventListener("input", checkCardVerifyReady);
$("#cardPhotoFile").addEventListener("change", (e) => {
  const f = e.target.files[0];
  $("#cardPhotoLabel").textContent = f ? "✓ " + f.name : "+ عکس کارت رو اینجا بذار";
  checkCardVerifyReady();
});

$("#receiptFile").addEventListener("change", (e) => {
  const f = e.target.files[0];
  $("#receiptLabel").textContent = f ? "✓ " + f.name : "+ از اینجا عکس رسید اپلود کن";
});
$("#receiptSubmit").addEventListener("click", async () => {
  const file = $("#receiptFile").files[0];
  if (!file) { toast("عکس رسید رو انتخاب کن."); return; }
  if (!LIVE) { closeSheet(); toast("در نسخه نمایشی، رسید ارسال نمی‌شود."); return; }
  if (file.size > 8 * 1024 * 1024) { toast("حجم عکس نباید بیشتر از ۸ مگابایت باشه."); return; }
  const pay = state.pay;
  if (!pay || !pay.orderId) { toast("اول روش پرداخت رو انتخاب کن."); return; }

  const fd = new FormData();
  fd.append("order_id", pay.orderId);
  fd.append("photo", file);
  if (pay.verifyRequired && pay.cardPhoto) fd.append("card_photo", pay.cardPhoto);
  if (pay.verifyRequired && pay.last4) fd.append("card_last4", pay.last4);

  const btn = $("#receiptSubmit");
  setBusy(btn, true, "در حال ارسال…");
  try {
    const env = await API.call("payment_receipt", { form: fd });
    pay.receiptSent = true;
    const mode = pay.mode;
    closeSheet();
    toast((env.obj && env.obj.message) || "رسید ثبت شد؛ بعد از تأیید فروشنده، کار انجام می‌شه.");
    if (mode === "purchase") showView("services");
  } catch (e) { toast(e.message); }
  finally { setBusy(btn, false); }
});

/* an unpaid card order / checkout is released when the person backs out */
async function resetPendingOrder() {
  const pay = state.pay;
  if (!LIVE || !pay || !pay.orderId || pay.receiptSent) return;
  const fd = new FormData();
  fd.append("order_id", pay.orderId);
  pay.orderId = null;
  try { await API.call("payment_reset", { form: fd }); } catch (_) { /* best effort */ }
}
function abandonPayment() {
  const pay = state.pay;
  state.pay = null;
  if (!LIVE || !pay || pay.receiptSent) return;
  (async () => {
    if (pay.orderId) {
      const fd = new FormData();
      fd.append("order_id", pay.orderId);
      try { await API.call("payment_reset", { form: fd }); } catch (_) { /* ignore */ }
    }
    if (pay.checkoutId) {
      try { await API.call("checkout_cancel", { method: "POST", body: { checkout_id: pay.checkoutId } }); } catch (_) { /* ignore */ }
    }
  })();
}

/* ---------- services ---------- */
const STATUS_FA = {
  active: "فعال", sendedwarn: "فعال", end_of_time: "زمانش تمام شده", end_of_volume: "حجمش تمام شده",
  send_on_hold: "منتظر اولین اتصال", on_hold: "منتظر اولین اتصال", disabled: "غیرفعال", disablebyadmin: "غیرفعال",
  limited: "حجمش تمام شده", expired: "زمانش تمام شده",
};
const STATUS_OK = new Set(["active", "sendedwarn", "send_on_hold", "on_hold"]);
const SVC_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 4h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM4 14h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zm3 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/></svg>';

function setServicesMode(mode) {
  $("#serviceList").hidden = mode !== "list";
  $("#servicesEmpty").hidden = mode !== "empty";
  $("#servicesLogin").hidden = mode !== "login";
  $("#logoutBtn").hidden = !(LIVE && API.token.get());
}

async function loadServices(reset) {
  if (!LIVE) { setServicesMode("empty"); return; }
  if (!API.token.get()) { setServicesMode("login"); return; }
  if (reset) state.servicesPage = 1;
  const list = $("#serviceList");
  if (reset) { list.innerHTML = '<p class="muted">در حال دریافت سرویس‌ها…</p>'; setServicesMode("list"); }
  try {
    const env = await API.call("invoices", { params: { page: state.servicesPage, limit: 10 } });
    const obj = env.obj || {};
    const items = obj.items || [];
    if (reset && !items.length) { setServicesMode("empty"); return; }
    const rows = items.map(serviceRow).join("");
    const more = state.servicesPage < Number(obj.total_pages || 1);
    const html = rows + (more ? '<button class="btn btn-ghost btn-block" id="servicesMore" type="button">نمایش بیشتر</button>' : "");
    if (reset) list.innerHTML = html;
    else { const old = $("#servicesMore"); if (old) old.remove(); list.insertAdjacentHTML("beforeend", html); }
    setServicesMode("list");
    $$("[data-service]", list).forEach((el) => {
      if (el.dataset.bound) return;
      el.dataset.bound = "1";
      el.addEventListener("click", () => openService(el.dataset.service));
    });
    const moreBtn = $("#servicesMore");
    if (moreBtn) moreBtn.addEventListener("click", () => { state.servicesPage += 1; loadServices(false); });
  } catch (e) {
    if (e.code === "AUTH") { setServicesMode("login"); return; }
    list.innerHTML = `<div class="empty card"><h2>خطا در دریافت سرویس‌ها</h2><p>${escapeHtml(e.message)}</p><button class="btn btn-ghost" id="servicesRetry" type="button">تلاش مجدد</button></div>`;
    $("#servicesRetry").addEventListener("click", () => loadServices(true));
    setServicesMode("list");
  }
}

function serviceRow(it) {
  const st = String(it.status || it.Status || "active");
  const ok = STATUS_OK.has(st);
  const name = it.display_username || it.username;
  return `
    <button class="category-row" type="button" data-service="${escapeHtml(it.username)}">
      <span class="cat-icon cat-icon-${ok ? "blue" : "grey"}" aria-hidden="true">${SVC_ICON}</span>
      <span class="cat-main"><strong dir="ltr" style="text-align:right">${escapeHtml(name)}</strong>
      <small>${escapeHtml(it.name_product || "")}${it.Service_location ? " • " + escapeHtml(it.Service_location) : ""} • ${escapeHtml(STATUS_FA[st] || st)}</small></span>
      <span class="chevron" aria-hidden="true">‹</span>
    </button>`;
}

function copyRow(label, value) {
  return `
    <div class="pay-row">
      <div><small>${escapeHtml(label)}</small><strong class="cfg-text" dir="ltr">${escapeHtml(value)}</strong></div>
      <button class="copy-btn" type="button" data-copy="${escapeHtml(value)}" aria-label="کپی">⧉</button>
    </div>`;
}

function serviceBlocks(svc) {
  const rows = [];
  const gb = (v) => (Number(v) > 0 ? faNum(Number(v)) + " گیگ" : "نامحدود");
  if (svc.product_name) rows.push(["پلن", svc.product_name]);
  if (svc.panel_name) rows.push(["سرور", svc.panel_name]);
  const total = svc.total_traffic_gb !== undefined ? svc.total_traffic_gb : svc.volume_gb;
  if (total !== undefined) rows.push(["حجم", gb(total)]);
  if (svc.used_traffic_gb !== undefined && Number(total) > 0) rows.push(["مصرف‌شده", faNum(Number(svc.used_traffic_gb)) + " گیگ"]);
  if (svc.expiration_time) rows.push(["انقضا", String(svc.expiration_time)]);
  let html = rows.map(([k, v]) => `<div class="kv"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`).join("");
  if (svc.subscription_url) html += copyRow("لینک اشتراک", svc.subscription_url);
  (svc.configs || []).slice(0, 12).forEach((c, i) => { html += copyRow("کانفیگ " + faNum(i + 1), c); });
  return html;
}

async function openService(username) {
  $("#serviceTitle").textContent = username;
  $("#serviceTitle").setAttribute("dir", "ltr");
  $("#serviceSub").textContent = "";
  $("#serviceBody").innerHTML = '<p class="muted">در حال دریافت اطلاعات…</p>';
  openSheet("service");
  try {
    const [info, cfgs] = await Promise.all([
      API.call("service", { params: { username } }),
      API.call("service_configs", { params: { username } }).catch(() => null),
    ]);
    const svc = Object.assign({}, info.obj || {});
    if (cfgs && cfgs.obj) {
      svc.configs = cfgs.obj.configs || [];
      if (!svc.subscription_url && cfgs.obj.subscription_url) svc.subscription_url = cfgs.obj.subscription_url;
    }
    $("#serviceSub").textContent = STATUS_FA[String(svc.status)] || String(svc.status || "");
    $("#serviceBody").innerHTML = serviceBlocks(svc) +
      '<button class="btn btn-ghost btn-block" id="serviceBotBtn" type="button">تمدید و مدیریت بیشتر در ربات</button>';
    $("#serviceBotBtn").addEventListener("click", openBot);
  } catch (e) {
    $("#serviceBody").innerHTML = `<p class="muted">${escapeHtml(e.message)}</p>`;
  }
}

function showSuccess(svc, sub) {
  $("#successTitle").textContent = "سرویست آماده‌ست";
  $("#successSub").textContent = sub || "";
  $("#successBody").innerHTML = serviceBlocks(svc || {});
  openSheet("success");
}
$("#successGo").addEventListener("click", () => { closeSheet(); showView("services"); });

/* ---------- free test ---------- */
const TEST_CLAIMED_KEY = "blu_test_claimed";
function setFreeTestVisible(visible) {
  const row = document.querySelector(".gift-row");
  if (row) row.hidden = !visible;
  ["#freeTestBtn", "#freeTestBtn2"].forEach((sel) => { const el = $(sel); if (el) el.hidden = !visible; });
}
async function refreshFreeTest() {
  if (!LIVE) {
    try { if (localStorage.getItem(TEST_CLAIMED_KEY) === "1") setFreeTestVisible(false); } catch (_) { /* ignore */ }
    return;
  }
  if (!API.token.get()) { setFreeTestVisible(true); return; }
  try {
    const env = await API.call("test_account_info");
    setFreeTestVisible(!!(env.obj && env.obj.available));
  } catch (_) { /* keep as is */ }
}

async function freeTest() {
  if (!LIVE) {
    try { localStorage.setItem(TEST_CLAIMED_KEY, "1"); } catch (_) { /* ignore */ }
    setFreeTestVisible(false);
    toast("نسخه نمایشی: تست رایگان فقط توی نسخه متصل کار می‌کنه.");
    return;
  }
  if (!requireAuth(freeTest)) return;
  try {
    const info = await API.call("test_account_info");
    const o = info.obj || {};
    const panels = (o.panels || []).filter((p) => p.available);
    if (!o.available || !panels.length) {
      toast(o.reason_message || "تست رایگان برای حساب تو در دسترس نیست.");
      setFreeTestVisible(false);
      return;
    }
    const panel = panels.find((p) => p.id === state.countryId) || panels[0];
    const body = { country_id: panel.id };
    let env;
    try {
      env = await API.call("test_account_create", { method: "POST", body });
    } catch (e) {
      if (e.status === 422 && /نام کاربری/.test(e.message)) {
        const u = window.prompt("یه نام کاربری انگلیسی برای سرویس تست بنویس:");
        if (!u) return;
        body.custom_username = u.trim();
        env = await API.call("test_account_create", { method: "POST", body });
      } else throw e;
    }
    const o2 = env.obj || {};
    showSuccess(o2.service, o2.delivery_failed ? (o2.delivery_message || "") : "سرویس تستت ساخته شد.");
    refreshFreeTest();
  } catch (e) { toast(e.message); }
}
$("#announceClose").addEventListener("click", () => { $("#announce").hidden = true; });
$("#freeTestBtn").addEventListener("click", freeTest);
$("#freeTestBtn2").addEventListener("click", freeTest);
$("#giftBtn").addEventListener("click", freeTest);
$("#sellerBtn").addEventListener("click", () => {
  if (LIVE) { toast("درخواست پنل فروشندگی از طریق ربات تلگرام ثبت می‌شه."); openBot(); }
  else toast("نسخه نمایشی: درخواست پنل فروشندگی توی نسخه متصل فعال می‌شه.");
});

/* ---------- support / tickets ---------- */
let supportTopic = "سوال عمومی";
const localTickets = []; // demo mode only
let departments = [];
function showSupportTab(which) {
  const isNew = which === "new";
  $("#supportForm").hidden = !isNew;
  $("#myTickets").hidden = isNew;
  $("#tabNewTicket").classList.toggle("is-active", isNew);
  $("#tabMyTickets").classList.toggle("is-active", !isNew);
  $("#tabNewTicket").setAttribute("aria-selected", String(isNew));
  $("#tabMyTickets").setAttribute("aria-selected", String(!isNew));
  if (!isNew) loadTickets();
}
$("#tabNewTicket").addEventListener("click", () => showSupportTab("new"));
$("#tabMyTickets").addEventListener("click", () => showSupportTab("mine"));
$$("#topicChips .topic-chip").forEach((chip) => chip.addEventListener("click", () => {
  supportTopic = chip.dataset.topic;
  $$("#topicChips .topic-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
}));

function ticketCard(t) {
  return `
    <article class="ticket-card card" data-ticket="${escapeHtml(t.tracking || "")}" ${t.tracking ? 'tabindex="0" style="cursor:pointer"' : ""}>
      <div class="ticket-head"><strong>${escapeHtml(t.subject)}</strong>${t.statusText ? `<span class="ticket-status">${escapeHtml(t.statusText)}</span>` : ""}</div>
      ${t.topic || t.time ? `<small>${escapeHtml(t.topic || "")}${t.topic && t.time ? " • " : ""}${escapeHtml(t.time || "")}</small>` : ""}
      ${t.message ? `<p>${escapeHtml(t.message)}</p>` : ""}
    </article>`;
}

function setTicketsEmpty(show, title, text) {
  $("#ticketsEmpty").hidden = !show;
  if (title) $("#ticketsEmpty h2").textContent = title;
  if (text) $("#ticketsEmpty p").textContent = text;
}

async function loadTickets() {
  const listEl = $("#ticketList");
  if (!LIVE) {
    setTicketsEmpty(localTickets.length === 0, "هنوز تیکتی نداری", "از بخش «تیکت جدید» اولین تیکتت رو ثبت کن.");
    listEl.innerHTML = localTickets.map((t) => ticketCard({ subject: t.subject, topic: t.topic, message: t.message, statusText: "در انتظار پاسخ" })).join("");
    return;
  }
  if (!API.token.get()) {
    listEl.innerHTML = "";
    setTicketsEmpty(true, "برای دیدن تیکت‌ها وارد شو", "با حساب تلگرامت وارد شو تا تیکت‌هات اینجا دیده بشن.");
    return;
  }
  try {
    const env = await API.call("tickets", { params: { page: 1, limit: 30 } });
    const items = (env.obj && env.obj.items) || [];
    setTicketsEmpty(items.length === 0, "هنوز تیکتی نداری", "از بخش «تیکت جدید» اولین تیکتت رو ثبت کن.");
    listEl.innerHTML = items.map((t) => ticketCard({ tracking: t.tracking, subject: t.subject || "تیکت " + t.tracking, topic: t.department, time: t.last_time, statusText: t.open ? "باز" : "بسته" })).join("");
    $$("[data-ticket]", listEl).forEach((el) => {
      const open = () => openTicket(el.dataset.ticket);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
    });
  } catch (e) {
    if (e.code !== "AUTH") toast(e.message);
  }
}

$("#supportForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const subject = $("#supportSubject").value.trim();
  const message = $("#supportMessage").value.trim();
  if (!subject || !message) return;
  if (!LIVE) {
    localTickets.unshift({ topic: supportTopic, subject, message });
    $("#supportSubject").value = ""; $("#supportMessage").value = "";
    showSupportTab("mine");
    toast("نسخه نمایشی: تیکت فقط توی نسخه متصل ثبت می‌شه.");
    return;
  }
  if (!requireAuth(() => $("#supportForm").requestSubmit())) return;
  const btn = $("#supportForm button[type=submit]");
  setBusy(btn, true, "در حال ثبت…");
  try {
    if (!departments.length) {
      const d = await API.call("ticket_departments");
      departments = (d.obj && d.obj.items) || [];
    }
    const dep = departments[0];
    await API.call("ticket_create", { method: "POST", body: { department_id: dep ? dep.id : 0, subject: supportTopic + " — " + subject, text: message } });
    $("#supportSubject").value = ""; $("#supportMessage").value = "";
    toast("تیکتت ثبت شد؛ جواب همین‌جا میاد.");
    showSupportTab("mine");
  } catch (err) { toast(err.message); }
  finally { setBusy(btn, false); }
});

let openTicketId = "";
async function openTicket(tracking) {
  openTicketId = tracking;
  $("#ticketTitle").textContent = "تیکت " + tracking;
  $("#ticketSub").textContent = "";
  $("#ticketThread").innerHTML = '<p class="muted">در حال دریافت…</p>';
  $("#ticketReplyForm").hidden = true;
  openSheet("ticket");
  try {
    const env = await API.call("ticket_thread", { params: { t: tracking } });
    const o = env.obj || {};
    $("#ticketTitle").textContent = o.subject || "تیکت " + tracking;
    $("#ticketSub").textContent = (o.department || "") + (o.open ? "" : " • بسته شده");
    $("#ticketThread").innerHTML = (o.messages || []).map((m) => ticketCard({
      subject: m.sender === "admin" ? "پشتیبانی" : "تو", time: m.time, message: m.body,
    })).join("");
    $("#ticketReplyForm").hidden = !o.open;
  } catch (e) {
    $("#ticketThread").innerHTML = `<p class="muted">${escapeHtml(e.message)}</p>`;
  }
}
$("#ticketReplyForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("#ticketReplyText").value.trim();
  if (!text || !openTicketId) return;
  const btn = $("#ticketReplyForm button[type=submit]");
  setBusy(btn, true, "در حال ارسال…");
  try {
    await API.call("ticket_reply", { method: "POST", body: { t: openTicketId, text } });
    $("#ticketReplyText").value = "";
    toast("پاسخت ثبت شد.");
    openTicket(openTicketId);
  } catch (err) { toast(err.message); }
  finally { setBusy(btn, false); }
});

/* ---------- init ---------- */
async function init() {
  if (cfg.brandName) {
    $("#brandName").textContent = cfg.brandName;
    document.title = cfg.brandName;
  }
  if (cfg.brandSubtitle) $("#brandSubtitle").textContent = cfg.brandSubtitle;
  if (cfg.telegramSupportUrl && cfg.telegramSupportUrl !== "#") $("#telegramSupport").href = cfg.telegramSupportUrl;
  if (cfg.telegramSupportHandle) $("#telegramHandle").textContent = cfg.telegramSupportHandle;
  if (LIVE) $("#demoBadge").hidden = true;

  updateWalletPill();
  const start = location.hash.replace("#", "");
  if (["home", "buy", "services", "support"].includes(start)) showView(start);

  await loadCatalog();
  renderServers();
  renderBuy();

  if (LIVE) {
    loadWebInfo();
    await refreshUser();
  }
  refreshFreeTest();
}
init();
