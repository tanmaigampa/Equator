import './style.css';
import { Chart, ArcElement, Tooltip, Legend, DoughnutController } from 'chart.js';
import { solveForMaturity, solveForDeposit, solveForRate, solveForTenure } from './solver.js';

Chart.register(ArcElement, Tooltip, Legend, DoughnutController);

/* ================================================================
   State
   ================================================================ */
let currentMode = 'maturity';
let pieChart = null;

/* ================================================================
   DOM References
   ================================================================ */
const $ = (id) => document.getElementById(id);

const els = {
  modeSelector:   $('mode-selector'),
  fieldDeposit:   $('field-deposit'),
  fieldTenure:    $('field-tenure'),
  fieldRate:      $('field-rate'),
  fieldMaturity:  $('field-maturity'),
  inputDeposit:      $('input-deposit'),
  inputTenure:       $('input-tenure'),
  inputTenureNumber: $('input-tenure-number'),
  inputRate:         $('input-rate'),
  inputMaturity:     $('input-maturity'),
  rateValue:         $('rate-value'),
  resultLabel:    $('result-label'),
  resultValue:    $('result-value'),
  principalValue: $('principal-value'),
  interestValue:  $('interest-value'),
  validationMsg:  $('validation-msg'),
  validationText: $('validation-text'),
  chartCanvas:    $('pie-chart'),
};

/* ================================================================
   Mode Configuration
   ================================================================ */
const modeConfig = {
  maturity: {
    inputs: ['deposit', 'tenure', 'rate'],
    resultLabel: 'Maturity Amount',
    resultPrefix: '₹ ',
  },
  deposit: {
    inputs: ['maturity', 'tenure', 'rate'],
    resultLabel: 'Monthly Deposit',
    resultPrefix: '₹ ',
  },
  tenure: {
    inputs: ['maturity', 'deposit', 'rate'],
    resultLabel: 'Tenure',
    resultSuffix: ' months',
  },
  rate: {
    inputs: ['maturity', 'deposit', 'tenure'],
    resultLabel: 'Interest Rate',
    resultSuffix: ' %',
  },
};

const allFields = ['deposit', 'tenure', 'rate', 'maturity'];

/* ================================================================
   Initialise
   ================================================================ */
function init() {
  setMode('maturity');
  bindEvents();
  updateSliderFills();
  calculate();
}

/* ================================================================
   Mode Switching
   ================================================================ */
function setMode(mode) {
  currentMode = mode;

  // Update button active states
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  // Show / hide fields
  const cfg = modeConfig[mode];
  allFields.forEach((f) => {
    const field = els[`field${capitalize(f)}`];
    if (cfg.inputs.includes(f)) {
      field.classList.remove('hidden');
    } else {
      field.classList.add('hidden');
    }
  });

  // Update result label
  els.resultLabel.textContent = cfg.resultLabel;
  hideValidation();
  calculate();
}

/* ================================================================
   Events
   ================================================================ */
function bindEvents() {
  // Mode buttons
  els.modeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    setMode(btn.dataset.mode);
  });

  // Numeric inputs
  els.inputDeposit.addEventListener('input', () => { clampInput(els.inputDeposit, 0); calculate(); });
  els.inputMaturity.addEventListener('input', () => { clampInput(els.inputMaturity, 0); calculate(); });

  // Tenure: slider → number sync
  els.inputTenure.addEventListener('input', () => {
    els.inputTenureNumber.value = els.inputTenure.value;
    updateSliderFill(els.inputTenure);
    calculate();
  });

  // Tenure: number → slider sync
  els.inputTenureNumber.addEventListener('input', () => {
    let v = parseInt(els.inputTenureNumber.value);
    if (isNaN(v) || v < 1) v = 1;
    if (v > 360) v = 360;
    els.inputTenure.value = v;
    updateSliderFill(els.inputTenure);
    calculate();
  });

  els.inputRate.addEventListener('input', () => {
    els.rateValue.textContent = parseFloat(els.inputRate.value).toFixed(1);
    updateSliderFill(els.inputRate);
    calculate();
  });
}

/* ================================================================
   Calculation Engine
   ================================================================ */
function calculate() {
  const D = parseFloat(els.inputDeposit.value) || 0;
  const n = parseInt(els.inputTenure.value) || 0;
  const R = parseFloat(els.inputRate.value) || 0;
  const M = parseFloat(els.inputMaturity.value) || 0;

  let result = null;
  const cfg = modeConfig[currentMode];

  switch (currentMode) {
    case 'maturity':
      if (D <= 0 || n <= 0 || R <= 0) return showValidation('All inputs must be greater than zero.');
      result = solveForMaturity(D, n, R);
      break;

    case 'deposit':
      if (M <= 0 || n <= 0 || R <= 0) return showValidation('All inputs must be greater than zero.');
      result = solveForDeposit(M, n, R);
      if (!result) return showValidation('Cannot compute with these values.');
      break;

    case 'rate':
      if (M <= 0 || D <= 0 || n <= 0) return showValidation('All inputs must be greater than zero.');
      if (M <= D * n) return showValidation('Maturity must be greater than Monthly Deposit × Tenure for a positive interest rate.');
      result = solveForRate(M, D, n);
      if (!result) return showValidation('Cannot compute with these values.');
      break;

    case 'tenure':
      if (M <= 0 || D <= 0 || R <= 0) return showValidation('All inputs must be greater than zero.');
      result = solveForTenure(M, D, R);
      if (!result) return showValidation('No valid tenure found for these inputs.');
      break;
  }

  hideValidation();
  renderResult(result, cfg);
}

/* ================================================================
   Render Results
   ================================================================ */
function renderResult(result, cfg) {
  let value;
  if (currentMode === 'maturity') value = result.maturity;
  else if (currentMode === 'deposit') value = result.deposit;
  else if (currentMode === 'rate') value = result.rate;
  else if (currentMode === 'tenure') value = result.tenure;

  const prefix = cfg.resultPrefix || '';
  const suffix = cfg.resultSuffix || '';
  const formatted =
    currentMode === 'tenure'
      ? value
      : formatCurrency(value);

  els.resultValue.textContent = `${prefix}${formatted}${suffix}`;

  // Pulse animation
  els.resultValue.classList.remove('pulse');
  void els.resultValue.offsetWidth; // force reflow
  els.resultValue.classList.add('pulse');

  // Breakdown
  els.principalValue.textContent = `₹ ${formatCurrency(result.principal)}`;
  els.interestValue.textContent = `₹ ${formatCurrency(result.interest)}`;

  // Chart
  updateChart(result.principal, result.interest);
}

/* ================================================================
   Chart
   ================================================================ */
function updateChart(principal, interest) {
  const data = [principal, interest];

  if (pieChart) {
    pieChart.data.datasets[0].data = data;
    pieChart.update('none');
    return;
  }

  pieChart = new Chart(els.chartCanvas, {
    type: 'doughnut',
    data: {
      labels: ['Principal', 'Interest'],
      datasets: [
        {
          data,
          backgroundColor: ['#6366f1', '#34d399'],
          borderColor: 'transparent',
          borderWidth: 0,
          hoverOffset: 8,
        },
      ],
    },
    options: {
      responsive: true,
      cutout: '60%',
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: {
            color: '#9d9db8',
            font: { family: 'Inter', size: 12, weight: 500 },
            padding: 16,
            usePointStyle: true,
            pointStyleWidth: 10,
          },
        },
        tooltip: {
          backgroundColor: 'rgba(18,18,30,0.95)',
          titleColor: '#f1f1f8',
          bodyColor: '#a78bfa',
          borderColor: 'rgba(99,102,241,0.3)',
          borderWidth: 1,
          cornerRadius: 10,
          padding: 12,
          bodyFont: { family: 'Inter', weight: 600 },
          callbacks: {
            label: (ctx) => ` ₹ ${formatCurrency(ctx.parsed)}`,
          },
        },
      },
      animation: {
        animateRotate: true,
        duration: 500,
      },
    },
  });
}

/* ================================================================
   Validation UI
   ================================================================ */
function showValidation(msg) {
  els.validationText.textContent = msg;
  els.validationMsg.classList.remove('hidden');
  els.resultValue.textContent = '—';
  els.principalValue.textContent = '—';
  els.interestValue.textContent = '—';
  if (pieChart) {
    pieChart.data.datasets[0].data = [0, 0];
    pieChart.update('none');
  }
}

function hideValidation() {
  els.validationMsg.classList.add('hidden');
}

/* ================================================================
   Helpers
   ================================================================ */
function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatCurrency(val) {
  return Number(val).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function clampInput(input, min) {
  const v = parseFloat(input.value);
  if (!isNaN(v) && v < min) input.value = min;
}

function updateSliderFill(slider) {
  const pct = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
  slider.style.setProperty('--slider-fill', `${pct}%`);
}

function updateSliderFills() {
  updateSliderFill(els.inputTenure);
  updateSliderFill(els.inputRate);
}

/* ================================================================
   Boot
   ================================================================ */
init();
