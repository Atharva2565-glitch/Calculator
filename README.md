# Scientific Calculator

A fast, dependency-free scientific calculator in vanilla JavaScript — with a **safe expression parser (no `eval`)**, persistent history tape, memory keys and full keyboard support.

![Calculator showing 1200+850*2 = 2900 with history tape](docs/screenshot.png)

**Live demo:** https://atharva2565-glitch.github.io/Calculator/

## Features

- **Proper math precedence** — `12 + 7 * 3` correctly equals `33` (tokenizer + shunting-yard parser, right-associative `^`)
- **Scientific functions** — `sin`, `cos`, `tan`, `log` (base 10), `ln`, `√`, `exp`, powers `^`, constants `π` and `e`, and `Ans` (last result)
- **Percent key** as a true postfix percent: `200 * 10% = 20`
- **Implicit multiplication** — `2π`, `2(3+4)`, `3sin(1)` all just work
- **Smart input handling** — one decimal point per number, operator replacement (`5 + * 3` → `5 * 3`), unary minus, continue-from-result (type `+4` after `=` to keep calculating)
- **Error-proof** — divide-by-zero and invalid expressions show `Error` and recover on the next digit; `log`/`ln` of non-positive numbers and `√` of negatives are rejected with messages
- **History tape** — every calculation is listed below the keypad (last 20), click any entry to reuse its result, persisted across refreshes, with a Clear button
- **Memory keys** — `MC` / `MR` / `M+` (M+ evaluates the current expression first), also persisted
- **Full keyboard support** — digits, `+ - * / % ^ ( ) .`, `Enter`/`=` to calculate, `Backspace`, `Delete`/`C` to clear entry, `Esc` to clear all, `x` for multiply
- Accessible: ARIA labels, live-region history line, visible focus, `prefers-reduced-motion` respected

## How it works

Expressions are **never passed to `eval`**:

1. **Tokenizer** — splits input into numbers, operators, parentheses, functions (`sin`, `exp`, …), constants (`π`, `e`, `Ans`) and the `%` postfix
2. **Shunting-yard** — converts infix to RPN with correct precedence/associativity (unary minus becomes `0 - x`)
3. **RPN evaluator** — computes the result, with explicit domain checks (divide-by-zero, log/sqrt domain)

Results are formatted cleanly (trailing zeros trimmed, exponential notation only for very large/small magnitudes).

## Run locally

No build step — open `index.html` in a browser, or serve the folder:

```bash
git clone https://github.com/Atharva2565-glitch/Calculator.git
cd Calculator
python -m http.server 8000
# visit http://localhost:8000
```

## Project structure

```
index.html   # keypad layout and history panel
styles.css   # dark/orange theme
script.js    # tokenizer, shunting-yard parser, RPN evaluator, UI logic
docs/        # screenshot used above
```

## Tech

HTML · CSS · Vanilla JavaScript — no dependencies.

## Author

**Atharva Suryawanshi** — BCA student & developer
Portfolio: https://atharva2565-glitch.github.io/code-with-atharva-portfolio/

## License

MIT — see [LICENSE](LICENSE).
