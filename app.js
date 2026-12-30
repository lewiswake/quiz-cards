(() => {
  "use strict";

  const SESSION_KEY = "pub_quiz_cards_session_v1";
  const SEEN_KEY = "pub_quiz_seen_v1";
  const MODE_KEY = "pub_quiz_answer_mode_v1";
  const SCHEME_KEY = "pub_quiz_color_scheme_v1";
  const SIZE_KEY = "pub_quiz_text_size_v1";

  const CATEGORY_META = [
    { name: "Pot Luck", color: "#2563eb" },
    { name: "Geography & Places", color: "#0284c7" },
    { name: "History & Royalty", color: "#ca8a04" },
    { name: "Science & Nature", color: "#16a34a" },
    { name: "Film, TV & Music", color: "#db2777" },
    { name: "Books, Art & Language", color: "#7c3aed" },
    { name: "Sport & Games", color: "#ea580c" },
    { name: "Food, Drink & Everyday", color: "#0d9488" },
    { name: "Quirky & Specials", color: "#4f46e5" },
  ];

  const CATEGORY_COLOR_MAP = Object.fromEntries(
    CATEGORY_META.map((c) => [c.name, c.color])
  );

  // State
  let allQuestions = [];
  let seenIds = new Set();
  let selectedDifficulty = "All";
  let currentCategory = "All";
  let deck = [];
  let currentIndex = 0;
  let answerVisible = false;
  let answerMode = "solo"; // "solo" | "host"
  let colorScheme = "system"; // "system" | "light" | "dark"
  let textSize = "normal"; // "normal" | "large" | "xl"

  // DOM
  const homeView = document.getElementById("home-view");
  const cardView = document.getElementById("card-view");
  const resumeBanner = document.getElementById("resume-banner");
  const resumeTitle = document.getElementById("resume-title");
  const resumeBtn = document.getElementById("resume-btn");
  const diffPills = document.querySelectorAll(".pill[data-diff]");
  const playAllBtn = document.getElementById("play-all-btn");
  const playAllCount = document.getElementById("play-all-count");
  const categoryGrid = document.getElementById("category-grid");
  const loadError = document.getElementById("load-error");

  const backHomeBtn = document.getElementById("back-home-btn");
  const shuffleBtn = document.getElementById("shuffle-btn");
  const cardProgress = document.getElementById("card-progress");
  const quizCard = document.getElementById("quiz-card");
  const cardDot = document.getElementById("card-dot");
  const cardCatLabel = document.getElementById("card-cat-label");
  const cardDiffBadge = document.getElementById("card-diff-badge");
  const cardTopic = document.getElementById("card-topic");
  const cardQuestion = document.getElementById("card-question");
  const answerBox = document.getElementById("answer-box");
  const cardAnswer = document.getElementById("card-answer");
  const toggleAnswerBtn = document.getElementById("toggle-answer-btn");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");

  const settingsDialog = document.getElementById("settings-dialog");
  const homeSettingsBtn = document.getElementById("home-settings-btn");
  const cardSettingsBtn = document.getElementById("card-settings-btn");
  const closeSettingsBtn = document.getElementById("close-settings-btn");
  const modeBtns = document.querySelectorAll(".seg-btn[data-mode]");
  const themeBtns = document.querySelectorAll(".seg-btn[data-theme]");
  const sizeBtns = document.querySelectorAll(".seg-btn[data-size]");
  const seenSummary = document.getElementById("seen-summary");
  const resetSeenBtn = document.getElementById("reset-seen-btn");

  function safeGet(key, fallback = null) {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota or private-browsing errors.
    }
  }

  function shuffleArray(items) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function loadSeenIds() {
    try {
      const raw = safeGet(SEEN_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveSeenIds() {
    safeSet(SEEN_KEY, JSON.stringify([...seenIds]));
    updateSeenSummary();
  }

  function markSeen(id) {
    if (!id || seenIds.has(id)) return;
    seenIds.add(id);
    saveSeenIds();
  }

  function updateSeenSummary() {
    const total = allQuestions.length;
    seenSummary.textContent = `${seenIds.size.toLocaleString()} of ${total.toLocaleString()} asked`;
    resetSeenBtn.disabled = seenIds.size === 0;
  }

  function getFilteredQuestions(category, difficulty) {
    return allQuestions.filter((item) => {
      const catOk = category === "All" || item.c === category;
      const diffOk = difficulty === "All" || item.d === difficulty;
      return catOk && diffOk;
    });
  }

  function renderHomeCounts() {
    const totalFiltered = getFilteredQuestions("All", selectedDifficulty);
    const unseenFiltered = totalFiltered.filter((q) => !seenIds.has(q.id));
    const diffLabel = selectedDifficulty === "All" ? "all difficulties" : `${selectedDifficulty} only`;
    if (seenIds.size > 0 && unseenFiltered.length < totalFiltered.length) {
      playAllCount.textContent = `${unseenFiltered.length.toLocaleString()} new of ${totalFiltered.length.toLocaleString()} (${diffLabel})`;
    } else {
      playAllCount.textContent = `${totalFiltered.length.toLocaleString()} questions (${diffLabel})`;
    }

    categoryGrid.innerHTML = "";
    for (const cat of CATEGORY_META) {
      const matching = getFilteredQuestions(cat.name, selectedDifficulty);
      if (matching.length === 0) continue;
      const unseenCount = matching.filter((q) => !seenIds.has(q.id)).length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-card";
      btn.dataset.category = cat.name;

      const dot = document.createElement("span");
      dot.className = "cat-dot";
      dot.style.backgroundColor = cat.color;
      dot.setAttribute("aria-hidden", "true");

      const nameEl = document.createElement("span");
      nameEl.className = "cat-name";
      nameEl.textContent = cat.name;

      const countEl = document.createElement("span");
      countEl.className = "cat-count";
      countEl.textContent =
        seenIds.size > 0 && unseenCount < matching.length
          ? `${unseenCount.toLocaleString()} new / ${matching.length.toLocaleString()}`
          : `${matching.length.toLocaleString()} cards`;

      btn.append(dot, nameEl, countEl);
      btn.addEventListener("click", () => startQuiz(cat.name, selectedDifficulty));
      categoryGrid.appendChild(btn);
    }
  }

  function saveSession() {
    const payload = {
      category: currentCategory,
      difficulty: selectedDifficulty,
      index: currentIndex,
      ids: deck.map((q) => q.id),
    };
    safeSet(SESSION_KEY, JSON.stringify(payload));
  }

  function loadSavedSession() {
    try {
      const raw = safeGet(SESSION_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.ids) || data.ids.length === 0) return null;
      return data;
    } catch {
      return null;
    }
  }

  function updateResumeBanner() {
    const saved = loadSavedSession();
    if (!saved) {
      resumeBanner.hidden = true;
      return;
    }
    const label = saved.category === "All" ? "All Questions" : saved.category;
    const diffText = saved.difficulty === "All" ? "" : ` · ${saved.difficulty}`;
    resumeTitle.textContent = `${label}${diffText} (Card ${saved.index + 1} of ${saved.ids.length.toLocaleString()})`;
    resumeBanner.hidden = false;
  }

  function showView(viewName) {
    const isCard = viewName === "card";
    homeView.hidden = isCard;
    cardView.hidden = !isCard;
    if (!isCard) {
      renderHomeCounts();
      updateResumeBanner();
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function applyAnswerVisibility() {
    if (answerMode === "host") {
      answerBox.hidden = false;
      toggleAnswerBtn.hidden = true;
      toggleAnswerBtn.setAttribute("aria-expanded", "true");
    } else {
      toggleAnswerBtn.hidden = false;
      answerBox.hidden = !answerVisible;
      toggleAnswerBtn.setAttribute("aria-expanded", String(answerVisible));
      toggleAnswerBtn.textContent = answerVisible ? "Hide Answer" : "Show Answer";
    }
  }

  function setAnswerVisible(visible) {
    answerVisible = visible;
    applyAnswerVisibility();
  }

  function renderCard() {
    const item = deck[currentIndex];
    if (!item) return;

    markSeen(item.id);
    cardProgress.textContent = `${currentIndex + 1} / ${deck.length.toLocaleString()}`;
    cardDot.style.backgroundColor = CATEGORY_COLOR_MAP[item.c] || "#1f5c4d";
    cardCatLabel.textContent = item.c;
    cardDiffBadge.textContent = item.d;
    cardTopic.textContent = item.t === item.c ? "" : `Round: ${item.t}`;
    cardTopic.hidden = item.t === item.c;
    cardQuestion.textContent = item.q;
    cardAnswer.textContent = item.a;

    answerVisible = false;
    applyAnswerVisibility();
    prevBtn.disabled = currentIndex === 0;
    nextBtn.disabled = currentIndex >= deck.length - 1;
    saveSession();
  }

  function buildDeck(category, difficulty) {
    const matching = getFilteredQuestions(category, difficulty);
    const unseen = matching.filter((q) => !seenIds.has(q.id));
    // Prefer unseen questions; if all in this slice were asked, fall back to full slice.
    const pool = unseen.length > 0 ? unseen : matching;
    return shuffleArray(pool);
  }

  function startQuiz(category, difficulty) {
    currentCategory = category;
    selectedDifficulty = difficulty;
    deck = buildDeck(category, difficulty);
    if (deck.length === 0) return;

    currentIndex = 0;
    showView("card");
    renderCard();
  }

  function resumeSavedQuiz() {
    const saved = loadSavedSession();
    if (!saved) return;

    const byId = new Map(allQuestions.map((q) => [q.id, q]));
    const restoredDeck = saved.ids.map((id) => byId.get(id)).filter(Boolean);
    if (restoredDeck.length === 0) return;

    currentCategory = saved.category || "All";
    selectedDifficulty = saved.difficulty || "All";
    deck = restoredDeck;
    currentIndex = Math.min(Math.max(0, saved.index || 0), deck.length - 1);
    showView("card");
    renderCard();
  }

  function goPrev() {
    if (currentIndex > 0) {
      currentIndex--;
      renderCard();
    }
  }

  function goNext() {
    if (currentIndex < deck.length - 1) {
      currentIndex++;
      renderCard();
    }
  }

  // Preferences
  function setAnswerMode(mode) {
    answerMode = mode === "host" ? "host" : "solo";
    safeSet(MODE_KEY, answerMode);
    modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === answerMode)));
    if (!cardView.hidden) {
      applyAnswerVisibility();
    }
  }

  function setColorScheme(scheme) {
    colorScheme = scheme === "light" || scheme === "dark" ? scheme : "system";
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (colorScheme === "system") {
      safeSet(SCHEME_KEY, null);
      if (meta) meta.content = "light dark";
    } else {
      safeSet(SCHEME_KEY, colorScheme);
      if (meta) meta.content = colorScheme;
    }
    themeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === colorScheme)));
  }

  function setTextSize(size) {
    textSize = size === "large" || size === "xl" ? size : "normal";
    if (textSize === "normal") {
      delete document.documentElement.dataset.textSize;
    } else {
      document.documentElement.dataset.textSize = textSize;
    }
    safeSet(SIZE_KEY, textSize);
    sizeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.size === textSize)));
  }

  function loadPreferences() {
    setAnswerMode(safeGet(MODE_KEY, "solo"));
    setColorScheme(safeGet(SCHEME_KEY, "system"));
    setTextSize(safeGet(SIZE_KEY, "normal"));
  }

  function openSettings() {
    updateSeenSummary();
    settingsDialog.showModal();
  }

  // Event listeners
  diffPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      selectedDifficulty = pill.dataset.diff;
      diffPills.forEach((p) => {
        const isActive = p === pill;
        p.classList.toggle("active", isActive);
        p.setAttribute("aria-pressed", String(isActive));
      });
      renderHomeCounts();
    });
  });

  playAllBtn.addEventListener("click", () => startQuiz("All", selectedDifficulty));
  resumeBtn.addEventListener("click", resumeSavedQuiz);
  backHomeBtn.addEventListener("click", () => showView("home"));

  shuffleBtn.addEventListener("click", () => {
    deck = buildDeck(currentCategory, selectedDifficulty);
    if (deck.length === 0) return;
    currentIndex = 0;
    renderCard();
  });

  toggleAnswerBtn.addEventListener("click", () => setAnswerVisible(!answerVisible));
  prevBtn.addEventListener("click", goPrev);
  nextBtn.addEventListener("click", goNext);

  homeSettingsBtn.addEventListener("click", openSettings);
  cardSettingsBtn.addEventListener("click", openSettings);
  closeSettingsBtn.addEventListener("click", () => settingsDialog.close());
  settingsDialog.addEventListener("click", (e) => {
    if (e.target === settingsDialog) settingsDialog.close();
  });

  modeBtns.forEach((btn) => btn.addEventListener("click", () => setAnswerMode(btn.dataset.mode)));
  themeBtns.forEach((btn) => btn.addEventListener("click", () => setColorScheme(btn.dataset.theme)));
  sizeBtns.forEach((btn) => btn.addEventListener("click", () => setTextSize(btn.dataset.size)));

  resetSeenBtn.addEventListener("click", () => {
    seenIds.clear();
    saveSeenIds();
    renderHomeCounts();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === SCHEME_KEY) {
      setColorScheme(e.newValue || "system");
    }
  });

  // Keyboard navigation
  document.addEventListener("keydown", (e) => {
    if (cardView.hidden || settingsDialog.open) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    } else if ((e.key === " " || e.key === "Enter") && answerMode === "solo") {
      if (document.activeElement === document.body) {
        e.preventDefault();
        setAnswerVisible(!answerVisible);
      }
    }
  });

  // Touch swipe navigation on the card
  let touchStartX = 0;
  let touchStartY = 0;
  quizCard.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );

  quizCard.addEventListener(
    "touchend",
    (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) goNext();
        else goPrev();
      }
    },
    { passive: true }
  );

  // Register offline Service Worker
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  // Initialize
  async function init() {
    seenIds = loadSeenIds();
    loadPreferences();
    try {
      const res = await fetch("data/questions.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      allQuestions = await res.json();
      updateSeenSummary();
      renderHomeCounts();
      updateResumeBanner();
    } catch {
      playAllCount.textContent = "Could not load questions";
      loadError.textContent =
        "Could not load data/questions.json. Serve this folder over HTTP (e.g. python3 -m http.server) rather than opening index.html as a file:// URL.";
      loadError.hidden = false;
    }
  }

  init();
})();
