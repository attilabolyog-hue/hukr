// Hukr api: értesítési feliratkozás, emlékeztetők, biztonsági mentés.
// Minden eszköz saját azonosítóval és titokkal jön; a titoknak csak a lenyomata van eltárolva.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const APP_URL = "https://attilabolyog-hue.github.io/hukr/";
const ORIGINS = ["https://attilabolyog-hue.github.io", "http://localhost:5173", "http://localhost:4173", "http://127.0.0.1:4173"];
const PUSH_HOSTS = ["web.push.apple.com", "fcm.googleapis.com", "updates.push.services.mozilla.com"];
const MAX_ACTIVE = 25;
const MAX_BACKUP = 1_500_000;

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const all = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  return (Object.values(all)[0] as string) ?? "";
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "content-type, apikey, authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}
async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const secrets = new Map<string, string>();
async function secretOf(name: string) {
  if (!secrets.has(name)) {
    const { data, error } = await db.rpc("app_secret", { p_name: name });
    if (error || !data) throw new Error("secret " + name);
    secrets.set(name, data as string);
  }
  return secrets.get(name)!;
}
async function send(sub: any, n: { title: string; body: string; url?: string; badge?: number }) {
  const [publicKey, privateKey] = await Promise.all([secretOf("vapid_public"), secretOf("vapid_private")]);
  const payload = JSON.stringify({
    web_push: 8030,
    notification: { title: n.title, body: n.body, lang: "hu", navigate: n.url ?? APP_URL, silent: false },
    ...(n.badge != null ? { app_badge: n.badge } : {}),
  });
  const d = webpush.generateRequestDetails(sub, payload, {
    vapidDetails: { subject: APP_URL, publicKey, privateKey },
    TTL: 4 * 3600, contentEncoding: "aes128gcm", urgency: "high",
  });
  const r = await fetch(d.endpoint, { method: "POST", headers: d.headers as Record<string, string>, body: d.body });
  return { status: r.status, text: (await r.text()).slice(0, 200) };
}

// Változó szövegek, bűntudatkeltés nélkül. {n}: esedékes ismétlések, {m}: percek.
const LINES = [
  "{n} szó vár ismétlésre, kb. {m} perc.",
  "Mondd ki hangosan, aztán jöhet {n} gyors ismétlés.",
  "Öt perc is számít. {n} kártya vár.",
  "Egy lecke, és kész a mai nap.",
  "Egy kávé mellé is belefér {n} szó.",
  "A következő párbeszéd már rád vár.",
  "Hallgasd meg, ismételd el, mehetsz tovább.",
  "Ma ezzel kezdj, a többit az app intézi.",
];
function message(d: any) {
  const due = Number(d.stats?.due ?? 0), i = d.msg_index ?? 0;
  const ph = Array.isArray(d.phrases) && d.phrases.length ? d.phrases[i % d.phrases.length] : null;
  let line = LINES[i % LINES.length];
  if (line.includes("{n}") && due < 3) line = "Egy új lecke vár, kb. öt perc.";
  line = line.replace("{n}", String(due)).replace("{m}", String(Math.max(2, Math.round((due * 14) / 60))));
  const hu = ph ? String(ph[1]).slice(0, 80) : "";
  return ph
    ? { title: String(ph[0]).slice(0, 80), body: `${hu}${/[.!?…]$/.test(hu) ? "" : "."} ${line}`, badge: due || undefined }
    : { title: "Привіт!", body: line, badge: due || undefined };
}
const localDay = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());

async function tick() {
  const { data: due, error } = await db.rpc("due_reminders");
  if (error) throw new Error(error.message);
  const log = [];
  for (const r of due ?? []) {
    const { data: d } = await db.from("devices").select("*").eq("id", r.id).single();
    if (!d || (d.last_sent_key ?? "") >= r.slot_key) continue;
    // Ha aznap már gyakorolt, nem zavarjuk.
    if ((d.done_on ?? "") >= r.slot_key.slice(0, 10)) {
      await db.from("devices").update({ last_sent_key: r.slot_key }).eq("id", r.id);
      log.push("done");
      continue;
    }
    await db.from("devices").update({ last_sent_key: r.slot_key, msg_index: (d.msg_index ?? 0) + 1 }).eq("id", r.id);
    const res = await send(d.subscription, message(d));
    const ok = res.status >= 200 && res.status < 300;
    const gone = res.status === 404 || res.status === 410;
    await db.from("devices").update({
      last_sent_at: ok ? new Date().toISOString() : d.last_sent_at,
      fail_count: ok ? 0 : (d.fail_count ?? 0) + 1, ...(gone ? { subscription: null } : {}),
    }).eq("id", r.id);
    log.push(res.status);
  }
  // Soha fel nem iratkozott, üres eszközök takarítása egy nap után (a nyilvános linket robotok is megnyitják).
  const old = new Date(Date.now() - 864e5).toISOString();
  const { data: junk } = await db.from("devices").select("id, backups(day)").is("subscription", null).lt("last_seen_at", old).limit(50);
  const ids = (junk ?? []).filter((x: any) => !x.backups?.length).map((x: any) => x.id);
  if (ids.length) await db.from("devices").delete().in("id", ids);
  return { log, cleaned: ids.length };
}

Deno.serve(async (req) => {
  const h = cors(req);
  const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: h });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return out({ error: "POST only" }, 405);
  const raw = await req.text();
  if (raw.length > MAX_BACKUP + 5_000) return out({ error: "too large" }, 413);
  let b: any;
  try { b = JSON.parse(raw); } catch { return out({ error: "bad json" }, 400); }
  try {
    if (b.action === "tick") {
      if (req.headers.get("x-cron-key") !== await secretOf("cron_key")) return out({ error: "forbidden" }, 403);
      return out(await tick());
    }
    if (b.action === "notify") {
      // Egyszeri üzenet egy eszköznek, csak a belső kulccsal hívható.
      if (req.headers.get("x-cron-key") !== await secretOf("cron_key")) return out({ error: "forbidden" }, 403);
      const { data: d } = await db.from("devices").select("subscription").eq("id", String(b.to ?? "")).maybeSingle();
      if (!d?.subscription) return out({ error: "no subscription" }, 400);
      const r = await send(d.subscription, { title: String(b.title ?? "").slice(0, 80), body: String(b.body ?? "").slice(0, 160) });
      return out({ ok: r.status >= 200 && r.status < 300, status: r.status });
    }
    const id = String(b.id ?? "").toLowerCase(), secret = String(b.secret ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) || secret.length < 20 || secret.length > 200) return out({ error: "bad device" }, 400);
    const hash = await sha(secret);
    let { data: dev } = await db.from("devices").select("id,secret_hash").eq("id", id).maybeSingle();
    if (dev && dev.secret_hash !== hash) return out({ error: "forbidden" }, 403);

    const validSub = (() => { try { return PUSH_HOSTS.includes(new URL(b.subscription?.endpoint).hostname) && !!b.subscription?.keys?.p256dh && !!b.subscription?.keys?.auth; } catch { return false; } })();
    if (!dev) {
      // Új eszköz csak valódi feliratkozással vagy mentéssel jöhet létre.
      if (!((b.action === "register" && validSub) || b.action === "backup_put")) return out({ error: "unknown device" }, 404);
      const { count } = await db.from("devices").select("id", { count: "exact", head: true }).or(`subscription.not.is.null,last_seen_at.gt.${new Date(Date.now() - 36e5).toISOString()}`);
      if ((count ?? 0) >= MAX_ACTIVE) return out({ error: "full" }, 429);
      const { error } = await db.from("devices").upsert({ id, secret_hash: hash }, { onConflict: "id", ignoreDuplicates: true });
      if (error) return out({ error: error.message }, 500);
      ({ data: dev } = await db.from("devices").select("id,secret_hash").eq("id", id).maybeSingle());
      if (!dev || dev.secret_hash !== hash) return out({ error: "forbidden" }, 403);
    }

    const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString() };
    if (typeof b.tz === "string" && b.tz.length < 60) { try { localDay(b.tz); patch.tz = b.tz; } catch { /* rossz időzóna: marad a régi */ } }
    if (Array.isArray(b.reminders)) patch.reminders = b.reminders.filter((t: unknown) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)).slice(0, 4);
    if (typeof b.enabled === "boolean") patch.enabled = b.enabled;
    if (b.stats && typeof b.stats === "object" && JSON.stringify(b.stats).length < 2000) patch.stats = b.stats;
    if (Array.isArray(b.phrases)) patch.phrases = b.phrases.slice(0, 30).map((p: any) => [String(p?.[0] ?? "").slice(0, 120), String(p?.[1] ?? "").slice(0, 120)]);
    if (typeof b.doneOn === "string" && /^\d{4}-\d\d-\d\d$/.test(b.doneOn)) patch.done_on = b.doneOn;
    if (b.action === "register") {
      if (!validSub) return out({ error: "bad subscription" }, 400);
      patch.subscription = b.subscription; patch.fail_count = 0;
    }

    if (b.action === "register" || b.action === "sync") {
      const { error } = await db.from("devices").update(patch).eq("id", id);
      return out({ ok: !error, error: error?.message });
    }
    if (b.action === "unregister") {
      const { error } = await db.from("devices").update({ ...patch, subscription: null, enabled: false }).eq("id", id);
      return out({ ok: !error });
    }
    if (b.action === "test_push") {
      const { data: d } = await db.from("devices").select("subscription").eq("id", id).single();
      if (!d?.subscription) return out({ error: "no subscription" }, 400);
      const r = await send(d.subscription, { title: "Все добре!", body: "Minden rendben. Így fog kinézni a napi emlékeztető." });
      return out({ ok: r.status >= 200 && r.status < 300, status: r.status });
    }
    if (b.action === "backup_put") {
      const data = String(b.data ?? "");
      if (!data || data.length > MAX_BACKUP) return out({ error: "bad backup" }, 400);
      await db.from("devices").update(patch).eq("id", id);
      const day = new Date().toISOString().slice(0, 10);
      const { error } = await db.from("backups").upsert({ device_id: id, day, data, size: data.length, updated_at: new Date().toISOString() });
      // Az utolsó 10 nap mentése marad meg.
      const { data: all } = await db.from("backups").select("day").eq("device_id", id).order("day", { ascending: false });
      const extra = (all ?? []).slice(10).map((x: any) => x.day);
      if (extra.length) await db.from("backups").delete().eq("device_id", id).in("day", extra);
      return out({ ok: !error, error: error?.message, day });
    }
    if (b.action === "backup_get") {
      let q = db.from("backups").select("day,data,size,updated_at").eq("device_id", id).order("day", { ascending: false }).limit(1);
      if (typeof b.day === "string") q = q.eq("day", b.day);
      const { data } = await q;
      return data?.length ? out({ ok: true, ...data[0] }) : out({ error: "no backup" }, 404);
    }
    return out({ error: "unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return out({ error: "server error" }, 500);
  }
});
