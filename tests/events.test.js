import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestGet, onRequestPost, onRequestDelete} from '../functions/api/events.js';

function store() {
  const data = new Map(), writes = [];
  return {data, writes, get: async k => data.get(k) ?? null, put: async (k, v) => { writes.push(k); data.set(k, v); }};
}
const req = (url, method = 'GET', body, key = 'k') => new Request(url, {method, headers: {'x-dashboard-key': key}, ...(body ? {body: JSON.stringify(body)} : {})});

test('Événements : protégés, ajout, modification, suppression', async () => {
  const kv = store(), env = {DASHBOARD_KEY: 'k', RESERVATIONS: kv}, url = 'https://x/api/events';
  const post = async (body, key) => onRequestPost({request: req(url, 'POST', body, key), env});
  assert.equal((await onRequestGet({request: req(url, 'GET', null, 'non'), env})).status, 401);
  assert.equal((await post({date: '2026-12-03', kind: 'quiz'}, 'non')).status, 401);
  assert.equal((await onRequestDelete({request: req(url + '?id=1', 'DELETE', null, 'non'), env})).status, 401);
  for (const bad of [{date: '2026-02-30', kind: 'quiz'}, {date: '2026-12-03', kind: 'toString'}, {date: '2026-12-03', kind: 'autre'}, {date: '2026-12-03', kind: 'quiz', time: '25:00'}])
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
  let list = (await (await post({date: '2026-12-03', time: '20:00', kind: 'quiz', title: 'Quiz manga'})).json()).events;
  const {id} = list[0];
  list = (await (await post({id, date: '2026-12-04', kind: 'blindtest'})).json()).events;
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].id, list[0].date, list[0].kind], [id, '2026-12-04', 'blindtest']);
  assert.equal((await post({id: 'inconnu', date: '2026-12-04', kind: 'quiz'})).status, 404);
  const del = await onRequestDelete({request: req(`${url}?id=${id}`, 'DELETE'), env});
  assert.deepEqual((await del.json()).events, []);
});

test('Événements : aucun email ni appel externe, rien d’écrit côté réservations', async (t) => {
  const kv = store(), env = {DASHBOARD_KEY: 'k', RESEND_API_KEY: 're_test', RESERVATIONS: kv};
  const calls = t.mock.method(globalThis, 'fetch', async () => new Response('{}'));
  await onRequestPost({request: req('https://x/api/events', 'POST', {date: '2026-12-03', kind: 'quiz'}), env});
  assert.equal(calls.mock.callCount(), 0);
  assert.deepEqual(kv.writes, ['meta:events']);
});

test('Événements : une liste illisible n’est jamais écrasée', async () => {
  const kv = store(), env = {DASHBOARD_KEY: 'k', RESERVATIONS: kv};
  kv.data.set('meta:events', 'abîmé');
  await assert.rejects(onRequestPost({request: req('https://x/api/events', 'POST', {date: '2026-12-03', kind: 'quiz'}), env}));
  assert.equal(kv.data.get('meta:events'), 'abîmé');
});
