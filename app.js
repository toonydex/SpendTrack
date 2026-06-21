/* ═══════════════════════════════════════════
   SPENT TRACK — app.js
   Full CRUD • Categories • Charts • Budgets
   ═══════════════════════════════════════════ */

'use strict';

// ── CONSTANTS ───────────────────────────────────────────
const CATS = ['Food', 'Transport', 'Shopping', 'Housing', 'Health', 'Entertainment', 'Other'];

const CAT_META = {
  Food:          { color: '#fb7185', emoji: '🍔', bg: 'rgba(251,113,133,.18)' },
  Transport:     { color: '#60a5fa', emoji: '🚌', bg: 'rgba(96,165,250,.18)'  },
  Shopping:      { color: '#f472b6', emoji: '🛍️', bg: 'rgba(244,114,182,.18)' },
  Housing:       { color: '#34d399', emoji: '🏠', bg: 'rgba(52,211,153,.18)'  },
  Health:        { color: '#a78bfa', emoji: '💊', bg: 'rgba(167,139,250,.18)' },
  Entertainment: { color: '#fbbf24', emoji: '🎮', bg: 'rgba(251,191,36,.18)'  },
  Other:         { color: '#94a3b8', emoji: '📦', bg: 'rgba(148,163,184,.18)' },
};

const DEFAULT_BUDGETS = {
  Food: 5000, Transport: 2000, Shopping: 3000,
  Housing: 8000, Health: 2000, Entertainment: 2000, Other: 1000,
};

const LS_EXPENSES = 'st_expenses_v1';
const LS_BUDGETS  = 'st_budgets_v1';

// ── STATE ────────────────────────────────────────────────
let expenses   = lsGet(LS_EXPENSES, []);
let budgets    = lsGet(LS_BUDGETS, DEFAULT_BUDGETS);
let viewYear   = new Date().getFullYear();
let viewMonth  = new Date().getMonth();
let editId     = null;
let curFilter  = 'all';
let budgetEditing = false;
let donutInst  = null;
let trendInst  = null;

// ── LOCAL STORAGE HELPERS ────────────────────────────────
function lsGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function lsSave(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

// ── DATE HELPERS ─────────────────────────────────────────
function monthKey(y, m) { return `${y}-${String(m + 1).padStart(2, '0')}`; }
function todayISO() { return new Date().toISOString().slice(0, 10); }
function monthLabel(y, m) {
  return new Date(y, m, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
}

// ── MONEY FORMATTER ──────────────────────────────────────
function fmt(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }

// ── HTML ESCAPER ─────────────────────────────────────────
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── CURRENT MONTH EXPENSES ───────────────────────────────
function curExpenses() {
  const mk = monthKey(viewYear, viewMonth);
  return expenses.filter(e => e.date && e.date.startsWith(mk));
}

// ── CATEGORY TOTALS ──────────────────────────────────────
function catTotals() {
  const t = {};
  CATS.forEach(c => t[c] = 0);
  curExpenses().forEach(e => t[e.category] = (t[e.category] || 0) + e.amount);
  return t;
}

// ════════════════════════════════════════════════════════
//  RENDER METRICS
// ════════════════════════════════════════════════════════
function renderMetrics() {
  const exps  = curExpenses();
  const total = exps.reduce((s, e) => s + e.amount, 0);
  const totalBudget = Object.values(budgets).reduce((s, v) => s + v, 0);
  const remaining   = totalBudget - total;
  const avg   = exps.length ? total / exps.length : 0;
  const largest = exps.length ? Math.max(...exps.map(e => e.amount)) : 0;

  const el = document.getElementById('metrics');
  if (!el) return;

  el.innerHTML = `
    <div class="metric-card mc-purple">
      <div class="metric-label">Total Spent</div>
      <div class="metric-value">${fmt(total)}</div>
      <div class="metric-sub">${exps.length} transaction${exps.length !== 1 ? 's' : ''}</div>
    </div>
    <div class="metric-card mc-pink">
      <div class="metric-label">Budget Left</div>
      <div class="metric-value" style="color:${remaining < 0 ? 'var(--coral)' : 'var(--green)'}">${fmt(remaining)}</div>
      <div class="metric-sub">${remaining < 0 ? '⚠️ Over budget' : '✅ On track'}</div>
    </div>
    <div class="metric-card mc-cyan">
      <div class="metric-label">Avg per Item</div>
      <div class="metric-value">${fmt(avg)}</div>
      <div class="metric-sub">this month</div>
    </div>
    <div class="metric-card mc-amber">
      <div class="metric-label">Largest</div>
      <div class="metric-value">${fmt(largest)}</div>
      <div class="metric-sub">single expense</div>
    </div>`;
}

// ════════════════════════════════════════════════════════
//  RENDER DONUT CHART
// ════════════════════════════════════════════════════════
function renderDonut() {
  const t = catTotals();
  const labels = CATS.filter(c => t[c] > 0);
  const data   = labels.map(c => t[c]);
  const colors = labels.map(c => CAT_META[c].color);

  // legend
  const legend = document.getElementById('legend');
  if (legend) {
    legend.innerHTML = labels.length
      ? labels.map(c => `
          <div class="legend-item">
            <span class="legend-dot" style="background:${CAT_META[c].color}"></span>
            ${c}
          </div>`).join('')
      : '<span style="color:var(--text-hint);font-size:12px">No data yet</span>';
  }

  const ctx = document.getElementById('donutChart');
  if (!ctx) return;
  if (donutInst) donutInst.destroy();
  if (!labels.length) { ctx.getContext('2d').clearRect(0, 0, ctx.width, ctx.height); return; }

  donutInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data, backgroundColor: colors,
        borderWidth: 3, borderColor: '#0f0a1e',
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: i => ` ${i.label}: ${fmt(i.raw)}` } },
      },
    },
  });
}

// ════════════════════════════════════════════════════════
//  RENDER TREND CHART
// ════════════════════════════════════════════════════════
function renderTrend() {
  const months = [], totals = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(viewYear, viewMonth - i, 1);
    const mk = monthKey(d.getFullYear(), d.getMonth());
    months.push(d.toLocaleString('default', { month: 'short' }));
    totals.push(
      Math.round(expenses.filter(e => e.date && e.date.startsWith(mk)).reduce((s, e) => s + e.amount, 0))
    );
  }

  const ctx = document.getElementById('trendChart');
  if (!ctx) return;
  if (trendInst) trendInst.destroy();

  trendInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [{
        label: 'Spent',
        data: totals,
        backgroundColor: months.map((_, i) =>
          i === 5 ? 'rgba(167,139,250,1)' : 'rgba(167,139,250,0.35)'
        ),
        borderRadius: 6,
        borderSkipped: false,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: i => ` ${fmt(i.raw)}` } },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: 'rgba(240,236,255,.45)', font: { size: 11, family: 'Plus Jakarta Sans' } },
        },
        y: {
          grid: { color: 'rgba(255,255,255,.05)' },
          ticks: {
            color: 'rgba(240,236,255,.45)',
            font: { size: 11, family: 'Plus Jakarta Sans' },
            callback: v => '₹' + v.toLocaleString('en-IN'),
          },
        },
      },
    },
  });
}

// ════════════════════════════════════════════════════════
//  RENDER BUDGET BARS
// ════════════════════════════════════════════════════════
function renderBudgetBars() {
  const t = catTotals();
  const el = document.getElementById('budgetBars');
  if (!el) return;

  el.innerHTML = CATS.map(c => {
    const spent = t[c] || 0;
    const limit = budgets[c] || 1;
    const pct   = Math.min(100, Math.round((spent / limit) * 100));
    const color = pct >= 100 ? '#fb7185' : pct >= 80 ? '#fbbf24' : CAT_META[c].color;
    return `
      <div class="budget-row">
        <div class="budget-meta">
          <span class="budget-name">${CAT_META[c].emoji} ${c}</span>
          <span class="budget-nums">${fmt(spent)} / ${fmt(limit)} (${pct}%)</span>
        </div>
        <div class="bbar-bg">
          <div class="bbar-fill" style="width:${pct}%;background:${color}"></div>
        </div>
      </div>`;
  }).join('');
}

// ── BUDGET EDIT FORM ─────────────────────────────────────
function renderBudgetEdit() {
  const area = document.getElementById('budgetEditArea');
  if (!area) return;

  area.innerHTML = CATS.map(c => `
    <div class="budget-edit-row">
      <label for="budget_${c}">${CAT_META[c].emoji} ${c}</label>
      <input id="budget_${c}" type="number" min="0" step="100" value="${budgets[c]}" />
    </div>`).join('');

  CATS.forEach(c => {
    const inp = document.getElementById('budget_' + c);
    if (inp) inp.addEventListener('change', () => {
      budgets[c] = parseFloat(inp.value) || 0;
      lsSave(LS_BUDGETS, budgets);
      renderBudgetBars();
      renderMetrics();
    });
  });
}

// ════════════════════════════════════════════════════════
//  RENDER FILTER CHIPS
// ════════════════════════════════════════════════════════
function renderFilters() {
  const row = document.getElementById('filterRow');
  if (!row) return;
  const all = ['all', ...CATS];
  row.innerHTML = all.map(f => `
    <button class="filter-chip ${curFilter === f ? 'active' : ''}"
      data-filter="${f}"
      ${curFilter === f ? `style="background:${f === 'all' ? 'var(--purple-d)' : CAT_META[f]?.color || 'var(--purple-d)'}"` : ''}
    >${f === 'all' ? 'All' : CAT_META[f].emoji + ' ' + f}</button>`).join('');

  row.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      curFilter = btn.dataset.filter;
      renderFilters();
      renderList();
    });
  });
}

// ════════════════════════════════════════════════════════
//  RENDER TRANSACTION LIST
// ════════════════════════════════════════════════════════
function renderList() {
  const all = curExpenses().slice().sort((a, b) => b.date.localeCompare(a.date));
  const filtered = curFilter === 'all' ? all : all.filter(e => e.category === curFilter);
  const el = document.getElementById('expenseList');
  if (!el) return;

  if (!filtered.length) {
    el.innerHTML = `<div class="empty-state">No expenses${curFilter !== 'all' ? ' in ' + curFilter : ''} this month.<br>Tap + to add one!</div>`;
    return;
  }

  el.innerHTML = filtered.map(e => {
    const meta = CAT_META[e.category] || CAT_META.Other;
    return `
      <div class="exp-item" id="ei-${e.id}">
        <div class="cat-icon" style="background:${meta.bg}">${meta.emoji}</div>
        <div class="exp-body">
          <div class="exp-name">${esc(e.desc)}</div>
          <div class="exp-meta">${e.category} · ${e.date}${e.note ? ' · ' + esc(e.note) : ''}</div>
        </div>
        <div class="exp-right">
          <div class="exp-amount" style="color:${meta.color}">${fmt(e.amount)}</div>
          <div class="exp-acts">
            <button class="act-btn" onclick="startEdit(${e.id})" title="Edit">✏️</button>
            <button class="act-btn del" onclick="deleteExp(${e.id})" title="Delete">🗑️</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

// ════════════════════════════════════════════════════════
//  RENDER ALL
// ════════════════════════════════════════════════════════
function renderAll() {
  const lbl = document.getElementById('monthLabel');
  if (lbl) lbl.textContent = new Date(viewYear, viewMonth, 1)
    .toLocaleString('default', { month: 'short', year: 'numeric' });

  renderMetrics();
  renderDonut();
  renderTrend();
  renderBudgetBars();
  renderFilters();
  renderList();
}

// ════════════════════════════════════════════════════════
//  FORM SHEET
// ════════════════════════════════════════════════════════
function openSheet() {
  const sheet   = document.getElementById('formSheet');
  const backdrop = document.getElementById('sheetBackdrop');
  sheet.classList.remove('hidden');
  backdrop.classList.remove('hidden');
  document.getElementById('fDesc').focus();
}

function closeSheet() {
  const sheet   = document.getElementById('formSheet');
  const backdrop = document.getElementById('sheetBackdrop');
  sheet.classList.add('hidden');
  backdrop.classList.add('hidden');
  clearForm();
}

function clearForm() {
  editId = null;
  document.getElementById('fDesc').value  = '';
  document.getElementById('fAmt').value   = '';
  document.getElementById('fDate').value  = todayISO();
  document.getElementById('fCat').value   = 'Food';
  document.getElementById('fNote').value  = '';
  const title = document.getElementById('formTitle');
  const btn   = document.getElementById('saveBtn');
  if (title) title.textContent = 'Add Expense';
  if (btn)   btn.textContent   = 'Save Expense';
}

function startEdit(id) {
  const e = expenses.find(x => x.id === id);
  if (!e) return;
  editId = id;
  document.getElementById('fDesc').value = e.desc;
  document.getElementById('fAmt').value  = e.amount;
  document.getElementById('fDate').value = e.date;
  document.getElementById('fCat').value  = e.category;
  document.getElementById('fNote').value = e.note || '';
  const title = document.getElementById('formTitle');
  const btn   = document.getElementById('saveBtn');
  if (title) title.textContent = 'Edit Expense';
  if (btn)   btn.textContent   = 'Update Expense';
  openSheet();
}

function saveExpense() {
  const desc = document.getElementById('fDesc').value.trim();
  const amt  = parseFloat(document.getElementById('fAmt').value);
  const date = document.getElementById('fDate').value;
  const cat  = document.getElementById('fCat').value;
  const note = document.getElementById('fNote').value.trim();

  if (!desc || !amt || isNaN(amt) || amt <= 0 || !date) {
    // shake the save button for feedback
    const btn = document.getElementById('saveBtn');
    btn.style.transform = 'translateX(-4px)';
    setTimeout(() => btn.style.transform = 'translateX(4px)', 80);
    setTimeout(() => btn.style.transform = '', 160);
    return;
  }

  if (editId) {
    const idx = expenses.findIndex(e => e.id === editId);
    if (idx >= 0) expenses[idx] = { ...expenses[idx], desc, amount: amt, date, category: cat, note };
  } else {
    expenses.unshift({ id: Date.now(), desc, amount: amt, date, category: cat, note });
  }

  lsSave(LS_EXPENSES, expenses);
  closeSheet();
  renderAll();
}

function deleteExp(id) {
  // animate out
  const el = document.getElementById('ei-' + id);
  if (el) {
    el.style.transition = 'opacity .2s, transform .2s';
    el.style.opacity    = '0';
    el.style.transform  = 'translateX(20px)';
    setTimeout(() => {
      expenses = expenses.filter(e => e.id !== id);
      lsSave(LS_EXPENSES, expenses);
      renderAll();
    }, 200);
  } else {
    expenses = expenses.filter(e => e.id !== id);
    lsSave(LS_EXPENSES, expenses);
    renderAll();
  }
}

// ════════════════════════════════════════════════════════
//  BUDGET TOGGLE
// ════════════════════════════════════════════════════════
function toggleBudgetEdit() {
  budgetEditing = !budgetEditing;
  const area = document.getElementById('budgetEditArea');
  const btn  = document.getElementById('editBudgetBtn');
  if (!area || !btn) return;

  if (budgetEditing) {
    area.classList.remove('hidden');
    btn.textContent = '✅ Done';
    renderBudgetEdit();
  } else {
    area.classList.add('hidden');
    btn.textContent = '✏️ Edit';
  }
}

// ════════════════════════════════════════════════════════
//  MONTH NAVIGATION
// ════════════════════════════════════════════════════════
function prevMonth() {
  viewMonth--;
  if (viewMonth < 0) { viewMonth = 11; viewYear--; }
  renderAll();
}
function nextMonth() {
  viewMonth++;
  if (viewMonth > 11) { viewMonth = 0; viewYear++; }
  renderAll();
}

// ════════════════════════════════════════════════════════
//  INIT
// ════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {

  // Month nav
  document.getElementById('prevMonth')?.addEventListener('click', prevMonth);
  document.getElementById('nextMonth')?.addEventListener('click', nextMonth);

  // FAB / bottom nav add button
  document.getElementById('bnavAdd')?.addEventListener('click', () => {
    clearForm();
    openSheet();
  });

  // Budget nav button scrolls to budget section
  document.getElementById('bnavBudget')?.addEventListener('click', () => {
    document.getElementById('budgetSection')?.scrollIntoView({ behavior: 'smooth' });
  });

  // Home nav
  document.getElementById('bnavHome')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Desktop header add button (pseudo-element workaround — real button)
  const headerInner = document.querySelector('.header-inner');
  if (headerInner) {
    const desktopAdd = document.createElement('button');
    desktopAdd.className  = 'btn primary';
    desktopAdd.textContent = '+ Add';
    desktopAdd.style.cssText = 'padding:8px 18px;font-size:13px;display:none';
    desktopAdd.id = 'desktopAddBtn';
    headerInner.appendChild(desktopAdd);
    desktopAdd.addEventListener('click', () => { clearForm(); openSheet(); });
    // show on desktop
    const mq = window.matchMedia('(min-width:640px)');
    const toggle = () => { desktopAdd.style.display = mq.matches ? 'block' : 'none'; };
    mq.addEventListener('change', toggle);
    toggle();
  }

  // Form save / cancel
  document.getElementById('saveBtn')?.addEventListener('click', saveExpense);
  document.getElementById('cancelBtn')?.addEventListener('click', closeSheet);
  document.getElementById('sheetBackdrop')?.addEventListener('click', closeSheet);

  // Enter key submits form
  ['fDesc', 'fAmt', 'fDate', 'fNote'].forEach(id => {
    document.getElementById(id)?.addEventListener('keydown', e => {
      if (e.key === 'Enter') saveExpense();
    });
  });

  // Budget edit toggle
  document.getElementById('editBudgetBtn')?.addEventListener('click', toggleBudgetEdit);

  // Check if opened with ?add=1 (PWA shortcut)
  if (new URLSearchParams(location.search).get('add') === '1') {
    clearForm();
    openSheet();
  }

  // Initial render
  renderAll();
});

// ── SERVICE WORKER ───────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js')
      .catch(err => console.warn('SW registration failed:', err));
  });
}
