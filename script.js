/*
 * Scientific Calculator
 * ---------------------
 * Expressions are evaluated with a safe tokenizer + shunting-yard
 * parser (no eval): numbers, + - * / ^ (power, right-associative),
 * postfix % (percent), parentheses with implicit multiplication,
 * functions sin/cos/tan/log10/ln/sqrt/exp, constants pi/e/Ans.
 */

const FUNCTIONS = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  log: Math.log10,
  ln: Math.log,
  sqrt: Math.sqrt,
  exp: Math.exp,
};

function tokenize(input, ansValue, vars = {}) {
  const tokens = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === " " || ch === "\t") {
      i++;
      continue;
    }

    if ((ch >= "0" && ch <= "9") || ch === ".") {
      let raw = "";
      let dots = 0;
      while (i < input.length && ((input[i] >= "0" && input[i] <= "9") || input[i] === ".")) {
        if (input[i] === ".") dots++;
        raw += input[i++];
      }
      if (dots > 1 || raw === ".") throw new Error("Invalid number: " + raw);
      tokens.push({ type: "number", value: parseFloat(raw) });
      continue;
    }

    if (ch === "π") {
      tokens.push({ type: "number", value: Math.PI });
      i++;
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let name = "";
      while (i < input.length && /[a-zA-Z]/.test(input[i])) {
        name += input[i++];
      }
      const lower = name.toLowerCase();
      if (lower === "x" && Object.prototype.hasOwnProperty.call(vars, "x")) {
        tokens.push({ type: "number", value: vars.x });
      } else if (lower === "pi") {
        tokens.push({ type: "number", value: Math.PI });
      } else if (lower === "e") {
        tokens.push({ type: "number", value: Math.E });
      } else if (lower === "ans") {
        tokens.push({ type: "number", value: ansValue });
      } else if (Object.prototype.hasOwnProperty.call(FUNCTIONS, lower)) {
        tokens.push({ type: "function", value: lower });
      } else {
        throw new Error("Unknown name: " + name);
      }
      continue;
    }

    if ("+-*/^".includes(ch)) {
      tokens.push({ type: "operator", value: ch });
      i++;
      continue;
    }
    if (ch === "%") {
      tokens.push({ type: "percent" });
      i++;
      continue;
    }
    if (ch === "(" || ch === ")") {
      tokens.push({ type: ch });
      i++;
      continue;
    }
    throw new Error("Unexpected character: " + ch);
  }
  return tokens;
}

function evaluateExpression(input, ansValue, vars = {}) {
  let tokens = tokenize(input, ansValue, vars);
  if (!tokens.length) throw new Error("Empty expression");

  // Unary +/- -> binary with an implicit 0 (e.g. "-5", "3*-2", "(-4)")
  const withZero = [];
  tokens.forEach((tok, idx) => {
    const prev = tokens[idx - 1];
    const isUnaryContext =
      !prev || prev.type === "operator" || prev.type === "(" || prev.type === "function";
    if (tok.type === "operator" && (tok.value === "-" || tok.value === "+") && isUnaryContext) {
      if (tok.value === "-") {
        withZero.push({ type: "number", value: 0 });
        withZero.push(tok);
      }
      // unary plus: drop it
    } else {
      withZero.push(tok);
    }
  });
  tokens = withZero;

  // Implicit multiplication: 2(3), 2pi, )( , 50%2, 2sin(1)
  const expanded = [];
  tokens.forEach((tok, idx) => {
    const prev = tokens[idx - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === "number" || prev.type === ")" || prev.type === "percent";
      const curStartsValue =
        tok.type === "number" || tok.type === "(" || tok.type === "function";
      if (prevEndsValue && curStartsValue) {
        expanded.push({ type: "operator", value: "*" });
      }
    }
    expanded.push(tok);
  });
  tokens = expanded;

  // Shunting-yard -> RPN
  const precedence = { "+": 2, "-": 2, "*": 3, "/": 3, "^": 4 };
  const output = [];
  const stack = [];

  for (const tok of tokens) {
    if (tok.type === "number") {
      output.push(tok);
    } else if (tok.type === "percent") {
      output.push(tok); // postfix: applies immediately to the last value
    } else if (tok.type === "function") {
      stack.push(tok);
    } else if (tok.type === "operator") {
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.type === "function") {
          output.push(stack.pop());
        } else if (
          top.type === "operator" &&
          (precedence[top.value] > precedence[tok.value] ||
            (precedence[top.value] === precedence[tok.value] && tok.value !== "^"))
        ) {
          output.push(stack.pop());
        } else {
          break;
        }
      }
      stack.push(tok);
    } else if (tok.type === "(") {
      stack.push(tok);
    } else if (tok.type === ")") {
      let foundParen = false;
      while (stack.length) {
        const top = stack.pop();
        if (top.type === "(") {
          foundParen = true;
          break;
        }
        output.push(top);
      }
      if (!foundParen) throw new Error("Mismatched parentheses");
      if (stack.length && stack[stack.length - 1].type === "function") {
        output.push(stack.pop());
      }
    }
  }
  while (stack.length) {
    const top = stack.pop();
    if (top.type === "(") throw new Error("Mismatched parentheses");
    output.push(top);
  }

  // Evaluate RPN
  const values = [];
  for (const tok of output) {
    if (tok.type === "number") {
      values.push(tok.value);
    } else if (tok.type === "percent") {
      if (!values.length) throw new Error("Misplaced %");
      values[values.length - 1] /= 100;
    } else if (tok.type === "function") {
      if (!values.length) throw new Error("Missing value for " + tok.value);
      const arg = values.pop();
      const fn = FUNCTIONS[tok.value];
      if ((tok.value === "log" || tok.value === "ln") && arg <= 0) {
        throw new Error(tok.value + " of a non-positive number");
      }
      if (tok.value === "sqrt" && arg < 0) {
        throw new Error("sqrt of a negative number");
      }
      values.push(fn(arg));
    } else {
      if (values.length < 2) throw new Error("Invalid expression");
      const b = values.pop();
      const a = values.pop();
      switch (tok.value) {
        case "+": values.push(a + b); break;
        case "-": values.push(a - b); break;
        case "*": values.push(a * b); break;
        case "/":
          if (b === 0) throw new Error("Cannot divide by zero");
          values.push(a / b);
          break;
        case "^": values.push(Math.pow(a, b)); break;
        default: throw new Error("Unknown operator: " + tok.value);
      }
    }
  }

  if (values.length !== 1) throw new Error("Invalid expression");
  return values[0];
}

class Calculator {
  constructor() {
    this.display = document.getElementById('display');
    this.historyDiv = document.querySelector('.history');
    this.historyList = document.getElementById('historyList');
    this.emptyHistory = document.getElementById('emptyHistory');
    this.graphExpr = document.getElementById('graphExpr');
    this.graphCanvas = document.getElementById('graphCanvas');
    this.graphInfo = document.getElementById('graphInfo');
    this.graphPoints = document.getElementById('graphPoints');
    this.convCategory = document.getElementById('convCategory');
    this.convAmount = document.getElementById('convAmount');
    this.convFrom = document.getElementById('convFrom');
    this.convTo = document.getElementById('convTo');
    this.convSwap = document.getElementById('convSwap');
    this.convResult = document.getElementById('convResult');
    this.convFormula = document.getElementById('convFormula');
    this.activeTool = 'calc';
    this.currentInput = '';
    this.previousResult = 0;
    this.memory = 0;
    this.history = [];
    this.isResult = false;
    this.error = false;
    this.loadPersisted();
    this.init();
    this.updateDisplay();
    this.updateHistory();
    this.renderHistory();
    this.setupTools();
  }

  init() {
    document.querySelectorAll('.buttons button').forEach(button => {
      button.addEventListener('click', () => this.handleButton(button.dataset.value));
    });

    document.addEventListener('keydown', (e) => this.handleKeyPress(e));

    if (this.historyList) {
      this.historyList.addEventListener('click', (e) => {
        const item = e.target.closest('.history-item');
        if (item) this.loadResultValue(item.dataset.value);
      });
    }
    const clearBtn = document.getElementById('clearHistoryBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.history = [];
        this.renderHistory();
        this.updateHistory();
        this.savePersisted();
      });
    }
  }

  loadPersisted() {
    try {
      const saved = JSON.parse(localStorage.getItem('calcStateV1') || 'null');
      if (saved) {
        if (Array.isArray(saved.history)) this.history = saved.history.slice(-20);
        if (typeof saved.memory === 'number') this.memory = saved.memory;
      }
    } catch (e) { /* fall back to defaults */ }
  }

  savePersisted() {
    try {
      localStorage.setItem('calcStateV1', JSON.stringify({
        history: this.history,
        memory: this.memory,
      }));
    } catch (e) { /* storage unavailable — calculator still works in-memory */ }
  }

  handleButton(value) {
    switch (value) {
      case 'AC':
        this.clearAll();
        break;
      case 'C':
        this.clear();
        break;
      case 'backspace':
        this.backspace();
        break;
      case '=':
        this.calculate();
        break;
      case 'MC':
        this.memoryClear();
        break;
      case 'MR':
        this.memoryRecall();
        break;
      case 'M+':
        this.memoryAdd();
        break;
      case 'Ans':
        this.appendToDisplay('Ans');
        break;
      case 'pi':
        this.appendToDisplay('π');
        break;
      default:
        this.appendToDisplay(value);
    }
  }

  handleKeyPress(e) {
    // Typing in Graph/Convert/Finance fields must not drive the calculator
    const tag = e.target ? e.target.tagName : '';
    if ((tag === 'INPUT' && e.target !== this.display) || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (this.activeTool !== 'calc') return;
    const key = e.key;
    if (key >= '0' && key <= '9') {
      this.appendToDisplay(key);
    } else if (key === '+' || key === '-' || key === '*' || key === '%' || key === '^' || key === '(' || key === ')' || key === '.') {
      this.appendToDisplay(key);
    } else if (key === '/') {
      e.preventDefault();
      this.appendToDisplay('/');
    } else if (key === 'x' || key === 'X') {
      this.appendToDisplay('*');
    } else if (key === 'Enter' || key === '=') {
      e.preventDefault();
      this.calculate();
    } else if (key === 'Backspace') {
      this.backspace();
    } else if (key === 'Delete') {
      this.clear();
    } else if (key === 'Escape') {
      this.clearAll();
    } else if (key === 'c' || key === 'C') {
      this.clear();
    }
  }

  appendToDisplay(value) {
    const isOperator = ['+', '-', '*', '/', '^', '%'].includes(value);
    const startsFresh = /^[0-9.]$/.test(value) || value === '(' || value === 'π' || value === 'Ans' ||
      ['sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'exp'].includes(value);

    if (this.error) {
      if (!startsFresh) return;
      this.error = false;
      this.currentInput = '';
      this.isResult = false;
    } else if (this.isResult) {
      // Operator continues from the last result; anything else starts fresh
      this.currentInput = isOperator ? this.formatNumber(this.previousResult) : '';
      this.isResult = false;
    }

    if (value === '.') {
      const segment = this.currentInput.split(/[+\-*/%^()]/).pop();
      if (segment.includes('.')) return; // one decimal point per number
    }

    if (isOperator && value !== '%') {
      const last = this.currentInput.slice(-1);
      if (last && '+-*/^'.includes(last)) {
        if (value === '-') {
          if (last === '-') return; // no double negation
          this.currentInput += value; // unary minus after an operator
          this.updateDisplay();
          return;
        }
        this.currentInput = this.currentInput.slice(0, -1) + value; // replace operator
        this.updateDisplay();
        return;
      }
    }

    this.currentInput += value;
    this.updateDisplay();
  }

  loadResultValue(text) {
    this.error = false;
    this.currentInput = String(text);
    this.isResult = true;
    this.updateDisplay();
  }

  updateDisplay() {
    this.display.value = this.currentInput;
  }

  clear() {
    this.currentInput = '';
    this.error = false;
    this.isResult = false;
    this.updateDisplay();
  }

  clearAll() {
    this.currentInput = '';
    this.previousResult = 0;
    this.error = false;
    this.isResult = false;
    this.updateDisplay();
    this.updateHistory();
  }

  backspace() {
    if (this.error) {
      this.error = false;
      this.currentInput = '';
    } else {
      this.currentInput = this.currentInput.slice(0, -1);
    }
    this.isResult = false;
    this.updateDisplay();
  }

  formatNumber(n) {
    if (!isFinite(n) || isNaN(n)) throw new Error('Invalid calculation');
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e15 || abs < 1e-9) return n.toExponential(6).replace(/\.?0+e/, 'e');
    return String(parseFloat(n.toFixed(10)));
  }

  calculate() {
    if (!this.currentInput.trim()) return;
    const expression = this.currentInput;
    try {
      const result = evaluateExpression(expression, this.previousResult);
      const formatted = this.formatNumber(result);

      this.history.push({ expression: expression, result: formatted });
      if (this.history.length > 20) this.history.shift();
      this.previousResult = result;
      this.currentInput = formatted;
      this.isResult = true;
      this.error = false;
      this.updateDisplay();
      this.updateHistory();
      this.renderHistory();
      this.savePersisted();
    } catch (error) {
      this.error = true;
      this.isResult = true;
      this.display.value = 'Error';
      this.historyDiv.textContent = expression + '  →  Error';
    }
  }

  memoryClear() {
    this.memory = 0;
    this.savePersisted();
  }

  memoryRecall() {
    this.appendToDisplay(this.formatNumber(this.memory));
  }

  memoryAdd() {
    try {
      const value = this.currentInput.trim()
        ? evaluateExpression(this.currentInput, this.previousResult)
        : 0;
      this.memory += value;
      this.savePersisted();
    } catch (e) { /* invalid expression — memory unchanged */ }
  }

  updateHistory() {
    if (this.history.length > 0) {
      const last = this.history[this.history.length - 1];
      this.historyDiv.textContent = last.expression + ' = ' + last.result;
    } else {
      this.historyDiv.textContent = '';
    }
  }

  renderHistory() {
    if (!this.historyList) return;
    this.historyList.innerHTML = '';
    if (this.emptyHistory) {
      this.emptyHistory.style.display = this.history.length ? 'none' : 'block';
    }
    this.history.forEach((entry) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.dataset.value = entry.result;
      const expr = document.createElement('span');
      expr.textContent = entry.expression + ' = ';
      const res = document.createElement('span');
      res.className = 'result';
      res.textContent = entry.result;
      btn.appendChild(expr);
      btn.appendChild(res);
      li.appendChild(btn);
      this.historyList.appendChild(li);
    });
  }

  /* ---------------- Math Lab tools (tabs) ---------------- */

  setupTools() {
    this.tabButtons = Array.from(document.querySelectorAll('.tab'));
    this.panels = {
      calc: document.getElementById('panel-calc'),
      graph: document.getElementById('panel-graph'),
      convert: document.getElementById('panel-convert'),
      finance: document.getElementById('panel-finance'),
    };
    this.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.activateTool(btn.dataset.tab));
    });
    try {
      const saved = localStorage.getItem('mathLabTabV1');
      if (saved && this.panels[saved]) this.activeTool = saved;
    } catch (e) {}
    this.applyToolVisibility();
    this.initGraph();
    this.initConverter();
    this.initFinance();
  }

  applyToolVisibility() {
    this.tabButtons.forEach((btn) => {
      const on = btn.dataset.tab === this.activeTool;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    Object.entries(this.panels).forEach(([name, panel]) => {
      if (panel) panel.hidden = name !== this.activeTool;
    });
  }

  activateTool(name) {
    if (!this.panels || !this.panels[name]) return;
    this.activeTool = name;
    this.applyToolVisibility();
    try { localStorage.setItem('mathLabTabV1', name); } catch (e) {}
    if (name === 'graph') this.drawGraph();
    if (name === 'convert') this.updateConversion();
    if (name === 'finance') this.updateFinance();
  }

  /* ---------------- Function grapher ---------------- */

  initGraph() {
    if (!this.graphExpr) return;
    const drawBtn = document.getElementById('drawGraphBtn');
    if (drawBtn) drawBtn.addEventListener('click', () => this.drawGraph());
    this.graphExpr.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.drawGraph();
      }
    });
    this.graphExpr.addEventListener('input', () => this.drawGraph());
  }

  drawGraph() {
    if (!this.graphExpr || !this.graphCanvas) return;
    const expr = this.graphExpr.value.trim();
    const canvas = this.graphCanvas;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(0, 0, W, H);

    if (!expr) {
      this.graphInfo.textContent = 'Enter a function first, e.g. x^2-4x+3';
      this.graphPoints.innerHTML = '';
      return;
    }

    try {
      evaluateExpression(expr, this.previousResult, { x: 0 });
    } catch (e) {
      this.graphInfo.textContent = 'Could not plot: ' + e.message;
      this.graphPoints.innerHTML = '';
      return;
    }

    const xmin = -10, xmax = 10, ymin = -10, ymax = 10;
    const mapX = (x) => ((x - xmin) / (xmax - xmin)) * W;
    const mapY = (y) => H - ((y - ymin) / (ymax - ymin)) * H;

    const samples = [];
    let validCount = 0;
    for (let i = 0; i <= 240; i++) {
      const x = xmin + (xmax - xmin) * (i / 240);
      let y = null;
      try {
        const v = evaluateExpression(expr, this.previousResult, { x: x });
        if (isFinite(v)) { y = v; validCount++; }
      } catch (e) { /* gap in the curve */ }
      samples.push({ x: x, y: y });
    }
    if (!validCount) {
      this.graphInfo.textContent = 'No plottable points in this range.';
      this.graphPoints.innerHTML = '';
      return;
    }

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let gx = -10; gx <= 10; gx += 2) {
      ctx.beginPath(); ctx.moveTo(mapX(gx), 0); ctx.lineTo(mapX(gx), H); ctx.stroke();
    }
    for (let gy = -10; gy <= 10; gy += 2) {
      ctx.beginPath(); ctx.moveTo(0, mapY(gy)); ctx.lineTo(W, mapY(gy)); ctx.stroke();
    }
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mapX(0), 0); ctx.lineTo(mapX(0), H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, mapY(0)); ctx.lineTo(W, mapY(0)); ctx.stroke();

    ctx.fillStyle = '#8f8a81';
    ctx.font = '11px Consolas, monospace';
    [-10, -5, 0, 5, 10].forEach((v) => {
      ctx.fillText(String(v), mapX(v) - 6, H - 8);
      ctx.fillText(String(v), 6, mapY(v) - 6);
    });

    ctx.strokeStyle = '#f04b22';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let pen = false;
    samples.forEach((s) => {
      if (s.y === null || s.y < ymin - 6 || s.y > ymax + 6) { pen = false; return; }
      const px = mapX(s.x);
      const py = mapY(Math.max(ymin, Math.min(ymax, s.y)));
      if (!pen) { ctx.moveTo(px, py); pen = true; } else { ctx.lineTo(px, py); }
    });
    ctx.stroke();

    this.graphInfo.textContent = 'f(x) = ' + expr + '  ·  shown for x in [-10, 10]';

    this.graphPoints.innerHTML = '';
    for (let xv = -5; xv <= 5; xv++) {
      let ytxt;
      try {
        ytxt = this.formatNumber(evaluateExpression(expr, this.previousResult, { x: xv }));
      } catch (e) {
        ytxt = 'undefined';
      }
      const chip = document.createElement('span');
      chip.className = 'point-chip';
      chip.textContent = 'x=' + xv + ' → ' + ytxt;
      this.graphPoints.appendChild(chip);
    }
  }

  /* ---------------- Unit converter ---------------- */

  initConverter() {
    if (!this.convCategory) return;
    this.convData = {
      length: { defFrom: 'm', defTo: 'cm', units: { mm: ['Millimetres', 0.001], cm: ['Centimetres', 0.01], m: ['Metres', 1], km: ['Kilometres', 1000], in: ['Inches', 0.0254], ft: ['Feet', 0.3048], yd: ['Yards', 0.9144], mi: ['Miles', 1609.344] } },
      mass: { defFrom: 'kg', defTo: 'g', units: { mg: ['Milligrams', 0.000001], g: ['Grams', 0.001], kg: ['Kilograms', 1], t: ['Tonnes', 1000], lb: ['Pounds', 0.45359237], oz: ['Ounces', 0.0283495] } },
      temperature: { defFrom: 'C', defTo: 'F', units: { C: ['Celsius', null], F: ['Fahrenheit', null], K: ['Kelvin', null] } },
      data: { defFrom: 'MB', defTo: 'KB', units: { B: ['Bytes', 1], KB: ['Kilobytes', 1000], MB: ['Megabytes', 1000000], GB: ['Gigabytes', 1000000000], TB: ['Terabytes', 1000000000000] } },
      area: { defFrom: 'm2', defTo: 'cm2', units: { cm2: ['Sq centimetres', 0.0001], m2: ['Sq metres', 1], ha: ['Hectares', 10000], km2: ['Sq kilometres', 1000000], ft2: ['Sq feet', 0.09290304], ac: ['Acres', 4046.8564224] } },
      time: { defFrom: 'h', defTo: 'min', units: { ms: ['Milliseconds', 0.001], s: ['Seconds', 1], min: ['Minutes', 60], h: ['Hours', 3600], d: ['Days', 86400] } },
    };

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('mathLabConvertV1') || 'null'); } catch (e) {}
    if (saved && this.convData[saved.cat]) this.convCategory.value = saved.cat;
    this.populateUnits(saved);
    if (saved && saved.amount !== undefined) this.convAmount.value = saved.amount;

    this.convCategory.addEventListener('change', () => {
      this.populateUnits(null);
      this.updateConversion();
    });
    [this.convAmount, this.convFrom, this.convTo].forEach((el) => {
      el.addEventListener('input', () => this.updateConversion());
      el.addEventListener('change', () => this.updateConversion());
    });
    this.convSwap.addEventListener('click', () => {
      const t = this.convFrom.value;
      this.convFrom.value = this.convTo.value;
      this.convTo.value = t;
      this.updateConversion();
    });
    this.updateConversion();
  }

  populateUnits(saved) {
    const data = this.convData[this.convCategory.value];
    const fill = (sel, chosen) => {
      sel.innerHTML = '';
      Object.entries(data.units).forEach(([key, u]) => {
        const o = document.createElement('option');
        o.value = key;
        o.textContent = u[0];
        sel.appendChild(o);
      });
      if (data.units[chosen]) sel.value = chosen;
    };
    const sameCat = saved && saved.cat === this.convCategory.value;
    fill(this.convFrom, sameCat ? saved.from : data.defFrom);
    fill(this.convTo, sameCat ? saved.to : data.defTo);
  }

  convertTemp(v, from, to) {
    const celsius = from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15;
    return to === 'C' ? celsius : to === 'F' ? celsius * 9 / 5 + 32 : celsius + 273.15;
  }

  updateConversion() {
    if (!this.convCategory) return;
    const cat = this.convCategory.value;
    const data = this.convData[cat];
    const amount = parseFloat(this.convAmount.value);
    const from = this.convFrom.value;
    const to = this.convTo.value;
    if (!data.units[from] || !data.units[to]) return;
    const fromName = data.units[from][0];
    const toName = data.units[to][0];

    if (isNaN(amount) || (cat !== 'temperature' && amount < 0)) {
      this.convResult.textContent = '—';
      this.convFormula.textContent = 'Enter a valid amount.';
      return;
    }

    let converted;
    if (cat === 'temperature') {
      converted = this.convertTemp(amount, from, to);
      this.convFormula.textContent = 'Converted via Celsius: °C = (°F − 32) × 5/9 · K = °C + 273.15';
    } else {
      converted = amount * data.units[from][1] / data.units[to][1];
      this.convFormula.textContent = `1 ${fromName} = ${this.formatNumber(data.units[from][1] / data.units[to][1])} ${toName}`;
    }
    try {
      this.convResult.textContent = `${this.formatNumber(converted)} ${toName}`;
    } catch (e) {
      this.convResult.textContent = '—';
    }
    try {
      localStorage.setItem('mathLabConvertV1', JSON.stringify({
        cat: cat, from: from, to: to, amount: this.convAmount.value,
      }));
    } catch (e) {}
  }

  /* ---------------- Finance tools ---------------- */

  money(v) {
    return isFinite(v)
      ? '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '—';
  }

  initFinance() {
    const panel = document.getElementById('panel-finance');
    if (!panel) return;
    const fields = ['finLoan', 'finRate', 'finYears', 'finGstAmount', 'finGstRate',
      'finPrice', 'finDiscount', 'finTax', 'finSipMonthly', 'finSipReturn', 'finSipYears'];
    try {
      const saved = JSON.parse(localStorage.getItem('mathLabFinanceV1') || 'null');
      if (saved) {
        fields.forEach((id) => {
          const el = document.getElementById(id);
          if (el && saved[id] !== undefined) el.value = saved[id];
        });
        const inc = document.getElementById('finGstInclusive');
        if (inc && saved.finGstInclusive !== undefined) inc.checked = Boolean(saved.finGstInclusive);
      }
    } catch (e) {}
    panel.addEventListener('input', () => this.updateFinance());
    this.updateFinance();
  }

  updateFinance() {
    const num = (id) => parseFloat(document.getElementById(id).value);
    const set = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    // EMI
    const P = num('finLoan'), annual = num('finRate'), years = num('finYears');
    if (isFinite(P) && P > 0 && isFinite(annual) && annual >= 0 && isFinite(years) && years > 0) {
      const r = annual / 1200, n = Math.round(years * 12);
      const emi = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
      set('finEmiOut', this.money(emi));
      set('finInterestOut', this.money(emi * n - P));
      set('finTotalOut', this.money(emi * n));
    } else {
      set('finEmiOut', '—'); set('finInterestOut', '—'); set('finTotalOut', '—');
    }

    // GST
    const gAmt = num('finGstAmount'), gRate = num('finGstRate');
    const incl = document.getElementById('finGstInclusive').checked;
    if (isFinite(gAmt) && gAmt >= 0 && isFinite(gRate) && gRate >= 0) {
      let base, tax, total;
      if (incl) {
        total = gAmt;
        base = gAmt / (1 + gRate / 100);
        tax = total - base;
      } else {
        base = gAmt;
        tax = gAmt * gRate / 100;
        total = base + tax;
      }
      set('finGstBaseOut', this.money(base));
      set('finGstTaxOut', this.money(tax));
      set('finGstTotalOut', this.money(total));
    } else {
      set('finGstBaseOut', '—'); set('finGstTaxOut', '—'); set('finGstTotalOut', '—');
    }

    // Discount + tax
    const price = num('finPrice'), disc = num('finDiscount'), taxr = num('finTax');
    if (isFinite(price) && price >= 0 && isFinite(disc) && disc >= 0 && disc <= 100 && isFinite(taxr) && taxr >= 0) {
      const sale = price * (1 - disc / 100);
      const taxAmt = sale * taxr / 100;
      set('finSaleOut', this.money(sale));
      set('finTaxAmtOut', this.money(taxAmt));
      set('finFinalOut', this.money(sale + taxAmt));
    } else {
      set('finSaleOut', '—'); set('finTaxAmtOut', '—'); set('finFinalOut', '—');
    }

    // SIP future value (monthly contribution, monthly compounding equiv.)
    const sip = num('finSipMonthly'), ret = num('finSipReturn'), sy = num('finSipYears');
    if (isFinite(sip) && sip >= 0 && isFinite(ret) && ret >= 0 && isFinite(sy) && sy > 0) {
      const r = ret / 1200, n = Math.round(sy * 12);
      const fv = r === 0 ? sip * n : sip * (((Math.pow(1 + r, n) - 1) / r) * (1 + r));
      set('finSipFutureOut', this.money(fv));
      set('finSipInvestedOut', this.money(sip * n));
      set('finSipGainsOut', this.money(fv - sip * n));
    } else {
      set('finSipFutureOut', '—'); set('finSipInvestedOut', '—'); set('finSipGainsOut', '—');
    }

    try {
      const state = {};
      ['finLoan', 'finRate', 'finYears', 'finGstAmount', 'finGstRate', 'finPrice',
       'finDiscount', 'finTax', 'finSipMonthly', 'finSipReturn', 'finSipYears'].forEach((id) => {
        state[id] = document.getElementById(id).value;
      });
      state.finGstInclusive = document.getElementById('finGstInclusive').checked;
      localStorage.setItem('mathLabFinanceV1', JSON.stringify(state));
    } catch (e) {}
  }
}

// Initialize calculator when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new Calculator();
});
