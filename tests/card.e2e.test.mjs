// End-to-end tests for ring-intercom-video-card.
//
// Runs the real card in headless Chromium against a fake `hass` and a fake Ring
// peer (see fakes.js), so calls really negotiate WebRTC and carry media.
//
//   cd tests && npm install && npx playwright install chromium && npm test

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };

let server;
let baseUrl;
let browser;

before(async () => {
  server = http.createServer(async (req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  // localhost is a secure context, so getUserMedia is available.
  baseUrl = `http://localhost:${server.address().port}/tests/harness.html`;
  browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
});

after(async () => {
  await browser?.close();
  await new Promise((r) => server.close(r));
});

async function openPage() {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(baseUrl);
  await page.waitForFunction(() => customElements.get('ring-intercom-video-card'));
  page.errors = errors;
  return page;
}

const shadowText = (page, id) =>
  page.evaluate((i) => window.card.shadowRoot.getElementById(i)?.textContent.trim(), id);

const click = (page, id) =>
  page.evaluate((i) => window.card.shadowRoot.getElementById(i).click(), id);

const statusText = (page) => shadowText(page, 'status');

async function waitForCall(page) {
  await page.waitForFunction(() => window.card._connected === true, null, { timeout: 15000 });
}

// ---------- Translations ----------

test('every language defines every key the English UI uses', async () => {
  const page = await openPage();
  const missing = await page.evaluate(() => {
    // TRANSLATIONS is a top-level const of a classic script: reachable by name.
    // eslint-disable-next-line no-undef
    const all = TRANSLATIONS;
    const out = {};
    for (const [lang, table] of Object.entries(all)) {
      const gaps = Object.keys(all.en).filter((k) => !(k in table));
      if (gaps.length) out[lang] = gaps;
    }
    return out;
  });
  assert.deepEqual(missing, {});
  await page.close();
});

test('French is picked up from the HA locale', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom', open_door_entity: 'button.entree_open_door' }, { language: 'fr', states: window.VIDEO_STATES }));
  assert.match(await shadowText(page, 'start'), /Décrocher/);
  assert.match(await shadowText(page, 'door'), /Ouvrir la porte/);
  assert.match(await shadowText(page, 'hangup'), /Raccrocher/);
  assert.equal(await statusText(page), 'Inactif');
  await page.close();
});

test('regional HA locale (fr-CA) falls back to French', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom' }, { language: 'fr-CA', states: window.VIDEO_STATES }));
  assert.match(await shadowText(page, 'start'), /Décrocher/);
  await page.close();
});

test('language: fr in the config overrides an English HA', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom', language: 'fr' }, { language: 'en', states: window.VIDEO_STATES }));
  assert.match(await shadowText(page, 'start'), /Décrocher/);
  await page.close();
});

test('audio-only surface is translated to French', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.hall_audio' }, { language: 'fr', states: window.AUDIO_STATES }));
  const title = await page.evaluate(() => window.card.shadowRoot.querySelector('.audio-title').textContent);
  assert.equal(title, 'Interphone audio');
  await page.close();
});

test('Russian is picked up from the HA locale', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom', open_door_entity: 'button.entree_open_door' }, { language: 'ru', states: window.VIDEO_STATES }));
  assert.match(await shadowText(page, 'start'), /Ответить/);
  assert.match(await shadowText(page, 'door'), /Открыть дверь/);
  assert.match(await shadowText(page, 'hangup'), /Положить трубку/);
  assert.equal(await statusText(page), 'Ожидание');
  await page.close();
});

test('audio-only surface is translated to Russian', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.hall_audio' }, { language: 'ru-RU', states: window.AUDIO_STATES }));
  const title = await page.evaluate(() => window.card.shadowRoot.querySelector('.audio-title').textContent);
  assert.equal(title, 'Аудиодомофон');
});

// ---------- App microphone (HA Companion app over plain HTTP) ----------

// A page where the WebView has no getUserMedia, like http://192.168.x.x:8123.
async function openInsecurePage() {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
  });
  await page.goto(baseUrl);
  await page.waitForFunction(() => customElements.get('ring-intercom-video-card'));
  page.errors = errors;
  return page;
}

// The push-to-talk button reacts to mouse/touch events, not to click().
const tapPtt = (page) =>
  page.evaluate(() => {
    const b = window.card.shadowRoot.getElementById('ptt');
    b.dispatchEvent(new MouseEvent('mousedown'));
    b.dispatchEvent(new MouseEvent('mouseup'));
  });

const mountAppCard = (page, hassOpts = { appMic: true }) =>
  page.evaluate((opts) => window.mountCard({ entity: 'camera.entree_intercom' }, { language: 'en', states: window.VIDEO_STATES, ...opts }), hassOpts);

const pttState = (page) =>
  page.evaluate(() => {
    const b = window.card.shadowRoot.getElementById('ptt');
    return { disabled: b.disabled, active: b.classList.contains('active'), text: b.textContent.trim() };
  });

test('app microphone: without getUserMedia the button talks through the app', async () => {
  const page = await openInsecurePage();
  await mountAppCard(page);
  await click(page, 'start');
  await waitForCall(page);
  assert.deepEqual(await pttState(page), { disabled: false, active: false, text: 'TAP TO TALK' });

  await tapPtt(page);
  await page.waitForFunction(() => window.__appBus.sent.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__appBus.sent[0]), {
    type: 'webrtc/stream/start',
    payload: { stream_type: 'microphone', entity_id: 'camera.entree_intercom' },
  });
  await page.waitForFunction(() => window.card._appMicSession === 'app-mic-session');
  assert.equal(await statusText(page), 'Talking (app microphone)');
  assert.deepEqual(await pttState(page), { disabled: false, active: true, text: 'TAP TO STOP' });

  await tapPtt(page);
  assert.deepEqual(await page.evaluate(() => window.__appBus.fired), [
    { type: 'webrtc/stream/stop', payload: { session_id: 'app-mic-session' } },
  ]);
  assert.deepEqual(await pttState(page), { disabled: false, active: false, text: 'TAP TO TALK' });
  // The card's own call never carried a microphone track.
  assert.equal(await page.evaluate(() => window.card._localStream), null);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('app microphone: hanging up while talking stops the app session', async () => {
  const page = await openInsecurePage();
  await mountAppCard(page);
  await click(page, 'start');
  await waitForCall(page);
  await tapPtt(page);
  await page.waitForFunction(() => window.card._appMicSession);
  await click(page, 'hangup');
  assert.deepEqual(await page.evaluate(() => window.__appBus.fired), [
    { type: 'webrtc/stream/stop', payload: { session_id: 'app-mic-session' } },
  ]);
  assert.equal((await pttState(page)).text, 'PUSH TO TALK');
  await page.close();
});

test('app microphone: not used when HA reports two-way audio unavailable (Labs off)', async () => {
  const page = await openInsecurePage();
  await page.evaluate(() => { window.__appBus.capabilities = { two_way_audio: false }; });
  await mountAppCard(page);
  await click(page, 'start');
  await waitForCall(page);
  assert.equal((await pttState(page)).disabled, true);
  assert.equal(await statusText(page), 'Listen only: microphone unavailable');
  assert.equal(await page.evaluate(() => window.__appBus.sent.length), 0);
  await page.close();
});

test('app microphone: not used when the app does not offer it', async () => {
  const page = await openInsecurePage();
  await mountAppCard(page, {});
  await click(page, 'start');
  await waitForCall(page);
  assert.equal((await pttState(page)).disabled, true);
  assert.equal(await statusText(page), 'Listen only: microphone unavailable');
  await page.close();
});

test('app microphone: a denied permission is reported and the button recovers', async () => {
  const page = await openInsecurePage();
  await page.evaluate(() => { window.__appBus.startError = { code: 'microphone_denied', message: 'denied' }; });
  await mountAppCard(page);
  await click(page, 'start');
  await waitForCall(page);
  await tapPtt(page);
  await page.waitForFunction(() => window.card.shadowRoot.getElementById('status').textContent === 'Listen only: microphone permission denied');
  assert.deepEqual(await pttState(page), { disabled: false, active: false, text: 'TAP TO TALK' });
  await page.close();
});

test('app microphone: a session the app ends by itself resets the button', async () => {
  const page = await openInsecurePage();
  await mountAppCard(page);
  await click(page, 'start');
  await waitForCall(page);
  await tapPtt(page);
  await page.waitForFunction(() => window.card._appMicSession);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('webrtc-stream-stopped', {
    detail: { session_id: 'app-mic-session', code: 'interrupted', message: 'App went to the background' },
  })));
  assert.match(await statusText(page), /^Could not use the app microphone/);
  assert.deepEqual(await pttState(page), { disabled: false, active: false, text: 'TAP TO TALK' });
  // The app already ended it: the card must not send a stop for a dead session.
  assert.deepEqual(await page.evaluate(() => window.__appBus.fired), []);
  await page.close();
});

// ---------- Calls (regression: unchanged behaviour) ----------

test('video call: video plays, Ring audio arrives, push-to-talk sends the mic', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom', open_door_entity: 'button.entree_open_door' }, { language: 'en', states: window.VIDEO_STATES }));
  await click(page, 'start');
  await waitForCall(page);

  const offer = await page.evaluate(() => window.__ring.offers[0].offer);
  assert.match(offer, /m=audio/);
  assert.match(offer, /m=video/);

  await page.waitForFunction(() => {
    const v = window.card.shadowRoot.getElementById('video');
    return v.videoWidth > 0 && v.currentTime > 0.3;
  }, null, { timeout: 10000 });
  const kinds = await page.evaluate(() =>
    window.card.shadowRoot.getElementById('video').srcObject.getTracks().map((t) => t.kind).sort());
  assert.deepEqual(kinds, ['audio', 'video']);

  // Mic is off until push-to-talk is held.
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('ptt').disabled), false);
  assert.equal(await page.evaluate(() => window.card._localStream.getAudioTracks()[0].enabled), false);

  const silent = await page.evaluate(() => window.__ring.micPeak());
  await page.evaluate(() => window.card.shadowRoot.getElementById('ptt').dispatchEvent(new MouseEvent('mousedown')));
  assert.equal(await page.evaluate(() => window.card._localStream.getAudioTracks()[0].enabled), true);
  await page.waitForTimeout(500);
  const talking = await page.evaluate(() => window.__ring.micPeak());
  await page.evaluate(() => window.card.shadowRoot.getElementById('ptt').dispatchEvent(new MouseEvent('mouseup')));
  assert.equal(await page.evaluate(() => window.card._localStream.getAudioTracks()[0].enabled), false);
  assert.ok(silent < 0.01, `Ring should hear silence before PTT (peak ${silent})`);
  assert.ok(talking > 0.05, `Ring should hear the mic while PTT is held (peak ${talking})`);

  assert.deepEqual(page.errors, []);
  await page.close();
});

test('audio-only call: audio offer only, no video element, audio plays', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.hall_audio' }, { language: 'en', states: window.AUDIO_STATES }));
  assert.equal(await page.evaluate(() => !!window.card.shadowRoot.getElementById('video')), false);
  await click(page, 'start');
  await waitForCall(page);

  const offer = await page.evaluate(() => window.__ring.offers[0].offer);
  assert.match(offer, /m=audio/);
  assert.doesNotMatch(offer, /m=video/);

  await page.waitForFunction(() => {
    const a = window.card.shadowRoot.getElementById('remote-audio');
    return a.srcObject && !a.paused;
  }, null, { timeout: 10000 });
  await page.close();
});

test('open door presses the Ring button, hang up tears the call down (French)', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom', open_door_entity: 'button.entree_open_door' }, { language: 'fr', states: window.VIDEO_STATES }));
  await click(page, 'start');
  await waitForCall(page);

  await click(page, 'door');
  await page.waitForFunction(() => window.__serviceCalls.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__serviceCalls[0]), {
    domain: 'button', service: 'press', data: { entity_id: 'button.entree_open_door' },
  });
  assert.equal(await statusText(page), 'Porte ouverte');

  await click(page, 'hangup');
  assert.equal(await statusText(page), 'Raccroché');
  assert.equal(await page.evaluate(() => window.card._pc), null);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('start').disabled), false);
  await page.close();
});

test('legacy lock_entity still opens the door', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom', lock_entity: 'lock.entree' }, { language: 'en', states: window.VIDEO_STATES }));
  await click(page, 'start');
  await waitForCall(page);
  await click(page, 'door');
  await page.waitForFunction(() => window.__serviceCalls.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__serviceCalls[0]), {
    domain: 'lock', service: 'unlock', data: { entity_id: 'lock.entree' },
  });
  await page.close();
});

test('an HA signalling error is shown in the overlay', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountCard({ entity: 'camera.entree_intercom' }, { language: 'fr', states: window.VIDEO_STATES }));
  await page.evaluate(() => { window.__ring.failNextOffer = 'Ring a refusé'; });
  await click(page, 'start');
  await page.waitForFunction(() => window.card.shadowRoot.getElementById('status').textContent.includes('Ring a refusé'));
  assert.equal(await statusText(page), 'Erreur HA : Ring a refusé');
  await page.close();
});

// ---------- Stub config ----------

test('getStubConfig finds a video intercom, its open-door button and its doorbell', async () => {
  const page = await openPage();
  const stub = await page.evaluate(() =>
    customElements.get('ring-intercom-video-card').getStubConfig({ states: window.VIDEO_STATES }));
  assert.deepEqual(stub, {
    entity: 'camera.entree_intercom',
    open_door_entity: 'button.entree_open_door',
    ding_entity: 'event.entree_ding',
  });
  await page.close();
});

test('getStubConfig finds an audio-only intercom', async () => {
  const page = await openPage();
  const stub = await page.evaluate(() =>
    customElements.get('ring-intercom-video-card').getStubConfig({ states: window.AUDIO_STATES }));
  assert.deepEqual(stub, { entity: 'camera.hall_audio', open_door_entity: 'button.hall_open_door' });
  await page.close();
});

// ---------- Visual editor (ha-form) ----------

async function form(page) {
  await page.waitForFunction(() => window.editor.querySelector('ha-form')?.schema);
  return page.evaluate(() => {
    const f = window.editor.querySelector('ha-form');
    const flat = [];
    const walk = (schema) => schema.forEach((s) => { flat.push(s); if (s.schema) walk(s.schema); });
    walk(f.schema);
    return {
      data: f.data,
      names: flat.map((s) => s.name).filter(Boolean),
      labels: Object.fromEntries(flat.filter((s) => s.name).map((s) => [s.name, f.computeLabel(s)])),
      helpers: Object.fromEntries(flat.filter((s) => s.name).map((s) => [s.name, f.computeHelper(s)])),
      languages: flat.find((s) => s.name === 'language').selector.select.options.map((o) => o.value),
      expandable: flat.find((s) => s.name === 'open_door_action'),
      hasHass: !!f.hass,
    };
  });
}

const fireFormChange = (page, value) =>
  page.evaluate((v) => {
    window.editor.querySelector('ha-form').dispatchEvent(new CustomEvent('value-changed', { detail: { value: v } }));
  }, value);

test('editor renders a native ha-form with every option, in French', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountEditor({ type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom' }, { language: 'fr', states: window.VIDEO_STATES }));
  const f = await form(page);
  assert.ok(f.hasHass);
  assert.deepEqual(f.names, [
    'entity', 'open_door_entity', 'language', 'video_max_height',
    'ding_entity', 'ring_timeout', 'preview', 'preview_timeout',
    'open_door_action', 'service', 'entity_id',
  ]);
  assert.deepEqual(f.languages.sort(), ['ca', 'en', 'es', 'fr', 'ru']);
  assert.equal(f.labels.entity, 'Entité caméra (requis)');
  assert.equal(f.labels.open_door_entity, "Entité d'ouverture de porte (optionnel)");
  assert.equal(f.expandable.title, 'Avancé : action personnalisée pour ouvrir la porte');
  assert.equal(f.expandable.expanded, false);
  assert.ok(f.helpers.video_max_height.includes('Echo Show'));
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('editor: changing a field emits config-changed; clearing it removes the key', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountEditor({ type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom' }, { language: 'en', states: window.VIDEO_STATES }));
  await form(page);

  await fireFormChange(page, { type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom', language: 'fr', open_door_entity: 'button.entree_open_door' });
  let last = await page.evaluate(() => window.__configChanged.at(-1));
  assert.deepEqual(last, { type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom', language: 'fr', open_door_entity: 'button.entree_open_door' });
  // The editor itself switches to the chosen language.
  assert.equal((await form(page)).labels.entity, 'Entité caméra (requis)');

  await fireFormChange(page, { ...last, language: '', open_door_entity: undefined });
  last = await page.evaluate(() => window.__configChanged.at(-1));
  assert.deepEqual(last, { type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom' });
  await page.close();
});

test('editor: advanced action keeps extra data and is dropped when emptied', async () => {
  const page = await openPage();
  const base = { type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom' };
  await page.evaluate((b) => window.mountEditor({ ...b, open_door_action: { service: 'script.turn_on', entity_id: 'script.open', data: { delay: 2 } } }, { language: 'en', states: window.VIDEO_STATES }), base);
  const f = await form(page);
  assert.equal(f.expandable.expanded, true);

  await fireFormChange(page, { ...base, open_door_action: { service: '', entity_id: 'script.open', data: { delay: 2 } } });
  let last = await page.evaluate(() => window.__configChanged.at(-1));
  assert.deepEqual(last.open_door_action, { entity_id: 'script.open', data: { delay: 2 } });

  await fireFormChange(page, { ...base, open_door_action: { service: '', entity_id: '' } });
  last = await page.evaluate(() => window.__configChanged.at(-1));
  assert.deepEqual(last, base);
  await page.close();
});

test('editor migrates legacy keys (lock_entity, open_door)', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountEditor({ type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom', lock_entity: 'lock.entree', open_door: { service: 'lock.unlock', entity_id: 'lock.entree' } }, { language: 'en', states: window.VIDEO_STATES }));
  const f = await form(page);
  assert.equal(f.data.open_door_entity, 'lock.entree');
  assert.deepEqual(f.data.open_door_action, { service: 'lock.unlock', entity_id: 'lock.entree' });
  assert.equal('lock_entity' in f.data, false);
  assert.equal('open_door' in f.data, false);
  await page.close();
});

// ---------- Doorbell & preview (part 2) ----------

const VIDEO_CFG = { entity: 'camera.entree_intercom', open_door_entity: 'button.entree_open_door' };
const mount = (page, cfg, lang = 'en', states = 'VIDEO_STATES') =>
  page.evaluate(([c, l, st]) => window.mountCard(c, { language: l, states: window[st] }), [cfg, lang, states]);
const ringing = (page) => page.evaluate(() => !window.card.shadowRoot.getElementById('ringbadge').hidden);
const offers = (page) => page.evaluate(() => window.__ring.offers.length);
const gumCalls = (page) => page.evaluate(() => window.__gumCalls);
const videoPlaying = (page) => page.waitForFunction(() => {
  const v = window.card.shadowRoot.getElementById('video');
  return v.videoWidth > 0 && v.currentTime > 0.3;
}, null, { timeout: 10000 });

test('default (preview off): a ring shows the indicator but opens no session', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding' }, 'fr');
  assert.equal(await ringing(page), false, 'an old ding must not ring on load');
  await page.evaluate(() => window.ringEvent());
  assert.equal(await ringing(page), true);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.querySelector('ha-card').classList.contains('ringing')), true);
  assert.match(await page.evaluate(() => window.card.shadowRoot.getElementById('ringbadge').textContent), /Ça sonne/);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('taphint').hidden), true, 'no tap hint when previews are off');
  await page.waitForTimeout(500);
  assert.equal(await offers(page), 0, 'preview off must never open a Ring session by itself');
  // Tapping the picture does nothing either.
  await page.evaluate(() => window.card.shadowRoot.getElementById('videowrap').click());
  await page.waitForTimeout(300);
  assert.equal(await offers(page), 0);
  await page.close();
});

test('every ring on the event entity rings again, even two in a row', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding', ring_timeout: 1 });
  await page.evaluate(() => window.ringEvent());
  assert.equal(await ringing(page), true);
  await page.waitForFunction(() => window.card.shadowRoot.getElementById('ringbadge').hidden, null, { timeout: 3000 });
  await page.evaluate(() => window.ringEvent());
  assert.equal(await ringing(page), true, 'second ring must show again');
  await page.close();
});

test('binary_sensor ding (Ring Intercom Plus): rings on "on", not on repeats of "on"', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, ding_entity: 'binary_sensor.entree_hall_ding', ring_timeout: 1 });
  await page.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'on' } }));
  assert.equal(await ringing(page), true);
  await page.waitForFunction(() => window.card.shadowRoot.getElementById('ringbadge').hidden, null, { timeout: 3000 });
  // Same "on" state re-sent by HA (unrelated attribute refresh): no new ring.
  await page.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'on', last_changed: window.card._hass.states['binary_sensor.entree_hall_ding'].last_changed } }));
  assert.equal(await ringing(page), false);
  await page.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'off' } }));
  await page.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'on' } }));
  assert.equal(await ringing(page), true);
  await page.close();
});

test('opening the dashboard right after a ring (e.g. from a notification) still shows it', async () => {
  const page = await openPage();
  await page.evaluate(() => {
    const now = new Date(Date.now() - 5000).toISOString();
    window.VIDEO_STATES['event.entree_ding'] = { ...window.VIDEO_STATES['event.entree_ding'], state: now, last_changed: now };
  });
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding' });
  assert.equal(await ringing(page), true);
  await page.close();
});

test('preview: ring → muted video without microphone → pick up upgrades the same session', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding', preview: 'ring' }, 'fr');
  await page.evaluate(() => window.ringEvent());
  await waitForCall(page);
  await videoPlaying(page);

  assert.equal(await offers(page), 1);
  const offer = await page.evaluate(() => window.__ring.offers[0].offer);
  assert.match(offer, /m=audio/);
  assert.match(offer, /m=video/);
  assert.equal(await gumCalls(page), 0, 'a preview must not ask for the microphone');
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('video').muted), true);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('ptt').disabled), true);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('start').disabled), false, 'Pick up stays available');
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('door').disabled), false, 'door can be opened from the preview');
  assert.equal(await statusText(page), 'Aperçu (sans son)');
  assert.ok((await page.evaluate(() => window.__ring.micPeak())) < 0.01, 'Ring hears nothing during a preview');

  const pcBefore = await page.evaluate(() => { window.__pcBefore = window.card._pc; return true; });
  assert.ok(pcBefore);
  await click(page, 'start');
  await page.waitForFunction(() => window.card._localStream && !window.card.shadowRoot.getElementById('ptt').disabled, null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.card._pc === window.__pcBefore), true, 'same RTCPeerConnection');
  assert.equal(await offers(page), 1, 'no renegotiation, no second Ring session');
  assert.equal(await gumCalls(page), 1);
  assert.equal(await ringing(page), false, 'picking up clears the ring indicator');
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('video').muted), false, 'call audio is on');

  await page.evaluate(() => window.card.shadowRoot.getElementById('ptt').dispatchEvent(new MouseEvent('mousedown')));
  await page.waitForTimeout(500);
  const talking = await page.evaluate(() => window.__ring.micPeak());
  await page.evaluate(() => window.card.shadowRoot.getElementById('ptt').dispatchEvent(new MouseEvent('mouseup')));
  assert.ok(talking > 0.05, `Ring should hear the mic after picking up (peak ${talking})`);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('preview stops by itself after preview_timeout', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'ring', preview_timeout: 5 }, 'en');
  await page.evaluate(() => window.card.shadowRoot.getElementById('videowrap').click());
  await waitForCall(page);
  await page.waitForFunction(() => window.card._pc === null, null, { timeout: 9000 });
  assert.equal(await statusText(page), 'Preview ended');
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('taphint').hidden), false, 'tap hint is back');
  await page.close();
});

test('preview: tap on the idle picture, then hang up', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'ring' });
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('taphint').hidden), false);
  await page.evaluate(() => window.card.shadowRoot.getElementById('videowrap').click());
  await waitForCall(page);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('taphint').hidden), true);
  await click(page, 'hangup');
  assert.equal(await page.evaluate(() => window.card._pc), null);
  assert.equal(await page.evaluate(() => window.card._preview), false);
  assert.equal(await gumCalls(page), 0);
  await page.close();
});

test('preview: visible starts when the card is on screen and stops when the app is hidden', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'visible' });
  await waitForCall(page);
  assert.equal(await page.evaluate(() => window.card._preview), true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal(await page.evaluate(() => window.card._pc), null, 'hidden app gives the stream back');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitForCall(page);
  assert.equal(await offers(page), 2);
  await page.close();
});

test('a call (not a preview) survives the app going to the background', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'visible' });
  await waitForCall(page);
  await click(page, 'start');
  await page.waitForFunction(() => window.card._localStream, null, { timeout: 10000 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.ok(await page.evaluate(() => window.card._pc !== null));
  await page.close();
});

test('ring during a call: no indicator, call untouched', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding', preview: 'ring' });
  await click(page, 'start');
  await waitForCall(page);
  await page.evaluate(() => window.ringEvent());
  assert.equal(await ringing(page), false);
  assert.equal(await offers(page), 1);
  await page.close();
});

test('audio-only intercom: rings, but never previews (nothing to look at)', async () => {
  const page = await openPage();
  await page.evaluate(() => {
    window.AUDIO_STATES['event.hall_ding'] = { entity_id: 'event.hall_ding', state: '2026-01-01T10:00:00.000+00:00', last_changed: '2026-01-01T10:00:00.000+00:00', attributes: { device_class: 'doorbell' } };
  });
  await mount(page, { entity: 'camera.hall_audio', ding_entity: 'event.hall_ding', preview: 'ring' }, 'en', 'AUDIO_STATES');
  await page.evaluate(() => window.ringEvent('event.hall_ding'));
  assert.equal(await ringing(page), true);
  await page.waitForTimeout(500);
  assert.equal(await offers(page), 0);
  await click(page, 'start');
  await waitForCall(page);
  const offer = await page.evaluate(() => window.__ring.offers[0].offer);
  assert.doesNotMatch(offer, /m=video/);
  assert.equal(await ringing(page), false);
  await page.close();
});

test('card inside the editor preview never opens a session by itself', async () => {
  const page = await openPage();
  await page.evaluate(() => {
    const card = document.createElement('ring-intercom-video-card');
    card.preview = true;
    card.setConfig({ entity: 'camera.entree_intercom', ding_entity: 'event.entree_ding', preview: 'visible' });
    window.__hassOpts = { language: 'en', states: window.VIDEO_STATES };
    card.hass = window.makeHass(window.__hassOpts);
    document.body.appendChild(card);
    window.card = card;
    window.ringEvent();
  });
  await page.waitForTimeout(800);
  assert.equal(await offers(page), 0);
  await page.close();
});

test('invalid preview / ding_entity values are rejected with a clear error', async () => {
  const page = await openPage();
  const errs = await page.evaluate(() => ['preview', 'ding'].map((k) => {
    try {
      document.createElement('ring-intercom-video-card').setConfig(
        k === 'preview' ? { entity: 'camera.x', preview: 'always' } : { entity: 'camera.x', ding_entity: 'sensor.x' });
      return null;
    } catch (e) { return e.message; }
  }));
  assert.match(errs[0], /preview must be one of: off, ring, visible/);
  assert.match(errs[1], /ding_entity must be an event\.\* or binary_sensor\.\*/);
  await page.close();
});

test('editor: doorbell & preview fields, French labels, defaults not written back', async () => {
  const page = await openPage();
  await page.evaluate(() => window.mountEditor({ type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom' }, { language: 'fr', states: window.VIDEO_STATES }));
  const f = await form(page);
  assert.equal(f.data.preview, 'off', 'default shown in the form');
  assert.equal(f.labels.ding_entity, 'Entité de sonnerie (optionnel)');
  assert.equal(f.labels.preview, 'Aperçu avant de décrocher');
  const options = await page.evaluate(() => window.editor.querySelector('ha-form').schema.find((s) => s.name === 'preview').selector.select.options);
  assert.deepEqual(options.map((o) => o.value), ['off', 'ring', 'visible']);
  assert.equal(options[1].label, 'Quand ça sonne');
  const dingDomains = await page.evaluate(() => window.editor.querySelector('ha-form').schema.find((s) => s.name === 'ding_entity').selector.entity.domain);
  assert.deepEqual(dingDomains, ['event', 'binary_sensor']);

  const base = { type: 'custom:ring-intercom-video-card', entity: 'camera.entree_intercom' };
  await fireFormChange(page, { ...base, preview: 'off', preview_timeout: 60, ring_timeout: 30, ding_entity: 'event.entree_ding' });
  assert.deepEqual(await page.evaluate(() => window.__configChanged.at(-1)), { ...base, ding_entity: 'event.entree_ding' });
  await fireFormChange(page, { ...base, preview: 'ring', preview_timeout: 60, ring_timeout: 20 });
  assert.deepEqual(await page.evaluate(() => window.__configChanged.at(-1)), { ...base, preview: 'ring', ring_timeout: 20 });
  await page.close();
});

// ---------- Review fixes (#9) ----------

test('no false ring when the ding entity comes back after an HA restart / Ring reload', async () => {
  const page = await openPage();
  await page.evaluate(() => {
    // A ring 10 s ago: recent enough to ring on first load...
    const t = new Date(Date.now() - 10000).toISOString();
    window.VIDEO_STATES['event.entree_ding'] = { ...window.VIDEO_STATES['event.entree_ding'], state: t, last_changed: t };
  });
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding', preview: 'ring' });
  await page.evaluate(() => window.card._stopRinging());
  await page.evaluate(() => window.card._teardown());
  const offersBefore = await offers(page);
  // ...then the Ring integration reloads: unavailable, then the same value is
  // restored with a fresh last_changed.
  await page.evaluate(() => window.setStates({ 'event.entree_ding': { state: 'unavailable' } }));
  await page.evaluate(() => {
    const old = window.__hassOpts.states['event.entree_ding'];
    window.setStates({ 'event.entree_ding': { state: new Date(Date.now() - 10000).toISOString(), last_changed: new Date().toISOString() } });
    return old;
  });
  assert.equal(await ringing(page), false, 'restored value after unavailable must not ring');
  // A replayed old event (no unavailable in between, 5 min old) does not ring either.
  await page.evaluate(() => window.setStates({ 'event.entree_ding': { state: new Date(Date.now() - 300000).toISOString(), last_changed: new Date().toISOString() } }));
  assert.equal(await ringing(page), false, 'a ding older than ring_timeout must not ring');
  await page.waitForTimeout(400);
  assert.equal(await offers(page), offersBefore, 'and no preview session was opened');
  // A real ring afterwards still rings.
  await page.evaluate(() => window.ringEvent());
  assert.equal(await ringing(page), true);
  await page.close();
});

test('no false ring when a binary_sensor ding comes back "on" from unavailable', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, ding_entity: 'binary_sensor.entree_hall_ding' });
  await page.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'unavailable' } }));
  await page.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'on' } }));
  assert.equal(await ringing(page), false);
  await page.close();
});

test('teardown while HA is still opening the session: Ring session closed, no error shown', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'ring' });
  await page.evaluate(() => { window.__ring.subscribeDelayMs = 800; });
  await page.evaluate(() => window.card.shadowRoot.getElementById('videowrap').click());
  await page.waitForFunction(() => window.__ring.offers.length === 1);
  // The app goes to the background before HA has answered.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.card._pc), null);
  assert.ok(!(await page.evaluate(() => window.card._unsubscribe)), 'no subscription stored after teardown');
  assert.equal(await page.evaluate(() => window.__ring.unsubscribed), 1, 'the late Ring session was closed');
  assert.doesNotMatch(await statusText(page), /Error|Erreur/);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('teardown while the microphone prompt is open: no session is created afterwards', async () => {
  const page = await openPage();
  await mount(page, VIDEO_CFG);
  await page.evaluate(() => {
    const real = navigator.mediaDevices.getUserMedia;
    navigator.mediaDevices.getUserMedia = (c) => new Promise((r) => setTimeout(() => r(real(c)), 700));
  });
  await click(page, 'start');
  await page.evaluate(() => window.card._teardown());
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.card._pc), null);
  assert.equal(await offers(page), 0, 'no Ring session after the user hung up');
  assert.equal(await page.evaluate(() => window.card._localStream), null, 'microphone released');
  await page.close();
});

test('pick up before the media arrives: unmute waits for the visitor audio', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'ring' });
  await page.evaluate(() => { window.__ring.answerDelayMs = 700; });
  await page.evaluate(() => {
    const card = window.card;
    window.__unmuteCalls = [];
    const orig = card._unmuteRemoteVideo.bind(card);
    card._unmuteRemoteVideo = () => {
      const v = card.shadowRoot.getElementById('video');
      window.__unmuteCalls.push(!!(v.srcObject && v.srcObject.getAudioTracks().length));
      return orig();
    };
    card.shadowRoot.getElementById('videowrap').click();
  });
  await page.waitForFunction(() => window.__ring.offers.length === 1);
  await click(page, 'start'); // picked up before Ring answered
  await page.waitForFunction(() => window.card._connected && window.card._localStream, null, { timeout: 10000 });
  await page.waitForFunction(() => window.__unmuteCalls.length > 0, null, { timeout: 5000 });
  assert.ok((await page.evaluate(() => window.__unmuteCalls)).every(Boolean), 'never unmuted an element without audio');
  await page.waitForFunction(() => !window.card.shadowRoot.getElementById('video').muted, null, { timeout: 5000 });
  await page.close();
});

test('preview: off from YAML (boolean false) and an empty preview are accepted', async () => {
  const page = await openPage();
  const res = await page.evaluate(() => [false, null, ''].map((v) => {
    const c = document.createElement('ring-intercom-video-card');
    try { c.setConfig({ entity: 'camera.entree_intercom', preview: v }); return c._config.preview ?? 'unset'; }
    catch (e) { return `error: ${e.message}`; }
  }));
  assert.deepEqual(res, ['off', 'unset', 'unset']);
  await page.close();
});

// ---------- Review fixes, second pass (#9) ----------

test('setConfig never mutates the config HA passes in (frozen config with preview: off)', async () => {
  const page = await openPage();
  const res = await page.evaluate(() => {
    const cfg = Object.freeze({ entity: 'camera.entree_intercom', preview: false });
    const c = document.createElement('ring-intercom-video-card');
    try { c.setConfig(cfg); } catch (e) { return `error: ${e.message}`; }
    return { preview: c._config.preview, original: cfg.preview };
  });
  assert.deepEqual(res, { preview: 'off', original: false });
  await page.close();
});

test('the very first ring of a new doorbell (unknown → event) rings; unavailable → value does not', async () => {
  const page = await openPage();
  await page.evaluate(() => {
    window.VIDEO_STATES['event.entree_ding'] = { ...window.VIDEO_STATES['event.entree_ding'], state: 'unknown' };
    window.VIDEO_STATES['binary_sensor.entree_hall_ding'] = { ...window.VIDEO_STATES['binary_sensor.entree_hall_ding'], state: 'unknown' };
  });
  await mount(page, { ...VIDEO_CFG, ding_entity: 'event.entree_ding' });
  await page.evaluate(() => window.ringEvent());
  assert.equal(await ringing(page), true, 'unknown → first event must ring');
  await page.close();

  const page2 = await openPage();
  await page2.evaluate(() => {
    window.VIDEO_STATES['binary_sensor.entree_hall_ding'] = { ...window.VIDEO_STATES['binary_sensor.entree_hall_ding'], state: 'unknown' };
  });
  await mount(page2, { ...VIDEO_CFG, ding_entity: 'binary_sensor.entree_hall_ding' });
  await page2.evaluate(() => window.setStates({ 'binary_sensor.entree_hall_ding': { state: 'on' } }));
  assert.equal(await ringing(page2), true, 'binary_sensor unknown → on must ring');
  await page2.close();
});

test('hang up while the microphone is being attached: mic released, nothing left on', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'ring' });
  await page.evaluate(() => window.card.shadowRoot.getElementById('videowrap').click());
  await waitForCall(page);
  await page.evaluate(() => {
    const real = RTCRtpSender.prototype.replaceTrack;
    // The track is attached at once, but the promise settles late: the
    // hang-up lands while _upgradeToCall() is still awaiting it.
    RTCRtpSender.prototype.replaceTrack = function (t) {
      window.__micTrack = t;
      const done = real.call(this, t);
      return new Promise((r) => setTimeout(r, 600)).then(() => done);
    };
  });
  await click(page, 'start');
  await page.waitForFunction(() => !!window.__micTrack, null, { timeout: 5000 });
  await click(page, 'hangup');
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => window.card._localStream), null, 'no stream kept on a dead card');
  assert.equal(await page.evaluate(() => window.__micTrack.readyState), 'ended', 'microphone track stopped');
  await page.close();
});

test('Pick up right after a teardown is not blocked by the stale connect', async () => {
  const page = await openPage();
  await mount(page, { ...VIDEO_CFG, preview: 'ring' });
  await page.evaluate(() => { window.__ring.subscribeDelayMs = 1500; });
  await page.evaluate(() => window.card.shadowRoot.getElementById('videowrap').click());
  await page.waitForFunction(() => window.__ring.offers.length === 1);
  await click(page, 'hangup'); // stale connect still waiting for HA
  await page.evaluate(() => { window.__ring.subscribeDelayMs = 0; });
  await click(page, 'start');
  await waitForCall(page);
  assert.equal(await page.evaluate(() => window.card._preview), false, 'a real call, not the stale preview');
  assert.equal(await offers(page), 2);
  await page.waitForTimeout(1800); // let the stale connect finish and bail out
  assert.ok(await page.evaluate(() => window.card._pc !== null && window.card._connected), 'the new call survives the stale one');
  assert.equal(await page.evaluate(() => window.__ring.unsubscribed), 1, 'only the stale session was closed');
  await page.close();
});

// ---------- Live session guard ----------

const mountWithSensor = (page, state, config = {}) =>
  page.evaluate(
    ({ state, config }) => {
      const states = { ...window.VIDEO_STATES };
      if (state) {
        states['binary_sensor.entree_intercom_live_session'] = {
          entity_id: 'binary_sensor.entree_intercom_live_session',
          state,
          attributes: { session_count: state === 'on' ? 1 : 0 },
        };
      }
      return window.mountCard({ entity: 'camera.entree_intercom', ...config }, { language: 'en', states });
    },
    { state, config }
  );

test('live session guard: another live view is open, so no second session is started', async () => {
  const page = await openPage();
  await mountWithSensor(page, 'on');
  await click(page, 'start');
  assert.equal(await statusText(page), 'In use elsewhere (another live view is open)');
  assert.deepEqual(await page.evaluate(() => [window.card._connecting, window.card._connected, window.card._pc]), [false, false, null]);
  assert.equal(await page.evaluate(() => window.card.shadowRoot.getElementById('start').disabled), false);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('live session guard: a free sensor lets the call through', async () => {
  const page = await openPage();
  await mountWithSensor(page, 'off');
  await click(page, 'start');
  await waitForCall(page);
  await page.close();
});

test('live session guard: backends without the sensor are unaffected', async () => {
  const page = await openPage();
  await mountWithSensor(page, null);
  await click(page, 'start');
  await waitForCall(page);
  await page.close();
});

test('live session guard: live_session_guard false switches it off', async () => {
  const page = await openPage();
  await mountWithSensor(page, 'on', { live_session_guard: false });
  await click(page, 'start');
  await waitForCall(page);
  await page.close();
});

test('live session guard: live_session_entity overrides the derived name', async () => {
  const page = await openPage();
  await page.evaluate(() => {
    const states = {
      ...window.VIDEO_STATES,
      'binary_sensor.custom_busy': { entity_id: 'binary_sensor.custom_busy', state: 'on', attributes: {} },
    };
    window.mountCard({ entity: 'camera.entree_intercom', live_session_entity: 'binary_sensor.custom_busy' }, { language: 'en', states });
  });
  await click(page, 'start');
  assert.equal(await statusText(page), 'In use elsewhere (another live view is open)');
  await page.close();
});

test('live session guard: the sensor turning on because of our own call does not hang it up', async () => {
  const page = await openPage();
  await mountWithSensor(page, 'off');
  await click(page, 'start');
  await waitForCall(page);
  await page.evaluate(() => {
    const hass = window.makeHass({ language: 'en', states: { ...window.VIDEO_STATES, 'binary_sensor.entree_intercom_live_session': { entity_id: 'binary_sensor.entree_intercom_live_session', state: 'on', attributes: {} } } });
    window.card.hass = hass;
  });
  assert.equal(await page.evaluate(() => window.card._connected), true);
  await page.close();
});

test('app microphone: picking up from a preview also falls back to the app microphone', async () => {
  const page = await openInsecurePage();
  await page.evaluate(() =>
    window.mountCard(
      { entity: 'camera.entree_intercom', open_door_entity: 'button.entree_open_door', preview: 'visible' },
      { language: 'en', states: window.VIDEO_STATES, appMic: true }
    )
  );
  await waitForCall(page);
  assert.equal(await page.evaluate(() => window.card._preview), true, 'starts as a preview');
  assert.equal((await pttState(page)).disabled, true);
  await click(page, 'start');
  await page.waitForFunction(() => !window.card.shadowRoot.getElementById('ptt').disabled, null, { timeout: 10000 });
  assert.deepEqual(await pttState(page), { disabled: false, active: false, text: 'TAP TO TALK' });
  assert.equal(await page.evaluate(() => window.card._appMic), true);
  await tapPtt(page);
  await page.waitForFunction(() => window.card._appMicSession === 'app-mic-session');
  assert.deepEqual(page.errors, []);
  await page.close();
});
