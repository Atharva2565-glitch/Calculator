class Calculator {
    constructor() {
        this.display = document.getElementById('display');
        this.historyDiv = document.querySelector('.history');
        this.currentInput = '';
        this.previousResult = 0;
        this.memory = 0;
        this.history = [];
        this.isResult = false;
        this.init();
    }

    init() {
        document.querySelectorAll('button').forEach(button => {
            button.addEventListener('click', () => this.handleButton(button.dataset.value));
        });

        document.addEventListener('keydown', (e) => this.handleKeyPress(e));
    }

    handleButton(value) {
        switch(value) {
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
                this.appendToDisplay(this.previousResult.toString());
                break;
            default:
                this.appendToDisplay(value);
        }
    }

    handleKeyPress(e) {
        const key = e.key;
        if (key >= '0' && key <= '9') {
            this.appendToDisplay(key);
        } else if (key === '+' || key === '-' || key === '*' || key === '/' || key === '(' || key === ')' || key === '.') {
            this.appendToDisplay(key);
        } else if (key === 'Enter' || key === '=') {
            this.calculate();
        } else if (key === 'Backspace') {
            this.backspace();
        } else if (key === 'Escape') {
            this.clearAll();
        } else if (key === 'c' || key === 'C') {
            this.clear();
        }
    }

    appendToDisplay(value) {
        if (this.isResult) {
            this.currentInput = '';
            this.isResult = false;
        }
        this.currentInput += value;
        this.updateDisplay();
    }

    updateDisplay() {
        this.display.value = this.currentInput;
    }

    clear() {
        this.currentInput = '';
        this.updateDisplay();
    }

    clearAll() {
        this.currentInput = '';
        this.previousResult = 0;
        this.history = [];
        this.updateHistory();
        this.updateDisplay();
    }

    backspace() {
        this.currentInput = this.currentInput.slice(0, -1);
        this.updateDisplay();
    }

    calculate() {
        try {
            let expression = this.currentInput;
            expression = expression.replace(/sin\(/g, 'Math.sin(');
            expression = expression.replace(/cos\(/g, 'Math.cos(');
            expression = expression.replace(/tan\(/g, 'Math.tan(');
            expression = expression.replace(/log\(/g, 'Math.log10(');
            expression = expression.replace(/ln\(/g, 'Math.log(');
            expression = expression.replace(/sqrt\(/g, 'Math.sqrt(');
            expression = expression.replace(/exp\(/g, 'Math.exp(');
            expression = expression.replace(/\^/g, '**');
            expression = expression.replace(/π/g, 'Math.PI');
            expression = expression.replace(/e/g, 'Math.E');
            expression = expression.replace(/Ans/g, this.previousResult);

            // Handle implicit multiplication
            expression = expression.replace(/(\d|\))\(/g, '$1*(');

            const result = eval(expression);
            if (isNaN(result) || !isFinite(result)) {
                throw new Error('Invalid calculation');
            }

            this.history.push(`${this.currentInput} = ${result}`);
            this.updateHistory();
            this.previousResult = result;
            this.currentInput = result.toString();
            this.isResult = true;
            this.updateDisplay();
        } catch (error) {
            this.display.value = 'Error';
            this.currentInput = '';
            this.isResult = true;
        }
    }

    memoryClear() {
        this.memory = 0;
    }

    memoryRecall() {
        this.appendToDisplay(this.memory.toString());
    }

    memoryAdd() {
        if (this.currentInput) {
            this.memory += parseFloat(this.currentInput) || 0;
        }
    }

    updateHistory() {
        if (this.history.length > 0) {
            this.historyDiv.textContent = this.history[this.history.length - 1];
        } else {
            this.historyDiv.textContent = '';
        }
    }
}

// Initialize calculator when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new Calculator();
});