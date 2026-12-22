// Horaires et fermetures exceptionnelles, gérés depuis le dashboard et affichés sur le site.
// Clé hors du préfixe « res: » : n'invalide pas la copie de la liste et n'est pas lue par le Worker de notifications.
import "../assets/horaires.js";
import { parisToday } from "./_blocks.js";

export const EXCEPTIONS_KEY = "meta:exceptions";
export const horaires = globalThis.YonkoHoraires;

export async function loadExceptions(env) {
  // Une lecture en échec doit remonter en erreur : sinon l'enregistrement suivant effacerait la liste.
  const raw = await env.RESERVATIONS.get(EXCEPTIONS_KEY);
  const list = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(list)) throw new Error("Liste des horaires exceptionnels illisible.");
  return list;
}

// On garde la veille : après minuit, le bar peut encore être ouvert au titre du jour précédent.
export function current(list) {
  const yesterday = horaires.addDays(parisToday(), -1);
  return list.filter((e) => e.to >= yesterday).sort((a, b) => a.from.localeCompare(b.from));
}

// Message de refus d'une demande du site, ou "" si la date et l'heure conviennent.
export function refusal(list, date, time) {
  const e = horaires.find(list, date);
  if (!e) return "";
  if (e.kind === "ferme") return "Le Yonko Bar est exceptionnellement fermé ce jour-là. Choisissez une autre date.";
  const slots = horaires.specialSlots(e);
  if (time && (time < slots[0] || time > slots[slots.length - 1])) {
    return `Horaires exceptionnels ce jour-là (${horaires.value(e)}). Choisissez une autre heure.`;
  }
  return "";
}
