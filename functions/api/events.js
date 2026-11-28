// Événements du bar, visibles uniquement dans le dashboard (tout est protégé par x-dashboard-key).
// GET    /api/events                                   -> liste
// POST   /api/events {id?, date, time, kind, title, note} -> ajoute, ou modifie si `id` est fourni
// DELETE /api/events?id=…                              -> supprime
import { EVENTS_KEY, EVENT_KINDS, loadEvents } from "../_events.js";

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

function authorized(request, env) {
  const key = request.headers.get("x-dashboard-key");
  return !!key && !!env.DASHBOARD_KEY && key === env.DASHBOARD_KEY;
}

const sorted = (list) => list.sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
const clean = (value, max) => String(value || "").trim().slice(0, max);

function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
  return json(sorted(await loadEvents(env)));
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
  let body = {};
  try { body = (await request.json()) || {}; } catch {}
  const id = clean(body.id, 64);
  const date = clean(body.date, 10);
  const time = clean(body.time, 5);
  const kind = clean(body.kind, 20);
  const title = clean(body.title, 80);
  const note = clean(body.note, 500);
  if (!validDate(date)) return json({ error: "Date invalide." }, 400);
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return json({ error: "Heure invalide." }, 400);
  if (!Object.hasOwn(EVENT_KINDS, kind)) return json({ error: "Type d'événement invalide." }, 400);
  if (kind === "autre" && !title) return json({ error: "Donnez un nom à l'événement." }, 400);

  const events = await loadEvents(env);
  const previous = id ? events.find((e) => e.id === id) : null;
  if (id && !previous) return json({ error: "Événement introuvable (déjà supprimé ?)." }, 404);
  const event = { id: previous ? previous.id : crypto.randomUUID(), date, time, kind, title, note, createdAt: previous ? previous.createdAt : Date.now() };
  const next = sorted([...events.filter((e) => e.id !== event.id), event]);
  await env.RESERVATIONS.put(EVENTS_KEY, JSON.stringify(next));
  return json({ ok: true, events: next });
}

export async function onRequestDelete({ request, env }) {
  if (!authorized(request, env)) return json({ error: "unauthorized" }, 401);
  const id = new URL(request.url).searchParams.get("id") || "";
  const next = (await loadEvents(env)).filter((e) => e.id !== id);
  await env.RESERVATIONS.put(EVENTS_KEY, JSON.stringify(next));
  return json({ ok: true, events: next });
}
