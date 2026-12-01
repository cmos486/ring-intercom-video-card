/*
 * Test doubles for the e2e harness. Loaded before the card in harness.html.
 *
 * - makeHass(): a minimal `hass` object with the two websocket calls the card
 *   uses (camera/webrtc/offer as a subscription, camera/webrtc/candidate as a
 *   one-shot) and a callService recorder.
 * - The "Ring" side of the call is a real RTCPeerConnection in the same page.
 *   It answers whatever m-lines the card offers, like Ring does: an audio track
 *   (a 440 Hz tone) on the audio m-line and, only if offered, a moving canvas
 *   on the video m-line. So a working call really carries media both ways.
 * - <ha-form> and <ha-entity-picker> stand-ins, so the editor can be tested
 *   without the HA frontend. The fake ha-form just stores what it is given.
 */
(() => {
  const ring = {
    offers: [],
    candidatesFromCard: 0,
    peer: null,
    failNextOffer: null,
    // Test knobs: slow down HA opening the session, or Ring answering.
    subscribeDelayMs: 0,
    answerDelayMs: 0,
    unsubscribed: 0,
  };
  window.__ring = ring;
  window.__serviceCalls = [];

  function videoTrack() {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    let x = 0;
    setInterval(() => {
      ctx.fillStyle = '#123';
      ctx.fillRect(0, 0, 320, 240);
      ctx.fillStyle = '#fc0';
      ctx.fillRect(x, 100, 40, 40);
      x = (x + 8) % 320;
    }, 40);
    return canvas.captureStream(25).getVideoTracks()[0];
  }

  function audioTrack() {
    const ac = new AudioContext();
    const osc = ac.createOscillator();
    osc.frequency.value = 440;
    const dest = ac.createMediaStreamDestination();
    osc.connect(dest);
    osc.start();
    return dest.stream.getAudioTracks()[0];
  }

  async function answerOffer(sdp, send) {
    const pc = new RTCPeerConnection({ iceServers: [] });
    ring.peer = pc;
    // Chromium only decodes (and reports the level of) remote audio that is
    // actually played somewhere, so give the card's microphone a sink.
    pc.ontrack = (ev) => {
      if (ev.track.kind !== 'audio') return;
      const sink = new Audio();
      sink.muted = true;
      sink.srcObject = new MediaStream([ev.track]);
      sink.play().catch(() => {});
      const ac = new AudioContext();
      const analyser = ac.createAnalyser();
      analyser.fftSize = 2048;
      ac.createMediaStreamSource(sink.srcObject).connect(analyser);
      ring.analyser = analyser;
    };
    pc.onicecandidate = (ev) => {
      if (!ev.candidate || !ev.candidate.candidate) return;
      send({
        type: 'candidate',
        candidate: {
          candidate: ev.candidate.candidate,
          sdpMid: ev.candidate.sdpMid,
          sdpMLineIndex: ev.candidate.sdpMLineIndex,
        },
      });
    };
    await pc.setRemoteDescription({ type: 'offer', sdp });
    for (const tr of pc.getTransceivers()) {
      const kind = tr.receiver.track.kind;
      if (kind === 'audio') {
        await tr.sender.replaceTrack(audioTrack());
        tr.direction = 'sendrecv';
      } else if (kind === 'video') {
        await tr.sender.replaceTrack(videoTrack());
        tr.direction = 'sendonly';
      }
    }
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    send({ type: 'answer', answer: pc.localDescription.sdp });
  }

  // Loudest sample the fake Ring hears from the card over `ms` (0 = silence).
  ring.micPeak = async (ms = 800) => {
    if (!ring.analyser) return 0;
    const buf = new Float32Array(ring.analyser.fftSize);
    let peak = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      ring.analyser.getFloatTimeDomainData(buf);
      for (const v of buf) peak = Math.max(peak, Math.abs(v));
      await new Promise((r) => setTimeout(r, 20));
    }
    return peak;
  };

  // The HA Companion app's external bus, as the HA frontend exposes it on
  // hass.auth.external. Records what the card sends so tests can assert on it.
  window.__appBus = { sent: [], fired: [], startError: null, capabilities: { two_way_audio: true } };

  window.makeHass = ({ language = 'en', states = {}, appMic = false } = {}) => ({
    language,
    locale: { language },
    states,
    ...(appMic
      ? {
          auth: {
            external: {
              config: { webrtc: { hasCameraMicrophoneStream: true } },
              sendMessage: async (msg) => {
                window.__appBus.sent.push(msg);
                if (window.__appBus.startError) throw window.__appBus.startError;
                return { session_id: 'app-mic-session' };
              },
              fireMessage: (msg) => window.__appBus.fired.push(msg),
            },
          },
          callWS: async (msg) => {
            if (msg.type !== 'camera/capabilities') throw new Error(`unexpected ${msg.type}`);
            return { frontend_stream_types: ['web_rtc'], ...window.__appBus.capabilities };
          },
        }
      : {}),
    callService: async (domain, service, data) => {
      window.__serviceCalls.push({ domain, service, data });
    },
    connection: {
      subscribeMessage: async (callback, msg) => {
        if (msg.type !== 'camera/webrtc/offer') throw new Error(`unexpected ${msg.type}`);
        ring.offers.push(msg);
        if (ring.failNextOffer) {
          const message = ring.failNextOffer;
          ring.failNextOffer = null;
          setTimeout(() => callback({ type: 'error', code: 'webrtc_offer_failed', message }), 0);
          return () => {};
        }
        let closed = false;
        const send = (m) => { if (!closed) callback(m); };
        if (ring.subscribeDelayMs) await new Promise((r) => setTimeout(r, ring.subscribeDelayMs));
        setTimeout(() => {
          send({ type: 'session', session_id: 'fake-session-0123456789' });
          answerOffer(msg.offer, send).catch((err) => console.error('fake ring failed', err));
        }, ring.answerDelayMs);
        return () => {
          closed = true;
          ring.unsubscribed += 1;
          if (ring.peer) { ring.peer.close(); ring.peer = null; }
        };
      },
      sendMessagePromise: async (msg) => {
        if (msg.type === 'camera/webrtc/candidate') {
          ring.candidatesFromCard += 1;
          if (ring.peer) await ring.peer.addIceCandidate(msg.candidate).catch(() => {});
          return null;
        }
        throw new Error(`unexpected ${msg.type}`);
      },
    },
  });

  // Count microphone requests: a preview must never ask for the microphone.
  window.__gumCalls = 0;
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    const realGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) => { window.__gumCalls += 1; return realGum(c); };
  }

  const OLD = '2026-01-01T10:00:00.000+00:00';
  window.VIDEO_STATES = {
    'camera.entree_intercom': {
      entity_id: 'camera.entree_intercom',
      state: 'idle',
      attributes: { device_kind: 'intercom_handset_video', friendly_name: 'Entrée' },
    },
    'button.entree_open_door': { entity_id: 'button.entree_open_door', state: 'unknown', attributes: {} },
    // Doorbell as the Ring integration exposes it: an event entity whose
    // state is the timestamp of the last ring.
    'event.entree_ding': {
      entity_id: 'event.entree_ding',
      state: OLD,
      last_changed: OLD,
      attributes: { device_class: 'doorbell', event_type: 'ring', event_types: ['ring'] },
    },
    // Doorbell as Ring Intercom Plus exposes it: a binary sensor that stays
    // "on" for a while after each ring.
    'binary_sensor.entree_hall_ding': {
      entity_id: 'binary_sensor.entree_hall_ding',
      state: 'off',
      last_changed: OLD,
      attributes: { device_class: 'occupancy' },
    },
  };

  window.AUDIO_STATES = {
    'camera.hall_audio': {
      entity_id: 'camera.hall_audio',
      state: 'idle',
      attributes: { device_kind: 'intercom_handset_audio', audio_only: true },
    },
    'button.hall_open_door': { entity_id: 'button.hall_open_door', state: 'unknown', attributes: {} },
  };

  // Simulate HA pushing a new state: a fresh hass object, like the frontend.
  window.setStates = (patch) => {
    const now = new Date().toISOString();
    const states = { ...window.__hassOpts.states };
    for (const [id, st] of Object.entries(patch)) {
      states[id] = { entity_id: id, attributes: {}, last_changed: now, ...(states[id] || {}), ...st, ...(st.last_changed ? {} : { last_changed: now }) };
    }
    window.__hassOpts = { ...window.__hassOpts, states };
    window.card.hass = window.makeHass(window.__hassOpts);
  };

  // A ring on the event entity: its state becomes "now".
  window.ringEvent = (id = 'event.entree_ding') => {
    const now = new Date().toISOString();
    window.setStates({ [id]: { state: now, last_changed: now } });
  };

  window.mountCard = (config, hassOpts) => {
    const card = document.createElement('ring-intercom-video-card');
    card.setConfig(config);
    window.__hassOpts = hassOpts || {};
    card.hass = window.makeHass(hassOpts);
    document.body.appendChild(card);
    window.card = card;
    return card;
  };

  window.mountEditor = async (config, hassOpts) => {
    const Card = customElements.get('ring-intercom-video-card');
    const editor = await Card.getConfigElement();
    window.__configChanged = [];
    editor.addEventListener('config-changed', (e) => window.__configChanged.push(e.detail.config));
    editor.setConfig(config);
    editor.hass = window.makeHass(hassOpts);
    document.body.appendChild(editor);
    window.editor = editor;
    return editor;
  };

  // --- HA frontend stand-ins ---
  class FakeHaForm extends HTMLElement {}
  class FakeEntityPicker extends HTMLElement {}
  customElements.define('ha-form', FakeHaForm);
  customElements.define('ha-entity-picker', FakeEntityPicker);
  window.loadCardHelpers = async () => {
    throw new Error('loadCardHelpers should not be needed when ha-form exists');
  };
})();
