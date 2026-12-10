# Atharva's Math Lab

Not just another calculator — a small **math lab** in one page: a scientific calculator with a safe expression parser, a **function grapher**, a **unit converter**, and everyday **money tools** (EMI, GST, discount, SIP). Vanilla HTML/CSS/JavaScript, no dependencies, no `eval`.

![Calculator showing 1200+850*2 = 2900 with history tape](docs/screenshot.png)

**Live demo:** https://atharva2565-glitch.github.io/Calculator/

| Tool | What it does |
|---|---|
| **Calculator** | Scientific expressions with correct precedence, persistent history tape, memory keys, full keyboard support |
| **Graph** | Plot `f(x)` (sin, cos, powers, sqrt…) on a grid with sample-value chips |
| **Convert** | Length, mass, temperature, data, area and time — with unit swap |
| **Finance** | EMI, GST (inclusive/exclusive), discount + tax, and SIP future value |

![Grapher plotting sin(x) with sample points](docs/screenshot-graph.png)

## Calculator

Expressions are evaluated by a **tokenizer + shunting-yard parser** (never `eval`):

- Operators `+ − × ÷ ^` with correct precedence and right-associative `^`
- Postfix `%` as percent (`200 * 10% = 20`), implicit multiplication (`2π`, `2(3+4)`)
- Functions `sin cos tan log ln sqrt exp`, constants `π`, `e`, `Ans`
- Smart input: one decimal point per number, operator replacement (`5 + * 3` → `5 * 3`), unary minus, continue-from-result (`2+3=` then `+4` → `9`)
- Clean errors: divide-by-zero, `log`/`ln` of non-positive, `√` of negative — shown as `Error`, next digit starts fresh
- **History tape** — last 20 calculations, click any entry to reuse its result, persisted across refreshes (with a Clear button)
- **Memory keys** `MC / MR / M+` (M+ evaluates the current expression first), also persisted

## Grapher

Type any supported expression in `x` — e.g. `x^2-4x+3`, `sin(x)`, `x^3-2x`, `sqrt(x)` — and press **Draw** (or hit Enter). The curve is sampled across `x ∈ [−10, 10]` (gaps are broken where the function is undefined), with grid/axes drawn on canvas and sample-value chips for `x = −5…5` underneath as a text alternative.

## Converter

Categories: **Length, Mass, Temperature, Data (storage), Area, Time**.
Pick a category, type an amount, choose From/To units — the result updates live, the ⇄ button swaps units, and your last conversion is remembered. Temperature correctly handles offsets (°C/°F/K via Celsius).

## Money Lab (Finance)

- **EMI** — loan, annual rate, tenure → monthly EMI, total interest, total payable. `EMI = P·r·(1+r)^n / ((1+r)^n − 1)`
- **GST** — amount + rate, with an *already includes GST* toggle → base amount, tax, total
- **Discount + Tax** — price after discount, tax on the discounted price, final price
- **SIP / Future Value** — monthly investment grown at an expected annual return (contributions at month start), with invested/gains split

All finance inputs auto-compute as you type and are remembered between visits.

## Playable by everyone

- **Keyboard-first**: type digits/operators anywhere in the Calculator tab; `Enter`/`=` calculates, `Backspace` deletes, `Delete`/`C` clears entry, `Esc` clears all, `x` multiplies
- **Screen-reader friendly**: labelled keys, `aria-live` result/history announcements, descriptive cell/button labels
- **Motion-safe**: pop animations and confetti respect `prefers-reduced-motion`
- **Touch-friendly** targets and a fully responsive layout

## Run locally

No build step:

```bash
git clone https://github.com/Atharva2565-glitch/Calculator.git
cd Calculator
python -m http.server 8000
# visit http://localhost:8000
```

## Project structure

```
index.html   # header, tool tabs, calculator / graph / converter / finance panels
styles.css   # dark orange theme, boards, panels, responsive rules
script.js    # parser + evaluator, calculator, grapher, converter, finance
docs/        # screenshots used above
```

## Tech

HTML · CSS · Vanilla JavaScript — no dependencies, no `eval`.

## Author

**Atharva Suryawanshi** — BCA student & developer
Portfolio: https://atharva2565-glitch.github.io/code-with-atharva-portfolio/

## License

MIT — see [LICENSE](LICENSE).
