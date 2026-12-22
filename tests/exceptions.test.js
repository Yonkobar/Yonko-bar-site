import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet, onRequestPost, onRequestDelete} from '../functions/api/exceptions.js';
import {onRequestPost as book} from '../functions/api/reservations/index.js';
import {horaires} from '../functions/_exceptions.js';
import {parisToday} from '../functions/_blocks.js';

const env = () => { const data = new Map(); return {DASHBOARD_KEY: 'k', RESERVATIONS: {data, get: async (k) => data.get(k) ?? null, put: async (k, v) => { data.set(k, v); }}}; };
const req = (body, key = 'k') => new Request('https://x/api/exceptions', {method: 'POST', headers: {'x-dashboard-key': key}, body: JSON.stringify(body)});
const soon = (n) => horaires.addDays(parisToday(), n);
const reserve = (e, date, time) => book({env: e, request: new Request('https://x/api/reservations', {method: 'POST', body: JSON.stringify({name: 'A', date, time, type: 'Taverne'})})});

test('Ajout, chevauchement, modification et suppression', async () => {
  const e = env();
  assert.equal((await onRequestPost({env: e, request: req({from: soon(3), kind: 'ferme'}, 'faux')})).status, 401);
  const ok = await (await onRequestPost({env: e, request: req({from: soon(3), to: soon(5), kind: 'ferme', message: 'Congés'})})).json();
  const id = ok.exceptions[0].id;
  assert.equal((await onRequestPost({env: e, request: req({from: soon(5), kind: 'ferme'})})).status, 409);
  assert.equal((await onRequestPost({env: e, request: req({id, from: soon(3), to: soon(4), kind: 'ferme'})})).status, 200);
  assert.equal((await (await onRequestGet({env: e})).json()).length, 1);
  await onRequestDelete({env: e, request: new Request(`https://x/api/exceptions?id=${id}`, {method: 'DELETE', headers: {'x-dashboard-key': 'k'}})});
  assert.deepEqual(await (await onRequestGet({env: e})).json(), []);
});

test('Saisies invalides refusées', async () => {
  const e = env();
  for (const body of [{from: soon(-3), kind: 'ferme'}, {from: soon(3), to: soon(2), kind: 'ferme'}, {from: soon(3), kind: 'horaires'}, {from: soon(3), kind: 'horaires', open: '18:00', close: '12:00'}, {from: '2027-02-30', kind: 'ferme'}]) {
    assert.equal((await onRequestPost({env: e, request: req(body)})).status, 400, JSON.stringify(body));
  }
});

test('Formulaire du site : jour fermé et heure hors horaires spéciaux refusés', async () => {
  const e = env();
  await onRequestPost({env: e, request: req({from: soon(3), kind: 'ferme'})});
  await onRequestPost({env: e, request: req({from: soon(4), kind: 'horaires', open: '18:00', close: '00:00'})});
  assert.equal((await reserve(e, soon(3), '19:00')).status, 409);
  assert.equal((await reserve(e, soon(4), '17:30')).status, 409);
  assert.equal((await reserve(e, soon(4), '23:00')).status, 409);
  assert.equal((await reserve(e, soon(4), '19:00')).status, 201);
});

test('Horaires du jour et créneaux', () => {
  const list = [{from: '2026-12-24', to: '2026-12-24', kind: 'horaires', open: '17:00', close: '21:00'}, {from: '2026-12-25', to: '2026-12-26', kind: 'ferme'}];
  assert.deepEqual(horaires.hoursFor(list, '2026-12-24'), [1020, 1260]);
  assert.equal(horaires.hoursFor(list, '2026-12-26'), null);
  assert.deepEqual(horaires.hoursFor(list, '2026-12-31'), [1050, 1560]);
  assert.deepEqual(horaires.specialSlots(list[0]), ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30']);
});
