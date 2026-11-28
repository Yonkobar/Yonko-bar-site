// Événements organisés par le bar (quiz, blind test…) : un simple repère dans le planning du dashboard.
// Ce ne sont PAS des réservations : aucun email, aucune notification, aucun effet sur le formulaire du site.
// Clé hors du préfixe « res: » : n'invalide pas la copie de la liste et n'est pas lue par le Worker de notifications.
export const EVENTS_KEY = "meta:events";
export const EVENT_KINDS = { quiz: "Quiz", blindtest: "Blind test", tournoi: "Tournoi", karaoke: "Karaoké", soiree: "Soirée à thème", autre: "Autre" };

export async function loadEvents(env) {
  // Une lecture en échec doit remonter en erreur : sinon l'enregistrement suivant effacerait les événements.
  const raw = await env.RESERVATIONS.get(EVENTS_KEY);
  const list = raw ? JSON.parse(raw) : [];
  if (!Array.isArray(list)) throw new Error("Liste des événements illisible.");
  return list;
}
