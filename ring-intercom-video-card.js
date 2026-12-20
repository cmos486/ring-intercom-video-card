/**
 * Ring Intercom Video Card - v1.4.0
 *
 * Two-way audio + video Lovelace card for Ring Intercom Video.
 * Companion to the ring-intercom-video custom component.
 *
 * Also supports Ring's audio-only intercom (device_kind:
 * intercom_handset_audio), which has no camera at all. The backend flags it
 * with an `audio_only: true` entity attribute; the card then offers audio
 * alone and renders an audio-only surface. EXPERIMENTAL - see README.
 *
 * Schema:
 *   type: custom:ring-intercom-video-card
 *   entity: camera.xxx                    # required
 *   open_door_entity: button.xxx          # optional, simple "open door" mode
 *   open_door_action:                     # optional, advanced mode
 *     service: script.turn_on             # optional, inferred from entity_id
 *     entity_id: script.xxx
 *     data: {...}
 *   language: es|en|ca|fr|ru              # optional, overrides HA language auto-detection
 *   video_max_height: 230px               # optional, caps video height (px, vh, %...)
 *   ding_entity: event.xxx_ding           # optional, event.* or binary_sensor.* that rings
 *   ring_timeout: 30                      # optional, seconds the ring indicator stays on
 *   preview: off|ring|visible             # optional, muted look-in before picking up (default off)
 *   preview_timeout: 60                   # optional, seconds before a preview stops by itself
 *
 * Legacy schema (auto-migrated):
 *   lock_entity: lock.xxx
 *   open_door:
 *     service: ...
 *     entity_id: ...
 *
 * Repo: https://github.com/cmos486/ring-intercom-video-card
 * License: Apache-2.0
 */

const CARD_VERSION = '1.4.0';
const CARD_TAG = 'ring-intercom-video-card';
const EDITOR_TAG = 'ring-intercom-video-card-editor';
const LOG_PREFIX = '[ring-intercom-video-card]';

// ---------- i18n ----------

const TRANSLATIONS = {
  es: {
    idle: 'Inactivo',
    connecting: 'Conectando...',
    requesting_mic: 'Pidiendo microfono...',
    sending_offer: 'Enviando offer a HA...',
    session: 'Sesion HA:',
    answer_received: 'Answer recibido',
    pc_state: 'Estado PC:',
    ptt_button: 'PULSAR PARA HABLAR',
    pick_up: 'Descolgar',
    open_door: 'Abrir puerta',
    hang_up: 'Colgar',
    door_opened: 'Puerta abierta',
    hung_up: 'Colgado',
    disconnected: 'Desconectado',
    error_opening: 'Error abriendo:',
    door_not_configured: 'Abrir puerta no configurado',
    error_service: 'service mal formado',
    error_prefix: 'Error:',
    error_ha: 'Error de HA:',
    error_answer: 'Error en answer:',
    mic_insecure: 'Solo escucha: el microfono necesita HTTPS',
    mic_denied: 'Solo escucha: permiso de microfono denegado',
    mic_unavailable: 'Solo escucha: microfono no disponible',
    mic_app_connecting: 'Conectando el microfono de la app...',
    mic_app_talking: 'Hablando (microfono de la app)',
    mic_app_failed: 'No se pudo usar el microfono de la app',
    mic_app_ready_off: 'Microfono de la app apagado',
    ptt_tap: 'PULSA PARA HABLAR',
    ptt_tap_stop: 'PULSA PARA PARAR',
    audio_unblock: 'Pulsa para activar el audio',
    in_use_elsewhere: 'En uso en otro sitio (hay otra vista en directo abierta)',
    audio_only_title: 'Intercomunicador de audio',
    audio_only_hint: 'Este dispositivo no tiene camara',
    ringing: 'Estan llamando',
    preview: 'Vista previa (sin audio)',
    preview_ended: 'Vista previa terminada',
    tap_to_preview: 'Toca para ver',
    // Editor labels
    editor_camera_label: 'Entidad camara (requerido)',
    editor_camera_help: 'Entidad camara del componente Ring Intercom Video.',
    editor_door_label: 'Entidad para abrir la puerta (opcional)',
    editor_door_help: 'Con la integracion Ring oficial es el boton "Abrir puerta" (button.*); con ring-mqtt, la cerradura (lock.*). Tambien vale un script o un switch: la tarjeta llama al servicio que toque.',
    editor_advanced_toggle: 'Avanzado: accion personalizada para abrir puerta',
    editor_advanced_help: 'Configura cualquier llamada de servicio para el boton "Abrir puerta". Si dejas el servicio vacio, se deduce del dominio de la entidad.',
    editor_service_label: 'Servicio (opcional, ej. button.press, lock.unlock)',
    editor_action_entity_label: 'Entidad (opcional)',
    editor_action_entity_help: 'Entidad a la que se llama. Si el servicio esta vacio, se deduce de aqui.',
    editor_language_label: 'Idioma (opcional, sobrescribe el de HA)',
    editor_language_help: 'Idioma de los textos del card. Si se deja vacio, se usa el idioma de Home Assistant.',
    editor_max_height_label: 'Altura maxima del video (opcional)',
    editor_max_height_help: 'Cualquier longitud CSS (230px, 50vh...). Util en pantallas pequenas como el Echo Show 5.',
    editor_ding_label: 'Entidad del timbre (opcional)',
    editor_ding_help: 'La que cambia cuando llaman: event.*_ding de la integracion Ring, o binary_sensor.*_ding de Ring Intercom Plus. La tarjeta muestra que estan llamando.',
    editor_ring_timeout_label: 'Duracion del aviso de llamada (s)',
    editor_ring_timeout_help: 'Cuanto tiempo se muestra el aviso si nadie descuelga.',
    editor_preview_label: 'Vista previa antes de descolgar',
    editor_preview_help: 'Video sin audio ni microfono; descolgar activa el audio en la misma sesion. Ring solo tiene un flujo de video: mientras hay una vista previa, otro dispositivo puede ver negro.',
    editor_preview_off: 'Desactivada (descolgar abre la llamada)',
    editor_preview_ring: 'Cuando llaman',
    editor_preview_visible: 'Cuando la tarjeta esta en pantalla',
    editor_preview_timeout_label: 'Duracion maxima de la vista previa (s)',
    editor_preview_timeout_help: 'La vista previa se corta sola pasado este tiempo, para no ocupar el flujo de Ring.',
  },
  en: {
    idle: 'Idle',
    connecting: 'Connecting...',
    requesting_mic: 'Requesting microphone...',
    sending_offer: 'Sending offer to HA...',
    session: 'HA session:',
    answer_received: 'Answer received',
    pc_state: 'PC state:',
    ptt_button: 'PUSH TO TALK',
    pick_up: 'Pick up',
    open_door: 'Open door',
    hang_up: 'Hang up',
    door_opened: 'Door opened',
    hung_up: 'Hung up',
    disconnected: 'Disconnected',
    error_opening: 'Error opening:',
    door_not_configured: 'Open door not configured',
    error_service: 'malformed service',
    error_prefix: 'Error:',
    error_ha: 'HA error:',
    error_answer: 'Error in answer:',
    mic_insecure: 'Listen only: microphone needs HTTPS',
    mic_denied: 'Listen only: microphone permission denied',
    mic_unavailable: 'Listen only: microphone unavailable',
    mic_app_connecting: 'Connecting the app microphone...',
    mic_app_talking: 'Talking (app microphone)',
    mic_app_failed: 'Could not use the app microphone',
    mic_app_ready_off: 'App microphone off',
    ptt_tap: 'TAP TO TALK',
    ptt_tap_stop: 'TAP TO STOP',
    audio_unblock: 'Tap to enable audio',
    in_use_elsewhere: 'In use elsewhere (another live view is open)',
    audio_only_title: 'Audio intercom',
    audio_only_hint: 'This device has no camera',
    ringing: 'Ringing',
    preview: 'Preview (muted)',
    preview_ended: 'Preview ended',
    tap_to_preview: 'Tap to preview',
    editor_camera_label: 'Camera entity (required)',
    editor_camera_help: 'Camera entity from the Ring Intercom Video component.',
    editor_door_label: 'Open door entity (optional)',
    editor_door_help: 'With the official Ring integration this is the "Open door" button (button.*); with ring-mqtt it is the lock (lock.*). A script or a switch works too: the card calls the right service for it.',
    editor_advanced_toggle: 'Advanced: custom open-door action',
    editor_advanced_help: 'Configure any service call for the "Open door" button. Leave the service empty and it is inferred from the entity domain.',
    editor_service_label: 'Service (optional, e.g. button.press, lock.unlock)',
    editor_action_entity_label: 'Entity (optional)',
    editor_action_entity_help: 'Entity the service is called on. With an empty service, it is inferred from this.',
    editor_language_label: 'Language (optional, overrides HA language)',
    editor_language_help: 'Language for card texts. Leave empty to use Home Assistant language.',
    editor_max_height_label: 'Video max height (optional)',
    editor_max_height_help: 'Any CSS length (230px, 50vh...). Useful on small screens such as the Echo Show 5.',
    editor_ding_label: 'Doorbell entity (optional)',
    editor_ding_help: 'The entity that changes when someone rings: event.*_ding from the Ring integration, or binary_sensor.*_ding from Ring Intercom Plus. The card then shows that it is ringing.',
    editor_ring_timeout_label: 'Ring indicator duration (s)',
    editor_ring_timeout_help: 'How long the card keeps showing the ring if nobody picks up.',
    editor_preview_label: 'Preview before picking up',
    editor_preview_help: 'Video with no sound and no microphone; picking up turns on audio in the same session. Ring has a single video stream: while a preview runs, another device may get a black picture.',
    editor_preview_off: 'Off (Pick up starts the call)',
    editor_preview_ring: 'When it rings',
    editor_preview_visible: 'When the card is on screen',
    editor_preview_timeout_label: 'Maximum preview length (s)',
    editor_preview_timeout_help: 'The preview stops by itself after this, so it does not hold Ring\'s stream.',
  },
  ca: {
    idle: 'Inactiu',
    connecting: 'Connectant...',
    requesting_mic: 'Demanant microfon...',
    sending_offer: 'Enviant oferta a HA...',
    session: 'Sessio HA:',
    answer_received: 'Resposta rebuda',
    pc_state: 'Estat PC:',
    ptt_button: 'PREMER PER PARLAR',
    pick_up: 'Despenjar',
    open_door: 'Obrir porta',
    hang_up: 'Penjar',
    door_opened: 'Porta oberta',
    hung_up: 'Penjat',
    disconnected: 'Desconnectat',
    error_opening: 'Error obrint:',
    door_not_configured: 'Obrir porta no configurat',
    error_service: 'servei mal format',
    error_prefix: 'Error:',
    error_ha: "Error d'HA:",
    error_answer: 'Error a la resposta:',
    mic_insecure: 'Nomes escolta: el microfon necessita HTTPS',
    mic_denied: 'Nomes escolta: permis de microfon denegat',
    mic_unavailable: 'Nomes escolta: microfon no disponible',
    mic_app_connecting: 'Connectant el microfon de l\'app...',
    mic_app_talking: 'Parlant (microfon de l\'app)',
    mic_app_failed: 'No s\'ha pogut usar el microfon de l\'app',
    mic_app_ready_off: 'Microfon de l\'app apagat',
    ptt_tap: 'TOCA PER PARLAR',
    ptt_tap_stop: 'TOCA PER ATURAR',
    audio_unblock: "Prem per activar l'audio",
    in_use_elsewhere: 'En us en un altre lloc (hi ha una altra vista en directe oberta)',
    audio_only_title: "Intercomunicador d'audio",
    audio_only_hint: 'Aquest dispositiu no te camera',
    ringing: 'Estan trucant',
    preview: 'Vista previa (sense audio)',
    preview_ended: 'Vista previa acabada',
    tap_to_preview: 'Toca per veure',
    editor_camera_label: 'Entitat camera (requerit)',
    editor_camera_help: 'Entitat camera del component Ring Intercom Video.',
    editor_door_label: 'Entitat per obrir la porta (opcional)',
    editor_door_help: 'Amb la integracio Ring oficial es el boto "Obrir porta" (button.*); amb ring-mqtt, el pany (lock.*). Tambe val un script o un switch: la targeta crida el servei que toca.',
    editor_advanced_toggle: 'Avancat: accio personalitzada per obrir la porta',
    editor_advanced_help: 'Configura qualsevol crida de servei per al boto "Obrir porta". Si deixes el servei buit, es dedueix del domini de l\'entitat.',
    editor_service_label: 'Servei (opcional, p.ex. button.press, lock.unlock)',
    editor_action_entity_label: 'Entitat (opcional)',
    editor_action_entity_help: 'Entitat a la qual es crida. Si el servei esta buit, es dedueix d\'aqui.',
    editor_language_label: 'Idioma (opcional, sobreescriu el d\'HA)',
    editor_language_help: "Idioma dels textos del card. Si es deixa buit, s'usa l'idioma de Home Assistant.",
    editor_max_height_label: 'Alcada maxima del video (opcional)',
    editor_max_height_help: 'Qualsevol longitud CSS (230px, 50vh...). Util en pantalles petites com l\'Echo Show 5.',
    editor_ding_label: 'Entitat del timbre (opcional)',
    editor_ding_help: 'La que canvia quan truquen: event.*_ding de la integracio Ring, o binary_sensor.*_ding de Ring Intercom Plus. La targeta mostra que estan trucant.',
    editor_ring_timeout_label: 'Durada de l\'avis de trucada (s)',
    editor_ring_timeout_help: 'Quant de temps es mostra l\'avis si ningu despenja.',
    editor_preview_label: 'Vista previa abans de despenjar',
    editor_preview_help: 'Video sense audio ni microfon; despenjar activa l\'audio a la mateixa sessio. Ring nomes te un flux de video: mentre hi ha una vista previa, un altre dispositiu pot veure negre.',
    editor_preview_off: 'Desactivada (despenjar obre la trucada)',
    editor_preview_ring: 'Quan truquen',
    editor_preview_visible: 'Quan la targeta es a la pantalla',
    editor_preview_timeout_label: 'Durada maxima de la vista previa (s)',
    editor_preview_timeout_help: 'La vista previa s\'atura sola passat aquest temps, per no ocupar el flux de Ring.',
  },
  fr: {
    idle: 'Inactif',
    connecting: 'Connexion…',
    requesting_mic: 'Demande d\'accès au micro…',
    sending_offer: 'Envoi de l\'offre à HA…',
    session: 'Session HA :',
    answer_received: 'Réponse reçue',
    pc_state: 'État PC :',
    ptt_button: 'MAINTENIR POUR PARLER',
    pick_up: 'Décrocher',
    open_door: 'Ouvrir la porte',
    hang_up: 'Raccrocher',
    door_opened: 'Porte ouverte',
    hung_up: 'Raccroché',
    disconnected: 'Déconnecté',
    error_opening: 'Erreur à l\'ouverture :',
    door_not_configured: 'Ouverture de porte non configurée',
    error_service: 'service mal formé',
    error_prefix: 'Erreur :',
    error_ha: 'Erreur HA :',
    error_answer: 'Erreur dans la réponse :',
    mic_insecure: 'Écoute seule : le micro nécessite HTTPS',
    mic_denied: 'Écoute seule : accès au micro refusé',
    mic_unavailable: 'Écoute seule : micro indisponible',
    mic_app_connecting: 'Connexion du micro de l\'app...',
    mic_app_talking: 'Vous parlez (micro de l\'app)',
    mic_app_failed: 'Impossible d\'utiliser le micro de l\'app',
    mic_app_ready_off: 'Micro de l\'app coupé',
    ptt_tap: 'APPUYER POUR PARLER',
    ptt_tap_stop: 'APPUYER POUR ARRÊTER',
    audio_unblock: 'Toucher pour activer le son',
    in_use_elsewhere: 'Deja utilise ailleurs (une autre vue en direct est ouverte)',
    audio_only_title: 'Interphone audio',
    audio_only_hint: 'Cet appareil n\'a pas de caméra',
    ringing: 'Ça sonne',
    preview: 'Aperçu (sans son)',
    preview_ended: 'Aperçu terminé',
    tap_to_preview: 'Toucher pour voir',
    editor_camera_label: 'Entité caméra (requis)',
    editor_camera_help: 'Entité caméra du composant Ring Intercom Video.',
    editor_door_label: 'Entité d\'ouverture de porte (optionnel)',
    editor_door_help: 'Avec l\'intégration Ring officielle, c\'est le bouton « Ouvrir la porte » (button.*) ; avec ring-mqtt, la serrure (lock.*). Un script ou un interrupteur marche aussi : la carte appelle le bon service.',
    editor_advanced_toggle: 'Avancé : action personnalisée pour ouvrir la porte',
    editor_advanced_help: 'N\'importe quel appel de service pour le bouton « Ouvrir la porte ». Si le service est vide, il est déduit du domaine de l\'entité.',
    editor_service_label: 'Service (optionnel, ex. button.press, lock.unlock)',
    editor_action_entity_label: 'Entité (optionnel)',
    editor_action_entity_help: 'Entité sur laquelle le service est appelé. Si le service est vide, il est déduit d\'ici.',
    editor_language_label: 'Langue (optionnel, remplace celle de HA)',
    editor_language_help: 'Langue des textes de la carte. Vide = langue de Home Assistant.',
    editor_max_height_label: 'Hauteur max de la vidéo (optionnel)',
    editor_max_height_help: 'N\'importe quelle longueur CSS (230px, 50vh…). Utile sur les petits écrans comme l\'Echo Show 5.',
    editor_ding_label: 'Entité de sonnerie (optionnel)',
    editor_ding_help: 'Celle qui change quand on sonne : event.*_ding de l\'intégration Ring, ou binary_sensor.*_ding de Ring Intercom Plus. La carte affiche alors que ça sonne.',
    editor_ring_timeout_label: 'Durée de l\'alerte de sonnerie (s)',
    editor_ring_timeout_help: 'Combien de temps la carte affiche la sonnerie si personne ne décroche.',
    editor_preview_label: 'Aperçu avant de décrocher',
    editor_preview_help: 'Vidéo sans son ni micro ; décrocher active le son dans la même session. Ring n\'a qu\'un seul flux vidéo : pendant un aperçu, un autre appareil peut avoir une image noire.',
    editor_preview_off: 'Désactivé (Décrocher lance l\'appel)',
    editor_preview_ring: 'Quand ça sonne',
    editor_preview_visible: 'Quand la carte est à l\'écran',
    editor_preview_timeout_label: 'Durée maximale de l\'aperçu (s)',
    editor_preview_timeout_help: 'L\'aperçu s\'arrête tout seul après ce délai, pour ne pas monopoliser le flux Ring.',
  },
  ru: {
    idle: 'Ожидание',
    connecting: 'Подключение…',
    requesting_mic: 'Запрос доступа к микрофону…',
    sending_offer: 'Отправка предложения в HA…',
    session: 'Сеанс HA:',
    answer_received: 'Ответ получен',
    pc_state: 'Соединение:',
    ptt_button: 'НАЖМИТЕ И ГОВОРИТЕ',
    pick_up: 'Ответить',
    open_door: 'Открыть дверь',
    hang_up: 'Положить трубку',
    door_opened: 'Дверь открыта',
    hung_up: 'Трубка положена',
    disconnected: 'Связь прервалась',
    error_opening: 'Не удалось открыть:',
    door_not_configured: 'Открытие двери не настроено',
    error_service: 'неверно задано действие',
    error_prefix: 'Ошибка:',
    error_ha: 'Ошибка HA:',
    error_answer: 'Ошибка в ответе:',
    mic_insecure: 'Только прослушивание: микрофону нужен HTTPS',
    mic_denied: 'Только прослушивание: нет доступа к микрофону',
    mic_unavailable: 'Только прослушивание: микрофон недоступен',
    audio_unblock: 'Нажмите, чтобы включить звук',
    mic_app_connecting: 'Подключение микрофона приложения...',
    mic_app_talking: 'Говорите (микрофон приложения)',
    mic_app_failed: 'Не удалось использовать микрофон приложения',
    mic_app_ready_off: 'Микрофон приложения выключен',
    ptt_tap: 'НАЖМИТЕ, ЧТОБЫ ГОВОРИТЬ',
    ptt_tap_stop: 'НАЖМИТЕ, ЧТОБЫ ОСТАНОВИТЬ',
    in_use_elsewhere: 'Занято на другом устройстве (открыт другой просмотр)',
    audio_only_title: 'Аудиодомофон',
    audio_only_hint: 'У этого устройства нет камеры',
    ringing: 'Звонят в дверь',
    preview: 'Предпросмотр (без звука)',
    preview_ended: 'Предпросмотр завершён',
    tap_to_preview: 'Нажмите, чтобы посмотреть',
    editor_camera_label: 'Камера (обязательно)',
    editor_camera_help: 'Сущность камеры из компонента Ring Intercom Video.',
    editor_door_label: 'Кнопка открытия двери (необязательно)',
    editor_door_help: 'В официальной интеграции Ring это кнопка «Open door» (button.*), в ring-mqtt — замок (lock.*). Подойдёт и скрипт или выключатель: карточка сама вызовет нужное действие.',
    editor_advanced_toggle: 'Дополнительно: своё действие для открытия двери',
    editor_advanced_help: 'Любое действие для кнопки «Открыть дверь». Если действие не указать, оно определяется по домену сущности.',
    editor_service_label: 'Действие (необязательно, например button.press, lock.unlock)',
    editor_action_entity_label: 'Сущность (необязательно)',
    editor_action_entity_help: 'Сущность, для которой вызывается действие. Если действие не указано, оно определяется по ней.',
    editor_language_label: 'Язык (необязательно, вместо языка HA)',
    editor_language_help: 'Язык текстов карточки. Оставьте пустым, чтобы использовать язык Home Assistant.',
    editor_max_height_label: 'Максимальная высота видео (необязательно)',
    editor_max_height_help: 'Любая длина CSS (230px, 50vh…). Пригодится на маленьких экранах, например Echo Show 5.',
    editor_ding_label: 'Сущность звонка (необязательно)',
    editor_ding_help: 'Та, что меняется при звонке: event.*_ding из интеграции Ring или binary_sensor.*_ding из Ring Intercom Plus. Карточка покажет, что звонят.',
    editor_ring_timeout_label: 'Длительность сигнала о звонке (с)',
    editor_ring_timeout_help: 'Сколько времени карточка показывает звонок, если никто не ответил.',
    editor_preview_label: 'Предпросмотр до ответа',
    editor_preview_help: 'Видео без звука и без микрофона; «Ответить» включает звук в том же сеансе. У Ring только один видеопоток: пока идёт предпросмотр, на другом устройстве изображение может быть чёрным.',
    editor_preview_off: 'Выключен («Ответить» начинает разговор)',
    editor_preview_ring: 'Когда звонят',
    editor_preview_visible: 'Когда карточка на экране',
    editor_preview_timeout_label: 'Максимальная длительность предпросмотра (с)',
    editor_preview_timeout_help: 'Предпросмотр сам останавливается через это время, чтобы не занимать поток Ring.',
  },
};

const LANGUAGE_NAMES = {
  '': 'Auto (Home Assistant)',
  es: 'Espanol',
  en: 'English',
  ca: 'Catala',
  fr: 'Français',
  ru: 'Русский',
};

function detectLanguage(hass, configLang) {
  // 1. Explicit config language wins
  if (configLang && TRANSLATIONS[configLang]) return configLang;
  // 2. HA locale language
  const haLang = (hass && (hass.locale?.language || hass.language)) || '';
  const short = haLang.split('-')[0].toLowerCase();
  if (TRANSLATIONS[short]) return short;
  // 3. Fallback
  return 'en';
}

function t(lang, key) {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}

// ---------- Helpers ----------

// Options added with the doorbell/preview work. `preview` defaults to off so
// that updating the card never opens a Ring session on its own: Ring has a
// single capture path per intercom, and a session nobody asked for can turn
// another device's (or the Ring app's) picture black.
const DEFAULTS = {
  preview: 'off',
  preview_timeout: 60,
  ring_timeout: 30,
};
const PREVIEW_MODES = ['off', 'ring', 'visible'];
const DING_DOMAINS = ['event', 'binary_sensor'];

function optionOf(config, key) {
  const v = config ? config[key] : undefined;
  return v === undefined || v === null || v === '' ? DEFAULTS[key] : v;
}

function secondsOption(config, key, min) {
  const n = Number(optionOf(config, key));
  return Number.isFinite(n) && n >= min ? n : DEFAULTS[key];
}

function vibrate(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) { /* not supported */ }
}

// Which service opens the door, per entity domain. Home Assistant's own Ring
// integration has no lock platform at all: the intercom's opener is
// `button.<name>_open_door`, pressed with button.press. ring-mqtt publishes a
// lock.* instead, and plenty of people put a script or a relay switch in
// between. All of them are one call away, so the card picks the call itself
// rather than making the user know it.
const DOOR_SERVICE_BY_DOMAIN = {
  button: 'button.press',
  input_button: 'input_button.press',
  lock: 'lock.unlock',
  switch: 'switch.turn_on',
  input_boolean: 'input_boolean.turn_on',
  script: 'script.turn_on',
  scene: 'scene.turn_on',
  cover: 'cover.open_cover',
};

const DOOR_ENTITY_DOMAINS = Object.keys(DOOR_SERVICE_BY_DOMAIN);

function openDoorServiceFor(entityId) {
  if (typeof entityId !== 'string') return null;
  return DOOR_SERVICE_BY_DOMAIN[entityId.split('.')[0]] || null;
}

function migrateConfig(config) {
  if (!config) return config;
  let out = config;
  if (out.open_door && !out.open_door_action) {
    const { open_door, ...rest } = out;
    out = { ...rest, open_door_action: open_door };
  }
  // v1.2.2 and earlier only ever stored a lock.* here; the key outlived the
  // assumption that the opener is a lock.
  if (out.lock_entity && !out.open_door_entity) {
    const { lock_entity, ...rest } = out;
    out = { ...rest, open_door_entity: lock_entity };
  }
  return out;
}

// The backend marks Ring's handset-only intercom (device_kind:
// intercom_handset_audio) with audio_only: true. Older backends don't publish
// the attribute at all, so a missing value must mean "has video".
function isAudioOnlyEntity(hass, entityId) {
  return hass?.states?.[entityId]?.attributes?.audio_only === true;
}

function resolveOpenDoorAction(config) {
  const action = config.open_door_action;
  if (action && (action.service || action.entity_id)) {
    // An entity alone is enough: leaving the service field empty used to
    // silently hide the button, which read as "the card ignored my entity".
    const service = action.service || openDoorServiceFor(action.entity_id);
    if (service) return { ...action, service };
  }
  const entity = config.open_door_entity || config.lock_entity;
  if (entity) {
    const service = openDoorServiceFor(entity);
    if (service) return { service, entity_id: entity };
  }
  return null;
}

// The editor is a native <ha-form>, which HA only defines once some built-in
// card editor has been loaded. Loading the entities card editor pulls it in
// (together with the entity picker it renders).
async function loadHaComponents() {
  if (customElements.get('ha-form') && customElements.get('ha-entity-picker')) {
    return;
  }
  if (!customElements.get('hui-entities-card')) {
    const helpers = await window.loadCardHelpers();
    const entitiesCard = await helpers.createCardElement({
      type: 'entities',
      entities: [],
    });
    entitiesCard.constructor.getConfigElement?.();
  } else {
    const entitiesCard = customElements.get('hui-entities-card');
    entitiesCard?.getConfigElement?.();
  }
}

// ---------- Main Card ----------

class RingIntercomVideoCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._pc = null;
    this._localStream = null;
    this._sessionId = null;
    this._connected = false;
    this._connecting = false;
    this._pendingCandidates = [];
    this._lang = 'en';
    this._audioOnly = false;
    this._micError = null;
    // Doorbell / preview state. A preview is an ordinary session that has
    // not been picked up yet: muted video, no microphone.
    this._preview = false;
    this._ringing = false;
    this._dingKey = undefined;
    this._dingPrevState = undefined;
    this._gen = 0;
    this._timers = {};
    this._inView = false;
    this._io = null;
    this._onVisibility = () => this._handleVisibility();
  }

  static async getConfigElement() {
    await loadHaComponents();
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig(hass) {
    let cameraEntity = '';
    if (hass && hass.states) {
      const cam = Object.keys(hass.states).find(
        (id) =>
          id.startsWith('camera.') &&
          (id.includes('intercom') ||
            id.includes('entrada') ||
            (hass.states[id].attributes &&
              ['intercom_handset_video', 'intercom_handset_audio'].includes(
                hass.states[id].attributes.device_kind
              )))
      );
      if (cam) cameraEntity = cam;
    }

    // The Ring integration names its opener button.<device>_open_door. When
    // there is exactly one, it is the door this card is about, so offer it
    // rather than making the first configuration a scavenger hunt.
    let doorEntity = '';
    if (hass && hass.states) {
      const doors = Object.keys(hass.states).filter(
        (id) => id.startsWith('button.') && id.endsWith('_open_door')
      );
      if (doors.length === 1) doorEntity = doors[0];
    }

    // Same idea for the doorbell: the Ring integration exposes one
    // event.<device>_ding (device_class doorbell) per doorbell or intercom.
    let dingEntity = '';
    if (hass && hass.states) {
      const dings = Object.keys(hass.states).filter(
        (id) => id.startsWith('event.') && hass.states[id].attributes?.device_class === 'doorbell'
      );
      if (dings.length === 1) dingEntity = dings[0];
    }

    const stub = { entity: cameraEntity || 'camera.your_ring_intercom' };
    if (doorEntity) stub.open_door_entity = doorEntity;
    if (dingEntity) stub.ding_entity = dingEntity;
    return stub;
  }

  setConfig(config) {
    if (!config.entity) {
      throw new Error('You need to define an entity (camera.xxx)');
    }
    // Copy: migrateConfig() returns the caller's object when nothing needed
    // migrating, and HA may hand over a frozen config.
    const migrated = { ...migrateConfig(config) };
    // YAML 1.1 reads an unquoted `preview: off` as boolean false, and an empty
    // `preview:` as null. Both mean "no preview" / "use the default".
    if (migrated.preview === false) migrated.preview = 'off';
    if (migrated.preview === null || migrated.preview === '') delete migrated.preview;
    if (migrated.preview !== undefined && !PREVIEW_MODES.includes(migrated.preview)) {
      throw new Error(`preview must be one of: ${PREVIEW_MODES.join(', ')}`);
    }
    if (migrated.ding_entity && !DING_DOMAINS.includes(String(migrated.ding_entity).split('.')[0])) {
      throw new Error('ding_entity must be an event.* or binary_sensor.* entity');
    }
    this._config = migrated;
    this._refreshLang();
    this._refreshAudioOnly();
    this._render();
  }

  set hass(hass) {
    const langBefore = this._lang;
    const audioOnlyBefore = this._audioOnly;
    this._hass = hass;
    this._refreshLang();
    this._refreshAudioOnly();
    const rendered = !!this.shadowRoot.querySelector('.container');
    const langChanged = langBefore !== this._lang;
    // KNOWN ISSUE (pre-existing, deliberately not fixed here): _render() rebuilds
    // the shadow DOM and drops any live srcObject, so a language change mid-call
    // kills the stream. The audio_only flip is gated on !busy so it does not
    // become a second trigger for that.
    const busy = this._connecting || this._connected;
    const audioOnlyChanged = audioOnlyBefore !== this._audioOnly && !busy;
    // Re-render if language changed and we already rendered once
    if (rendered && (langChanged || audioOnlyChanged)) {
      this._render();
    }
    this._checkRing();
  }

  _refreshAudioOnly() {
    if (!this._config) return;
    this._audioOnly = isAudioOnlyEntity(this._hass, this._config.entity);
  }

  _refreshLang() {
    if (!this._config) return;
    this._lang = detectLanguage(this._hass, this._config.language);
  }

  getCardSize() {
    return 4;
  }

  _render() {
    const T = (key) => t(this._lang, key);

    // The audio-only device has no camera, so no video element, no poster and
    // no black rectangle -- just a handset placeholder and the hidden <audio>
    // that plays the inbound Opus. `id="status"` exists in both surfaces
    // because _status() writes to it unconditionally.
    const surface = this._audioOnly
      ? `
          <div class="audio-wrap">
            <div class="handset" aria-hidden="true">☎️</div>
            <div class="audio-title">${T('audio_only_title')}</div>
            <div class="audio-hint">${T('audio_only_hint')}</div>
            <div class="ring-badge" id="ringbadge" hidden>🔔 ${T('ringing')}</div>
            <button class="unblock" id="unblock" hidden>🔊 ${T('audio_unblock')}</button>
            <div class="overlay" id="status">${T('idle')}</div>
            <audio id="remote-audio" autoplay></audio>
          </div>`
      : `
          <div class="video-wrap" id="videowrap">
            <video id="video" autoplay playsinline muted></video>
            <div class="overlay" id="status">${T('idle')}</div>
            <div class="ring-badge" id="ringbadge" hidden>🔔 ${T('ringing')}</div>
            <div class="tap-hint" id="taphint" hidden>▶ ${T('tap_to_preview')}</div>
            <button class="unblock over-video" id="unblock" hidden>🔊 ${T('audio_unblock')}</button>
          </div>`;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 0; overflow: hidden; }
        .container { display: flex; flex-direction: column; background: #000; }
        .video-wrap { position: relative; width: 100%; aspect-ratio: 4 / 3; max-height: var(--ring-video-max-height, none); background: #000; }
        video { width: 100%; height: 100%; object-fit: var(--ring-video-object-fit, contain); max-height: var(--ring-video-max-height, none); background: #000; }
        .overlay {
          position: absolute; top: 8px; left: 8px;
          padding: 4px 8px; background: rgba(0, 0, 0, 0.6);
          color: #fff; font-size: 12px; border-radius: 4px; font-family: monospace;
        }
        .ring-badge {
          position: absolute; top: 8px; right: 8px;
          padding: 4px 10px; border-radius: 12px; background: #d32f2f;
          color: #fff; font-size: 13px; font-weight: 700;
          animation: ring-pulse 1s ease-in-out infinite;
        }
        .tap-hint {
          position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
          padding: 8px 14px; border-radius: 18px; background: rgba(0, 0, 0, 0.55);
          color: #fff; font-size: 14px; pointer-events: none;
        }
        .ring-badge[hidden], .tap-hint[hidden] { display: none; }
        .video-wrap.tappable { cursor: pointer; }
        ha-card.ringing { box-shadow: 0 0 0 3px #d32f2f; }
        ha-card.ringing .start-btn:not(:disabled) { animation: ring-pulse 1s ease-in-out infinite; }
        @keyframes ring-pulse { 50% { opacity: 0.55; } }
        @media (prefers-reduced-motion: reduce) {
          .ring-badge, ha-card.ringing .start-btn:not(:disabled) { animation: none; }
        }
        .audio-wrap {
          position: relative; width: 100%; box-sizing: border-box;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 6px; padding: 36px 16px 28px; background: #000;
        }
        .handset { font-size: 52px; line-height: 1; }
        .audio-title { color: #fff; font-size: 16px; font-weight: 600; text-align: center; }
        .audio-hint { color: #9e9e9e; font-size: 13px; text-align: center; }
        .unblock {
          margin-top: 10px; padding: 10px 18px; font-size: 14px; font-weight: 600;
          border: none; border-radius: 8px; background: #f57c00; color: #fff;
          cursor: pointer; user-select: none;
        }
        /* Same tap target centred over the video surface. */
        .unblock.over-video {
          position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
          margin-top: 0;
        }
        /* An author display rule outranks the UA [hidden] rule, so hidden
           needs an explicit guard here. */
        .unblock[hidden] { display: none; }
        audio { display: none; }
        .controls { display: flex; flex-direction: column; padding: 16px; gap: 12px; background: #1a1a1a; }
        .row { display: flex; gap: 12px; }
        .ptt {
          flex: 1; padding: 24px; font-size: 18px; font-weight: bold;
          border: none; border-radius: 12px; background: #444; color: #fff;
          cursor: pointer; user-select: none; touch-action: none; transition: background 0.1s;
        }
        .ptt:disabled { opacity: 0.4; cursor: not-allowed; }
        .ptt.active { background: #d32f2f; box-shadow: 0 0 20px rgba(211, 47, 47, 0.8); }
        .ptt.ready { background: #2e7d32; }
        .action-btn {
          flex: 1; padding: 16px; font-size: 15px; font-weight: 600;
          border: none; border-radius: 10px; color: #fff; cursor: pointer;
          user-select: none; transition: opacity 0.15s, transform 0.05s;
        }
        .action-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .action-btn:active:not(:disabled) { transform: scale(0.97); }
        .start-btn { background: #1976d2; }
        .door-btn { background: #f57c00; }
        .hangup-btn { background: #c62828; }
      </style>
      <ha-card>
        <div class="container">${surface}
          <div class="controls">
            <button class="ptt" id="ptt" disabled>${T('ptt_button')}</button>
            <div class="row">
              <button class="action-btn start-btn" id="start">📞 ${T('pick_up')}</button>
              <button class="action-btn door-btn" id="door" disabled>🔓 ${T('open_door')}</button>
              <button class="action-btn hangup-btn" id="hangup" disabled>📵 ${T('hang_up')}</button>
            </div>
          </div>
        </div>
      </ha-card>
    `;

    // Optional video height limit (e.g. for small screens like Echo Show 5).
    // Only inject the CSS variables when the option is defined, so existing
    // installs without `video_max_height` render exactly as before.
    const maxHeight = this._config && this._config.video_max_height;
    if (maxHeight) {
      this.style.setProperty('--ring-video-max-height', maxHeight);
      this.style.setProperty('--ring-video-object-fit', 'contain');
    } else {
      this.style.removeProperty('--ring-video-max-height');
      this.style.removeProperty('--ring-video-object-fit');
    }

    const startBtn = this.shadowRoot.getElementById('start');
    const pttBtn = this.shadowRoot.getElementById('ptt');
    const doorBtn = this.shadowRoot.getElementById('door');
    const hangupBtn = this.shadowRoot.getElementById('hangup');

    startBtn.addEventListener('click', () => this._pickUp());
    const videoWrap = this.shadowRoot.getElementById('videowrap');
    if (videoWrap) {
      // Tapping the idle picture opens a preview, when previews are enabled.
      videoWrap.addEventListener('click', () => {
        if (this._canPreview() && !this._pc && !this._connecting) this._connect({ preview: true });
      });
    }
    hangupBtn.addEventListener('click', () => { this._stopRinging(); this._teardown(); });
    doorBtn.addEventListener('click', () => this._openDoor());

    // With the app's microphone the button is a toggle, not push-to-talk: the
    // app needs a few seconds to open its own session, so holding is not viable.
    const pttDown = (e) => {
      e.preventDefault();
      if (this._appMic) { this._toggleAppMic(); return; }
      this._setMicEnabled(true);
      pttBtn.classList.add('active');
    };
    const pttUp = (e) => {
      e.preventDefault();
      if (this._appMic) return;
      this._setMicEnabled(false);
      pttBtn.classList.remove('active');
    };
    pttBtn.addEventListener('mousedown', pttDown);
    pttBtn.addEventListener('mouseup', pttUp);
    pttBtn.addEventListener('mouseleave', pttUp);
    pttBtn.addEventListener('touchstart', pttDown);
    pttBtn.addEventListener('touchend', pttUp);
    pttBtn.addEventListener('touchcancel', pttUp);

    const unblockBtn = this.shadowRoot.getElementById('unblock');
    if (unblockBtn) unblockBtn.addEventListener('click', () => this._retryAudioPlayback());
    // Self-heal: if playback starts by any other route, the tap target is
    // stale and must go away on its own. A muted video does not count: the
    // button is there precisely because the picture is running without sound.
    const sink = this._remoteSink();
    if (sink) {
      sink.addEventListener('playing', () => {
        if (sink.muted) return;
        this._hideAudioUnblock();
      });
    }

    if (!resolveOpenDoorAction(this._config)) {
      doorBtn.style.display = 'none';
    }
    this._syncRingUi();
  }

  // ---------- Doorbell & preview ----------

  _canPreview() {
    return optionOf(this._config, 'preview') !== 'off' && !this._audioOnly;
  }

  // HA renders cards inside the card editor too. A Ring session opened there
  // would hold the intercom's only stream while someone edits the YAML.
  _isEditorPreview() {
    return this.preview === true || this.editMode === true;
  }

  _canAutoPreview() {
    return (
      this._canPreview() &&
      !this._isEditorPreview() &&
      document.visibilityState === 'visible' &&
      !this._pc &&
      !this._connecting
    );
  }

  _clearTimer(name) {
    if (this._timers[name]) { clearTimeout(this._timers[name]); delete this._timers[name]; }
  }

  // Ring indicator + idle tap hint. Pure UI: safe to call at any time.
  _syncRingUi() {
    const badge = this.shadowRoot.getElementById('ringbadge');
    if (badge) badge.hidden = !this._ringing;
    const card = this.shadowRoot.querySelector('ha-card');
    if (card) card.classList.toggle('ringing', this._ringing);
    const idle = !this._pc && !this._connecting;
    const hint = this.shadowRoot.getElementById('taphint');
    if (hint) hint.hidden = !(idle && this._canPreview());
    const wrap = this.shadowRoot.getElementById('videowrap');
    if (wrap) wrap.classList.toggle('tappable', idle && this._canPreview());
  }

  // A ring is a change of the ding entity: a new timestamp for an event.*
  // entity (every press, even two in a row), or a switch to "on" for a
  // binary_sensor.*.
  //
  // Not a ring:
  // - a value restored after HA restarts or the Ring integration reloads. The
  //   entity goes unavailable and comes back with its last value (for an
  //   event.*, the same old timestamp but a fresh last_changed);
  // - a ding older than ring_timeout. On the first state the card sees
  //   (dashboard just opened, e.g. from a notification) that is measured
  //   against this device's clock; on a live change of an event.* it is
  //   measured server-side (event time vs last_changed), so a wrong clock on a
  //   wall tablet cannot hide a real ring.
  _checkRing() {
    const id = this._config && this._config.ding_entity;
    if (!id || !this._hass || !this._hass.states) return;
    const st = this._hass.states[id];
    if (!st) return;
    const isBinary = id.startsWith('binary_sensor.');
    // An event.* entity is identified by its event time alone: last_changed
    // also moves when the same old value is restored.
    const key = isBinary ? `${st.state}|${st.last_changed}` : String(st.state);
    if (key === this._dingKey) return;
    const firstSeen = this._dingKey === undefined;
    const prevState = this._dingPrevState;
    this._dingKey = key;
    this._dingPrevState = st.state;
    if (st.state === 'unavailable' || st.state === 'unknown') return;
    // Back from unavailable = HA restart or Ring reload restoring the last value.
    if (prevState === 'unavailable') return;
    if (isBinary && st.state !== 'on') return;

    const timeoutMs = secondsOption(this._config, 'ring_timeout', 1) * 1000;
    const eventTime = Date.parse(st.state);
    // An event entity stays "unknown" until its very first event: coming out of
    // it can be the first ring ever, so it gets the same age check as a first load.
    if (!firstSeen && prevState !== 'unknown') {
      if (!isBinary && !isNaN(eventTime)) {
        const lag = Date.parse(st.last_changed) - eventTime;
        if (!isNaN(lag) && lag > timeoutMs) return;
      }
      this._startRinging(timeoutMs);
      return;
    }
    let since = isBinary ? Date.parse(st.last_changed) : eventTime;
    if (isNaN(since)) since = Date.parse(st.last_changed);
    if (isNaN(since)) return;
    const elapsed = Math.max(0, Date.now() - since);
    if (elapsed < timeoutMs) this._startRinging(timeoutMs - elapsed);
  }

  _startRinging(durationMs) {
    // Already talking to the visitor: nothing to announce.
    if (this._pc && !this._preview) return;
    this._ringing = true;
    this._clearTimer('ring');
    this._timers.ring = setTimeout(() => this._stopRinging(), durationMs);
    this._syncRingUi();
    vibrate([300, 150, 300, 150, 300]);
    if (optionOf(this._config, 'preview') === 'ring' && this._canAutoPreview()) {
      this._connect({ preview: true });
    }
  }

  _stopRinging() {
    this._clearTimer('ring');
    if (!this._ringing) return;
    this._ringing = false;
    this._syncRingUi();
  }

  _armPreviewTimer() {
    this._clearTimer('preview');
    const ms = secondsOption(this._config, 'preview_timeout', 5) * 1000;
    this._timers.preview = setTimeout(() => this._stopPreview(), ms);
  }

  _stopPreview() {
    this._clearTimer('preview');
    if (!this._preview) return;
    this._teardown({ keepStatus: true });
    this._status(t(this._lang, 'preview_ended'));
  }

  _handleVisibility() {
    if (document.visibilityState !== 'visible') {
      // Nobody is looking: give Ring's stream back. Calls are left alone.
      if (this._preview) this._stopPreview();
      return;
    }
    const mode = optionOf(this._config, 'preview');
    if (!this._canAutoPreview()) return;
    if ((mode === 'ring' && this._ringing) || (mode === 'visible' && this._inView)) {
      this._connect({ preview: true });
    }
  }

  _observeVisibility() {
    if (this._io || typeof IntersectionObserver === 'undefined') return;
    this._io = new IntersectionObserver((entries) => {
      const inView = entries.some((e) => e.isIntersecting);
      if (inView === this._inView) return;
      this._inView = inView;
      if (!inView) {
        if (this._preview) this._stopPreview();
      } else if (optionOf(this._config, 'preview') === 'visible' && this._canAutoPreview()) {
        this._connect({ preview: true });
      }
    }, { threshold: 0.5 });
    this._io.observe(this);
  }

  connectedCallback() {
    document.addEventListener('visibilitychange', this._onVisibility);
    this._observeVisibility();
  }

  // "Pick up": upgrade a running preview in place, or start a call.
  _pickUp() {
    this._stopRinging();
    if (this._preview && this._pc) return this._upgradeToCall();
    return this._connect();
  }

  // The preview offered a sendrecv audio m-line with no track, so turning it
  // into a call is a replaceTrack() on that sender plus unmuting the video:
  // no renegotiation, no second Ring session, no black frame in between.
  async _upgradeToCall() {
    const T = (key) => t(this._lang, key);
    const pc = this._pc;
    if (!this._preview || !pc) return;
    this._preview = false;
    this._clearTimer('preview');
    const startBtn = this.shadowRoot.getElementById('start');
    if (startBtn) startBtn.disabled = true;
    // Still inside the click that picked up: the user activation needed for
    // audible playback is present now, before any await -- but only useful if
    // the visitor's audio is already playing. Otherwise the audio track's
    // ontrack handler unmutes once playback starts (it checks _preview, which
    // is now false), with the "tap to enable audio" fallback if blocked.
    const video = this.shadowRoot.getElementById('video');
    const hasAudio = video && video.srcObject && video.srcObject.getAudioTracks().length > 0;
    if (hasAudio && !video.paused) {
      this._unmuteRemoteVideo();
    } else if (hasAudio) {
      video.addEventListener('playing', () => {
        if (this._pc === pc) this._unmuteRemoteVideo();
      }, { once: true });
    }
    this._micError = null;
    const stream = await this._acquireMic();
    if (this._pc !== pc) {
      // Hung up while the microphone prompt was open.
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    if (!stream && (this._micError === 'mic_insecure' || this._micError === 'mic_unavailable')) {
      const appMic = await this._appMicSupported();
      if (this._pc !== pc) return;
      this._appMic = appMic;
      if (appMic) this._micError = null;
    }
    if (stream) {
      const track = stream.getAudioTracks()[0];
      track.enabled = false;
      const audio = pc.getTransceivers().find((tr) => tr.receiver.track && tr.receiver.track.kind === 'audio');
      try {
        await audio.sender.replaceTrack(track);
        if (this._pc !== pc) {
          // Hung up while the track was being attached: release the mic.
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        this._localStream = stream;
      } catch (err) {
        stream.getTracks().forEach((tr) => tr.stop());
        if (this._pc !== pc) return;
        console.warn(LOG_PREFIX, 'replaceTrack failed, continuing listen-only:', err);
        this._micError = 'mic_unavailable';
      }
    }
    if (this._connected) {
      this._status(`${T('pc_state')} ${pc.connectionState}`);
      this._applyCallUi();
    }
  }

  // Push-to-talk readiness once a call (not a preview) is connected.
  _applyCallUi() {
    const T = (key) => t(this._lang, key);
    const pttBtn = this.shadowRoot.getElementById('ptt');
    if (this._appMic) {
      // Same button, toggle behaviour: the app owns the microphone.
      pttBtn.disabled = false;
      pttBtn.classList.add('ready');
      this._setPttLabel('ptt_tap');
    } else if (this._localStream) {
      pttBtn.disabled = false;
      pttBtn.classList.add('ready');
    } else {
      // Leave the button dead, but say why: a silent dead button reads
      // as a broken card to someone who only wanted to talk back.
      this._status(T(this._micError || 'mic_unavailable'));
    }
  }

  // Autoplay recovery. NotAllowedError means "this needs a user activation",
  // so the fix is an element to tap -- the tap itself is the missing
  // activation. Kept off the status overlay: connection state and playback
  // state are orthogonal and must not compete for one textContent.
  _showAudioUnblock() {
    const btn = this.shadowRoot.getElementById('unblock');
    if (btn) btn.hidden = false;
  }

  _hideAudioUnblock() {
    const btn = this.shadowRoot.getElementById('unblock');
    if (btn) btn.hidden = true;
  }

  async _retryAudioPlayback() {
    const sink = this._remoteSink();
    if (!sink) return;
    // This runs from a real click, so the activation the autoplay policy was
    // waiting for is present: unmuting is safe now.
    sink.muted = false;
    try {
      await sink.play();
      this._hideAudioUnblock();
    } catch (err) {
      console.warn(LOG_PREFIX, 'retry play() failed:', err && err.name);
      // Never trade a silent picture for no picture at all.
      if (!this._audioOnly) {
        sink.muted = true;
        sink.play().catch(() => {});
      }
    }
  }

  // The video element starts muted because muted playback is the one thing
  // every autoplay policy allows unconditionally; audible playback needs a
  // user activation, and the one from "Pick up" is usually long expired by
  // the time getUserMedia, the SDP exchange and ICE have finished. That is
  // exactly what the Android WebView behind the HA Companion app enforces
  // (its `mediaPlaybackRequiresUserGesture` is on unless the user turns on
  // Settings -> Companion app -> Autoplay videos), where an unmuted element
  // simply never starts and the card shows the WebView's grey play button.
  //
  // So: get the picture up muted, then try to unmute. A browser that refuses
  // pauses the element instead of rejecting, hence the 'pause' listener --
  // fall back to a muted picture plus a tap target, which is the activation.
  _unmuteRemoteVideo() {
    const video = this.shadowRoot.getElementById('video');
    if (!video || !video.muted) return;
    const pcAtUnmute = this._pc;
    const cleanup = () => {
      video.removeEventListener('pause', onPause);
      clearTimeout(timer);
    };
    const onPause = () => {
      cleanup();
      // Hang-up and teardown also pause; only react while this call is live.
      if (!this._pc || this._pc !== pcAtUnmute) return;
      console.warn(LOG_PREFIX, 'Audible playback blocked, staying muted');
      video.muted = true;
      video.play().catch(() => {});
      this._showAudioUnblock();
    };
    const timer = setTimeout(cleanup, 1500);
    video.addEventListener('pause', onPause);
    video.muted = false;
    video.play().catch((err) => {
      console.warn(LOG_PREFIX, 'unmute play() failed:', err && err.name);
    });
  }

  // Single point where the remote-media sink is chosen. Everything downstream
  // (attachment, play() handling, teardown) is shared between both modes.
  _remoteSink() {
    return this.shadowRoot.getElementById(this._audioOnly ? 'remote-audio' : 'video');
  }

  _status(text) {
    const el = this.shadowRoot.getElementById('status');
    if (el) el.textContent = text;
    console.log(LOG_PREFIX, text);
  }

  async _openDoor() {
    const T = (key) => t(this._lang, key);
    const action = resolveOpenDoorAction(this._config);
    if (!action || !action.service) { this._status(T('door_not_configured')); return; }
    const [domain, service] = action.service.split('.');
    if (!domain || !service) { this._status(T('error_service')); return; }
    try {
      const data = {};
      if (action.entity_id) data.entity_id = action.entity_id;
      Object.assign(data, action.data || {});
      await this._hass.callService(domain, service, data);
      this._status(T('door_opened'));
      const doorBtn = this.shadowRoot.getElementById('door');
      const originalBg = doorBtn.style.background;
      doorBtn.style.background = '#2e7d32';
      setTimeout(() => { doorBtn.style.background = originalBg; }, 800);
    } catch (err) {
      this._status(`${T('error_opening')} ${err.message}`);
      console.error(LOG_PREFIX, 'openDoor failed:', err);
    }
  }

  // Returns a microphone stream, or null when there is none to be had.
  // Never throws: the caller continues listen-only, and _micError carries the
  // reason so the overlay can explain the dead push-to-talk button.
  async _acquireMic() {
    const T = (key) => t(this._lang, key);
    // No mediaDevices at all means an insecure context in practice: browsers
    // only expose getUserMedia over HTTPS (or localhost). Reaching HA at
    // http://192.168.x.x:8123 lands here.
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this._micError = window.isSecureContext === false ? 'mic_insecure' : 'mic_unavailable';
      console.warn(
        LOG_PREFIX,
        'getUserMedia unavailable, continuing listen-only. isSecureContext:',
        window.isSecureContext
      );
      return null;
    }
    this._status(T('requesting_mic'));
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
    } catch (err) {
      const name = err && err.name;
      this._micError = name === 'NotAllowedError' ? 'mic_denied' : 'mic_unavailable';
      console.warn(LOG_PREFIX, 'Microphone unavailable, continuing listen-only:', err);
      return null;
    }
  }

  // The HA Companion app can stream the microphone to the camera itself, in a
  // separate WebRTC session (HA frontend 2026.11+ with a recent app). That is
  // the only route to a working microphone when HA is reached over plain HTTP,
  // where the WebView does not expose getUserMedia. Returns the app's external
  // bus, or null when this is not such an app.
  _appBus() {
    const bus = this._hass && this._hass.auth && this._hass.auth.external;
    const webrtc = bus && bus.config && bus.config.webrtc;
    return webrtc && webrtc.hasCameraMicrophoneStream ? bus : null;
  }

  // Only a fallback: used when the browser has no getUserMedia at all, and only
  // when Home Assistant itself reports two-way audio as usable for this camera
  // (backend capability declared and the Labs feature enabled).
  async _appMicSupported() {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) return false;
    if (!this._appBus() || typeof this._hass.callWS !== 'function') return false;
    try {
      const caps = await this._hass.callWS({ type: 'camera/capabilities', entity_id: this._config.entity });
      return Boolean(caps && caps.two_way_audio);
    } catch (err) {
      console.warn(LOG_PREFIX, 'camera/capabilities failed, no app microphone:', err);
      return false;
    }
  }

  _setPttLabel(key) {
    const pttBtn = this.shadowRoot.getElementById('ptt');
    if (pttBtn) pttBtn.textContent = t(this._lang, key);
  }

  async _toggleAppMic() {
    const T = (key) => t(this._lang, key);
    const bus = this._appBus();
    if (!bus || !this._connected) return;
    if (this._appMicSession || this._appMicStarting) {
      this._stopAppMic();
      this._status(T('mic_app_ready_off'));
      return;
    }
    const pttBtn = this.shadowRoot.getElementById('ptt');
    const request = ++this._appMicRequest;
    this._appMicStarting = true;
    pttBtn.classList.add('active');
    this._setPttLabel('ptt_tap_stop');
    this._status(T('mic_app_connecting'));
    try {
      const res = await bus.sendMessage({
        type: 'webrtc/stream/start',
        payload: { stream_type: 'microphone', entity_id: this._config.entity },
      });
      // Stopped, hung up or replaced while the app was connecting.
      if (request !== this._appMicRequest) {
        try { bus.fireMessage({ type: 'webrtc/stream/stop', payload: { session_id: res.session_id } }); } catch (_) {}
        return;
      }
      this._appMicStarting = false;
      this._appMicSession = res.session_id;
      this._appStoppedListener = (ev) => this._onAppStreamStopped(ev);
      window.addEventListener('webrtc-stream-stopped', this._appStoppedListener);
      this._status(T('mic_app_talking'));
    } catch (err) {
      if (request !== this._appMicRequest) return;
      this._appMicStarting = false;
      pttBtn.classList.remove('active');
      this._setPttLabel('ptt_tap');
      this._status(this._appMicErrorText(err));
      console.warn(LOG_PREFIX, 'App microphone failed:', err);
    }
  }

  _appMicErrorText(err) {
    const T = (key) => t(this._lang, key);
    if (err && err.code === 'microphone_denied') return T('mic_denied');
    const detail = err && err.message ? `: ${err.message}` : '';
    return `${T('mic_app_failed')}${detail}`;
  }

  // The app ended the session by itself (went to the background, connection
  // lost...). Nothing to stop on the app side any more.
  _onAppStreamStopped(ev) {
    const detail = ev && ev.detail;
    if (!detail || detail.session_id !== this._appMicSession) return;
    this._stopAppMic({ notifyApp: false });
    this._status(this._appMicErrorText(detail));
  }

  _stopAppMic({ notifyApp = true } = {}) {
    // Invalidate any start still waiting on the app.
    this._appMicRequest++;
    const sessionId = this._appMicSession;
    this._appMicSession = null;
    this._appMicStarting = false;
    if (this._appStoppedListener) {
      window.removeEventListener('webrtc-stream-stopped', this._appStoppedListener);
      this._appStoppedListener = null;
    }
    const bus = this._appBus();
    if (notifyApp && sessionId && bus) {
      try { bus.fireMessage({ type: 'webrtc/stream/stop', payload: { session_id: sessionId } }); } catch (_) {}
    }
    const pttBtn = this.shadowRoot.getElementById('ptt');
    if (pttBtn) pttBtn.classList.remove('active');
    if (this._appMic) this._setPttLabel('ptt_tap');
  }

  // The backend's `binary_sensor.<device>_live_session` is on while any client
  // holds a live view. It is optional: older backends and the 0.6 beta line do
  // not create it, and then the guard simply does nothing. It is only read
  // BEFORE this card opens its own session; once connected, the sensor being on
  // is our own call.
  _liveSessionEntity() {
    const cfg = this._config || {};
    if (cfg.live_session_guard === false) return null;
    if (cfg.live_session_entity) return cfg.live_session_entity;
    const m = /^camera\.(.+?)(?:_camera)?$/.exec(cfg.entity || '');
    return m ? `binary_sensor.${m[1]}_live_session` : null;
  }

  _liveSessionBusy() {
    const id = this._liveSessionEntity();
    const st = id && this._hass && this._hass.states && this._hass.states[id];
    return !!st && st.state === 'on';
  }

  async _connect({ preview = false } = {}) {
    const T = (key) => t(this._lang, key);
    if (this._connecting || this._pc) return;
    // Ring has a single capture path per intercom. If something else already
    // holds a live view (the HA app's native call, another dashboard), a second
    // session would break the first one, so stay out of the way. Upgrading a
    // preview to a call does not come through here: it reuses our own session.
    if (this._liveSessionBusy()) {
      this._status(T('in_use_elsewhere'));
      return;
    }
    this._connecting = true;
    // Teardowns can now happen without the user (app hidden, card scrolled
    // away, preview timeout, disconnectedCallback). Each teardown bumps this
    // generation; after every await, a stale _connect() stops and releases
    // whatever it created instead of carrying on with a dead session.
    const gen = ++this._gen;
    this._refreshAudioOnly();
    // No picture to look at on the audio-only intercom: never preview it.
    this._preview = preview && !this._audioOnly;
    this._hideAudioUnblock();
    // Every call starts muted; _unmuteRemoteVideo() takes it from there.
    const remoteVideo = this.shadowRoot.getElementById('video');
    if (remoteVideo) remoteVideo.muted = true;
    this._sessionId = null;
    this._pendingCandidates = [];
    this._micError = null;
    this._appMic = false;
    this._appMicSession = null;
    this._appMicStarting = false;
    this._appMicRequest = this._appMicRequest || 0;
    this._status(T('connecting'));
    const startBtn = this.shadowRoot.getElementById('start');
    const hangupBtn = this.shadowRoot.getElementById('hangup');
    const doorBtn = this.shadowRoot.getElementById('door');
    // During a preview "Pick up" stays available: it upgrades the session.
    startBtn.disabled = !this._preview;
    hangupBtn.disabled = false;
    if (resolveOpenDoorAction(this._config)) doorBtn.disabled = false;
    this._syncRingUi();
    try {
      // A missing microphone is not a reason to abandon the call. Without it
      // the intercom still carries video and the visitor's voice -- most of
      // what the card is for. Only push-to-talk is lost. A preview does not
      // ask for the microphone at all.
      const stream = this._preview ? null : await this._acquireMic();
      if (gen !== this._gen) {
        if (stream) stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      this._localStream = stream;
      if (!stream && !this._preview && (this._micError === 'mic_insecure' || this._micError === 'mic_unavailable')) {
        this._appMic = await this._appMicSupported();
        if (this._appMic) this._micError = null;
      }
      if (this._localStream) {
        this._localStream.getAudioTracks().forEach((t) => (t.enabled = false));
      }
      const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
      this._pc = pc;
      const audioTrack = this._localStream && this._localStream.getAudioTracks()[0];
      if (audioTrack) {
        this._pc.addTransceiver(audioTrack, { direction: 'sendrecv', streams: [this._localStream] });
      } else if (this._preview) {
        // sendrecv with no track yet: picking up attaches the microphone with
        // replaceTrack(), which needs no renegotiation.
        this._pc.addTransceiver('audio', { direction: 'sendrecv' });
      } else {
        // Still offer an audio m-line. Ring mirrors what we offer, so dropping
        // it would silence the incoming direction too.
        this._pc.addTransceiver('audio', { direction: 'recvonly' });
      }
      // Ring mirrors every offered m-line back in its answer, so a video
      // transceiver offered to a handset-only intercom would be answered too.
      // Offer audio alone when the entity reports audio_only.
      if (!this._audioOnly) {
        this._pc.addTransceiver('video', { direction: 'recvonly' });
      }
      this._pc.ontrack = (ev) => {
        if (this._pc !== pc) return;
        console.log(LOG_PREFIX, 'Track recibido:', ev.track.kind);
        const sink = this._remoteSink();
        if (!sink) return;
        if (!sink.srcObject) sink.srcObject = new MediaStream();
        sink.srcObject.addTrack(ev.track);
        // The video element is muted at this point, so this play() is allowed
        // everywhere; the audio-only surface relies on the activation from the
        // "Pick up" click, and this catch is its safety net.
        const pcAtAttach = this._pc;
        sink.play().catch((err) => {
          // NotAllowedError is the autoplay-policy rejection: the user will
          // hear nothing and has to act, so it is the only one worth showing.
          // AbortError and friends are routine here -- tracks attach one at a
          // time, so a play() can be interrupted by the next addTrack.
          if (err && err.name === 'NotAllowedError') {
            console.warn(LOG_PREFIX, 'Autoplay blocked:', err);
            // Both surfaces get the tap target -- the tap is itself the
            // activation the browser is waiting for. Skip if the call already
            // moved on (hung up / failed): _teardown() nulls _pc, so an
            // identity check covers both.
            if (this._pc && this._pc === pcAtAttach) {
              this._showAudioUnblock();
            }
          } else {
            console.debug(LOG_PREFIX, 'play() rejected, ignored:', err && err.name);
          }
        });
        // Sound rides on the audio track, so that is when the video surface
        // tries to unmute. Wait until the element is really running: tracks
        // attach one at a time and each attach interrupts the previous play(),
        // so that promise is not a reliable "we are playing" signal.
        if (!this._audioOnly && !this._preview && ev.track.kind === 'audio') {
          const unmute = () => {
            if (this._pc && this._pc === pcAtAttach) this._unmuteRemoteVideo();
          };
          if (sink.paused) sink.addEventListener('playing', unmute, { once: true });
          else unmute();
        }
      };
      this._pc.onconnectionstatechange = () => {
        if (this._pc !== pc) return; // an older session closing late
        this._status(`${T('pc_state')} ${this._pc.connectionState}`);
        if (this._pc.connectionState === 'connected') {
          this._connected = true;
          if (this._preview) this._status(T('preview'));
          else this._applyCallUi();
        } else if (['failed', 'disconnected', 'closed'].includes(this._pc.connectionState)) {
          // 'failed' is a diagnosis worth reading; the teardown text would
          // replace it with a generic "Disconnected".
          this._teardown({ keepStatus: this._pc.connectionState === 'failed' });
        }
      };
      this._pc.onicecandidate = async (ev) => {
        if (this._pc !== pc || !ev.candidate || !ev.candidate.candidate) return;
        const cand = { candidate: ev.candidate.candidate, sdpMid: ev.candidate.sdpMid, sdpMLineIndex: ev.candidate.sdpMLineIndex };
        if (!this._sessionId) { this._pendingCandidates.push(cand); return; }
        try { await this._sendCandidate(cand); } catch (err) { console.warn(LOG_PREFIX, 'sendCandidate failed:', err); }
      };
      const offer = await pc.createOffer();
      if (this._pc !== pc) return;
      await pc.setLocalDescription(offer);
      if (this._pc !== pc) return;
      await new Promise((r) => setTimeout(r, 100));
      if (this._pc !== pc) return;
      this._status(T('sending_offer'));
      const unsubscribe = await this._hass.connection.subscribeMessage(
        (msg) => { if (this._pc === pc) this._onSignalMessage(msg); },
        { type: 'camera/webrtc/offer', entity_id: this._config.entity, offer: pc.localDescription.sdp }
      );
      if (this._pc !== pc) {
        // Torn down while HA was opening the Ring session: close it now, or
        // it would hold Ring's single capture path with nobody watching.
        try { unsubscribe(); } catch (_) { /* already closed */ }
        return;
      }
      this._unsubscribe = unsubscribe;
      if (this._preview) this._armPreviewTimer();
    } catch (err) {
      if (gen !== this._gen) return; // torn down meanwhile: nothing to report
      this._status(`${T('error_prefix')} ${err.message}`);
      console.error(LOG_PREFIX, 'Error:', err);
      this._teardown({ keepStatus: true });
    } finally {
      // A stale connect must not clear the flag of the one that replaced it.
      if (gen === this._gen) this._connecting = false;
    }
  }

  async _sendCandidate(cand) {
    if (!this._sessionId) return;
    await this._hass.connection.sendMessagePromise({
      type: 'camera/webrtc/candidate',
      entity_id: this._config.entity,
      session_id: this._sessionId,
      candidate: cand,
    });
  }

  async _flushPendingCandidates() {
    while (this._pendingCandidates.length > 0) {
      const cand = this._pendingCandidates.shift();
      try { await this._sendCandidate(cand); } catch (err) { console.warn(LOG_PREFIX, 'flush candidate failed:', err); }
    }
  }

  async _onSignalMessage(msg) {
    const T = (key) => t(this._lang, key);
    console.log(LOG_PREFIX, 'Signal msg:', msg);
    if (msg.type === 'session') {
      this._sessionId = msg.session_id;
      this._status(`${T('session')} ${this._sessionId.slice(0, 8)}...`);
      this._flushPendingCandidates();
    } else if (msg.type === 'answer') {
      this._status(T('answer_received'));
      try { await this._pc.setRemoteDescription({ type: 'answer', sdp: msg.answer }); }
      catch (err) { this._status(`${T('error_answer')} ${err.message}`); console.error(LOG_PREFIX, 'setRemoteDescription failed:', err); }
    } else if (msg.type === 'candidate') {
      try { const c = msg.candidate; await this._pc.addIceCandidate({ candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex }); }
      catch (err) { console.warn(LOG_PREFIX, 'addIceCandidate failed:', err); }
    } else if (msg.type === 'error') {
      this._status(`${T('error_ha')} ${msg.message || msg.code}`);
      console.error(LOG_PREFIX, 'Server error:', msg);
    } else {
      console.log(LOG_PREFIX, 'Unhandled msg:', msg);
    }
  }

  _setMicEnabled(enabled) {
    if (!this._localStream || !this._connected) return;
    this._localStream.getAudioTracks().forEach((t) => (t.enabled = enabled));
    console.log(LOG_PREFIX, 'Mic:', enabled ? 'ON' : 'OFF');
  }

  // keepStatus: the caller already put a message on the overlay explaining
  // why the call is ending. Overwriting it with the generic text is what made
  // a failing card report nothing but "Disconnected".
  _teardown({ keepStatus = false } = {}) {
    const T = (key) => t(this._lang, key);
    this._gen += 1; // invalidates any _connect() still awaiting
    this._connecting = false; // ...so a new Pick up is not blocked by it
    const wasConnected = this._connected;
    this._connected = false;
    // Only one of these ever holds a stream, but clearing both keeps teardown
    // correct even if audio_only flipped between connect and hang-up.
    [
      this.shadowRoot.getElementById('video'),
      this.shadowRoot.getElementById('remote-audio'),
    ].forEach((el) => {
      if (el && el.srcObject) {
        el.srcObject.getTracks().forEach((t) => t.stop());
        el.srcObject = null;
      }
    });
    if (this._unsubscribe) { try { this._unsubscribe(); } catch (_) {} this._unsubscribe = null; }
    if (this._pc) { try { this._pc.close(); } catch (_) {} this._pc = null; }
    if (this._localStream) { this._localStream.getTracks().forEach((t) => t.stop()); this._localStream = null; }
    this._stopAppMic();
    this._appMic = false;
    this._setPttLabel('ptt_button');
    this._sessionId = null;
    this._pendingCandidates = [];
    this._preview = false;
    this._clearTimer('preview');
    this._hideAudioUnblock();
    const pttBtn = this.shadowRoot.getElementById('ptt');
    if (pttBtn) { pttBtn.disabled = true; pttBtn.classList.remove('ready', 'active'); }
    const startBtn = this.shadowRoot.getElementById('start');
    if (startBtn) startBtn.disabled = false;
    const hangupBtn = this.shadowRoot.getElementById('hangup');
    if (hangupBtn) hangupBtn.disabled = true;
    const doorBtn = this.shadowRoot.getElementById('door');
    if (doorBtn) doorBtn.disabled = true;
    if (!keepStatus) {
      this._status(wasConnected ? T('hung_up') : T('disconnected'));
    }
    this._syncRingUi();
  }

  disconnectedCallback() {
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this._io) { this._io.disconnect(); this._io = null; this._inView = false; }
    this._stopRinging();
    this._teardown();
  }
}

// ---------- Visual Editor ----------

// Built on HA's own <ha-form>, the same component the core card editors use.
// The previous hand-rolled editor created ha-select / mwc-list-item elements
// directly, which depends on frontend internals: on HA 2026.10 the language
// dropdown rendered but could not be opened. ha-form keeps that churn on HA's
// side, since its selectors ship with the frontend that renders them.
class RingIntercomVideoCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._lang = 'en';
    this._form = null;
    this._loading = false;
  }

  setConfig(config) {
    this._config = migrateConfig(config || {});
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  connectedCallback() {
    this._update();
  }

  async _update() {
    if (!this._hass || !this.isConnected) return;
    if (!this._form) {
      if (this._loading) return;
      this._loading = true;
      await loadHaComponents();
      // Never hang the editor if HA is slow to define ha-form.
      await Promise.race([
        customElements.whenDefined('ha-form'),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
      this._loading = false;
      this._form = document.createElement('ha-form');
      this._form.addEventListener('value-changed', (e) => {
        e.stopPropagation();
        this._valueChanged(e.detail.value);
      });
      this.appendChild(this._form);
    }
    this._lang = detectLanguage(this._hass, this._config.language);
    this._form.hass = this._hass;
    // Defaults are shown in the form but never written back (see _valueChanged).
    this._form.data = { ...DEFAULTS, ...this._config };
    this._form.schema = this._buildSchema();
    this._form.computeLabel = (schema) => this._label(schema);
    this._form.computeHelper = (schema) => this._helper(schema);
  }

  _T(key) {
    return t(this._lang, key);
  }

  _buildSchema() {
    const languageOptions = Object.entries(LANGUAGE_NAMES)
      .filter(([code]) => code)
      .map(([value, label]) => ({ value, label }));
    return [
      { name: 'entity', required: true, selector: { entity: { domain: 'camera' } } },
      { name: 'open_door_entity', selector: { entity: { domain: DOOR_ENTITY_DOMAINS } } },
      // Not required, so HA shows a clear button: cleared = follow HA's language.
      { name: 'language', selector: { select: { mode: 'dropdown', options: languageOptions } } },
      { name: 'video_max_height', selector: { text: {} } },
      { name: 'ding_entity', selector: { entity: { domain: DING_DOMAINS } } },
      { name: 'ring_timeout', selector: { number: { min: 5, max: 120, step: 5, mode: 'box', unit_of_measurement: 's' } } },
      {
        name: 'preview',
        selector: {
          select: {
            mode: 'dropdown',
            options: PREVIEW_MODES.map((value) => ({ value, label: this._T(`editor_preview_${value}`) })),
          },
        },
      },
      { name: 'preview_timeout', selector: { number: { min: 10, max: 600, step: 5, mode: 'box', unit_of_measurement: 's' } } },
      {
        type: 'expandable',
        name: 'open_door_action',
        icon: 'mdi:code-braces',
        title: this._T('editor_advanced_toggle'),
        expanded: !!this._config.open_door_action,
        schema: [
          { name: 'service', selector: { text: {} } },
          { name: 'entity_id', selector: { entity: {} } },
        ],
      },
    ];
  }

  _label(schema) {
    const keys = {
      entity: 'editor_camera_label',
      open_door_entity: 'editor_door_label',
      language: 'editor_language_label',
      video_max_height: 'editor_max_height_label',
      ding_entity: 'editor_ding_label',
      ring_timeout: 'editor_ring_timeout_label',
      preview: 'editor_preview_label',
      preview_timeout: 'editor_preview_timeout_label',
      service: 'editor_service_label',
      entity_id: 'editor_action_entity_label',
    };
    return keys[schema.name] ? this._T(keys[schema.name]) : schema.title || schema.name;
  }

  _helper(schema) {
    const keys = {
      entity: 'editor_camera_help',
      open_door_entity: 'editor_door_help',
      language: 'editor_language_help',
      video_max_height: 'editor_max_height_help',
      ding_entity: 'editor_ding_help',
      ring_timeout: 'editor_ring_timeout_help',
      preview: 'editor_preview_help',
      preview_timeout: 'editor_preview_timeout_help',
      service: 'editor_advanced_help',
      entity_id: 'editor_action_entity_help',
    };
    return keys[schema.name] ? this._T(keys[schema.name]) : undefined;
  }

  // Keep the saved YAML minimal: a cleared field removes its key instead of
  // leaving `language: ""` or an empty open_door_action behind. Anything the
  // form does not show (open_door_action.data, unknown keys) passes through.
  _valueChanged(value) {
    const isEmpty = (v) => v === undefined || v === null || v === '';
    const out = { ...value };
    Object.keys(out).forEach((k) => { if (isEmpty(out[k])) delete out[k]; });
    // A value equal to its default is noise in the YAML.
    Object.keys(DEFAULTS).forEach((k) => { if (out[k] === DEFAULTS[k]) delete out[k]; });
    if (out.open_door_action && typeof out.open_door_action === 'object') {
      const action = { ...out.open_door_action };
      Object.keys(action).forEach((k) => { if (isEmpty(action[k])) delete action[k]; });
      if (Object.keys(action).length) out.open_door_action = action;
      else delete out.open_door_action;
    }
    this._config = out;
    this._update();
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config: out },
      bubbles: true,
      composed: true,
    }));
  }
}

// ---------- Registration ----------

customElements.define(CARD_TAG, RingIntercomVideoCard);
customElements.define(EDITOR_TAG, RingIntercomVideoCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD_TAG,
  name: 'Ring Intercom Video Card',
  description: 'Two-way audio + video card for Ring Intercom Video, with doorbell indicator and optional preview (audio-only intercom supported, experimental)',
  preview: false,
  documentationURL: 'https://github.com/cmos486/ring-intercom-video-card',
});

console.log(
  `%c RING-INTERCOM-VIDEO-CARD %c v${CARD_VERSION} `,
  'color: white; background: #1976d2; font-weight: 700;',
  'color: #1976d2; background: white; font-weight: 700;'
);
