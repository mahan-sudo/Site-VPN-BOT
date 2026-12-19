"use strict";

/**
 * Thin client for the bot backend.
 *   - miniapp.php  : every shop action (needs the Bearer token)
 *   - web.php      : login (OTP via the bot / Telegram widget) and the public catalog
 * Nothing secret lives here; the token is the same session token the Telegram mini-app uses.
 */
(function () {
  const cfg = Object.assign({}, window.STORE_CONFIG || {}, window.STORE_RUNTIME || {});
  const BASE = String(cfg.apiBaseUrl || "").replace(/\/+$/, "");
  const TOKEN_KEY = "blu_store_token";

  class ApiError extends Error {
    constructor(message, { status = 0, data = null, code = null } = {}) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.data = data;
      this.code = code;
    }
  }

  const token = {
    get() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; } },
    set(t) { try { localStorage.setItem(TOKEN_KEY, t); } catch (_) { /* private mode */ } },
    clear() { try { localStorage.removeItem(TOKEN_KEY); } catch (_) { /* ignore */ } },
  };

  async function send(url, init) {
    let res;
    try {
      res = await fetch(url, init);
    } catch (_) {
      throw new ApiError("اتصال به سرور برقرار نشد.", { code: "NETWORK" });
    }
    let text = "";
    try { text = await res.text(); } catch (_) { /* ignore */ }
    let body = null;
    if (text) { try { body = JSON.parse(text); } catch (_) { body = null; } }
    return { res, body };
  }

  function authLost() {
    token.clear();
    window.dispatchEvent(new CustomEvent("store:auth-lost"));
  }

  /** Authenticated miniapp action. Returns the whole envelope ({status,msg,obj,...}). */
  async function call(action, { method = "GET", params = {}, body = null, form = null } = {}) {
    const t = token.get();
    if (!t) throw new ApiError("برای ادامه وارد حساب شو.", { status: 401, code: "AUTH" });

    const qs = new URLSearchParams({ actions: action });
    Object.keys(params).forEach((k) => {
      const v = params[k];
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });

    const init = { method, headers: { Authorization: "Bearer " + t, Accept: "application/json" } };
    if (form) {
      init.method = "POST";
      init.body = form; // multipart: the browser sets the boundary
    } else if (method !== "GET") {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(Object.assign({ actions: action }, body || {}));
    }

    const { res, body: env } = await send(BASE + "/miniapp.php?" + qs.toString(), init);

    if (res.status === 401 || (res.status === 403 && env && /token/i.test(String(env.msg || "")))) {
      authLost();
      throw new ApiError("نشست تو تموم شده؛ دوباره وارد شو.", { status: res.status, code: "AUTH", data: env });
    }
    if (res.status === 403 && env && /join channel/i.test(String(env.msg || ""))) {
      throw new ApiError("برای استفاده، اول توی کانال‌های ربات عضو شو و دوباره وارد شو.", { status: 403, code: "FORCE_JOIN", data: env });
    }
    if (!env) {
      throw new ApiError("پاسخ سرور قابل خواندن نبود (" + res.status + ").", { status: res.status, code: "BAD_JSON" });
    }
    if (!res.ok || env.status === false) {
      throw new ApiError(String(env.msg || "خطا در انجام درخواست"), { status: res.status, data: env });
    }
    return env;
  }

  /** web.php (login + public catalog). Does not need a token. */
  async function web(action, body = {}) {
    const headers = { "Content-Type": "application/json", Accept: "application/json" };
    const t = token.get();
    if (t) headers.Authorization = "Bearer " + t; // lets `catalog` price for the logged-in user
    const { res, body: env } = await send(BASE + "/web.php", {
      method: "POST",
      headers,
      body: JSON.stringify(Object.assign({ action }, body)),
    });
    if (!env) {
      throw new ApiError("پاسخ سرور قابل خواندن نبود (" + res.status + ").", { status: res.status, code: "BAD_JSON" });
    }
    return { res, env };
  }

  async function webOrThrow(action, body) {
    const { res, env } = await web(action, body);
    if (!res.ok || env.status === false) {
      throw new ApiError(String(env.msg || "خطا"), { status: res.status, data: env });
    }
    return env;
  }

  /** Normalises verify-style answers: {ok:true} | {gate,...} */
  function loginResult(res, env) {
    if (env.status === true && env.token) {
      token.set(env.token);
      return { ok: true };
    }
    if (env.gate) return { ok: false, gate: env.gate, msg: env.msg || "", channels: env.channels || [], iran: !!env.iran };
    throw new ApiError(String(env.msg || "ورود ناموفق بود."), { status: res.status, data: env });
  }

  async function otpRequest(identifier) {
    return webOrThrow("otp_request", { identifier });
  }
  async function otpVerify(identifier, code) {
    const { res, env } = await web("otp_verify", { identifier, code });
    return loginResult(res, env);
  }
  async function telegramLogin(user) {
    const { res, env } = await web("telegram_widget", user);
    return loginResult(res, env);
  }

  window.StoreAPI = {
    enabled: BASE !== "",
    base: BASE,
    token,
    ApiError,
    call,
    web: webOrThrow,
    otpRequest,
    otpVerify,
    telegramLogin,
  };
})();
