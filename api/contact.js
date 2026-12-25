const crypto = require("crypto");

const SERVICE_OPTIONS = [
  "إدارة الحملات الإعلانية والسوشيال ميديا",
  "تصميم وبرمجة المواقع",
  "إنتاج الفيديو والمونتاج",
  "محتوى الذكاء الاصطناعي",
  "الهوية البصرية وتصميم UX/UI",
  "تحسين محركات البحث SEO",
  "خدمة أخرى"
];

const clean = (value, max) =>
  typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, max) : "";
const toLatinDigits = (value) =>
  String(value || "").replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit.charCodeAt(0) >= 0x06f0 ? 0x06f0 : 0x0660)));
const digits = (value) => toLatinDigits(value).replace(/\D/g, "");
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
const normalizeHttpsUrl = (value) => {
  if (!value || value.length > 300 || /^http:\/\//i.test(value)) return "";
  try {
    const parsed = new URL(/^https:\/\//i.test(value) ? value : "https://" + value);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password ||
        !parsed.hostname.includes(".") || parsed.hostname === "localhost") return "";
    return parsed.href;
  } catch {
    return "";
  }
};

const clientIp = (req) => {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return (forwarded || String(req.headers["x-real-ip"] || "") || "unknown").slice(0, 64);
};

async function verifyTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !token) return false;
  const body = new URLSearchParams({ secret, response: token, remoteip: ip });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  if (!response.ok) return false;
  const result = await response.json().catch(() => null);
  return Boolean(result && result.success);
}

async function submitToSupabase(payload, ip) {
  const url = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const salt = process.env.CONTACT_RATE_LIMIT_SALT;
  if (!url || !serviceKey || !salt) return { ok: false, status: 503 };
  const ipHash = crypto.createHmac("sha256", salt).update(ip).digest("hex");
  const response = await fetch(url + "/rest/v1/rpc/submit_contact_request", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey
    },
    body: JSON.stringify({ ...payload, p_ip_hash: ipHash })
  });
  if (response.status === 429) return { ok: false, status: 429 };
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    if (text.includes("rate_limited")) return { ok: false, status: 429 };
    return { ok: false, status: 503 };
  }
  return { ok: true, status: 200 };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const origin = String(req.headers.origin || "");
  const host = String(req.headers.host || "");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return res.status(403).json({ error: "invalid_origin" });
    } catch {
      return res.status(403).json({ error: "invalid_origin" });
    }
  }
  if (!String(req.headers["content-type"] || "").toLowerCase().includes("application/json")) {
    return res.status(415).json({ error: "invalid_form" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "invalid_form" }); }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "invalid_form" });
  }
  if (clean(body.website_confirm, 200)) return res.status(400).json({ error: "invalid_form" });
  const consent = body.privacy === "on" || body.privacy === true || body.privacy === "true";
  if (!consent) return res.status(400).json({ error: "consent_required" });
  if (clean(body.name, 101).length > 100 || clean(body.email, 161).length > 160 ||
      clean(body.company, 121).length > 120 || clean(body.message, 2001).length > 2000) {
    return res.status(400).json({ error: "invalid_form" });
  }

  const name = clean(body.name, 100);
  const phone = digits(body.phone);
  const email = clean(body.email, 160);
  const company = clean(body.company, 120);
  const service = clean(body.service, 120);
  const websiteInput = clean(body.website, 301);
  const website = websiteInput ? normalizeHttpsUrl(websiteInput) : "";
  const message = clean(body.message, 2000);

  if (name.length < 2 || phone.length < 8 || phone.length > 15 ||
      company.length < 2 || !SERVICE_OPTIONS.includes(service) || message.length < 10 ||
      (email && !isEmail(email)) || (websiteInput && !website)) {
    return res.status(400).json({ error: "invalid_form" });
  }

  const ip = clientIp(req);
  const captchaOk = await verifyTurnstile(clean(body["cf-turnstile-response"], 2048), ip).catch(() => false);
  if (!captchaOk) return res.status(400).json({ error: "captcha_failed" });

  const result = await submitToSupabase({
    p_name: name,
    p_phone: phone,
    p_email: email || null,
    p_company: company,
    p_service: service,
    p_website: website || null,
    p_message: message
  }, ip).catch(() => ({ ok: false, status: 503 }));

  if (!result.ok) {
    if (result.status === 429) res.setHeader("Retry-After", "600");
    return res.status(result.status).json({ error: result.status === 429 ? "too_many_requests" : "contact_unavailable" });
  }
  return res.status(200).json({ ok: true });
};
