import { SUPABASE_URL, SUPABASE_PUBLIC_KEY, CURRENCY } from "./config.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currency = CURRENCY || "€";
$$('[data-currency]').forEach((el) => { el.textContent = currency; });

const supabaseConfigured = /^https:\/\//.test(SUPABASE_URL) && SUPABASE_PUBLIC_KEY.length > 30 && !SUPABASE_URL.includes("ВСТАВЬ_") && !SUPABASE_PUBLIC_KEY.includes("ВСТАВЬ_");
let supabase = null;
let supabaseReady = Promise.resolve(null);
if (supabaseConfigured) {
  // Load Supabase once; await this promise before submitting forms or opening admin data.
  supabaseReady = import("https://esm.sh/@supabase/supabase-js@2")
    .then(({ createClient }) => {
      supabase = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
      return supabase;
    })
    .catch((error) => {
      console.error("Не удалось загрузить библиотеку Supabase:", error);
      const warning = document.querySelector("#admin-config-warning");
      if (warning) warning.textContent = "Не удалось загрузить библиотеку Supabase. Проверь интернет и обнови страницу.";
      return null;
    });
}

// Countdown to midnight at the start of 2027 (visitor's local timezone).
function updateCountdown() {
  const target = new Date(2027, 0, 1, 0, 0, 0).getTime();
  const left = Math.max(0, target - Date.now());
  const values = {
    days: Math.floor(left / 86400000),
    hours: Math.floor((left % 86400000) / 3600000),
    minutes: Math.floor((left % 3600000) / 60000),
    seconds: Math.floor((left % 60000) / 1000),
  };
  Object.entries(values).forEach(([id, value]) => { const el = document.getElementById(id); if (el) el.textContent = String(value).padStart(2, "0"); });
}
updateCountdown();
setInterval(updateCountdown, 1000);

// Low-cost decorative fireworks. The effect is disabled for reduced-motion users.
const canvas = $("#fireworks");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (canvas && !reduceMotion) {
  const ctx = canvas.getContext("2d");
  let width = 0, height = 0, particles = [], lastBurst = 0;
  const colors = ["#ff3b9d", "#d7ff42", "#70dcff", "#ffffff", "#ffb13e"];
  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = Math.floor(width * ratio); canvas.height = Math.floor(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function burst(x, y) {
    const color = colors[Math.floor(Math.random() * colors.length)];
    const count = 22 + Math.floor(Math.random() * 18);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.6 + Math.random() * 2.6;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 45 + Math.random() * 35, max: 80, color, size: 1 + Math.random() * 1.6 });
    }
  }
  function animate(now) {
    ctx.clearRect(0, 0, width, height);
    if (now - lastBurst > 1700 + Math.random() * 1300) {
      burst(width * (.12 + Math.random() * .76), height * (.08 + Math.random() * .48));
      lastBurst = now;
    }
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; p.vy += .018; p.vx *= .992; p.life--;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(animate);
  }
  resizeCanvas(); window.addEventListener("resize", resizeCanvas); requestAnimationFrame(animate);
}

// Random little party alerts while the guest is filling in the form.
const hypeMessages = [
  ["🚨", "SYSTEM ALERT", "КТО-ТО УЖЕ ПОДТВЕРДИЛСЯ."],
  ["📸", "PROJECT X CAM", "ЭТОТ ВЕЧЕР ПОПАДЁТ В АРХИВ."],
  ["🪩", "DANCE FLOOR", "ТАНЦПОЛ УЖЕ МЫСЛЕННО ОТКРЫТ."],
  ["🍕", "IMPORTANT UPDATE", "ЕДА — ЭТО ТОЖЕ ЧАСТЬ ПРОГРАММЫ."],
  ["✳", "PLAZA SIGNAL", "2027 НЕ БУДЕТ СКУЧНЫМ."],
  ["🔊", "SOUND CHECK", "КТО-ТО УЖЕ ВЫБРАЛ СВОЙ ГИМН."],
  ["🛸", "UNKNOWN GUEST", "НА СВЯЗИ БУДУЩАЯ ЛЕГЕНДА."],
];
let hypeTimer = null;
let hypeHideTimer = null;
function showHype() {
  if (document.hidden) return;
  const [emoji, tag, message] = hypeMessages[Math.floor(Math.random() * hypeMessages.length)];
  $("#hype-emoji").textContent = emoji;
  $("#hype-tag").textContent = tag;
  $("#hype-message").textContent = message;
  $("#hype-toast").classList.add("is-visible");
  clearTimeout(hypeHideTimer);
  hypeHideTimer = setTimeout(() => $("#hype-toast").classList.remove("is-visible"), 3300);
}
function startHype() {
  if (hypeTimer) return;
  showHype();
  hypeTimer = setInterval(showHype, 11500 + Math.floor(Math.random() * 5500));
}

// Entry gate + local audio player. The project includes an original rave demo;
// an authorized assets/gsn.mp3 file takes priority and is played without YouTube.
const entryOverlay = $("#entry-overlay");
const musicDock = $("#music-dock");
const partyAudio = $("#party-audio");
const musicNowTitle = $("#music-now-title");
const musicStatus = $("#music-status");
const gsnAudioUrl = "./assets/gsn.mp3";
const raveDemoUrl = "./assets/plaza-rave-demo.mp3";
let audioAttempt = 0;
let pendingAudioFallback = null;
let localAudioObjectUrl = null;

partyAudio.loop = true;
partyAudio.preload = "auto";

function startAudioSource(src, title, status, fallback = null) {
  const attempt = ++audioAttempt;
  pendingAudioFallback = fallback;
  partyAudio.pause();
  partyAudio.src = src;
  partyAudio.load();
  musicNowTitle.textContent = title;
  musicStatus.textContent = status;
  musicDock.hidden = false;

  try {
    const playResult = partyAudio.play();
    if (playResult && typeof playResult.catch === "function") {
      playResult.catch((error) => {
        if (attempt !== audioAttempt) return;
        console.warn("Не удалось запустить аудио:", error);
        if (fallback) {
          startAudioSource(fallback.src, fallback.title, fallback.status, null);
        } else {
          musicStatus.textContent = "БРАУЗЕР НЕ ЗАПУСТИЛ ЗВУК. Нажми PLAY в плеере и проверь громкость устройства.";
        }
      });
    }
  } catch (error) {
    console.warn("Ошибка аудиоплеера:", error);
    if (attempt === audioAttempt && fallback) {
      startAudioSource(fallback.src, fallback.title, fallback.status, null);
    } else {
      musicStatus.textContent = "НЕ УДАЛОСЬ ЗАПУСТИТЬ АУДИО. Нажми PLAY в плеере.";
    }
  }
}

partyAudio.addEventListener("playing", () => {
  pendingAudioFallback = null;
  if (!musicStatus.textContent.startsWith("ГСН MP3 не найден")) {
    musicStatus.textContent = "СЕЙЧАС ИГРАЕТ · ГРОМКОСТЬ И ПАУЗА — В ПЛЕЕРЕ НИЖЕ";
  }
});
partyAudio.addEventListener("pause", () => {
  if (!partyAudio.ended && !partyAudio.error) musicStatus.textContent = "ПАУЗА · НАЖМИ PLAY, ЧТОБЫ ПРОДОЛЖИТЬ";
});
partyAudio.addEventListener("ended", () => { musicStatus.textContent = "ТРЕК ЗАКОНЧИЛСЯ"; });
partyAudio.addEventListener("error", () => {
  const fallback = pendingAudioFallback;
  pendingAudioFallback = null;
  if (fallback) {
    startAudioSource(fallback.src, fallback.title, fallback.status, null);
  } else {
    musicStatus.textContent = "АУДИОФАЙЛ НЕ УДАЛОСЬ ПРОЧИТАТЬ. Проверь MP3 или выбери другой через МОЙ MP3.";
  }
});

const vrednoSearchUrl = "https://www.youtube.com/results?search_query=MADK1D+%D0%92%D1%80%D0%B5%D0%B4%D0%BD%D0%BE";
let partyPhotoTimer = null;
const partyPhotos = [
  { src: "./assets/party-crowd.webp", caption: "CAM 01 / THE CROWD" },
  { src: "./assets/disco-ball.webp", caption: "CAM 02 / DISCO MODE" },
  { src: "./assets/fireworks.webp", caption: "CAM 03 / SKY ON FIRE" },
  { src: "./assets/dance-floor.webp", caption: "CAM 04 / NO REPLAY" },
];

function showPartyPhoto() {
  if (document.hidden || document.querySelectorAll(".party-photo-pop").length >= 2) return;
  const item = partyPhotos[Math.floor(Math.random() * partyPhotos.length)];
  const card = document.createElement("div");
  card.className = "party-photo-pop";
  card.setAttribute("aria-hidden", "true");
  const img = document.createElement("img");
  img.src = item.src;
  img.alt = "";
  const caption = document.createElement("span");
  caption.textContent = item.caption;
  card.append(img, caption);
  const mobile = window.matchMedia("(max-width: 760px)").matches;
  const maxLeft = Math.max(12, window.innerWidth - (mobile ? 145 : 190));
  const maxTop = Math.max(95, window.innerHeight - (mobile ? 300 : 230));
  card.style.left = `${Math.round(10 + Math.random() * Math.max(0, maxLeft - 10))}px`;
  card.style.top = `${Math.round(90 + Math.random() * Math.max(0, maxTop - 90))}px`;
  card.style.setProperty("--photo-rotation", `${Math.round((Math.random() * 16 - 8) * 10) / 10}deg`);
  document.body.append(card);
  window.setTimeout(() => {
    card.classList.add("leaving");
    window.setTimeout(() => card.remove(), 500);
  }, 4600 + Math.floor(Math.random() * 1700));
}

function startPartyVisuals() {
  startHype();
  if (!partyPhotoTimer) {
    window.setTimeout(showPartyPhoto, 1800);
    partyPhotoTimer = window.setInterval(showPartyPhoto, 8500 + Math.floor(Math.random() * 6500));
  }
}

function stopMusic() {
  audioAttempt++;
  pendingAudioFallback = null;
  partyAudio.pause();
  try { partyAudio.currentTime = 0; } catch (_) { /* metadata may not be loaded yet */ }
  musicDock.hidden = true;
  $$('[data-track]').forEach((button) => button.classList.remove("is-playing"));
}

function playTrack(track) {
  if (track === "gsn") {
    musicDock.hidden = false;
    $$('[data-track]').forEach((button) => button.classList.toggle("is-playing", button.dataset.track === "gsn"));
    startAudioSource(
      gsnAudioUrl,
      "ГСН — Я РОССИЙСКИЙ СПЕЦНАЗ",
      "ИЩУ assets/gsn.mp3…",
      {
        src: raveDemoUrl,
        title: "PLAZA RAVE — ORIGINAL DEMO",
        status: "ГСН MP3 не найден — включён встроенный оригинальный PLAZA RAVE DEMO. Добавь свой файл assets/gsn.mp3, чтобы заменить демо."
      }
    );
    return;
  }
  stopMusic();
  const opened = window.open(vrednoSearchUrl, "_blank");
  if (opened) opened.opener = null;
  musicNowTitle.textContent = "ВРЕДНО — MADK1D / ПОИСК";
  $$('[data-track]').forEach((button) => button.classList.toggle("is-playing", button.dataset.track === "vredno"));
  showHype();
  $("#hype-tag").textContent = "TRACK SEARCH";
  $("#hype-message").textContent = opened ? "ОТКРЫЛ ПОИСК ВРЕДНО — MADK1D В НОВОЙ ВКЛАДКЕ." : "БРАУЗЕР ЗАБЛОКИРОВАЛ ВКЛАДКУ — НАЖМИ НА ТРЕК ЕЩЁ РАЗ.";
}

// A visitor can audition an MP3 from their own device. This object URL is local
// to the current browser tab; for all guests, place the licensed file in assets/.
const musicFileInput = $("#music-file-input");
$("#music-upload-open").addEventListener("click", () => musicFileInput.click());
musicFileInput.addEventListener("change", () => {
  const file = musicFileInput.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("audio/")) {
    musicStatus.textContent = "ВЫБЕРИ АУДИОФАЙЛ MP3.";
    return;
  }
  if (localAudioObjectUrl) URL.revokeObjectURL(localAudioObjectUrl);
  localAudioObjectUrl = URL.createObjectURL(file);
  $$('[data-track]').forEach((button) => button.classList.remove("is-playing"));
  startAudioSource(localAudioObjectUrl, file.name, "ИГРАЕТ ФАЙЛ С ЭТОГО УСТРОЙСТВА · ДРУГИМ ГОСТЯМ ОН НЕ ДОСТУПЕН", null);
});

function setDiscoMode(enabled) {
  document.body.classList.toggle("disco-mode", enabled);
  const toggle = $("#disco-toggle");
  toggle.setAttribute("aria-pressed", String(enabled));
  toggle.textContent = enabled ? "🪩 DISCO: ON" : "🪩 DISCO: OFF";
}

function enterParty(withMusic) {
  entryOverlay.hidden = true;
  document.body.classList.remove("party-locked");
  setDiscoMode(true);
  startPartyVisuals();
  if (withMusic) playTrack("gsn");
}

document.body.classList.add("party-locked");
$("#disco-toggle").addEventListener("click", () => setDiscoMode(!document.body.classList.contains("disco-mode")));
$("#enter-party").addEventListener("click", () => enterParty(true));
$("#enter-muted").addEventListener("click", () => enterParty(false));
$$("[data-track]").forEach((button) => button.addEventListener("click", () => playTrack(button.dataset.track)));
$("#music-dock-close").addEventListener("click", stopMusic);
$("#music-stop").addEventListener("click", stopMusic);

// Multi-step guest questionnaire.
const form = $("#party-form");
const steps = $$(".form-step", form);
let activeStep = 0;
const nextButton = $("#next-step");
const prevButton = $("#prev-step");
const submitButton = $("#submit-form");
const formError = $("#form-error");
function renderStep() {
  steps.forEach((step, index) => step.classList.toggle("is-active", index === activeStep));
  const percent = Math.round(((activeStep + 1) / steps.length) * 100);
  $("#step-label").textContent = `ШАГ 0${activeStep + 1} / 0${steps.length}`;
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-bar").style.width = `${percent}%`;
  prevButton.hidden = activeStep === 0;
  nextButton.hidden = activeStep === steps.length - 1;
  submitButton.hidden = activeStep !== steps.length - 1;
  formError.textContent = "";
}
function validateStep(index) {
  if (index === 0) {
    const name = $("#guest-name").value.trim();
    const contribution = $("#guest-budget").value;
    if (!name) return "Напиши имя — организатор должен знать, кого ждать.";
    if (contribution === "" || Number(contribution) < 0 || !Number.isFinite(Number(contribution))) return "Укажи сумму (можно поставить 0).";
    if (Number(contribution) > 10000) return "Проверь сумму — кажется, там лишний нолик.";
  }
  if (index === 2 && !$('input[name="party_energy"]:checked', form)) return "Выбери свой режим вечера — любой вариант норм.";
  return "";
}
nextButton.addEventListener("click", () => {
  const issue = validateStep(activeStep);
  if (issue) { formError.textContent = issue; return; }
  activeStep = Math.min(steps.length - 1, activeStep + 1);
  renderStep();
  startHype();
  window.scrollTo({ top: $("#survey-card").getBoundingClientRect().top + window.scrollY - 95, behavior: "smooth" });
});
prevButton.addEventListener("click", () => { activeStep = Math.max(0, activeStep - 1); renderStep(); });

function formPayload() {
  const data = new FormData(form);
  return {
    name: String(data.get("name") || "").trim(),
    contribution: Number(data.get("contribution") || 0),
    wishes: String(data.get("wishes") || "").trim(),
    drinks: data.getAll("drinks").map(String),
    party_energy: String(data.get("party_energy") || ""),
    music_choice: String(data.get("music_choice") || ""),
    transport: String(data.get("transport") || ""),
  };
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const issue = validateStep(activeStep);
  if (issue) { formError.textContent = issue; return; }
  await supabaseReady;
  if (!supabase) {
    formError.textContent = "Не удалось подключиться к базе. Проверь интернет и настройки Supabase.";
    return;
  }
  const payload = formPayload();
  submitButton.disabled = true;
  submitButton.innerHTML = "ОТПРАВЛЯЕМ...";
  formError.textContent = "";
  try {
    const { error } = await supabase.from("party_responses").insert([payload]);
    if (error) throw error;
    clearInterval(hypeTimer); hypeTimer = null;
    $("#hype-toast").classList.remove("is-visible");
    $("#success-overlay").hidden = false;
    form.reset(); activeStep = 0; renderStep();
  } catch (error) {
    console.error("Не удалось сохранить анкету:", error);
    formError.textContent = "Не удалось отправить. Проверь подключение к базе или попробуй ещё раз.";
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = "ОТПРАВИТЬ ЗАЯВКУ <span>✳</span>";
  }
});
$("#success-close").addEventListener("click", () => { $("#success-overlay").hidden = true; window.location.hash = "home"; });
renderStep();

// Organizer login: one password, checked by a private PostgreSQL function.
// Direct table reads stay disabled for public visitors.
const adminModal = $("#admin-modal");
const loginView = $("#admin-login-view");
const dashboard = $("#admin-dashboard");
const configWarning = $("#admin-config-warning");
let allResponses = [];
let adminPassword = ""; // kept only in memory; cleared on logout / page refresh.

function openAdmin() {
  adminModal.hidden = false;
  document.body.style.overflow = "hidden";
  loginView.hidden = false;
  dashboard.hidden = true;
  configWarning.hidden = supabaseConfigured;
  $("#admin-login-form").hidden = !supabaseConfigured;
  $("#admin-login-error").textContent = "";
  if (supabaseConfigured && !supabase) {
    $("#admin-login-error").textContent = "Подключаем базу... Нажми «Войти» ещё раз через секунду.";
  }
}
function closeAdmin() { adminModal.hidden = true; document.body.style.overflow = ""; }
$("#open-admin").addEventListener("click", openAdmin);
$("#close-admin").addEventListener("click", closeAdmin);
adminModal.addEventListener("click", (event) => { if (event.target === adminModal) closeAdmin(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && !adminModal.hidden) closeAdmin(); });

$("#admin-login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $(".admin-login-button");
  const errorBox = $("#admin-login-error");
  const password = $("#admin-password").value;
  button.disabled = true;
  errorBox.textContent = "ПРОВЕРЯЕМ ДОСТУП...";
  try {
    await supabaseReady;
    if (!supabase) throw new Error("Не удалось подключиться к Supabase. Проверь интернет и config.js.");
    const { data, error } = await supabase.rpc("get_party_admin_responses", { p_admin_password: password });
    if (error) throw error;
    adminPassword = password;
    await showDashboard(data || []);
    $("#admin-password").value = "";
  } catch (error) {
    console.error("Ошибка входа администратора:", error);
    errorBox.textContent = error.message?.includes("Неверный пароль")
      ? "Пароль не подошёл. Попробуй ещё раз."
      : "Не удалось войти. Проверь, что выполнил supabase.sql без ошибок.";
  } finally {
    button.disabled = false;
  }
});

async function showDashboard(initialResponses = null) {
  loginView.hidden = true;
  dashboard.hidden = false;
  $("#admin-user-label").textContent = "ДОСТУП ОРГАНИЗАТОРА";
  if (Array.isArray(initialResponses)) updateResponses(initialResponses);
  else await loadResponses();
}
async function loadResponses() {
  if (!supabase || !adminPassword) return;
  $("#response-list").innerHTML = '<p class="empty-state">Загружаем анкеты...</p>';
  const { data, error } = await supabase.rpc("get_party_admin_responses", { p_admin_password: adminPassword });
  if (error) {
    console.error("Ошибка загрузки анкет:", error);
    $("#response-list").innerHTML = '<p class="empty-state">Не удалось загрузить анкеты. Войди в админку заново.</p>';
    $("#stat-count").textContent = "—"; $("#stat-total").textContent = "—"; $("#stat-average").textContent = "—";
    return;
  }
  updateResponses(data || []);
}
function updateResponses(data) {
  allResponses = data;
  const total = allResponses.reduce((sum, item) => sum + Number(item.contribution || 0), 0);
  $("#stat-count").textContent = allResponses.length;
  $("#stat-total").textContent = `${formatMoney(total)} ${currency}`;
  $("#stat-average").textContent = `${formatMoney(allResponses.length ? total / allResponses.length : 0)} ${currency}`;
  $("#last-updated").textContent = `Обновлено: ${new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}`;
  renderResponses();
}
function formatMoney(value) { return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(value); }
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function renderResponses() {
  const query = $("#response-search").value.trim().toLowerCase();
  const filtered = allResponses.filter(item => String(item.name || "").toLowerCase().includes(query));
  if (!filtered.length) {
    $("#response-list").innerHTML = '<p class="empty-state">Анкет не найдено.</p>';
    return;
  }
  $("#response-list").innerHTML = filtered.map(item => {
    const date = item.created_at ? new Date(item.created_at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    const drinks = Array.isArray(item.drinks) && item.drinks.length ? item.drinks.join(", ") : "Не указано";
    return `<article class="response-card">
      <div class="response-card-head"><h3>${escapeHTML(item.name)}</h3><span class="response-date">${escapeHTML(date)}</span></div>
      <div class="response-budget">${formatMoney(Number(item.contribution || 0))} ${escapeHTML(currency)}</div>
      <div class="response-detail"><b>Режим:</b> ${escapeHTML(item.party_energy || "—")}<br><b>Напитки:</b> ${escapeHTML(drinks)}<br><b>Музыка:</b> ${escapeHTML(item.music_choice || "—")}<br><b>Дорога домой:</b> ${escapeHTML(item.transport || "—")}</div>
      ${item.wishes ? `<div class="response-detail"><b>Пожелания:</b> ${escapeHTML(item.wishes)}</div>` : ""}
    </article>`;
  }).join("");
}
$("#response-search").addEventListener("input", renderResponses);
$("#refresh-responses").addEventListener("click", loadResponses);
$("#admin-logout").addEventListener("click", () => {
  adminPassword = "";
  allResponses = [];
  loginView.hidden = false;
  dashboard.hidden = true;
  $("#admin-password").value = "";
  $("#admin-login-error").textContent = "";
});
$("#export-responses").addEventListener("click", () => {
  if (!allResponses.length) return;
  const columns = ["created_at", "name", "contribution", "wishes", "drinks", "party_energy", "music_choice", "transport"];
  const csvCell = (value) => `"${String(Array.isArray(value) ? value.join(", ") : value ?? "").replace(/"/g, '""')}"`;
  const csv = [columns.join(";"), ...allResponses.map(row => columns.map(col => csvCell(row[col])).join(";"))].join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = "plaza-party-2027-responses.csv"; anchor.click();
  URL.revokeObjectURL(url);
});
