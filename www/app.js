(function () {
  'use strict';

  const STORAGE_KEYS = {
    PREFS: 'obsidian_calc_prefs_v1',
    HISTORY: 'obsidian_calc_history_v1',
  };

  const DEFAULT_PREFS = {
    theme: 'obsidian',
    keyShape: 'squircle',
    precision: '2',
    thousands: true,
    lastBadge: true,
    haptics: true,
    sound: false,
  };

  // --- State ---
  let prefs = loadPrefs();
  let history = loadHistory();
  let currentExpr = '';
  let lastNumericResult = history.length > 0 ? history[0].rawResult : 0;
  let currentNumericResult = 0;
  let evaluated = true;
  let audioCtx = null;

  // --- DOM Elements ---
  const screenCalc = document.getElementById('screen-calculator');
  const screenSettings = document.getElementById('screen-settings');
  const historyOverlay = document.getElementById('history-overlay');

  const btnHistory = document.getElementById('btn-history');
  const btnCloseHistory = document.getElementById('btn-close-history');
  const btnClearHistory = document.getElementById('btn-clear-history');
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const historyCountBadge = document.querySelector('#history-count-badge span');

  const btnBackSettings = document.getElementById('btn-back-settings');
  const btnResetDefaults = document.getElementById('btn-reset-defaults');

  const tabStandard = document.getElementById('tab-standard');
  const tabScientific = document.getElementById('tab-scientific');
  const sciRow = document.getElementById('scientific-row');

  const exprEl = document.querySelector('#calc-expression span');
  const resultEl = document.querySelector('#calc-result span');
  const lastResultBadge = document.getElementById('last-result-badge');
  const badgeEl = document.querySelector('#last-result-badge span');

  // --- Persistence ---
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PREFS);
      if (!raw) return { ...DEFAULT_PREFS };
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history.slice(0, 100)));
    } catch {
      // Ignore storage quota errors
    }
  }

  // --- Feedback (Haptics & Sound) ---
  function triggerHaptic() {
    if (!prefs.haptics) return;
    try {
      const haptics = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
      if (haptics && typeof haptics.impact === 'function') {
        haptics.impact({ style: 'LIGHT' });
        return;
      }
      if (navigator.vibrate) {
        navigator.vibrate(10);
      }
    } catch {
      // Ignore haptic errors
    }
  }

  function triggerSound() {
    if (!prefs.sound) return;
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(280, audioCtx.currentTime + 0.025);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.025);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.03);
    } catch {
      // Ignore audio errors
    }
  }

  function feedback() {
    triggerHaptic();
    triggerSound();
  }

  // --- Safe Expression Parser & Floating Point Cleanup ---
  function cleanFloat(num) {
    if (!Number.isFinite(num)) return NaN;
    if (Math.abs(num) < 1e-12) return 0;
    return Number(num.toPrecision(12));
  }

  function tokenize(expr) {
    const tokens = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let numStr = '';
        let dots = 0;
        while (i < expr.length && /[0-9.]/.test(expr[i])) {
          if (expr[i] === '.') dots++;
          if (dots > 1) throw new Error('Invalid number');
          numStr += expr[i++];
        }
        if (numStr === '.') throw new Error('Invalid number');
        tokens.push({ type: 'num', value: parseFloat(numStr) });
        continue;
      }
      if (/[a-zA-Zπ√]/.test(ch)) {
        if (ch === 'π') {
          tokens.push({ type: 'const', value: Math.PI });
          i++;
          continue;
        }
        if (ch === '√') {
          tokens.push({ type: 'func', value: 'sqrt' });
          i++;
          continue;
        }
        let ident = '';
        while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
          ident += expr[i++];
        }
        const lower = ident.toLowerCase();
        if (lower === 'pi') {
          tokens.push({ type: 'const', value: Math.PI });
        } else if (lower === 'sin' || lower === 'cos' || lower === 'sqrt') {
          tokens.push({ type: 'func', value: lower });
        } else {
          throw new Error('Unknown identifier: ' + ident);
        }
        continue;
      }
      if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '(' || ch === ')') {
        tokens.push({ type: ch, value: ch });
        i++;
        continue;
      }
      throw new Error('Unexpected character: ' + ch);
    }
    return tokens;
  }

  function evaluateExpression(rawExpr) {
    // Auto-close any open parentheses
    let balanced = rawExpr;
    let openParens = 0;
    for (const ch of balanced) {
      if (ch === '(') openParens++;
      else if (ch === ')' && openParens > 0) openParens--;
    }
    while (openParens > 0) {
      balanced += ')';
      openParens--;
    }

    const tokens = tokenize(balanced);
    if (tokens.length === 0) throw new Error('Empty expression');

    let pos = 0;
    function peek() {
      return tokens[pos];
    }
    function consume() {
      return tokens[pos++];
    }

    function parseExpr() {
      let left = parseTerm();
      while (peek() && (peek().type === '+' || peek().type === '-')) {
        const op = consume().type;
        const right = parseTerm();
        left = op === '+' ? cleanFloat(left + right) : cleanFloat(left - right);
      }
      return left;
    }

    function parseTerm() {
      let left = parseUnary();
      while (peek()) {
        const next = peek();
        if (next.type === '*' || next.type === '/') {
          consume();
          const right = parseUnary();
          if (next.type === '/') {
            if (right === 0) return NaN;
            left = cleanFloat(left / right);
          } else {
            left = cleanFloat(left * right);
          }
        } else if (next.type === '(' || next.type === 'const' || next.type === 'func') {
          // Implicit multiplication e.g. 2π, 2(3), 2sin(30)
          const right = parseUnary();
          left = cleanFloat(left * right);
        } else {
          break;
        }
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === '+') {
        consume();
        return parseUnary();
      }
      if (peek() && peek().type === '-') {
        consume();
        return cleanFloat(-parseUnary());
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');

      if (tok.type === 'num' || tok.type === 'const') {
        consume();
        return tok.value;
      }

      if (tok.type === 'func') {
        const fn = consume().value;
        let arg;
        if (peek() && peek().type === '(') {
          consume();
          arg = parseExpr();
          if (!peek() || peek().type !== ')') throw new Error('Expected )');
          consume();
        } else {
          arg = parseUnary();
        }
        if (fn === 'sin') return cleanFloat(Math.sin((arg * Math.PI) / 180));
        if (fn === 'cos') return cleanFloat(Math.cos((arg * Math.PI) / 180));
        if (fn === 'sqrt') return arg < 0 ? NaN : cleanFloat(Math.sqrt(arg));
      }

      if (tok.type === '(') {
        consume();
        const val = parseExpr();
        if (!peek() || peek().type !== ')') throw new Error('Expected )');
        consume();
        return val;
      }

      throw new Error('Unexpected token');
    }

    const result = parseExpr();
    if (pos < tokens.length) throw new Error('Trailing tokens');
    return result;
  }

  // --- Formatting ---
  function formatDisplayNumber(num) {
    if (!Number.isFinite(num)) return 'Error';
    const cleaned = cleanFloat(num);

    let formatted;
    if (prefs.precision === 'auto') {
      formatted = String(cleaned);
    } else {
      const decimals = parseInt(prefs.precision, 10) || 2;
      formatted = cleaned.toFixed(decimals);
    }

    const isNeg = formatted.startsWith('-');
    const unsigned = isNeg ? formatted.slice(1) : formatted;
    const parts = unsigned.split('.');

    if (prefs.thousands) {
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    return (isNeg ? '-' : '') + (parts.length > 1 ? parts[0] + '.' + parts[1] : parts[0]);
  }

  function formatExpression(raw) {
    if (!raw) return '0';
    return raw
      .replace(/sqrt\(/g, '√(')
      .replace(/\*/g, ' × ')
      .replace(/\//g, ' ÷ ')
      .replace(/\+/g, ' + ')
      .replace(/-/g, ' − ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // --- Settings Application ---
  const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme() {
    let resolved = prefs.theme;
    if (resolved === 'system') {
      resolved = systemDarkQuery.matches ? 'obsidian' : 'graphite';
    }
    document.documentElement.setAttribute('data-theme', resolved);
  }

  systemDarkQuery.addEventListener('change', () => {
    if (prefs.theme === 'system') applyTheme();
  });

  function applyKeyShape() {
    const keys = document.querySelectorAll('.calc-key');
    keys.forEach((btn) => {
      if (prefs.keyShape === 'circle') {
        btn.classList.remove('rounded-squircle');
        btn.classList.add('rounded-full');
      } else {
        btn.classList.remove('rounded-full');
        btn.classList.add('rounded-squircle');
      }
    });
  }

  function applyDisplayPrefs() {
    lastResultBadge.hidden = !prefs.lastBadge;
    badgeEl.textContent = 'Last: ' + formatDisplayNumber(lastNumericResult);
    if (evaluated && resultEl.textContent !== 'Error') {
      resultEl.textContent = formatDisplayNumber(currentNumericResult);
    }
  }

  function syncSettingsUI() {
    // Theme cards
    document.querySelectorAll('[data-theme-opt]').forEach((card) => {
      const active = card.getAttribute('data-theme-opt') === prefs.theme;
      card.setAttribute('aria-checked', String(active));
      const label = card.querySelector('span:last-child');
      if (active) {
        card.classList.remove('border-number-border');
        card.classList.add('border-amber-orange');
        if (label) {
          label.classList.remove('text-muted-text');
          label.classList.add('text-primary-text');
        }
      } else {
        card.classList.remove('border-amber-orange');
        card.classList.add('border-number-border');
        if (label) {
          label.classList.remove('text-primary-text');
          label.classList.add('text-muted-text');
        }
      }
    });

    // Key shape tabs
    document.querySelectorAll('[data-shape-opt]').forEach((tab) => {
      const active = tab.getAttribute('data-shape-opt') === prefs.keyShape;
      tab.setAttribute('aria-selected', String(active));
      if (active) {
        tab.classList.remove('bg-transparent', 'text-muted-text');
        tab.classList.add('bg-function-surface', 'text-primary-text');
      } else {
        tab.classList.remove('bg-function-surface', 'text-primary-text');
        tab.classList.add('bg-transparent', 'text-muted-text');
      }
    });

    // Decimal precision tabs
    document.querySelectorAll('[data-prec]').forEach((tab) => {
      const active = tab.getAttribute('data-prec') === prefs.precision;
      tab.setAttribute('aria-selected', String(active));
      if (active) {
        tab.classList.remove('bg-transparent', 'text-muted-text');
        tab.classList.add('bg-function-surface', 'text-primary-text');
      } else {
        tab.classList.remove('bg-function-surface', 'text-primary-text');
        tab.classList.add('bg-transparent', 'text-muted-text');
      }
    });

    // Toggle switches
    document.querySelectorAll('.toggle-switch[data-setting]').forEach((btn) => {
      const key = btn.getAttribute('data-setting');
      const next = Boolean(prefs[key]);
      btn.setAttribute('aria-checked', String(next));
      const knob = btn.querySelector('.toggle-knob');
      if (next) {
        btn.classList.remove('bg-function-surface');
        btn.classList.add('bg-amber-orange');
        knob.classList.remove('translate-x-0', 'bg-primary-text');
        knob.classList.add('translate-x-5', 'bg-pure-white');
      } else {
        btn.classList.remove('bg-amber-orange');
        btn.classList.add('bg-function-surface');
        knob.classList.remove('translate-x-5', 'bg-pure-white');
        knob.classList.add('translate-x-0', 'bg-primary-text');
      }
    });
  }

  function applyAllPrefs() {
    applyTheme();
    applyKeyShape();
    applyDisplayPrefs();
    syncSettingsUI();
  }

  // --- History Rendering ---
  function getDateGroupLabel(ts) {
    const d = new Date(ts);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 86400000;
    const itemDayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

    if (itemDayStart === todayStart) return 'Today';
    if (itemDayStart === yesterdayStart) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatTimeLabel(ts) {
    return new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  function renderHistory() {
    const count = history.length;
    countBadgeUpdate(count);

    if (count === 0) {
      historyList.innerHTML = '';
      historyList.hidden = true;
      historyEmpty.hidden = false;
      btnClearHistory.disabled = true;
      btnClearHistory.classList.add('opacity-40', 'cursor-not-allowed');
      return;
    }

    historyEmpty.hidden = true;
    historyList.hidden = false;
    btnClearHistory.disabled = false;
    btnClearHistory.classList.remove('opacity-40', 'cursor-not-allowed');

    const groups = new Map();
    for (const item of history) {
      const label = getDateGroupLabel(item.timestamp);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(item);
    }

    historyList.innerHTML = '';
    for (const [label, items] of groups.entries()) {
      const groupEl = document.createElement('div');
      groupEl.className = 'flex flex-col gap-gutter-xs';

      const heading = document.createElement('span');
      heading.className = 'font-label text-label-sm text-muted-text uppercase tracking-wider px-gutter-xs';
      const headingInner = document.createElement('span');
      headingInner.setAttribute('data-design-text-token', 'label-sm');
      headingInner.textContent = label;
      heading.appendChild(headingInner);
      groupEl.appendChild(heading);

      for (const item of items) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'w-full text-right p-gutter-md rounded-md bg-obsidian-black border border-display-border hover:border-number-border transition-colors duration-key-press ease-key-press flex flex-col items-end gap-gutter-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-orange';

        const exprSpan = document.createElement('span');
        exprSpan.className = 'font-expression text-body-md text-muted-text tabular-nums';
        exprSpan.setAttribute('data-design-text-token', 'body-md');
        exprSpan.textContent = formatExpression(item.expr);

        const row = document.createElement('div');
        row.className = 'w-full flex items-center justify-between gap-gutter-sm';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'font-label text-label-sm text-muted-text tabular-nums';
        timeSpan.setAttribute('data-design-text-token', 'label-sm');
        timeSpan.textContent = formatTimeLabel(item.timestamp);

        const resSpan = document.createElement('span');
        resSpan.className = 'font-display text-keypad-label font-bold text-primary-text tabular-nums';
        resSpan.setAttribute('data-design-text-token', 'keypad-label');
        resSpan.textContent = formatDisplayNumber(item.rawResult);

        row.appendChild(timeSpan);
        row.appendChild(resSpan);
        card.appendChild(exprSpan);
        card.appendChild(row);

        card.addEventListener('click', () => {
          feedback();
          currentExpr = item.expr;
          currentNumericResult = item.rawResult;
          evaluated = true;
          exprEl.textContent = formatExpression(currentExpr);
          resultEl.textContent = formatDisplayNumber(currentNumericResult);
          closeHistory();
        });

        groupEl.appendChild(card);
      }

      historyList.appendChild(groupEl);
    }
  }

  function countBadgeUpdate(count) {
    historyCountBadge.textContent = count === 1 ? '1 item' : count + ' items';
  }

  // --- Navigation ---
  function openHistory() {
    renderHistory();
    historyOverlay.hidden = false;
  }

  function closeHistory() {
    historyOverlay.hidden = true;
  }

  function openSettings() {
    closeHistory();
    syncSettingsUI();
    screenCalc.hidden = true;
    screenSettings.hidden = false;
    window.scrollTo(0, 0);
  }

  function closeSettings() {
    screenSettings.hidden = true;
    screenCalc.hidden = false;
  }

  // Long-press History button -> Settings, Tap -> History
  let historyPressTimer = null;
  let historyLongPressed = false;

  btnHistory.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    historyLongPressed = false;
    historyPressTimer = setTimeout(() => {
      historyLongPressed = true;
      feedback();
      openSettings();
    }, 500);
  });

  function cancelHistoryPress() {
    if (historyPressTimer) {
      clearTimeout(historyPressTimer);
      historyPressTimer = null;
    }
  }

  btnHistory.addEventListener('pointerup', cancelHistoryPress);
  btnHistory.addEventListener('pointerleave', cancelHistoryPress);
  btnHistory.addEventListener('pointercancel', cancelHistoryPress);

  btnHistory.addEventListener('click', (e) => {
    if (historyLongPressed) {
      e.preventDefault();
      historyLongPressed = false;
      return;
    }
    feedback();
    openHistory();
  });

  btnCloseHistory.addEventListener('click', () => {
    feedback();
    closeHistory();
  });

  historyOverlay.addEventListener('click', (e) => {
    if (e.target === historyOverlay || e.target === historyOverlay.firstElementChild) {
      closeHistory();
    }
  });

  btnClearHistory.addEventListener('click', () => {
    if (history.length === 0) return;
    feedback();
    history = [];
    saveHistory();
    renderHistory();
  });

  btnBackSettings.addEventListener('click', () => {
    feedback();
    closeSettings();
  });

  // Android Hardware Back Button
  function handleBackAction() {
    if (!screenSettings.hidden) {
      closeSettings();
      return true;
    }
    if (!historyOverlay.hidden) {
      closeHistory();
      return true;
    }
    return false;
  }

  const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (capApp && typeof capApp.addListener === 'function') {
    capApp.addListener('backButton', () => {
      if (!handleBackAction() && typeof capApp.exitApp === 'function') {
        capApp.exitApp();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') handleBackAction();
  });

  // --- Mode Tabs ---
  function setTab(mode) {
    const isSci = mode === 'scientific';
    tabStandard.setAttribute('aria-selected', String(!isSci));
    tabStandard.tabIndex = isSci ? -1 : 0;
    tabScientific.setAttribute('aria-selected', String(isSci));
    tabScientific.tabIndex = isSci ? 0 : -1;

    if (isSci) {
      tabScientific.classList.add('bg-function-surface', 'text-primary-text');
      tabScientific.classList.remove('bg-transparent', 'text-muted-text');
      tabStandard.classList.remove('bg-function-surface', 'text-primary-text');
      tabStandard.classList.add('bg-transparent', 'text-muted-text');
      sciRow.hidden = false;
    } else {
      tabStandard.classList.add('bg-function-surface', 'text-primary-text');
      tabStandard.classList.remove('bg-transparent', 'text-muted-text');
      tabScientific.classList.remove('bg-function-surface', 'text-primary-text');
      tabScientific.classList.add('bg-transparent', 'text-muted-text');
      sciRow.hidden = true;
    }
  }

  tabStandard.addEventListener('click', () => {
    feedback();
    setTab('standard');
  });
  tabScientific.addEventListener('click', () => {
    feedback();
    setTab('scientific');
  });

  // --- Calculator Input ---
  document.querySelectorAll('[data-digit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      feedback();
      const digit = btn.getAttribute('data-digit');
      if (evaluated) {
        currentExpr = digit === '.' ? '0.' : digit;
        evaluated = false;
      } else {
        // Prevent multiple dots in the current number segment
        if (digit === '.') {
          const lastSegment = currentExpr.split(/[+\-*/()]/).pop() || '';
          if (lastSegment.includes('.')) return;
          if (lastSegment === '') currentExpr += '0';
        }
        currentExpr += digit;
      }
      exprEl.textContent = formatExpression(currentExpr);
      resultEl.textContent = formatExpression(currentExpr);
    });
  });

  document.querySelectorAll('[data-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      feedback();
      const op = btn.getAttribute('data-op');
      if (evaluated) {
        const base = Number.isFinite(currentNumericResult) ? String(cleanFloat(currentNumericResult)) : '0';
        currentExpr = base + op;
        evaluated = false;
      } else if (!currentExpr) {
        currentExpr = '0' + op;
      } else {
        currentExpr = currentExpr.replace(/[+\-*/]$/, '') + op;
      }
      exprEl.textContent = formatExpression(currentExpr);
    });
  });

  document.querySelectorAll('[data-sci]').forEach((btn) => {
    btn.addEventListener('click', () => {
      feedback();
      const sci = btn.getAttribute('data-sci');
      const token = sci === 'pi' ? 'π' : sci + '(';

      if (evaluated) {
        currentExpr = token;
        evaluated = false;
      } else {
        currentExpr += token;
      }
      exprEl.textContent = formatExpression(currentExpr);
      resultEl.textContent = formatExpression(currentExpr);
    });
  });

  document.querySelector('[data-action="clear"]').addEventListener('click', () => {
    feedback();
    currentExpr = '';
    currentNumericResult = 0;
    evaluated = true;
    exprEl.textContent = '0';
    resultEl.textContent = '0';
  });

  document.querySelector('[data-action="backspace"]').addEventListener('click', () => {
    feedback();
    if (evaluated || currentExpr.length <= 1) {
      currentExpr = '';
      currentNumericResult = 0;
      exprEl.textContent = '0';
      resultEl.textContent = '0';
      evaluated = true;
    } else {
      if (currentExpr.endsWith('sqrt(')) {
        currentExpr = currentExpr.slice(0, -5);
      } else if (currentExpr.endsWith('sin(') || currentExpr.endsWith('cos(')) {
        currentExpr = currentExpr.slice(0, -4);
      } else {
        currentExpr = currentExpr.slice(0, -1);
      }
      if (!currentExpr) {
        currentNumericResult = 0;
        exprEl.textContent = '0';
        resultEl.textContent = '0';
        evaluated = true;
      } else {
        exprEl.textContent = formatExpression(currentExpr);
        resultEl.textContent = formatExpression(currentExpr);
      }
    }
  });

  document.querySelector('[data-action="negate"]').addEventListener('click', () => {
    feedback();
    if (evaluated) {
      if (!Number.isFinite(currentNumericResult)) return;
      currentNumericResult = cleanFloat(-currentNumericResult);
      currentExpr = String(currentNumericResult);
      resultEl.textContent = formatDisplayNumber(currentNumericResult);
      exprEl.textContent = formatExpression(currentExpr);
    } else if (currentExpr) {
      const val = evaluateExpression(currentExpr);
      if (Number.isFinite(val)) {
        const negated = cleanFloat(-val);
        currentNumericResult = negated;
        currentExpr = String(negated);
        resultEl.textContent = formatDisplayNumber(negated);
        exprEl.textContent = formatExpression(currentExpr);
        evaluated = true;
      }
    }
  });

  document.querySelector('[data-action="percent"]').addEventListener('click', () => {
    feedback();
    let val;
    if (evaluated) {
      val = currentNumericResult;
    } else if (currentExpr) {
      try {
        val = evaluateExpression(currentExpr);
      } catch {
        val = NaN;
      }
    } else {
      val = 0;
    }
    if (Number.isFinite(val)) {
      const pct = cleanFloat(val / 100);
      currentNumericResult = pct;
      currentExpr = String(pct);
      resultEl.textContent = formatDisplayNumber(pct);
      exprEl.textContent = formatExpression(currentExpr);
      evaluated = true;
    }
  });

  document.querySelector('[data-action="equals"]').addEventListener('click', () => {
    feedback();
    if (!currentExpr) return;
    try {
      const computed = evaluateExpression(currentExpr);
      if (!Number.isFinite(computed)) {
        resultEl.textContent = 'Error';
        evaluated = true;
        return;
      }
      if (history.length > 0) {
        lastNumericResult = history[0].rawResult;
      } else {
        lastNumericResult = currentNumericResult;
      }
      currentNumericResult = computed;
      badgeEl.textContent = 'Last: ' + formatDisplayNumber(lastNumericResult);
      exprEl.textContent = formatExpression(currentExpr);
      resultEl.textContent = formatDisplayNumber(computed);
      evaluated = true;

      history.unshift({
        id: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        expr: currentExpr,
        rawResult: computed,
        timestamp: Date.now(),
      });
      if (history.length > 100) history.length = 100;
      saveHistory();
    } catch {
      resultEl.textContent = 'Error';
      evaluated = true;
    }
  });

  // --- Settings Controls ---
  document.querySelectorAll('[data-theme-opt]').forEach((card) => {
    card.addEventListener('click', () => {
      feedback();
      prefs.theme = card.getAttribute('data-theme-opt');
      savePrefs();
      applyAllPrefs();
    });
  });

  document.querySelectorAll('[data-shape-opt]').forEach((tab) => {
    tab.addEventListener('click', () => {
      feedback();
      prefs.keyShape = tab.getAttribute('data-shape-opt');
      savePrefs();
      applyAllPrefs();
    });
  });

  document.querySelectorAll('[data-prec]').forEach((tab) => {
    tab.addEventListener('click', () => {
      feedback();
      prefs.precision = tab.getAttribute('data-prec');
      savePrefs();
      applyAllPrefs();
    });
  });

  document.querySelectorAll('.toggle-switch[data-setting]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-setting');
      prefs[key] = !prefs[key];
      feedback();
      savePrefs();
      applyAllPrefs();
    });
  });

  btnResetDefaults.addEventListener('click', () => {
    feedback();
    prefs = { ...DEFAULT_PREFS };
    savePrefs();
    applyAllPrefs();
  });

  // --- Initialize ---
  applyAllPrefs();
  renderHistory();
  if (history.length > 0) {
    lastNumericResult = history[0].rawResult;
    badgeEl.textContent = 'Last: ' + formatDisplayNumber(lastNumericResult);
  }
})();
