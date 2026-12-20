# 📞 Ring Intercom Video Card

[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/cmos486/ring-intercom-video-card)](https://github.com/cmos486/ring-intercom-video-card/releases)

A Home Assistant custom Lovelace card with **two-way audio and video** for the Ring Intercom Video device (2024/2025 model with built-in camera).

This is the **frontend card**. It needs the companion backend custom integration to work — see [Dependencies](#-dependencies) below.

---

## ✨ Features

- 📹 **Live video** stream from the intercom (native WebRTC, no transcoding)
- 🎤 **Two-way audio** with push-to-talk button
- 🔓 **Open door** button (the Ring integration's `button.*` opener, a `lock.*`, or any custom service)
- 📵 **Hang up** button (clean session teardown, releases mic and camera)
- 🛠 **Visual editor** built on Home Assistant's native form (`ha-form`) — no YAML needed
- 🌍 **Multi-language UI** with auto-detection: Spanish, English, Catalan, French, Russian
- 📐 **Optional `video_max_height`** to fit small screens like the Echo Show 5
- 🔔 **Doorbell indicator**: the card shows when someone rings (`ding_entity`)
- 👀 **Optional preview**: see who is there before picking up, then pick up without reconnecting (`preview`)
- 🔌 Pure browser-side WebRTC, no `go2rtc`, no extra add-ons, no transcoding server
- 🌐 Works on desktop and mobile browsers (with HTTPS)
- ☎️ **Audio-only intercom support** (experimental) — see below

---

## ☎️ Audio-only intercom (experimental)

Ring also sells an intercom handset **without a camera** (`device_kind: intercom_handset_audio`). The card supports it, with these differences from the video model:

- **Two-way audio only.** Push-to-talk, open door and hang up all work exactly as on the video model.
- **No video and no snapshots, by design.** There is no camera in the hardware, so the card renders an audio-only surface instead of a video player, and never requests a still image, poster or thumbnail. The backend short-circuits those requests too, so it never opens a pointless Ring session.
- **Nothing to configure.** The card reads the `audio_only` attribute from the camera entity and switches automatically. Config schema, visual editor and every other option are unchanged.

### Requirements

This needs the **`intercom-handset-audio` branch** of the [ring-intercom-video](https://github.com/cmos486/ring-intercom-video) backend — that's the version that creates the entity for the audio handset and exposes the `audio_only` attribute. On the current released backend the attribute is absent, which the card reads as "has video", so video intercoms keep working unchanged either way.

### ⚠️ Experimental

Audio-only support has **not yet been verified end-to-end against real audio-handset hardware**. Two-way audio over Ring's WebRTC live view is confirmed working on that device, and the card path is gated entirely behind the `audio_only` attribute so it cannot affect the video model — but treat this as untested and please report what you find. Video-model behaviour is unaffected whether or not you run the backend branch.

---

## 🧩 Dependencies

This card is **only the user interface**. For it to actually work, you also need:

### ⚙️ Backend integration (REQUIRED)

👉 **[ring-intercom-video](https://github.com/cmos486/ring-intercom-video)** custom integration.

This integration is what creates the `camera.*` entity for your Ring Intercom Video and handles the WebRTC signaling between Home Assistant and Ring's servers. **Without it the card has nothing to connect to**.

Install the backend integration first, verify it created a `camera.*` entity for your intercom, and only then install this card.

### 🌐 HTTPS access to Home Assistant

Browsers require a **secure context** to access the microphone (`getUserMedia`). If you access HA over plain HTTP (`http://192.168.x.x:8123`), the microphone is unavailable and the card falls back to **listen only**: you get video and the visitor's voice, the push-to-talk button stays disabled, and the card says `Listen only: microphone needs HTTPS`.

So the card works over plain HTTP — you just can't talk back. For two-way audio you need any of:

- 🏠 Nabu Casa Home Assistant Cloud (HTTPS automatic)
- 🔐 A reverse proxy with Let's Encrypt (nginx, Caddy, Traefik, Nginx Proxy Manager...)
- 🔒 Native HA HTTPS with a valid certificate
- 📱 The **Home Assistant Companion app** with its own microphone stream (below)

#### 📱 Talking over plain HTTP from the Companion app

Newer versions of the Companion app can stream the microphone to a camera themselves, so no secure context is needed. When the browser has no microphone and all of these hold, the push-to-talk button turns into a **tap to talk / tap to stop** toggle that uses the app's microphone:

- Home Assistant **2026.11** or newer (frontend `20261028.2`+), and a Companion app version that supports it (iOS **2026.10.3**+)
- The ring-intercom-video integration version that declares native two-way audio (it reports the `two_way_audio` camera capability)
- The **Two-way audio** feature enabled in *Settings → System → Labs*

The card checks the camera's `camera/capabilities` first, so if any of this is missing it behaves exactly as before. The app opens a second, microphone-only WebRTC session with the intercom next to the card's own call. It is a toggle, not hold-to-talk, because that session takes a moment to start. The app ends it by itself if it goes to the background, and the card then shows a message and re-arms the button.

### 📋 Other requirements

- 🏡 Home Assistant **2024.4** or newer
- 📦 A **Ring Intercom Handset Video** device (the 2024/2025 model with camera) paired in your Ring account, or a **Ring Intercom Handset Audio** device (no camera — see [Audio-only intercom](#️-audio-only-intercom-experimental))
- 🌍 A modern browser (Chrome, Firefox, Safari, Edge — all current versions)

---

## 📥 Installation

### 🟢 Via HACS (recommended)

Step by step:

#### 1️⃣ Make sure HACS is installed

If you don't have HACS, install it first following the [official HACS docs](https://hacs.xyz/docs/setup/download/). Then come back here.

#### 2️⃣ Install the backend integration

Before this card, you need [ring-intercom-video](https://github.com/cmos486/ring-intercom-video) installed:

1. In HACS → **Integrations** → click ⋮ (top right) → **Custom repositories**
2. Add:
   - Repository: `https://github.com/cmos486/ring-intercom-video`
   - Type: `Integration`
3. Install **Ring Intercom Video Camera**
4. **Restart Home Assistant**
5. Verify: a `camera.*` entity has appeared for your intercom (look in Settings → Devices & Services → Ring)

If this step doesn't produce a camera entity, fix that first — the card will not work without it.

#### 3️⃣ Install this card via HACS

1. In HACS → **Frontend** → click ⋮ (top right) → **Custom repositories**
2. Add:
   - Repository: `https://github.com/cmos486/ring-intercom-video-card`
   - Type: `Lovelace`
3. Find **Ring Intercom Video Card** in the list and click **Download**
4. HACS will register the JavaScript resource automatically
5. **Hard refresh** your browser: `Ctrl+Shift+R` (Windows/Linux) or `Cmd+Shift+R` (macOS)
6. ✅ Done

To confirm it loaded, open the browser console (F12) — you should see a blue banner like:

```
 RING-INTERCOM-VIDEO-CARD  v1.4.0
```

### 🔧 Manual installation (alternative)

If you prefer not to use HACS:

1. Download `ring-intercom-video-card.js` from the latest [release](https://github.com/cmos486/ring-intercom-video-card/releases)
2. Copy it to `/config/www/ring-intercom-video-card.js` on your HA instance
3. Go to **Settings → Dashboards → ⋮ → Resources** and add:
   - URL: `/local/ring-intercom-video-card.js`
   - Resource type: `JavaScript Module`
4. Hard refresh your browser

---

## ➕ Adding the card to a dashboard

1. Open the dashboard where you want the card
2. Click **✏️ Edit dashboard** (pencil icon, top right)
3. Click **➕ Add Card**
4. Search for **Ring Intercom Video Card** in the picker
5. The **visual editor** will open:
   - 📹 **Camera entity**: pick the `camera.*` created by the backend integration
   - 🔓 **Open door entity** (optional): pick the entity that opens the door and the "Open door" button appears. With the **official Ring integration** that is the `button.*` **Open door** entity; with **ring-mqtt** it is the `lock.*`. A `script.*`, `switch.*`, `input_button.*`, `scene.*` or `cover.*` works too — the card calls the right service for that domain.
   - 🌍 **Language** (optional): override the auto-detected language. Clear it to follow your HA language again
   - 📐 **Video max height** (optional): any CSS length, for small screens
   - ⚙️ **Advanced** (expandable section): call any service when "Open door" is pressed. When set, it takes precedence over the open door entity
6. Click **Save**

---

## ⚙️ Configuration

The visual editor covers the typical cases, but here's the full schema for reference:

| Option | Type | Required | Description |
|---|---|---|---|
| `entity` | string | ✅ Yes | Camera entity from the backend integration (`camera.*`) |
| `open_door_entity` | string | ❌ No | Entity that opens the door. The service is derived from its domain (see table below). |
| `lock_entity` | string | ❌ No | **Deprecated**, kept working: old name for `open_door_entity`. |
| `open_door_action` | object | ❌ No | Advanced: custom service call for "Open door". Overrides `open_door_entity` if set. |
| `open_door_action.service` | string | — | Service to call (e.g. `script.turn_on`, `automation.trigger`). Optional: if omitted, it is derived from `entity_id`. |
| `open_door_action.entity_id` | string | — | Entity passed as `entity_id` to the service |
| `open_door_action.data` | object | — | Additional service data |
| `language` | string | ❌ No | Force UI language: `es`, `en`, `ca`, `fr`, `ru`. If omitted, follows Home Assistant's language. |
| `video_max_height` | string | ❌ No | Caps the video height with any CSS length (`px`, `vh`, `%`...). When set, the video uses `object-fit: contain` so it never deforms. If omitted, the video keeps its default size (no limit) — existing configs are unaffected. |
| `ding_entity` | string | ❌ No | Entity that changes when someone rings: `event.*` (Ring integration) or `binary_sensor.*` (e.g. Ring Intercom Plus). Shows a ring indicator on the card. See [Doorbell and preview](#-doorbell-and-preview). |
| `ring_timeout` | number | ❌ No | Seconds the ring indicator stays on if nobody picks up. Default `30`. |
| `preview` | string | ❌ No | `'off'` (default), `ring` or `visible`. Muted video before picking up; see [Doorbell and preview](#-doorbell-and-preview). In YAML, quote `'off'` (unquoted `off` is read as `false`, which the card also accepts). |
| `preview_timeout` | number | ❌ No | Seconds after which a preview stops by itself. Default `60`. |
| `live_session_guard` | boolean | ❌ No | Defaults to `true`. Before picking up, the card checks `binary_sensor.<device>_live_session` (derived from the camera entity). If it is `on`, another client already holds the intercom's single live view, so the card shows "In use elsewhere" instead of opening a second session. Does nothing when the sensor does not exist. Set `false` to turn it off. |
| `live_session_entity` | string | ❌ No | Use this binary sensor instead of the derived `binary_sensor.<device>_live_session`. |

### 🔓 Which service each entity gets

`open_door_entity` (and an `open_door_action` with no `service`) is resolved by domain:

| Entity domain | Service called | Typical source |
|---|---|---|
| `button.*` | `button.press` | **Official Ring integration** — `button.<device>_open_door` |
| `lock.*` | `lock.unlock` | **ring-mqtt** |
| `switch.*` | `switch.turn_on` | A relay / dry contact |
| `input_button.*` | `input_button.press` | Helper driving your own automation |
| `input_boolean.*` | `input_boolean.turn_on` | Helper driving your own automation |
| `script.*` | `script.turn_on` | Your own open-door sequence |
| `scene.*` | `scene.turn_on` | Your own open-door sequence |
| `cover.*` | `cover.open_cover` | A gate |

Anything else needs the **Advanced** mode with an explicit `service`.

### 📝 Example — Simple, official Ring integration

The Ring integration has no `lock` entity for intercoms: its opener is a **button**.

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
open_door_entity: button.entrada_principal_open_door
```

### 📝 Example — Simple, ring-mqtt

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
open_door_entity: lock.entrada_principal_video_lock
```

### 📝 Example — Advanced (custom service)

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
open_door_action:
  service: script.turn_on
  entity_id: script.abrir_puerta
```

### 📝 Example — Forced language

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
open_door_entity: button.entrada_principal_open_door
language: ca
```

### 📝 Example — Limit video height (small screens / Echo Show 5)

On small displays such as an **Echo Show 5** (480 px tall), the default `4:3` video can push the control buttons off-screen. Set `video_max_height` to cap the video so the buttons stay visible. The value accepts any CSS length and the video is letterboxed (`object-fit: contain`) so it never deforms:

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
open_door_entity: button.entrada_principal_open_door
video_max_height: 230px   # or 50vh, etc.
```

Typical use inside a `browser_mod` popup triggered when the intercom rings:

```yaml
service: browser_mod.popup
data:
  title: Intercom
  size: fullscreen
  content:
    type: custom:ring-intercom-video-card
    entity: camera.entrada_principal_video_camera
    open_door_entity: button.entrada_principal_open_door
    video_max_height: 230px
```

> ℹ️ This option is fully optional and backward-compatible: if you don't set it, the card renders exactly as before.

### 📝 Example — Doorbell indicator and preview when it rings

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
open_door_entity: button.entrada_principal_open_door
ding_entity: event.entrada_principal_ding
preview: ring
```

### 📝 Example — No door button

If neither `open_door_entity` nor `open_door_action` is configured, the **Open door** button is automatically hidden. Useful if you only want video + audio.

```yaml
type: custom:ring-intercom-video-card
entity: camera.entrada_principal_video_camera
```

---

## 🌍 Internationalization

The card UI is available in:

| Code | Language |
|---|---|
| 🇪🇸 `es` | Español |
| 🇬🇧 `en` | English |
| 🇪🇸 `ca` | Català |
| 🇫🇷 `fr` | Français |
| 🇷🇺 `ru` | Русский |

**Auto-detection**: by default, the card reads `hass.locale.language` (or `hass.language`) and picks the matching translation. If your HA is set to Spanish, the card shows Spanish. If it's set to Italian (not supported yet), it falls back to English.

**Manual override**: set the `language` option in the card config to force a specific language regardless of HA.

Want another language? PRs welcome — add a new block to the `TRANSLATIONS` constant in `ring-intercom-video-card.js`.

---

## 🎬 How to use it

When someone rings the intercom or you just want to check the door:

1. 🛎️ Intercom rings (or you decide to peek)
2. 👆 Click **📞 Pick up / Descolgar / Despenjar**
3. 🎤 Browser asks for microphone permission → **Allow** (first time only)
4. ⏳ Wait a second or two — you'll see `PC state: connected` in the overlay
5. 📺 Live video appears, the green push-to-talk button activates
6. 🗣️ **Hold** the green button to speak through the intercom
7. 🔓 Click **🔓 Open door / Abrir puerta / Obrir porta** to unlock the door
8. 📵 Click **📵 Hang up / Colgar / Penjar** when you're done

### 💡 Tips

- The **microphone is muted by default** — you have to hold the button to send audio. Release it as soon as you stop talking to avoid echo.
- The **audio from the door is always heard** while connected — you don't need to press anything to hear them. The video starts muted for a fraction of a second (that's what keeps strict autoplay policies, like the Android app's WebView, from blocking it) and unmutes itself as soon as the audio track arrives. If a browser refuses even that, a **"Tap to enable audio"** button appears over the video.
- If you **forget to hang up**, the indoor intercom handset may stay "occupied" and not work normally. Always hang up when you finish.
- The card uses **native browser WebRTC** — latency is typically under 300ms.

---

## 🔔 Doorbell and preview

### Ring indicator (`ding_entity`)

Point `ding_entity` at the entity that changes when someone rings. When it does, the card shows a pulsing **🔔 Ringing** badge, outlines itself and makes **Pick up** pulse, for `ring_timeout` seconds or until you pick up or hang up. On phones that support it, it also vibrates.

| Entity | Where it comes from | Notes |
|---|---|---|
| `event.<device>_ding` | Official Ring integration | **Recommended.** Instant when Ring's realtime push works. Every ring is a new event, so two rings in a row both show. |
| `binary_sensor.<device>_ding` | [Ring Intercom Plus](https://github.com/SH1FT-W/ring-intercom-plus) and similar | Rings when it turns `on`. Usually slower (polling), and a second ring while it is still `on` is not seen. |

If the dashboard is opened right after a ring (for example from a phone notification), the card still shows the ring as long as it happened less than `ring_timeout` seconds ago. While a call is in progress, new rings are ignored.

A ding entity that comes back from `unavailable` (Home Assistant restart, Ring integration reload) is not a ring: it only restores its last value. Neither is a ding older than `ring_timeout`.

> ⚠️ **If `event.*_ding` never changes** although the Ring app gets instant notifications, the problem is upstream, not in this card: Home Assistant's Ring push listener can stop silently (see [home-assistant/core#191852](https://github.com/home-assistant/core/issues/191852) and [#173299](https://github.com/home-assistant/core/issues/173299)). Reloading the Ring integration brings it back until the next failure.

### Preview (`preview`)

A preview is the same Ring session as a call, minus the sound: **muted video, no microphone requested, nothing sent to the door**. Tapping **Pick up** then turns it into a call in place (the microphone track is attached with `replaceTrack()`, so there is no renegotiation, no second session and no black frame). **Hang up** ends the preview.

| Value | Behaviour |
|---|---|
| `'off'` | **Default.** No preview: **Pick up** starts the call directly, exactly as before. |
| `ring` | A preview starts by itself when `ding_entity` rings. You can also tap the picture to start one. |
| `visible` | A preview starts when the card scrolls into view (and when the app comes back to the foreground). Best for a wall panel next to the door. |

In every mode, a preview **stops by itself** after `preview_timeout` seconds, when the app goes to the background, or when the card leaves the screen. Calls are never stopped that way. Audio-only intercoms have nothing to preview, so they only get the ring indicator. The card never starts a preview by itself in the card editor.

> ⚠️ **Why `preview` is off by default:** Ring has **a single capture path per intercom**. While any session is open (a preview included), another device or the Ring app opening the same intercom may get a black picture. Turn previews on where they make sense, typically on one wall panel or on your phone with `preview: ring`.

---

## 🪟 Auto-popup on incoming call (Browser Mod integration)

A common use case: when someone rings the intercom, **automatically show the card as a popup** on your wall panel / tablet without the user having to navigate to a specific dashboard.

This is achieved with the [browser_mod](https://github.com/thomasloven/hass-browser_mod) custom integration.

### 🧩 Requirements

- 📱 **Browser Mod** installed via HACS
- 🌐 The target device (tablet, wall panel...) needs to be registered as a browser in Browser Mod with a known `browser_id` (e.g. `wallpanel`)
- 🛎️ A trigger entity from your intercom — typically `event.<your_intercom>_timbre_de_la_puerta` or similar `binary_sensor.*_ding` from the Ring integration

### ⚙️ Setup steps

#### 1. Install Browser Mod from HACS

HACS → **Integrations** → search **Browser Mod** → Download → Restart HA → Settings → Devices & services → **Add integration** → Browser Mod.

#### 2. Register your device as a browser

On the target device (e.g. wall panel tablet):

1. Open HA in the app or browser
2. Navigate to **menu → Browser Mod** (or directly to `/browser-mod`)
3. Enter a recognizable name in **Browser ID** (e.g. `wallpanel`)
4. Activate ☑️ **Register**, ☑️ **Camera**, ☑️ **Microphone**
5. Save

#### 3. Create the popup automation

Use this automation as a starting point. Replace entity IDs with your own:

```yaml
alias: popup_intercom_llamada_wallpanel
description: >
  Shows the intercom card as a popup on the wall panel when the doorbell rings.
  Auto-closes after 60s of inactivity.
mode: restart
trigger:
  - platform: state
    entity_id: event.entrada_principal_video_timbre_de_la_puerta
action:
  - service: browser_mod.popup
    data:
      browser_id:
        - wallpanel
      title: Llamada en el portero
      content:
        type: custom:ring-intercom-video-card
        entity: camera.entrada_principal_video_camera
        open_door_entity: button.entrada_principal_open_door
      dismissable: true
      autoclose: false
      timeout: 60000
      style: "--popup-min-width: 480px; --popup-max-width: 520px;"
```

#### 4. Wake up the screen (optional but recommended)

If your tablet's screen is off when the doorbell rings, you'll want to wake it up first. The HA Companion app supports a command for this:

```yaml
alias: activar_pantalla_wallpanel_por_timbre
description: Wake up wallpanel screen when doorbell rings
trigger:
  - platform: state
    entity_id: event.entrada_principal_video_timbre_de_la_puerta
action:
  - service: notify.mobile_app_wallpanel
    data:
      message: command_screen_on
```

> Note: `notify.mobile_app_wallpanel` is created automatically when you install the HA Companion app on the tablet and name it `wallpanel`.

### 🎨 Customizing the popup

#### Centering / sizing

The `style:` field accepts CSS variables specific to Browser Mod:

```yaml
style: |
  --popup-min-width: 480px;
  --popup-max-width: 520px;
  --popup-border-radius: 16px;
```

#### Show only at certain hours

If you don't want the popup to appear at night:

```yaml
condition:
  - condition: time
    after: "06:00:00"
    before: "23:00:00"
```

#### Send notification to phone when no one's home

Combine the popup with a `notify.*` to your phone:

```yaml
action:
  - choose:
      - conditions:
          - condition: state
            entity_id: person.you
            state: home
        sequence:
          - service: browser_mod.popup
            data:
              browser_id:
                - wallpanel
              # ... (popup config above)
      - conditions:
          - condition: state
            entity_id: person.you
            state: not_home
        sequence:
          - service: notify.mobile_app_your_phone
            data:
              title: "🛎️ Doorbell"
              message: "Someone is at the door"
```

---

## 🔍 How it works (technical)

For the curious:

```
Browser  <──signaling via HA──>  Ring Cloud  <──media P2P──>  Ring Intercom
   │                                                                │
   └──────── audio + video over WebRTC (peer-to-peer) ──────────────┘
```

- The card builds an `RTCPeerConnection` with two transceivers: `audio: sendrecv` and `video: recvonly`
- A **preview** offers the same two m-lines, but the audio sender has no track yet and the video element stays muted. Picking up calls `RTCRtpSender.replaceTrack()` with the microphone track, which does not need a new offer/answer
- On an **audio-only** intercom (`audio_only: true`) it offers the `audio: sendrecv` transceiver **only**, and omits the video one entirely. Ring mirrors every offered m-line back in its answer, so offering video to a device that has none would be answered with a video m-line that never carries media. There is **no SDP munging** in either mode
- It calls Home Assistant's standard `camera/webrtc/offer` WebSocket API
- The backend integration ([ring-intercom-video](https://github.com/cmos486/ring-intercom-video)) forwards the SDP offer to Ring's signaling servers
- ICE candidates are exchanged via `camera/webrtc/candidate`
- Once negotiated, **media flows peer-to-peer** (Ring may use TURN relays depending on NAT)
- No transcoding, no extra services, no `go2rtc`

This is the same WebRTC machinery the official HA Ring integration already uses for doorbell cameras — this card just adds the missing UI and the microphone track on top.

---

## 🧯 Troubleshooting

### ❓ Card says "Listen only" and push-to-talk stays disabled

The call is fine — the browser just won't hand over a microphone. The card tells you which case you're in:

| Message | Cause | Fix |
|---|---|---|
| `Listen only: microphone needs HTTPS` | HA served over plain HTTP, so it isn't a secure context | Switch to HTTPS (Nabu Casa, Let's Encrypt, etc.), or use the Companion app with [its own microphone](#-talking-over-plain-http-from-the-companion-app) |
| `Listen only: microphone permission denied` | You denied permission for this site | Click the lock/info icon in the address bar and reset site permissions |
| `Listen only: microphone unavailable` | No microphone on the device, or it's held by another app | Check your OS audio input settings |

### ❓ Card goes straight to "Disconnected" when I tap Pick up

In **v1.2.0 and earlier** this meant "something failed and the reason was thrown away" — the card set the real error on the overlay and then immediately overwrote it during teardown. Since **v1.2.1** the message survives, so whatever the overlay now says *is* the cause. Update the card first, then read the overlay.

For the full picture, open the browser console (F12) and look for lines prefixed with `[ring-intercom-video-card]`.

### 📱 Android Companion app: `PC state: connected` but only a grey play button

Fixed in **v1.2.2**. The Home Assistant Android app is a WebView, and its `mediaPlaybackRequiresUserGesture` setting is on by default: it refuses to start **audible** media unless a user gesture is still in flight. By the time the microphone, the SDP exchange and ICE have finished, the tap on **Pick up** has long expired, so playback never started and the WebView drew its own grey play button over the dead video element. Desktop and mobile browsers don't hit this because they also allow playback on sites the user has already interacted with.

Since v1.2.2 the video element **starts muted** — muted video autoplay is allowed even in the WebView — and the card unmutes it as soon as the audio track arrives. If the WebView refuses the unmute, you keep the picture and get a **"Tap to enable audio"** button; the tap is the gesture it was waiting for.

You can also enable **Settings → Companion app → Autoplay videos** in the Android app, which turns that WebView restriction off globally (it affects Frigate and other WebRTC cards too — see [home-assistant/android#6578](https://github.com/home-assistant/android/issues/6578)).

### ☎️ Audio-only card connects but nothing is audible

If a **"Tap to enable audio"** button appears on the card, the browser refused to start playback under its autoplay policy. **Tap it** — the tap is itself the user activation the browser was waiting for, so playback should start immediately and the button disappears. This should be rare, since playback normally inherits the activation from the **Pick up** button; it's most likely on iOS Safari and on wallpanel/kiosk setups.

If no such button appears and the connection reaches `PC state: connected`, the audio path negotiated fine and the problem is upstream — check the backend logs, and make sure the tab isn't muted at the OS or browser-tab level. Note this device class is **experimental** and not yet verified against real hardware.

### 🎥 Video shows but no audio reaches the door

- Check that the green button actually turns **red** while held
- Open DevTools (F12) → Console — you should see `[ring-intercom-video-card] Mic: ON` when pressing
- Make sure you're on HTTPS — some browsers silently mute mic on insecure contexts

### ❌ `PC state: failed` right after connecting

Usually a network/NAT issue:

- Check that your client can reach Ring's WebRTC endpoints
- Look at ICE candidate errors in DevTools console
- Try from a different network (e.g. mobile data) to isolate

### 📷 Camera entity not appearing in the editor dropdown

- Verify [ring-intercom-video](https://github.com/cmos486/ring-intercom-video) is installed and Ring discovered the device
- Restart Home Assistant after installing the backend
- Check Settings → Devices & Services → Ring — your intercom should be listed

### 🔄 The card says "Loaded v0.x.x" — old version

You're caching an old copy:

- Hard refresh: `Ctrl+Shift+R` (Win/Linux) or `Cmd+Shift+R` (macOS)
- Clear the Lovelace resource cache by toggling its URL with a `?v=X` query param
- In HACS, re-download the card if needed

### 🛎️ "Open door" doesn't actually unlock

- If using `open_door_entity`: make sure the service for its domain (`button.press`, `lock.unlock`…) works manually on that entity (Developer Tools → Actions)
- If using `open_door_action`: check the service exists and works standalone
- Look at HA logs around the time you pressed the button

### 🪟 Browser_mod popup doesn't appear

- Verify `sensor.<browser_id>_browser_id` state is the expected name (not `unavailable`)
- If you changed the HA URL (e.g. HTTP → HTTPS), Browser Mod loses the registration. Re-register on the device after changing URLs
- Make sure the target browser is active and visible (`sensor.<browser_id>_browser_visibility` should be `visible` for the popup to render). If the screen is off, send `command_screen_on` first

### 🌍 Card shows in English when my HA is in another language

- If the language code is unsupported, the card falls back to English. Supported: `es`, `en`, `ca`, `fr`. PRs welcome to add more
- You can force a language by setting `language: es` (or `en`, `ca`, `fr`) in the card config

---

## 🤝 Contributing

Pull requests and issues welcome! When reporting a bug please include:

- 🏡 Home Assistant version
- 🌐 Browser and version
- 🖥️ Console logs from the card (search for `[ring-intercom-video-card]`)
- 🎟️ A description of what you expected vs. what happened

To add a new language, edit `ring-intercom-video-card.js` and add a new key to the `TRANSLATIONS` constant. All keys must match the existing ones — see `en` for the canonical reference (the test suite checks this).

### 🧪 Running the tests

`tests/` holds an end-to-end suite that runs the real card in headless Chromium against a fake `hass` and a fake Ring peer. The fake peer is a real `RTCPeerConnection` that answers whatever the card offers, like Ring does (a tone on the audio m-line, a moving picture on the video m-line only if one was offered), so calls really negotiate WebRTC and carry media both ways. HA's `<ha-form>` is replaced by a stand-in that records the schema, so the editor is tested without the HA frontend.

```bash
cd tests
npm install
npx playwright install chromium
npm test
```

Covered: translation completeness, language detection and override, video and audio-only calls (offered m-lines, media playback, push-to-talk reaching the far end), open door, hang-up, HA signalling errors, stub config detection and the visual editor.

---

## 🙏 Credits

- 📦 Built on top of [python-ring-doorbell](https://github.com/python-ring-doorbell/python-ring-doorbell) and the [HA Ring integration](https://www.home-assistant.io/integrations/ring/)
- 🤝 Companion to [ring-intercom-video](https://github.com/cmos486/ring-intercom-video) by the same author
- 🪟 Auto-popup feature uses [browser_mod](https://github.com/thomasloven/hass-browser_mod) by [@thomasloven](https://github.com/thomasloven)

---

## 📜 License

[Apache License 2.0](LICENSE)

Copyright © 2026 Kilian Ubeda Cano
