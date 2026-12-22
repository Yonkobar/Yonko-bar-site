// GET    /api/exceptions                                          -> liste en cours et à venir (public)
// POST   /api/exceptions {id?, from, to, kind, open, close, message} -> ajoute ou modifie (x-dashboard-key)
// DELETE /api/exceptions?id=…                                     -> supprime (x-dashboard-key)
import { EXCEPTIONS_KEY, loadExceptions, current, horaires } from "../_exceptions.js";
import { parisToday } from "../_blocks.js";

const json = (data, status = 200, cache = "no-store") => Response.json(data, { status, headers: { "Cache-Control": cache } });
const publicFields = ({ id, from, to, kind, open, close, message }) => ({ id, from, to, kind, open, close, message });

function authorized(request, env) {
  const key = request.headers.get("x-dashboard-key");
  return !!key && !!env.DASHBOARD_KEY && key === env.DASHBOARD_KEY;
}

function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}
const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

async function save(env, list) {
  const next = current(list);
  await env.RESERVATIONS.put(EXCEPTIONS_KEY, JSON.stringify(next));
  return next.map(publicFields);
}

export async function onRequestGet({ env }) {
  return json(current(await loadExceptions(env)).map(publicFields), 200, "public, max-age=60");
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
  let body = {};
  try { body = (await request.json()) || {}; } catch {}
  const id = String(body.id || "").slice(0, 64);
  const from = String(body.from || "");
  const to = String(body.to || "") || from;
  const kind = String(body.kind || "");
  const message = String(body.message || "").trim().slice(0, 140);
  const open = kind === "horaires" ? String(body.open || "") : "";
  const close = kind === "horaires" ? String(body.close || "") : "";
  if (!validDate(from) || !validDate(to)) return json({ error: "Date invalide." }, 400);
  if (to < from) return json({ error: "La date de fin est avant la date de début." }, 400);
  if (to < parisToday()) return json({ error: "Cette période est déjà passée." }, 400);
  if (to > horaires.addDays(from, 90)) return json({ error: "Période limitée à 3 mois." }, 400);
  if (kind !== "ferme" && kind !== "horaires") return json({ error: "Type invalide." }, 400);
  if (kind === "horaires") {
    if (!validTime(open) || !validTime(close) || open === close) return json({ error: "Indiquez une heure d'ouverture et de fermeture." }, 400);
    if (close < open && close > "08:00") return json({ error: "Heure de fermeture incohérente avec l'ouverture." }, 400);
  }
  const list = await loadExceptions(env);
  if (id && !list.some((e) => e.id === id)) return json({ error: "Introuvable (déjà supprimé ?)." }, 404);
  const clash = list.find((e) => e.id !== id && e.from <= to && from <= e.to);
  if (clash) return json({ error: `Ces dates chevauchent « ${horaires.label(clash)} » (${horaires.period(clash)}). Modifiez-la ou supprimez-la.` }, 409);
  const entry = { id: id || crypto.randomUUID(), from, to, kind, open, close, message };
  return json({ ok: true, exceptions: await save(env, [...list.filter((e) => e.id !== entry.id), entry]) });
}

export async function onRequestDelete({ request, env }) {
  if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
  const id = new URL(request.url).searchParams.get("id") || "";
  return json({ ok: true, exceptions: await save(env, (await loadExceptions(env)).filter((e) => e.id !== id)) });
}
