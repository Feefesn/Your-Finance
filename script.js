// Configuração geral e estado da aplicação
const STORAGE_KEY = "monochrome-finance-v1";

const AppState = {
  user: null,
  transactions: [],
  categories: [],
  goals: [],
  planning: {}, // { "YYYY-MM": { budget: number } }
};

// Utilidades de data e moeda
const formatCurrency = (value) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const parseNumber = (value) => {
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const formatDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR");
};

const getMonthKey = (date) => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  return `${y}-${m}`;
};

const getYearKey = (date) => new Date(date).getFullYear().toString();

const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Persistência em localStorage
function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    // Estado inicial com algumas categorias padrão
    AppState.categories = [
      { id: uid(), name: "Geral", icon: "◎" },
      { id: uid(), name: "Salário", icon: "◻" },
      { id: uid(), name: "Alimentação", icon: "▢" },
      { id: uid(), name: "Moradia", icon: "▣" },
    ];
    return;
  }

  try {
    const parsed = JSON.parse(raw);
    Object.assign(AppState, parsed);
  } catch (e) {
    console.error("Falha ao ler localStorage", e);
  }
}

function saveState() {
  const payload = {
    user: AppState.user,
    transactions: AppState.transactions,
    categories: AppState.categories,
    goals: AppState.goals,
    planning: AppState.planning,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

// Autenticação fictícia
function initAuth() {
  const overlay = document.getElementById("authOverlay");
  const loginForm = document.getElementById("loginForm");
  const userEmailLabel = document.getElementById("userEmailLabel");
  const logoutBtn = document.getElementById("logoutBtn");

  // Se já há usuário salvo, pular login
  const storedUser = AppState.user;
  if (storedUser && storedUser.email) {
    overlay.style.display = "none";
    userEmailLabel.textContent = storedUser.email;
  }

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value.trim();
    if (!email || !password) return;

    AppState.user = { email };
    saveState();
    userEmailLabel.textContent = email;
    overlay.style.opacity = "0";
    overlay.style.pointerEvents = "none";
    setTimeout(() => (overlay.style.display = "none"), 250);
  });

  logoutBtn.addEventListener("click", () => {
    if (!confirm("Deseja realmente sair? Os dados permanecerão salvos.")) return;
    AppState.user = null;
    saveState();
    overlay.style.display = "flex";
    overlay.style.opacity = "1";
    overlay.style.pointerEvents = "auto";
  });
}

// Tema (escuro / claro)
function initTheme() {
  const themeToggle = document.getElementById("themeToggle");
  const savedTheme = localStorage.getItem(`${STORAGE_KEY}-theme`);
  const html = document.documentElement;

  if (savedTheme === "light" || savedTheme === "dark") {
    html.setAttribute("data-theme", savedTheme);
  }

  themeToggle.addEventListener("click", () => {
    const current = html.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem(`${STORAGE_KEY}-theme`, next);
  });
}

// Navegação entre seções / sidebar responsiva
function initNavigation() {
  const sidebar = document.getElementById("sidebar");
  const menuToggle = document.getElementById("menuToggle");
  const navButtons = document.querySelectorAll(".nav-item");
  const sections = document.querySelectorAll(".section");

  function setSection(id) {
    sections.forEach((s) => {
      s.classList.toggle("active", s.id === `section-${id}`);
    });
    navButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.section === id);
    });
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.section;
      setSection(id);
      if (window.innerWidth <= 900) {
        sidebar.classList.remove("open");
      }
    });
  });

  menuToggle.addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  // Rótulo do período atual no topo
  const label = document.getElementById("currentPeriodLabel");
  const now = new Date();
  const monthName = now.toLocaleString("pt-BR", { month: "long" });
  label.textContent = `${monthName} de ${now.getFullYear()}`;
}

// Chart.js - gráfico de fluxo mensal
let flowChartInstance = null;

function buildFlowChartData() {
  const byMonth = {};
  for (const tx of AppState.transactions) {
    const key = getMonthKey(tx.date);
    if (!byMonth[key]) byMonth[key] = { income: 0, expense: 0 };
    if (tx.type === "income") {
      byMonth[key].income += tx.amount;
    } else {
      byMonth[key].expense += tx.amount;
    }
  }

  const keys = Object.keys(byMonth).sort();
  const labels = keys.map((k) => {
    const [y, m] = k.split("-");
    const monthName = new Date(`${k}-01`).toLocaleString("pt-BR", {
      month: "short",
    });
    return `${monthName} ${y}`;
  });

  const incomeData = keys.map((k) => byMonth[k].income);
  const expenseData = keys.map((k) => byMonth[k].expense);

  return { labels, incomeData, expenseData };
}

function renderFlowChart() {
  const ctx = document.getElementById("flowChart");
  if (!ctx) return;

  const { labels, incomeData, expenseData } = buildFlowChartData();

  const isDark = document.documentElement.getAttribute("data-theme") !== "light";
  const gridColor = isDark
    ? "rgba(255,255,255,0.08)"
    : "rgba(0,0,0,0.12)";
  const textColor = isDark ? "#ffffff" : "#111111";

  if (flowChartInstance) {
    flowChartInstance.destroy();
  }

  flowChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Receitas",
          data: incomeData,
          backgroundColor: isDark ? "rgba(255,255,255,0.75)" : "rgba(0,0,0,0.85)",
        },
        {
          label: "Despesas",
          data: expenseData,
          backgroundColor: isDark ? "rgba(200,200,200,0.45)" : "rgba(80,80,80,0.45)",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: textColor,
          },
        },
        tooltip: {
          backgroundColor: isDark ? "#000" : "#fff",
          titleColor: textColor,
          bodyColor: textColor,
          borderColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)",
          borderWidth: 1,
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.raw || 0)}`,
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: textColor,
          },
        },
        y: {
          grid: {
            color: gridColor,
          },
          ticks: {
            color: textColor,
            callback: (val) => formatCurrency(val),
          },
        },
      },
    },
  });
}

// Cálculos de métricas principais
function computeMetrics() {
  const now = new Date();
  const currentMonthKey = getMonthKey(now);

  let balance = 0;
  let incomeThisMonth = 0;
  let expenseThisMonth = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const tx of AppState.transactions) {
    if (tx.type === "income") balance += tx.amount;
    else balance -= tx.amount;

    const txMonthKey = getMonthKey(tx.date);
    if (txMonthKey === currentMonthKey) {
      if (tx.type === "income") {
        incomeThisMonth += tx.amount;
        incomeCount++;
      } else {
        expenseThisMonth += tx.amount;
        expenseCount++;
      }
    }
  }

  const netThisMonth = incomeThisMonth - expenseThisMonth;

  return {
    balance,
    incomeThisMonth,
    expenseThisMonth,
    incomeCount,
    expenseCount,
    netThisMonth,
  };
}

function renderDashboard() {
  const {
    balance,
    incomeThisMonth,
    expenseThisMonth,
    incomeCount,
    expenseCount,
    netThisMonth,
  } = computeMetrics();

  const balanceEl = document.getElementById("metricBalance");
  const balanceDetailEl = document.getElementById("metricBalanceDetail");
  const incomeEl = document.getElementById("metricIncome");
  const incomeCountEl = document.getElementById("metricIncomeCount");
  const expenseEl = document.getElementById("metricExpense");
  const expenseCountEl = document.getElementById("metricExpenseCount");
  const summaryEl = document.getElementById("metricSummary");
  const summaryDetailEl = document.getElementById("metricSummaryDetail");

  balanceEl.textContent = formatCurrency(balance);
  balanceDetailEl.textContent = balance >= 0 ? "Saldo positivo acumulado" : "Saldo negativo acumulado";

  incomeEl.textContent = formatCurrency(incomeThisMonth);
  incomeCountEl.textContent =
    incomeCount === 0
      ? "Nenhuma receita registrada neste mês."
      : `${incomeCount} lançamento(s) de receita.`;

  expenseEl.textContent = formatCurrency(expenseThisMonth);
  expenseCountEl.textContent =
    expenseCount === 0
      ? "Nenhuma despesa registrada neste mês."
      : `${expenseCount} lançamento(s) de despesa.`;

  if (netThisMonth >= 0) {
    summaryEl.textContent = `Superávit de ${formatCurrency(netThisMonth)} neste mês.`;
    summaryDetailEl.textContent = "Receitas superam despesas no período.";
  } else {
    summaryEl.textContent = `Déficit de ${formatCurrency(Math.abs(netThisMonth))} neste mês.`;
    summaryDetailEl.textContent = "Despesas superam receitas no período.";
  }

  renderDashboardGoals();
  renderFlowChart();
}

// Gerenciamento de categorias
function renderCategoriesChips() {
  const container = document.getElementById("categoriesList");
  container.innerHTML = "";

  AppState.categories.forEach((cat) => {
    const chip = document.createElement("div");
    chip.className = "chip";

    const icon = document.createElement("span");
    icon.className = "chip-icon";
    icon.textContent = cat.icon || "◎";

    const label = document.createElement("span");
    label.textContent = cat.name;

    const removeBtn = document.createElement("button");
    removeBtn.className = "chip-remove";
    removeBtn.textContent = "✕";
    removeBtn.title = "Remover categoria";
    removeBtn.addEventListener("click", () => {
      if (!confirm("Remover esta categoria? Transações existentes manterão o texto da categoria atual.")) {
        return;
      }
      AppState.categories = AppState.categories.filter((c) => c.id !== cat.id);
      // Não removemos categorias de transações para não perder referência histórica
      saveState();
      renderCategoriesChips();
      populateCategorySelects();
    });

    chip.append(icon, label, removeBtn);
    container.appendChild(chip);
  });
}

function populateCategorySelects() {
  const selects = [
    document.getElementById("transactionCategory"),
    document.getElementById("filterCategory"),
  ];

  const cats = AppState.categories;

  selects.forEach((select, index) => {
    if (!select) return;
    const current = select.value;
    select.innerHTML = "";

    if (select.id === "filterCategory") {
      const optAll = document.createElement("option");
      optAll.value = "all";
      optAll.textContent = "Todas";
      select.appendChild(optAll);
    }

    cats.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat.id;
      opt.textContent = cat.name;
      select.appendChild(opt);
    });

    if (current) select.value = current;
  });
}

function initCategories() {
  const form = document.getElementById("categoryForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameInput = document.getElementById("categoryName");
    const iconInput = document.getElementById("categoryIcon");

    const name = nameInput.value.trim();
    if (!name) return;

    const icon = iconInput.value.trim() || "◎";
    AppState.categories.push({ id: uid(), name, icon });

    nameInput.value = "";
    iconInput.value = "";

    saveState();
    renderCategoriesChips();
    populateCategorySelects();
  });

  renderCategoriesChips();
  populateCategorySelects();
}

// Transações - filtros
const Filters = {
  type: "all",
  categoryId: "all",
  startDate: null,
  endDate: null,
};

function applyFiltersToTransactions() {
  return AppState.transactions.filter((tx) => {
    if (Filters.type !== "all" && tx.type !== Filters.type) return false;
    if (Filters.categoryId !== "all" && tx.categoryId !== Filters.categoryId) return false;

    const time = new Date(tx.date).getTime();
    if (Filters.startDate && time < Filters.startDate) return false;
    if (Filters.endDate && time > Filters.endDate) return false;

    return true;
  });
}

function renderTransactionsTable() {
  const tbody = document.getElementById("transactionsTableBody");
  tbody.innerHTML = "";

  const rows = applyFiltersToTransactions().sort(
    (a, b) => new Date(b.date) - new Date(a.date),
  );

  rows.forEach((tx) => {
    const tr = document.createElement("tr");
    if (tx.type === "expense" && tx.amount >= 1000) {
      tr.classList.add("row-expense-strong");
    }

    const tdType = document.createElement("td");
    tdType.textContent = tx.type === "income" ? "Receita" : "Despesa";

    const tdAmount = document.createElement("td");
    tdAmount.textContent = formatCurrency(tx.amount);

    const category = AppState.categories.find((c) => c.id === tx.categoryId);
    const tdCategory = document.createElement("td");
    tdCategory.textContent = category ? category.name : "-";

    const tdDate = document.createElement("td");
    tdDate.textContent = formatDate(tx.date);

    const tdDesc = document.createElement("td");
    tdDesc.textContent = tx.description || "—";

    const tdActions = document.createElement("td");
    tdActions.style.textAlign = "right";

    const editBtn = document.createElement("button");
    editBtn.className = "btn ghost small";
    editBtn.textContent = "Editar";
    editBtn.addEventListener("click", () => openTransactionModal(tx));

    const delBtn = document.createElement("button");
    delBtn.className = "btn ghost small";
    delBtn.textContent = "Excluir";
    delBtn.addEventListener("click", () => {
      if (!confirm("Deseja excluir esta transação?")) return;
      AppState.transactions = AppState.transactions.filter((t) => t.id !== tx.id);
      saveState();
      renderAll();
    });

    tdActions.append(editBtn, delBtn);

    tr.append(tdType, tdAmount, tdCategory, tdDate, tdDesc, tdActions);
    tbody.appendChild(tr);
  });
}

function initTransactionFilters() {
  const filterType = document.getElementById("filterType");
  const filterCategory = document.getElementById("filterCategory");
  const filterStartDate = document.getElementById("filterStartDate");
  const filterEndDate = document.getElementById("filterEndDate");
  const applyBtn = document.getElementById("applyFiltersBtn");
  const clearBtn = document.getElementById("clearFiltersBtn");

  applyBtn.addEventListener("click", () => {
    Filters.type = filterType.value;
    Filters.categoryId = filterCategory.value;
    Filters.startDate = filterStartDate.value
      ? new Date(filterStartDate.value).setHours(0, 0, 0, 0)
      : null;
    Filters.endDate = filterEndDate.value
      ? new Date(filterEndDate.value).setHours(23, 59, 59, 999)
      : null;

    renderTransactionsTable();
  });

  clearBtn.addEventListener("click", () => {
    filterType.value = "all";
    filterCategory.value = "all";
    filterStartDate.value = "";
    filterEndDate.value = "";
    Filters.type = "all";
    Filters.categoryId = "all";
    Filters.startDate = null;
    Filters.endDate = null;
    renderTransactionsTable();
  });
}

// Modais genéricos
function initModals() {
  document.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", () => {
      const modal = el.closest(".modal") || document.querySelector(el.dataset.closeModal || "");
      if (modal) modal.classList.remove("open");
    });
  });
}

// Modal de transação
function openTransactionModal(tx = null) {
  const modal = document.getElementById("transactionModal");
  const title = document.getElementById("transactionModalTitle");
  const idInput = document.getElementById("transactionId");
  const typeInput = document.getElementById("transactionType");
  const amountInput = document.getElementById("transactionAmount");
  const categoryInput = document.getElementById("transactionCategory");
  const dateInput = document.getElementById("transactionDate");
  const descInput = document.getElementById("transactionDescription");

  if (tx) {
    title.textContent = "Editar transação";
    idInput.value = tx.id;
    typeInput.value = tx.type;
    amountInput.value = tx.amount;
    categoryInput.value = tx.categoryId;
    dateInput.value = tx.date;
    descInput.value = tx.description || "";
  } else {
    title.textContent = "Nova transação";
    idInput.value = "";
    typeInput.value = "income";
    amountInput.value = "";
    const defaultCat = AppState.categories[0];
    categoryInput.value = defaultCat ? defaultCat.id : "";
    dateInput.value = new Date().toISOString().slice(0, 10);
    descInput.value = "";
  }

  modal.classList.add("open");
}

function initTransactions() {
  const newBtn = document.getElementById("newTransactionBtn");
  newBtn.addEventListener("click", () => openTransactionModal());

  const form = document.getElementById("transactionForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("transactionId").value;
    const type = document.getElementById("transactionType").value;
    const amount = parseNumber(document.getElementById("transactionAmount").value);
    const categoryId = document.getElementById("transactionCategory").value;
    const date = document.getElementById("transactionDate").value;
    const description = document.getElementById("transactionDescription").value.trim();

    if (!amount || !date || !categoryId) return;

    if (id) {
      const tx = AppState.transactions.find((t) => t.id === id);
      if (tx) {
        tx.type = type;
        tx.amount = amount;
        tx.categoryId = categoryId;
        tx.date = date;
        tx.description = description;
      }
    } else {
      AppState.transactions.push({
        id: uid(),
        type,
        amount,
        categoryId,
        date,
        description,
      });
    }

    saveState();
    document.getElementById("transactionModal").classList.remove("open");
    renderAll();
  });

  initTransactionFilters();
  renderTransactionsTable();
}

// Metas financeiras
function computeGoalProgress(goal) {
  // Progresso baseado no saldo atual em relação ao alvo
  const { balance } = computeMetrics();
  if (!goal.targetAmount || goal.targetAmount <= 0) return 0;
  const progress = balance / goal.targetAmount;
  return Math.max(0, Math.min(1, progress));
}

function renderGoalsList() {
  const container = document.getElementById("goalsList");
  container.innerHTML = "";

  if (AppState.goals.length === 0) {
    container.textContent = "Nenhuma meta cadastrada ainda.";
    return;
  }

  AppState.goals
    .slice()
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .forEach((goal) => {
      const item = document.createElement("div");
      item.className = "goal-item";

      const header = document.createElement("div");
      header.className = "goal-header";

      const name = document.createElement("span");
      name.className = "goal-name";
      name.textContent = goal.name;

      const deadline = document.createElement("span");
      deadline.className = "goal-deadline";
      deadline.textContent = `Prazo: ${formatDate(goal.deadline)}`;

      header.append(name, deadline);

      const progressBar = document.createElement("div");
      progressBar.className = "goal-progress-bar";

      const inner = document.createElement("div");
      inner.className = "goal-progress-inner";

      const pct = computeGoalProgress(goal);
      inner.style.width = `${(pct * 100).toFixed(0)}%`;

      progressBar.appendChild(inner);

      const status = document.createElement("div");
      status.className = "goal-status";
      const pctLabel = document.createElement("span");
      pctLabel.textContent = `${(pct * 100).toFixed(0)}% concluído`;

      const valueLabel = document.createElement("span");
      valueLabel.textContent = `${formatCurrency(
        goal.targetAmount,
      )} até ${formatDate(goal.deadline)}`;

      status.append(pctLabel, valueLabel);

      const actions = document.createElement("div");
      actions.style.marginTop = "6px";
      actions.style.display = "flex";
      actions.style.justifyContent = "flex-end";
      actions.style.gap = "6px";

      const editBtn = document.createElement("button");
      editBtn.className = "btn ghost small";
      editBtn.textContent = "Editar";
      editBtn.addEventListener("click", () => openGoalModal(goal));

      const delBtn = document.createElement("button");
      delBtn.className = "btn ghost small";
      delBtn.textContent = "Remover";
      delBtn.addEventListener("click", () => {
        if (!confirm("Remover esta meta?")) return;
        AppState.goals = AppState.goals.filter((g) => g.id !== goal.id);
        saveState();
        renderAll();
      });

      actions.append(editBtn, delBtn);

      item.append(header, progressBar, status, actions);
      container.appendChild(item);
    });
}

function renderDashboardGoals() {
  const container = document.getElementById("dashboardGoalsList");
  container.innerHTML = "";

  const runningGoals = AppState.goals.slice(0, 3);
  if (runningGoals.length === 0) {
    container.textContent = "Nenhuma meta em andamento.";
    return;
  }

  runningGoals.forEach((goal) => {
    const item = document.createElement("div");
    item.className = "goal-item";

    const header = document.createElement("div");
    header.className = "goal-header";

    const name = document.createElement("span");
    name.className = "goal-name";
    name.textContent = goal.name;

    const deadline = document.createElement("span");
    deadline.className = "goal-deadline";
    deadline.textContent = formatDate(goal.deadline);

    header.append(name, deadline);

    const progressBar = document.createElement("div");
    progressBar.className = "goal-progress-bar";

    const inner = document.createElement("div");
    inner.className = "goal-progress-inner";
    const pct = computeGoalProgress(goal);
    inner.style.width = `${(pct * 100).toFixed(0)}%`;

    progressBar.appendChild(inner);

    const status = document.createElement("div");
    status.className = "goal-status";
    status.textContent = `${(pct * 100).toFixed(0)}%`;

    item.append(header, progressBar, status);
    container.appendChild(item);
  });
}

// Modal de meta
function openGoalModal(goal = null) {
  const modal = document.getElementById("goalModal");
  const title = document.getElementById("goalModalTitle");
  const idInput = document.getElementById("goalId");
  const nameInput = document.getElementById("goalName");
  const targetInput = document.getElementById("goalTarget");
  const deadlineInput = document.getElementById("goalDeadline");

  if (goal) {
    title.textContent = "Editar meta";
    idInput.value = goal.id;
    nameInput.value = goal.name;
    targetInput.value = goal.targetAmount;
    deadlineInput.value = goal.deadline;
  } else {
    title.textContent = "Nova meta";
    idInput.value = "";
    nameInput.value = "";
    targetInput.value = "";
    deadlineInput.value = new Date().toISOString().slice(0, 10);
  }

  modal.classList.add("open");
}

function initGoals() {
  const newGoalBtn = document.getElementById("newGoalBtn");
  newGoalBtn.addEventListener("click", () => openGoalModal());

  const form = document.getElementById("goalForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("goalId").value;
    const name = document.getElementById("goalName").value.trim();
    const targetAmount = parseNumber(document.getElementById("goalTarget").value);
    const deadline = document.getElementById("goalDeadline").value;

    if (!name || !targetAmount || !deadline) return;

    if (id) {
      const goal = AppState.goals.find((g) => g.id === id);
      if (goal) {
        goal.name = name;
        goal.targetAmount = targetAmount;
        goal.deadline = deadline;
      }
    } else {
      AppState.goals.push({
        id: uid(),
        name,
        targetAmount,
        deadline,
      });
    }

    saveState();
    document.getElementById("goalModal").classList.remove("open");
    renderAll();
  });

  renderGoalsList();
}

// Planejamento mensal
function renderPlanning() {
  const monthInput = document.getElementById("planningMonth");
  const statusEl = document.getElementById("planningStatus");

  if (!monthInput.value) {
    const now = new Date();
    monthInput.value = getMonthKey(now);
  }

  const key = monthInput.value;
  const plan = AppState.planning[key];
  const budget = plan?.budget || 0;

  // Cálculo de despesas do mês selecionado
  let totalExpense = 0;
  AppState.transactions.forEach((tx) => {
    if (tx.type !== "expense") return;
    if (getMonthKey(tx.date) === key) {
      totalExpense += tx.amount;
    }
  });

  const overBudget = budget > 0 && totalExpense > budget;

  statusEl.classList.toggle("over-budget", overBudget);

  let text = `Mês selecionado: ${key}. `;
  if (!budget) {
    text += "Nenhum orçamento definido ainda.";
  } else {
    text += `Orçamento de ${formatCurrency(budget)}. `;
    text += `Despesas registradas: ${formatCurrency(totalExpense)}. `;
    const diff = budget - totalExpense;
    if (diff >= 0) {
      text += `Saldo disponível dentro do orçamento: ${formatCurrency(diff)}.`;
    } else {
      text += `Orçamento ultrapassado em ${formatCurrency(Math.abs(diff))}.`;
    }
  }

  statusEl.textContent = text;
}

function initPlanning() {
  const monthInput = document.getElementById("planningMonth");
  const budgetInput = document.getElementById("planningBudget");
  const saveBtn = document.getElementById("savePlanningBtn");

  monthInput.addEventListener("change", () => {
    const key = monthInput.value;
    const plan = AppState.planning[key];
    budgetInput.value = plan?.budget ?? "";
    renderPlanning();
  });

  saveBtn.addEventListener("click", () => {
    const key = monthInput.value;
    const budget = parseNumber(budgetInput.value);
    if (!key) return;

    if (!AppState.planning[key]) AppState.planning[key] = {};
    AppState.planning[key].budget = budget;

    saveState();
    renderPlanning();
    alert("Planejamento salvo.");
  });

  renderPlanning();
}

// Relatórios
function buildReports() {
  const monthly = {};
  const yearly = {};

  AppState.transactions.forEach((tx) => {
    const monthKey = getMonthKey(tx.date);
    const yearKey = getYearKey(tx.date);

    if (!monthly[monthKey]) monthly[monthKey] = { income: 0, expense: 0 };
    if (!yearly[yearKey]) yearly[yearKey] = { income: 0, expense: 0 };

    const amount = tx.amount;
    if (tx.type === "income") {
      monthly[monthKey].income += amount;
      yearly[yearKey].income += amount;
    } else {
      monthly[monthKey].expense += amount;
      yearly[yearKey].expense += amount;
    }
  });

  return { monthly, yearly };
}

function renderReports() {
  const { monthly, yearly } = buildReports();
  const monthlyContainer = document.getElementById("monthlyReport");
  const yearlyContainer = document.getElementById("yearlyReport");

  monthlyContainer.innerHTML = "";
  yearlyContainer.innerHTML = "";

  const monthKeys = Object.keys(monthly).sort();
  if (monthKeys.length === 0) {
    monthlyContainer.textContent = "Nenhum dado mensal disponível.";
  } else {
    monthKeys.forEach((key) => {
      const row = document.createElement("div");
      row.className = "report-row";

      const label = document.createElement("div");
      label.className = "report-label";
      const [y, m] = key.split("-");
      const monthName = new Date(`${key}-01`).toLocaleString("pt-BR", {
        month: "long",
      });
      label.textContent = `${monthName} de ${y}`;

      const values = document.createElement("div");
      values.className = "report-values";
      const income = monthly[key].income;
      const expense = monthly[key].expense;
      const net = income - expense;
      values.innerHTML = `
        <div>Receitas: ${formatCurrency(income)}</div>
        <div>Despesas: ${formatCurrency(expense)}</div>
        <div>Saldo: ${formatCurrency(net)}</div>
      `;

      row.append(label, values);
      monthlyContainer.appendChild(row);
    });
  }

  const yearKeys = Object.keys(yearly).sort();
  if (yearKeys.length === 0) {
    yearlyContainer.textContent = "Nenhum dado anual disponível.";
  } else {
    yearKeys.forEach((key) => {
      const row = document.createElement("div");
      row.className = "report-row";

      const label = document.createElement("div");
      label.className = "report-label";
      label.textContent = key;

      const values = document.createElement("div");
      values.className = "report-values";
      const income = yearly[key].income;
      const expense = yearly[key].expense;
      const net = income - expense;
      values.innerHTML = `
        <div>Receitas: ${formatCurrency(income)}</div>
        <div>Despesas: ${formatCurrency(expense)}</div>
        <div>Saldo: ${formatCurrency(net)}</div>
      `;

      row.append(label, values);
      yearlyContainer.appendChild(row);
    });
  }
}

// Exportação JSON (relatórios + estado)
function initExport() {
  const exportBtn = document.getElementById("exportJsonBtn");
  const backupBtn = document.getElementById("backupBtn");

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  exportBtn.addEventListener("click", () => {
    const { monthly, yearly } = buildReports();
    const payload = {
      generatedAt: new Date().toISOString(),
      monthly,
      yearly,
    };
    downloadJson(payload, "relatorios-financeiros.json");
  });

  backupBtn.addEventListener("click", () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      state: {
        user: AppState.user,
        transactions: AppState.transactions,
        categories: AppState.categories,
        goals: AppState.goals,
        planning: AppState.planning,
      },
    };
    downloadJson(payload, "backup-monochrome-finance.json");
  });
}

// Restauração de backup
function initRestore() {
  const fileInput = document.getElementById("restoreFileInput");
  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result;
        if (!text || typeof text !== "string") return;

        const data = JSON.parse(text);
        const state = data.state || data; // aceita tanto backup completo quanto somente estado
        if (!state.transactions || !state.categories) {
          alert("Arquivo inválido de backup.");
          return;
        }

        Object.assign(AppState, {
          user: state.user || null,
          transactions: state.transactions || [],
          categories: state.categories || [],
          goals: state.goals || [],
          planning: state.planning || {},
        });

        saveState();
        alert("Backup restaurado com sucesso.");
        renderAll();
      } catch (err) {
        console.error(err);
        alert("Falha ao ler o arquivo de backup.");
      } finally {
        fileInput.value = "";
      }
    };
    reader.readAsText(file);
  });
}

// Limpar todos os dados
function initClearAll() {
  const clearBtn = document.getElementById("clearAllBtn");
  clearBtn.addEventListener("click", () => {
    const confirmed = confirm(
      "Tem certeza que deseja limpar TODOS os dados? Esta ação é irreversível.",
    );
    if (!confirmed) return;

    localStorage.removeItem(STORAGE_KEY);
    AppState.user = null;
    AppState.transactions = [];
    AppState.categories = [];
    AppState.goals = [];
    AppState.planning = {};
    loadState(); // repõe categorias padrão
    saveState();
    alert("Todos os dados foram apagados deste navegador.");
    renderAll();
  });
}

// Renderização completa (chamada sempre que o estado muda)
function renderAll() {
  populateCategorySelects();
  renderTransactionsTable();
  renderGoalsList();
  renderDashboard();
  renderPlanning();
  renderReports();
}

// Inicialização principal
document.addEventListener("DOMContentLoaded", () => {
  loadState();
  initAuth();
  initTheme();
  initNavigation();
  initModals();
  initCategories();
  initTransactions();
  initGoals();
  initPlanning();
  initExport();
  initRestore();
  initClearAll();
  renderAll();
});