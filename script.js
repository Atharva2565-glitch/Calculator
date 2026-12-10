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

function tokenize(input, ansValue) {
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
      if (lower === "pi") {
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

function evaluateExpression(input, ansValue) {
  let tokens = tokenize(input, ansValue);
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
  }

  init() {
    document.querySelectorAll('button').forEach(button => {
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
}

// Initialize calculator when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new Calculator();
});
