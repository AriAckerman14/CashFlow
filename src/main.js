import './styles.css';
import {
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from './services/transactionService.js';
import {
  calculateBalance,
  calculateExpense,
  calculateIncome,
} from './utils/calculations.js';

const incomeCategories = ['Gaji', 'Bonus', 'Penjualan', 'Lainnya'];
const expenseCategories = ['Makan', 'Transportasi', 'Belanja', 'Tagihan', 'Lainnya'];
const themeStorageKey = 'daily-cashflow-theme';
const themeStates = ['system', 'light', 'dark'];
let transactions = [];
let editingTransactionId = null;
let deletingTransactionId = null;

function getSavedTheme() {
  const savedTheme = localStorage.getItem(themeStorageKey);

  return themeStates.includes(savedTheme) ? savedTheme : 'system';
}

function getResolvedTheme(theme) {
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  return theme;
}

function applyTheme(theme) {
  const resolvedTheme = getResolvedTheme(theme);
  const isDarkTheme = resolvedTheme === 'dark';

  document.documentElement.classList.toggle('dark', isDarkTheme);
  document.documentElement.classList.toggle('light', !isDarkTheme);
  document.body.classList.toggle('dark', isDarkTheme);
  document.body.classList.toggle('light', !isDarkTheme);
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.resolvedTheme = resolvedTheme;
}

function updateThemeButton(theme) {
  const themeButton = document.querySelector('#theme-toggle');

  if (!themeButton) {
    return;
  }

  const resolvedTheme = getResolvedTheme(theme);
  const label = theme === 'system'
    ? `System (${resolvedTheme})`
    : theme === 'dark'
      ? 'Dark'
      : 'Light';

  themeButton.textContent = label;
  themeButton.setAttribute('aria-label', `Theme saat ini ${label}`);
}

function setTheme(theme) {
  localStorage.setItem(themeStorageKey, theme);
  applyTheme(theme);
  updateThemeButton(theme);
}

function getNextTheme(theme) {
  const currentIndex = themeStates.indexOf(theme);
  const nextIndex = (currentIndex + 1) % themeStates.length;

  return themeStates[nextIndex];
}

function initializeTheme() {
  const savedTheme = getSavedTheme();

  applyTheme(savedTheme);
  updateThemeButton(savedTheme);
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(date) {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date));
}

function createSummaryCard(label, amount, tone, trend, valueId) {
  const toneClasses = {
    primary: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300',
    success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    danger: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
  };

  return `
    <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">${label}</p>
          <p id="${valueId}" class="mt-3 text-2xl font-semibold text-slate-950 dark:text-slate-50">${formatCurrency(amount)}</p>
        </div>
        <span class="rounded-full px-3 py-1 text-xs font-semibold ${toneClasses[tone]}">${trend}</span>
      </div>
    </article>
  `;
}

function createTransactionItem(transaction) {
  const isIncome = transaction.type === 'income';
  const amountClass = isIncome ? 'text-emerald-600 dark:text-emerald-300' : 'text-red-600 dark:text-red-300';
  const badgeClass = isIncome
    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
    : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300';
  const amountPrefix = isIncome ? '+' : '-';
  const transactionNote = transaction.note || 'Tanpa catatan';

  return `
    <li class="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
      <div class="flex min-w-0 items-start gap-3">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${badgeClass}" aria-hidden="true">
          ${isIncome ? 'IN' : 'EX'}
        </div>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="font-semibold text-slate-950 dark:text-slate-50">${transaction.category}</p>
            <span class="rounded-full px-2.5 py-1 text-xs font-medium ${badgeClass}">${isIncome ? 'Income' : 'Expense'}</span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">${formatDate(transaction.date)} &bull; ${transactionNote}</p>
        </div>
      </div>
      <div class="flex items-center justify-between gap-3 sm:justify-end">
        <p class="text-base font-semibold ${amountClass}">${amountPrefix}${formatCurrency(Number(transaction.amount))}</p>
        <div class="flex gap-2">
          <button type="button" data-edit-id="${transaction.id}" class="h-10 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" aria-label="Edit transaksi ${transaction.category}">
            Edit
          </button>
          <button type="button" data-delete-id="${transaction.id}" class="h-10 rounded-xl border border-red-200 px-3 text-sm font-medium text-red-600 transition hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-500/10" aria-label="Hapus transaksi ${transaction.category}">
            Hapus
          </button>
        </div>
      </div>
    </li>
  `;
}

function createCategoryOptions(categories) {
  return categories
    .map((category) => `<option value="${category}">${category}</option>`)
    .join('');
}

function createLoadingState() {
  return `
    <div class="space-y-4 p-5" aria-label="Memuat transaksi">
      ${Array.from({ length: 3 }).map(() => `
        <div class="flex animate-pulse items-center gap-3">
          <div class="h-11 w-11 rounded-2xl bg-slate-200 dark:bg-slate-800"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800"></div>
            <div class="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-800"></div>
          </div>
          <div class="h-4 w-20 rounded bg-slate-200 dark:bg-slate-800"></div>
        </div>
      `).join('')}
    </div>
  `;
}

function createEmptyState() {
  return `
    <div class="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-lg font-bold text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300" aria-hidden="true">
        +
      </div>
      <h3 class="mt-4 text-xl font-semibold text-slate-950 dark:text-slate-50">Belum ada transaksi</h3>
      <p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Tambahkan transaksi pertama Anda</p>
    </div>
  `;
}

function createErrorState() {
  return `
    <div class="flex flex-col items-center justify-center px-5 py-12 text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-lg font-bold text-red-600 dark:bg-red-500/10 dark:text-red-300" aria-hidden="true">
        !
      </div>
      <h3 class="mt-4 text-xl font-semibold text-slate-950 dark:text-slate-50">Terjadi kesalahan saat memuat data</h3>
      <button id="retry-transactions" type="button" class="mt-5 h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-950">
        Coba Lagi
      </button>
    </div>
  `;
}

function showToast(message, type = 'success') {
  const toast = document.querySelector('#toast');
  const toastColors = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200',
    error: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200',
  };

  toast.className = `fixed right-4 top-4 z-50 max-w-sm rounded-2xl border px-4 py-3 text-sm font-semibold shadow-lg transition duration-200 ${toastColors[type]}`;
  toast.textContent = message;
  toast.classList.remove('hidden');

  window.setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

function getTransactionData(form) {
  const formData = new FormData(form);

  return {
    date: formData.get('date'),
    type: formData.get('type'),
    category: formData.get('category'),
    amount: Number(formData.get('amount')),
    note: formData.get('note') || null,
  };
}

function validateTransaction(transactionData) {
  const errors = {};

  if (!transactionData.date) {
    errors.date = 'Tanggal wajib diisi';
  }

  if (!transactionData.type) {
    errors.type = 'Type wajib dipilih';
  }

  if (!transactionData.category) {
    errors.category = 'Category wajib dipilih';
  }

  if (!transactionData.amount || transactionData.amount <= 0) {
    errors.amount = 'Amount harus lebih dari 0';
  }

  return errors;
}

function setFormErrors(errors) {
  document.querySelectorAll('[data-error-for]').forEach((errorElement) => {
    const fieldName = errorElement.dataset.errorFor;
    errorElement.textContent = errors[fieldName] || '';
  });
}

function setSubmitState(isSubmitting) {
  const submitButton = document.querySelector('#transaction-submit');

  submitButton.disabled = isSubmitting;
  submitButton.textContent = isSubmitting ? 'Menyimpan...' : getSubmitButtonText();
  submitButton.classList.toggle('cursor-not-allowed', isSubmitting);
  submitButton.classList.toggle('opacity-70', isSubmitting);
}

function getSubmitButtonText() {
  return editingTransactionId ? 'Update Transaksi' : 'Simpan Transaksi';
}

function setFormMode(mode) {
  const formTitle = document.querySelector('#transaction-form-title');
  const formDescription = document.querySelector('#transaction-form-description');
  const submitButton = document.querySelector('#transaction-submit');
  const cancelButton = document.querySelector('#cancel-edit');
  const isEditMode = mode === 'edit';

  formTitle.textContent = isEditMode ? 'Edit Transaksi' : 'Tambah Transaksi';
  formDescription.textContent = isEditMode
    ? 'Perbarui detail transaksi yang dipilih.'
    : 'Simpan pemasukan atau pengeluaran harian.';
  submitButton.textContent = getSubmitButtonText();
  cancelButton.classList.toggle('hidden', !isEditMode);
}

function updateCategoryOptions(type) {
  const categorySelect = document.querySelector('#transaction-category');
  const categories = type === 'income' ? incomeCategories : expenseCategories;

  if (!type) {
    categorySelect.innerHTML = '<option value="">Pilih type terlebih dahulu</option>';
    return;
  }

  categorySelect.innerHTML = `
    <option value="">Pilih category</option>
    ${createCategoryOptions(categories)}
  `;
}

function renderTransactions(transactions) {
  const transactionList = document.querySelector('#transaction-list');

  if (transactions.length === 0) {
    transactionList.innerHTML = createEmptyState();
    return;
  }

  transactionList.innerHTML = `
    <ul>
      ${transactions.map(createTransactionItem).join('')}
    </ul>
  `;
}

function getFilteredTransactions() {
  const dateFilter = document.querySelector('#date-filter').value;
  const monthFilter = document.querySelector('#month-filter').value;

  return transactions.filter((transaction) => {
    const matchDate = !dateFilter || transaction.date === dateFilter;
    const matchMonth = !monthFilter || transaction.date.startsWith(monthFilter);

    return matchDate && matchMonth;
  });
}

function renderDashboardData(filteredTransactions) {
  renderTransactions(filteredTransactions);
  updateSummary(filteredTransactions);
}

function applyTransactionFilters() {
  const filteredTransactions = getFilteredTransactions();

  renderDashboardData(filteredTransactions);
}

function resetTransactionFilters() {
  document.querySelector('#date-filter').value = '';
  document.querySelector('#month-filter').value = '';
  applyTransactionFilters();
}

function updateSummary(transactions) {
  const totalIncome = calculateIncome(transactions);
  const totalExpense = calculateExpense(transactions);
  const currentBalance = calculateBalance(totalIncome, totalExpense);

  document.querySelector('#current-balance').textContent = formatCurrency(currentBalance);
  document.querySelector('#balance-income').textContent = formatCurrency(totalIncome);
  document.querySelector('#balance-expense').textContent = formatCurrency(totalExpense);
  document.querySelector('#summary-income').textContent = formatCurrency(totalIncome);
  document.querySelector('#summary-expense').textContent = formatCurrency(totalExpense);
  document.querySelector('#summary-balance').textContent = formatCurrency(currentBalance);
}

function fillTransactionForm(transaction) {
  transactionForm.elements.date.value = transaction.date;
  transactionForm.elements.type.value = transaction.type;
  updateCategoryOptions(transaction.type);
  transactionForm.elements.category.value = transaction.category;
  transactionForm.elements.amount.value = transaction.amount;
  transactionForm.elements.note.value = transaction.note || '';
}

function startEditTransaction(transactionId) {
  const selectedTransaction = transactions.find((transaction) => transaction.id === transactionId);

  if (!selectedTransaction) {
    showToast('Transaksi tidak ditemukan', 'error');
    return;
  }

  editingTransactionId = selectedTransaction.id;
  fillTransactionForm(selectedTransaction);
  setFormErrors({});
  setFormMode('edit');
  transactionForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetTransactionForm() {
  editingTransactionId = null;
  transactionForm.reset();
  updateCategoryOptions('');
  setFormErrors({});
  setFormMode('create');
}

function openDeleteModal(transactionId) {
  const selectedTransaction = transactions.find((transaction) => transaction.id === transactionId);

  if (!selectedTransaction) {
    showToast('Transaksi tidak ditemukan', 'error');
    return;
  }

  deletingTransactionId = selectedTransaction.id;
  document.querySelector('#delete-modal-title').textContent = `Hapus ${selectedTransaction.category}?`;
  document.querySelector('#delete-modal-description').textContent = `${formatDate(selectedTransaction.date)} - ${formatCurrency(Number(selectedTransaction.amount))}`;
  document.querySelector('#delete-modal').classList.remove('hidden');
}

function closeDeleteModal() {
  deletingTransactionId = null;
  document.querySelector('#delete-modal').classList.add('hidden');
}

function setDeleteState(isDeleting) {
  const deleteButton = document.querySelector('#confirm-delete');

  deleteButton.disabled = isDeleting;
  deleteButton.textContent = isDeleting ? 'Menghapus...' : 'Hapus';
  deleteButton.classList.toggle('cursor-not-allowed', isDeleting);
  deleteButton.classList.toggle('opacity-70', isDeleting);
}

async function confirmDeleteTransaction() {
  if (!deletingTransactionId) {
    return;
  }

  setDeleteState(true);

  try {
    await deleteTransaction(deletingTransactionId);
    closeDeleteModal();
    resetTransactionForm();
    await loadTransactions();
    showToast('Transaksi berhasil dihapus', 'success');
  } catch (error) {
    console.error(error);
    showToast('Gagal menghapus transaksi', 'error');
  } finally {
    setDeleteState(false);
  }
}

function renderTransactionsLoading() {
  document.querySelector('#transaction-list').innerHTML = createLoadingState();
}

function renderTransactionsError() {
  document.querySelector('#transaction-list').innerHTML = createErrorState();
  document.querySelector('#retry-transactions').addEventListener('click', loadTransactions);
}

const totalIncome = calculateIncome([]);
const totalExpense = calculateExpense([]);
const currentBalance = calculateBalance(totalIncome, totalExpense);

document.querySelector('#app').innerHTML = `
  <main class="min-h-screen bg-slate-50 px-4 py-5 font-sans text-slate-950 sm:px-6 lg:px-8 dark:bg-slate-950 dark:text-slate-50">
    <div id="toast" class="hidden" role="status" aria-live="polite"></div>
    <div id="delete-modal" class="hidden fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 px-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 id="delete-modal-title" class="text-xl font-semibold text-slate-950 dark:text-slate-50">Hapus transaksi?</h2>
            <p id="delete-modal-description" class="mt-2 text-sm text-slate-500 dark:text-slate-400"></p>
          </div>
          <button id="close-delete-modal" type="button" class="h-10 w-10 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800" aria-label="Tutup modal hapus">
            X
          </button>
        </div>
        <div class="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button id="cancel-delete" type="button" class="h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            Batal
          </button>
          <button id="confirm-delete" type="button" class="h-11 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:hover:bg-red-600 dark:bg-red-500 dark:hover:bg-red-400 dark:focus:ring-offset-slate-950">
            Hapus
          </button>
        </div>
      </div>
    </div>
    <div class="mx-auto flex max-w-6xl flex-col gap-6">
      <header class="flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-bold text-white shadow-sm" aria-hidden="true">DC</div>
          <div>
            <p class="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">Cashflow harian</p>
            <h1 class="text-3xl font-bold">Daily Cashflow</h1>
          </div>
        </div>
        <button id="theme-toggle" type="button" class="h-11 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800" aria-label="Ubah tema">
          System
        </button>
      </header>

      <section class="rounded-3xl border border-indigo-100 bg-indigo-600 p-6 text-white shadow-sm dark:border-indigo-500/20 dark:bg-indigo-500">
        <p class="text-sm font-medium text-indigo-100">Current Balance</p>
        <p id="current-balance" class="mt-3 text-3xl font-bold sm:text-4xl">${formatCurrency(currentBalance)}</p>
        <div class="mt-6 grid gap-3 sm:grid-cols-2">
          <div class="rounded-2xl bg-white/10 p-4">
            <p class="text-xs font-medium uppercase text-indigo-100">Income</p>
            <p id="balance-income" class="mt-2 text-xl font-semibold">${formatCurrency(totalIncome)}</p>
          </div>
          <div class="rounded-2xl bg-white/10 p-4">
            <p class="text-xs font-medium uppercase text-indigo-100">Expense</p>
            <p id="balance-expense" class="mt-2 text-xl font-semibold">${formatCurrency(totalExpense)}</p>
          </div>
        </div>
      </section>

      <section class="grid gap-4 md:grid-cols-3">
        ${createSummaryCard('Total Income', totalIncome, 'success', '+0%', 'summary-income')}
        ${createSummaryCard('Total Expense', totalExpense, 'danger', '+0%', 'summary-expense')}
        ${createSummaryCard('Balance', currentBalance, 'primary', '+0%', 'summary-balance')}
      </section>

      <section class="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <form id="transaction-form" class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 id="transaction-form-title" class="text-2xl font-semibold">Tambah Transaksi</h2>
            <p id="transaction-form-description" class="mt-1 text-sm text-slate-500 dark:text-slate-400">Simpan pemasukan atau pengeluaran harian.</p>
          </div>

          <div class="mt-5 grid gap-4">
            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Date
              <input id="transaction-date" name="date" type="date" class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50" />
              <span class="min-h-4 text-xs font-medium text-red-600 dark:text-red-300" data-error-for="date"></span>
            </label>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Type
              <select id="transaction-type" name="type" class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50">
                <option value="">Pilih type</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
              <span class="min-h-4 text-xs font-medium text-red-600 dark:text-red-300" data-error-for="type"></span>
            </label>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Category
              <select id="transaction-category" name="category" class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50">
                <option value="">Pilih type terlebih dahulu</option>
              </select>
              <span class="min-h-4 text-xs font-medium text-red-600 dark:text-red-300" data-error-for="category"></span>
            </label>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Amount
              <input id="transaction-amount" name="amount" type="number" min="1" placeholder="0" class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50" />
              <span class="min-h-4 text-xs font-medium text-red-600 dark:text-red-300" data-error-for="amount"></span>
            </label>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Note
              <textarea id="transaction-note" name="note" rows="3" placeholder="Catatan transaksi" class="resize-none rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50"></textarea>
            </label>

            <div class="mt-2 grid gap-3 sm:grid-cols-[1fr_auto]">
              <button id="transaction-submit" type="submit" class="h-11 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:hover:bg-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus:ring-offset-slate-950">
                Simpan Transaksi
              </button>
              <button id="cancel-edit" type="button" class="hidden h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                Batal
              </button>
            </div>
          </div>
        </form>

        <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div class="border-b border-slate-100 p-5 dark:border-slate-800">
            <div>
              <h2 class="text-2xl font-semibold">Riwayat Transaksi</h2>
              <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Transaksi terbaru tampil di urutan paling atas.</p>
            </div>
            <div class="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                Filter tanggal
                <input id="date-filter" type="date" class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50" />
              </label>
              <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                Filter bulan
                <input id="month-filter" type="month" class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50" />
              </label>
              <button id="reset-filter" type="button" class="self-end h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
                Reset
              </button>
            </div>
          </div>
          <div id="transaction-list"></div>
        </section>
      </section>
    </div>
  </main>
`;

const transactionForm = document.querySelector('#transaction-form');
const typeSelect = document.querySelector('#transaction-type');
const transactionList = document.querySelector('#transaction-list');
const cancelEditButton = document.querySelector('#cancel-edit');
const deleteModal = document.querySelector('#delete-modal');
const closeDeleteModalButton = document.querySelector('#close-delete-modal');
const cancelDeleteButton = document.querySelector('#cancel-delete');
const confirmDeleteButton = document.querySelector('#confirm-delete');
const dateFilter = document.querySelector('#date-filter');
const monthFilter = document.querySelector('#month-filter');
const resetFilterButton = document.querySelector('#reset-filter');
const themeToggleButton = document.querySelector('#theme-toggle');

async function loadTransactions() {
  renderTransactionsLoading();

  try {
    transactions = await fetchTransactions();
    applyTransactionFilters();
  } catch (error) {
    console.error(error);
    renderTransactionsError();
  }
}

typeSelect.addEventListener('change', (event) => {
  updateCategoryOptions(event.target.value);
});

transactionList.addEventListener('click', (event) => {
  const editButton = event.target.closest('[data-edit-id]');
  const deleteButton = event.target.closest('[data-delete-id]');

  if (editButton) {
    startEditTransaction(editButton.dataset.editId);
    return;
  }

  if (deleteButton) {
    openDeleteModal(deleteButton.dataset.deleteId);
  }
});

cancelEditButton.addEventListener('click', () => {
  resetTransactionForm();
});

closeDeleteModalButton.addEventListener('click', () => {
  closeDeleteModal();
});

cancelDeleteButton.addEventListener('click', () => {
  closeDeleteModal();
});

confirmDeleteButton.addEventListener('click', () => {
  confirmDeleteTransaction();
});

dateFilter.addEventListener('change', () => {
  applyTransactionFilters();
});

monthFilter.addEventListener('change', () => {
  applyTransactionFilters();
});

resetFilterButton.addEventListener('click', () => {
  resetTransactionFilters();
});

themeToggleButton.addEventListener('click', () => {
  const currentTheme = getSavedTheme();
  const nextTheme = getNextTheme(currentTheme);

  setTheme(nextTheme);
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (getSavedTheme() === 'system') {
    applyTheme('system');
  }
});

deleteModal.addEventListener('click', (event) => {
  if (event.target === deleteModal) {
    closeDeleteModal();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !deleteModal.classList.contains('hidden')) {
    closeDeleteModal();
  }
});

transactionForm.addEventListener('input', () => {
  const transactionData = getTransactionData(transactionForm);
  const errors = validateTransaction(transactionData);

  setFormErrors(errors);
});

transactionForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const transactionData = getTransactionData(transactionForm);
  const errors = validateTransaction(transactionData);

  setFormErrors(errors);

  if (Object.keys(errors).length > 0) {
    showToast('Periksa kembali input transaksi', 'error');
    return;
  }

  setSubmitState(true);

  try {
    if (editingTransactionId) {
      await updateTransaction(editingTransactionId, transactionData);
      showToast('Transaksi berhasil diperbarui', 'success');
    } else {
      await createTransaction(transactionData);
      showToast('Transaksi berhasil disimpan', 'success');
    }

    resetTransactionForm();
    setFormErrors({});
    await loadTransactions();
  } catch (error) {
    console.error(error);
    showToast(editingTransactionId ? 'Gagal memperbarui transaksi' : 'Gagal menyimpan transaksi', 'error');
  } finally {
    setSubmitState(false);
  }
});

initializeTheme();
loadTransactions();
