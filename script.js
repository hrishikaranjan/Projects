// ----------------- Elements -----------------
const quoteEl = document.getElementById("quote");
const inputEl = document.getElementById("input");
const timerEl = document.getElementById("timer");
const errorsEl = document.getElementById("errors");
const wpmEl = document.getElementById("wpm");
const accuracyEl = document.getElementById("accuracy");
const loaderEl = document.getElementById("loader");
const appEl = document.getElementById("app");

const easyBtn = document.getElementById("easyBtn");
const mediumBtn = document.getElementById("mediumBtn");
const highBtn = document.getElementById("highBtn");

const readyBtn = document.getElementById("readyBtn");
const startBtn = document.getElementById("startBtn");
const newSentenceBtn = document.getElementById("newSentence");
const restartBtn = document.getElementById("restart");

// Leaderboard elements
const leaderboardList = document.getElementById("leaderboard-list");

// ----------------- State -----------------
let banks = null;
let pool = { easy: [], medium: [], high: [] };
let currentLevel = "easy";
let currentSentence = "";
let started = false;
let timer = 0;
let interval = null;

let totalTyped = 0;
let correctTyped = 0;
let errors = 0;

// ----------------- Helpers -----------------
function byId(id){ return document.getElementById(id); }

function setActiveLevel(level) {
  currentLevel = level;
  document.querySelectorAll(".level-btn").forEach(b => b.classList.remove("active"));
  if (level === "easy") easyBtn.classList.add("active");
  if (level === "medium") mediumBtn.classList.add("active");
  if (level === "high") highBtn.classList.add("active");
}

function shuffle(arr){
  for (let i = arr.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

// Compose sentences from banks
function buildPoolForLevel(level, targetCount = 450) {
  const b = banks[level];
  const out = new Set();

  if (b.seed && Array.isArray(b.seed)) {
    b.seed.forEach(s => out.add(s.trim()));
  }

  const starts = b.starts || [];
  const middles = b.middles || [];
  const ends = b.ends || [];

  let attempts = 0;
  const maxAttempts = targetCount * 10;

  while (out.size < targetCount && attempts < maxAttempts) {
    const s = starts[Math.floor(Math.random() * starts.length)];
    const m = middles[Math.floor(Math.random() * middles.length)];
    const e = ends[Math.floor(Math.random() * ends.length)];
    const sentence = `${s} ${m} ${e}`.replace(/\s+/g, " ").trim();
    const final = sentence.endsWith(".") || sentence.endsWith("?") || sentence.endsWith("!")
      ? sentence
      : sentence + ".";
    out.add(final);
    attempts++;
  }

  let i = 1;
  while (out.size < targetCount) {
    out.add(`${starts[i % starts.length]} ${middles[i % middles.length]} ${ends[i % ends.length]} (${i}).`);
    i++;
  }

  return Array.from(out);
}

function renderQuote(sentence, typedLen = 0) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < sentence.length; i++) {
    const span = document.createElement("span");
    span.textContent = sentence[i];
    span.classList.add("char");
    if (i < typedLen) {
      span.classList.add(inputEl.value[i] === sentence[i] ? "correct" : "incorrect");
    } else {
      span.classList.add("pending");
    }
    frag.appendChild(span);
  }

  const caret = document.createElement("span");
  caret.className = "caret";
  if (typedLen < sentence.length) {
    frag.insertBefore(caret, frag.childNodes[typedLen] || null);
  }
  quoteEl.innerHTML = "";
  quoteEl.appendChild(frag);
}

function resetStats() {
  clearInterval(interval);
  interval = null;
  timer = 0; started = false;
  totalTyped = 0; correctTyped = 0; errors = 0;

  timerEl.textContent = "0";
  errorsEl.textContent = "0";
  wpmEl.textContent = "0";
  accuracyEl.textContent = "0";
}

function pickNewSentence() {
  const arr = pool[currentLevel];
  currentSentence = arr[Math.floor(Math.random() * arr.length)];
  inputEl.value = "";
  inputEl.disabled = false;
  renderQuote(currentSentence, 0);
  resetStats();
}

function startTimer() {
  if (interval) return;
  interval = setInterval(() => {
    timer++;
    timerEl.textContent = String(timer);
    updateWPM();
  }, 1000);
}

function stopTimer() {
  clearInterval(interval);
  interval = null;
}

function updateWPM() {
  const minutes = timer / 60;
  const wordsTyped = correctTyped / 5;
  const wpm = minutes > 0 ? Math.round(wordsTyped / minutes) : 0;
  wpmEl.textContent = String(wpm);
  return wpm;
}

function updateAccuracy() {
  const acc = totalTyped > 0 ? Math.round((correctTyped / totalTyped) * 100) : 0;
  accuracyEl.textContent = String(acc);
  return acc;
}

// ----------------- Leaderboard -----------------
function saveScore(username, wpm, accuracy, timeTaken) {
  let leaderboard = JSON.parse(localStorage.getItem("leaderboard")) || [];
  
  leaderboard.push({ name: username, wpm, accuracy, time: timeTaken });
  leaderboard.sort((a, b) => b.wpm - a.wpm);
  leaderboard = leaderboard.slice(0, 10);

  localStorage.setItem("leaderboard", JSON.stringify(leaderboard));
  renderLeaderboard();

  showToast(`${username} saved to leaderboard!`);
}

function renderLeaderboard() {
  let leaderboard = JSON.parse(localStorage.getItem("leaderboard")) || [];
  leaderboardList.innerHTML = "";

  leaderboard.forEach((entry, index) => {
    let li = document.createElement("li");
    li.innerHTML = `
      ${index + 1}. <strong>${entry.name}</strong> - 🚀 ${entry.wpm} WPM | 🎯 ${entry.accuracy}% | ⏱ ${formatTime(entry.time)}
    `;
    leaderboardList.appendChild(li);
  });
}

// ----------------- Toast Notification -----------------
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add("show"), 100);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ----------------- End Test -----------------
function finishTest() {
  stopTimer();
  inputEl.disabled = true;

  const finalWPM = updateWPM();
  const finalAcc = updateAccuracy();

  let username = localStorage.getItem("username");
  if (!username) {
    username = prompt("Enter your name for the leaderboard:") || "Guest";
    localStorage.setItem("username", username);
  }

  saveScore(username, finalWPM, finalAcc, timer);

  // Always show leaderboard after test finishes
  const leaderboardSection = document.getElementById("leaderboard-section");
  if (leaderboardSection) {
    leaderboardSection.classList.remove("hidden");
  }

  localStorage.setItem("lastResult", JSON.stringify({
    name: username,
    wpm: finalWPM,
    accuracy: finalAcc,
    errors: errors,
    time: timer
  }));
}

// ----------------- Events -----------------
inputEl.addEventListener("input", () => {
  if (!started && inputEl.value.length > 0) {
    started = true;
    startTimer();
  }

  const typed = inputEl.value;
  totalTyped = typed.length;
  errors = 0;
  correctTyped = 0;

  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === currentSentence[i]) {
      correctTyped++;
    } else {
      errors++;
    }
  }

  errorsEl.textContent = String(errors);
  updateWPM();
  updateAccuracy();
  renderQuote(currentSentence, typed.length);

  if (typed === currentSentence) {
    finishTest();
  }
});

readyBtn.addEventListener("click", () => inputEl.focus());
startBtn.addEventListener("click", () => { if (!started) { inputEl.focus(); if (inputEl.value.length > 0) { started = true; startTimer(); } } });
newSentenceBtn.addEventListener("click", () => { pickNewSentence(); inputEl.focus(); });
restartBtn.addEventListener("click", () => { pickNewSentence(); inputEl.focus(); });
[easyBtn, mediumBtn, highBtn].forEach(btn => {
  btn.addEventListener("click", () => {
    setActiveLevel(btn.dataset.level);
    pickNewSentence();
    inputEl.focus();
  });
});

// ----------------- App Boot -----------------
async function boot() {
  try {
    const res = await fetch("sentences.json");
    const data = await res.json();
    banks = data.banks;

    pool.easy = buildPoolForLevel("easy", 450);
    pool.medium = buildPoolForLevel("medium", 450);
    pool.high = buildPoolForLevel("high", 450);

    setActiveLevel("easy");
    pickNewSentence();
    renderLeaderboard();

    loaderEl.classList.add("hidden");
    appEl.classList.remove("hidden");
  } catch (e) {
    quoteEl.textContent = "Failed to load sentences. Please check sentences.json.";
    console.error(e);
  }
}

window.addEventListener("load", boot);
