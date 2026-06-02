"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, type Expense } from "../lib/api";
import { DateTextInputWithPicker } from "./DateTextInputWithPicker";

type ExpenseCategory = "PAYROLL" | "MANAGEMENT" | "OPERATION" | "SERVICE" | "CORRECTION" | "OTHER";
type ExpenseStatus = "PLANNED" | "PAID" | "DELAYED";
type FixedCostPeriod = "MONTHLY" | "BIMONTHLY" | "QUARTERLY" | "SEMIANNUAL" | "YEARLY";

type ExpenseDraft = {
  category: ExpenseCategory;
  item: string;
  expectedDate: string;
  actualDate: string;
  amount: string;
  vatIncluded: boolean;
  vatAmount: string;
  status: ExpenseStatus;
  memo: string;
  fixedCost: boolean;
  fixedCostPeriod: FixedCostPeriod;
  fixedCostStartDate: string;
  fixedCostEndDate: string;
  repeatMonths: string;
};

export type ExpenseSummary = {
  expectedExpense: number;
  actualExpense: number;
  adjustmentAmount: number;
  reserveAmount: number;
};

type ExpenseApiPanelProps = {
  onSummaryChange?: (summary: ExpenseSummary) => void;
};

type ExpenseDraftSnapshot = ExpenseDraft;

const expenseCategoryOptions: Array<{ value: ExpenseCategory; label: string }> = [
  { value: "PAYROLL", label: "인건비" },
  { value: "MANAGEMENT", label: "관리비" },
  { value: "OPERATION", label: "운영비" },
  { value: "SERVICE", label: "용역비" },
  { value: "CORRECTION", label: "보정비" },
  { value: "OTHER", label: "기타" },
];

const expenseStatusOptions: Array<{ value: ExpenseStatus; label: string }> = [
  { value: "PLANNED", label: "예정" },
  { value: "PAID", label: "지급완료" },
  { value: "DELAYED", label: "지연" },
];

const fixedCostPeriodOptions: Array<{
  value: FixedCostPeriod;
  label: string;
  months: number;
}> = [
  { value: "MONTHLY", label: "월", months: 1 },
  { value: "BIMONTHLY", label: "격월", months: 2 },
  { value: "QUARTERLY", label: "분기", months: 3 },
  { value: "SEMIANNUAL", label: "반기", months: 6 },
  { value: "YEARLY", label: "년", months: 12 },
];

const expenseTabs: Array<{ value: ExpenseCategory | "ALL"; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "PAYROLL", label: "인건비" },
  { value: "MANAGEMENT", label: "관리비" },
  { value: "OPERATION", label: "운영비" },
  { value: "SERVICE", label: "용역비" },
  { value: "CORRECTION", label: "보정비" },
  { value: "OTHER", label: "기타" },
];

const expenseCategoryOrder: ExpenseCategory[] = [
  "PAYROLL",
  "MANAGEMENT",
  "OPERATION",
  "SERVICE",
  "CORRECTION",
  "OTHER",
];

function todayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateIso(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromInput(value: string) {
  const [year, month, day] = value.split(/[-/]/).map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function normalizeDateInput(value: string) {
  const trimmed = value.trim();
  const compact = trimmed.replace(/\D/g, "");
  const normalized =
    compact.length === 8
      ? `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`
      : trimmed.replaceAll("/", "-");
  const date = dateFromInput(normalized);
  return date ? formatDateIso(date) : value;
}

function normalizeDateOrFallback(value: string, fallback: string) {
  const normalized = normalizeDateInput(value);
  return dateFromInput(normalized) ? normalized : fallback;
}

function currentMonthKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function toDisplayDate(value?: string | null) {
  if (!value) return "-";
  return value.slice(0, 10).replaceAll("-", ".");
}

function parseNumber(value: string) {
  const digits = value.replace(/[^0-9.-]/g, "");
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumberInput(value: string) {
  const negative = value.trim().startsWith("-");
  const digits = value.replace(/[^0-9]/g, "");
  if (!digits) return negative ? "-" : "";
  return `${negative ? "-" : ""}${Number(digits).toLocaleString()}`;
}

function formatCurrency(value: string | number) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return Math.round(amount).toLocaleString();
}

function fixedCostPeriodMonths(period: FixedCostPeriod) {
  return (
    fixedCostPeriodOptions.find((item) => item.value === period)?.months ?? 1
  );
}

function fixedCostPeriodLabel(period: FixedCostPeriod) {
  return (
    fixedCostPeriodOptions.find((item) => item.value === period)?.label ?? "월"
  );
}

function fixedCostPeriodFromLabel(value: string, fallback: FixedCostPeriod) {
  const normalized = value.trim();
  const option = fixedCostPeriodOptions.find(
    (item) => item.label === normalized || item.value === normalized,
  );
  return option?.value ?? fallback;
}

function fixedCostPeriodFromRepeatMonths(value: string, fallback: FixedCostPeriod) {
  const months = Math.max(1, Math.floor(parseNumber(value) || 12));
  switch (months) {
    case 1:
      return "MONTHLY" as const;
    case 2:
      return "BIMONTHLY" as const;
    case 3:
      return "QUARTERLY" as const;
    case 6:
      return "SEMIANNUAL" as const;
    case 12:
      return "YEARLY" as const;
    default:
      return fallback;
  }
}

function addMonthsIso(value: string, months: number) {
  if (!value || !Number.isFinite(months)) return value;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  date.setMonth(date.getMonth() + months);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type DateInputFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

function DateInputField({
  label,
  value,
  onChange,
  placeholder = "yyyy/mm/dd",
}: DateInputFieldProps) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-slate-700">{label}</span>
      <DateTextInputWithPicker
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        inputClassName="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
      />
    </label>
  );
}

function buildFixedCostDates(
  startDate: string,
  endDate: string,
  period: FixedCostPeriod,
) {
  const dates: string[] = [];
  const stepMonths = fixedCostPeriodMonths(period);
  if (!startDate || !endDate || !stepMonths || startDate > endDate) {
    return dates;
  }

  let current = startDate;
  let guard = 0;
  while (current && current <= endDate && guard < 120) {
    dates.push(current);
    const next = addMonthsIso(current, stepMonths);
    if (!next || next <= current) {
      break;
    }
    current = next;
    guard += 1;
  }

  return dates;
}

function expenseStatusLabel(status: string | undefined) {
  const option = expenseStatusOptions.find((item) => item.value === status);
  return option?.label ?? status ?? "-";
}

function expenseCategoryLabel(category: string) {
  const option = expenseCategoryOptions.find((item) => item.value === category);
  return option?.label ?? category ?? "-";
}

function expenseCategoryRank(category: string) {
  const index = expenseCategoryOrder.indexOf(category as ExpenseCategory);
  return index === -1 ? expenseCategoryOrder.length : index;
}

function isBeforeToday(value: string) {
  if (!value) return false;
  const today = todayIso();
  return value.slice(0, 10) < today;
}

function deriveExpenseStatus(expectedDate: string, actualDate: string | null) {
  if (actualDate) {
    return "PAID" as const;
  }
  return isBeforeToday(expectedDate) ? "DELAYED" : "PLANNED";
}

function expenseIsFixedCost(expense: Expense) {
  return (expense.memo ?? "").includes("[고정비]");
}

function expenseAnnualKey(expense: Expense) {
  return `${expense.category}:${(expense.item ?? "").trim()}:${expenseIsFixedCost(expense) ? "fixed" : "single"}`;
}

function removeGeneratedMemoLines(memo: string | null | undefined) {
  return (memo ?? "")
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      return (
        trimmed &&
        !trimmed.startsWith("고정비 주기:") &&
        !trimmed.startsWith("고정비 시작일:") &&
        !trimmed.startsWith("고정비 종료일:") &&
        !trimmed.startsWith("[고정비]")
      );
    })
    .join("\n");
}

function extractMemoField(memo: string | null | undefined, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = (memo ?? "").match(new RegExp(`${escaped}:\\s*([^\\n]+)`));
  return match?.[1]?.trim() ?? "";
}

function expenseFixedCostDetailsFromMemo(memo: string | null | undefined) {
  if (!(memo ?? "").includes("[고정비]")) {
    return null;
  }

  return {
    period: fixedCostPeriodFromLabel(
      extractMemoField(memo, "고정비 주기"),
      "MONTHLY",
    ),
    startDate: normalizeDateOrFallback(extractMemoField(memo, "고정비 시작일"), ""),
    endDate: normalizeDateOrFallback(extractMemoField(memo, "고정비 종료일"), ""),
  };
}

function buildExpenseMemo(draft: ExpenseDraft) {
  const baseMemo = removeGeneratedMemoLines(draft.memo).trim();
  if (!draft.fixedCost) {
    return baseMemo || null;
  }

  const lines = [
    "[고정비]",
    `고정비 주기: ${fixedCostPeriodLabel(draft.fixedCostPeriod)}`,
    `고정비 시작일: ${draft.fixedCostStartDate}`,
    `고정비 종료일: ${draft.fixedCostEndDate}`,
    baseMemo || null,
  ].filter(Boolean);

  return lines.length ? lines.join("\n") : null;
}

function expenseDisplayStatus(expense: Expense) {
  return deriveExpenseStatus(
    expense.expectedDate?.slice(0, 10) ?? "",
    expense.actualDate ? expense.actualDate.slice(0, 10) : null,
  );
}

function yearFromDateString(value: string) {
  const year = Number(value.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

function monthFromDateString(value: string) {
  return value.slice(0, 7);
}

function formatMonthLabel(value: string) {
  if (!/^\d{4}-\d{2}$/.test(value)) return value;
  const [year, month] = value.split("-");
  return `${Number(year)}년 ${Number(month)}월`;
}

function shiftMonthKey(value: string, delta: number) {
  const date = new Date(`${value}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  date.setMonth(date.getMonth() + delta);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function truncateExpenseToThousandUnits(amount: number) {
  return Math.floor(amount / 1000);
}

function formatExpenseAnnualAmount(amount: number, useThousands: boolean) {
  if (!amount) return "-";
  const displayAmount = useThousands
    ? truncateExpenseToThousandUnits(amount)
    : Math.round(amount);
  return displayAmount.toLocaleString();
}

function expenseDraftKey(editingId: string | null) {
  return editingId
    ? `expense-register-draft:edit:${editingId}`
    : "expense-register-draft:create";
}

function expenseDraftFromUnknown(
  value: unknown,
  fallback: ExpenseDraftSnapshot,
): ExpenseDraftSnapshot {
  if (!value || typeof value !== "object") {
    return fallback;
  }

  const item = value as Record<string, unknown>;
  const category = expenseCategoryOptions.some((option) => option.value === item.category)
    ? (item.category as ExpenseCategory)
    : fallback.category;
  const status = expenseStatusOptions.some((option) => option.value === item.status)
    ? (item.status as ExpenseStatus)
    : fallback.status;
  const expectedDate =
    typeof item.expectedDate === "string"
      ? normalizeDateOrFallback(item.expectedDate, fallback.expectedDate)
      : fallback.expectedDate;
  const actualDate =
    typeof item.actualDate === "string"
      ? normalizeDateOrFallback(item.actualDate, fallback.actualDate)
      : fallback.actualDate;
  const fixedCost =
    typeof item.fixedCost === "boolean" ? item.fixedCost : fallback.fixedCost;
  const fixedCostPeriod =
    typeof item.fixedCostPeriod === "string"
      ? fixedCostPeriodFromLabel(
          item.fixedCostPeriod,
          typeof item.repeatMonths === "string"
            ? fixedCostPeriodFromRepeatMonths(item.repeatMonths, fallback.fixedCostPeriod)
            : fallback.fixedCostPeriod,
        )
      : typeof item.repeatMonths === "string"
        ? fixedCostPeriodFromRepeatMonths(item.repeatMonths, fallback.fixedCostPeriod)
        : fallback.fixedCostPeriod;
  const fixedCostStartDate =
    typeof item.fixedCostStartDate === "string"
      ? normalizeDateOrFallback(item.fixedCostStartDate, fallback.fixedCostStartDate)
      : fixedCost
        ? expectedDate
        : fallback.fixedCostStartDate;
  const fixedCostEndDate =
    typeof item.fixedCostEndDate === "string"
      ? normalizeDateOrFallback(item.fixedCostEndDate, fallback.fixedCostEndDate)
      : fixedCost
        ? expectedDate
        : fallback.fixedCostEndDate;

  return {
    category,
    item: typeof item.item === "string" ? item.item : fallback.item,
    expectedDate,
    actualDate,
    amount: typeof item.amount === "string" ? item.amount : fallback.amount,
    vatIncluded:
      typeof item.vatIncluded === "boolean" ? item.vatIncluded : fallback.vatIncluded,
    vatAmount: typeof item.vatAmount === "string" ? item.vatAmount : fallback.vatAmount,
    status,
    memo: typeof item.memo === "string" ? item.memo : fallback.memo,
    fixedCost,
    fixedCostPeriod,
    fixedCostStartDate,
    fixedCostEndDate,
    repeatMonths:
      typeof item.repeatMonths === "string" ? item.repeatMonths : fallback.repeatMonths,
  };
}

function emptyExpenseDraft(): ExpenseDraft {
  const today = todayIso();
  return {
    category: "PAYROLL",
    item: "",
    expectedDate: today,
    actualDate: "",
    amount: "",
    vatIncluded: false,
    vatAmount: "",
    status: deriveExpenseStatus(today, null),
    memo: "",
    fixedCost: false,
    fixedCostPeriod: "MONTHLY",
    fixedCostStartDate: today,
    fixedCostEndDate: today,
    repeatMonths: "12",
  };
}

function draftFromExpense(expense: Expense): ExpenseDraft {
  const expectedDate = expense.expectedDate?.slice(0, 10) ?? todayIso();
  const fixedCostDetails = expenseFixedCostDetailsFromMemo(expense.memo);
  return {
    category:
      expenseCategoryOptions.find((item) => item.value === expense.category)?.value ??
      "PAYROLL",
    item: expense.item ?? "",
    expectedDate,
    actualDate: expense.actualDate?.slice(0, 10) ?? "",
    amount: String(expense.amount ?? ""),
    vatIncluded: Boolean(expense.vatIncluded),
    vatAmount: String(expense.vatAmount ?? ""),
    status: expenseDisplayStatus(expense),
    memo: removeGeneratedMemoLines(expense.memo).trim(),
    fixedCost: expenseIsFixedCost(expense),
    fixedCostPeriod: fixedCostDetails?.period ?? "MONTHLY",
    fixedCostStartDate: fixedCostDetails?.startDate || expectedDate,
    fixedCostEndDate: fixedCostDetails?.endDate || expectedDate,
    repeatMonths: "12",
  };
}

function expenseRowsFromApi(expenses: Expense[]) {
  return expenses.map((expense) => ({
    ...expense,
    categoryLabel: expenseCategoryLabel(expense.category),
    statusLabel: expenseStatusLabel(expenseDisplayStatus(expense)),
  }));
}

export function ExpenseApiPanel({ onSummaryChange }: ExpenseApiPanelProps) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [draft, setDraft] = useState<ExpenseDraft>(emptyExpenseDraft());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedAnnualKey, setSelectedAnnualKey] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [tab, setTab] = useState<ExpenseCategory | "ALL">("ALL");
  const [expenseYear, setExpenseYear] = useState(new Date().getFullYear());
  const [expenseMonth, setExpenseMonth] = useState(currentMonthKey());
  const [showAnnualThousands, setShowAnnualThousands] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const skipNextAutosaveRef = useRef(false);
  const hydratingDraftRef = useRef(false);

  const editingExpense = useMemo(() => {
    if (!editingId) return null;
    return expenses.find((expense) => expense.id === editingId) ?? null;
  }, [editingId, expenses]);
  const editingFixedCost = Boolean(editingExpense && expenseIsFixedCost(editingExpense));

  const sourceDraft = useMemo<ExpenseDraft>(
    () => (editingExpense ? draftFromExpense(editingExpense) : emptyExpenseDraft()),
    [editingExpense],
  );
  const draftKey = useMemo(() => expenseDraftKey(editingId), [editingId]);

  function changeExpenseYear(nextYear: number) {
    setExpenseYear(nextYear);
    setExpenseMonth((prev) => `${nextYear}-${prev.slice(5, 7)}`);
  }

  function shiftExpenseMonth(delta: number) {
    const next = shiftMonthKey(expenseMonth, delta);
    setExpenseMonth(next);
    const nextYear = Number(next.slice(0, 4));
    if (Number.isFinite(nextYear)) {
      setExpenseYear(nextYear);
    }
  }

  const visibleExpenses = useMemo(() => {
    return tab === "ALL"
      ? expenses
      : expenses.filter((expense) => expense.category === tab);
  }, [expenses, tab]);

  const annualRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        item: string;
        category: ExpenseCategory;
        fixedCost: boolean;
        earliestDate: string;
        expenseIds: string[];
        monthly: number[];
        total: number;
      }
    >();

    visibleExpenses.forEach((expense) => {
      const expectedDate = expense.expectedDate?.slice(0, 10) ?? "";
      const year = yearFromDateString(expectedDate);
      if (!year || year !== expenseYear) {
        return;
      }

      const monthIndex = Number(expectedDate.slice(5, 7)) - 1;
      if (monthIndex < 0 || monthIndex > 11) {
        return;
      }

      const key = expenseAnnualKey(expense);
      let existing = map.get(key);
      if (!existing) {
        existing = {
          key,
          item: expense.item,
          category: expense.category as ExpenseCategory,
          fixedCost: expenseIsFixedCost(expense),
          earliestDate: expectedDate,
          expenseIds: [],
          monthly: Array.from({ length: 12 }, () => 0),
          total: 0,
        };
        map.set(key, existing);
      }

      existing.expenseIds.push(expense.id);
      existing.monthly[monthIndex] += Number(expense.amount) || 0;
      existing.total += Number(expense.amount) || 0;
      if (!existing.earliestDate || expectedDate < existing.earliestDate) {
        existing.earliestDate = expectedDate;
      }
    });

    return [...map.values()].sort((a, b) => {
      return (
        expenseCategoryRank(a.category) - expenseCategoryRank(b.category) ||
        a.item.localeCompare(b.item) ||
        b.total - a.total
      );
    });
  }, [expenseYear, visibleExpenses]);
  const activeSelectedAnnualKey =
    selectedAnnualKey && annualRows.some((row) => row.key === selectedAnnualKey)
      ? selectedAnnualKey
      : null;
  const selectedAnnualRow =
    annualRows.find((row) => row.key === activeSelectedAnnualKey) ?? null;
  const selectedAnnualExpenses = useMemo(() => {
    if (!selectedAnnualRow) return [];
    return expenses
      .filter((expense) => {
        const expectedDate = expense.expectedDate?.slice(0, 10) ?? "";
        return (
          yearFromDateString(expectedDate) === expenseYear &&
          expenseAnnualKey(expense) === selectedAnnualRow.key
        );
      })
      .sort((a, b) => {
        const left = a.expectedDate?.slice(0, 10) ?? "";
        const right = b.expectedDate?.slice(0, 10) ?? "";
        return left.localeCompare(right);
      });
  }, [expenseYear, expenses, selectedAnnualRow]);

  const monthlyExpenses = useMemo(() => {
    return visibleExpenses.filter((expense) => {
      const expectedDate = expense.expectedDate?.slice(0, 10) ?? "";
      return expectedDate ? monthFromDateString(expectedDate) === expenseMonth : false;
    });
  }, [expenseMonth, visibleExpenses]);
  const annualTotals = useMemo(() => {
    return annualRows.reduce(
      (acc, row) => {
        row.monthly.forEach((amount, index) => {
          acc.monthly[index] += amount;
        });
        acc.total += row.total;
        return acc;
      },
      {
        monthly: Array.from({ length: 12 }, () => 0),
        total: 0,
      },
    );
  }, [annualRows]);
  const detailTotals = useMemo(
    () =>
      monthlyExpenses.reduce(
        (acc, expense) => {
          acc.amount += Number(expense.amount) || 0;
          acc.vat += Number(expense.vatAmount) || 0;
          return acc;
        },
        {
          amount: 0,
          vat: 0,
        },
      ),
    [monthlyExpenses],
  );

  const summary = useMemo<ExpenseSummary>(() => {
    return expenses.reduce<ExpenseSummary>(
      (accumulator, expense) => {
        const amount = Number(expense.amount) || 0;
        const vatAmount = Number(expense.vatAmount) || 0;
        const baseAmount = amount + vatAmount;
        const status = expenseDisplayStatus(expense);
        const legacyCorrectionAmount =
          expense.category === "CORRECTION"
            ? 0
            : Number(expense.correctionAmount) || 0;
        const categorizedCorrectionAmount =
          expense.category === "CORRECTION" ? baseAmount : 0;

        accumulator.adjustmentAmount +=
          legacyCorrectionAmount + categorizedCorrectionAmount;
        if (status === "PAID") {
          accumulator.actualExpense += baseAmount;
        } else {
          accumulator.expectedExpense += baseAmount;
        }
        if (expenseIsFixedCost(expense) && status !== "PAID") {
          accumulator.reserveAmount += baseAmount;
        }

        return accumulator;
      },
      {
        expectedExpense: 0,
        actualExpense: 0,
        adjustmentAmount: 0,
        reserveAmount: 0,
      },
    );
  }, [expenses]);

  useEffect(() => {
    onSummaryChange?.(summary);
  }, [onSummaryChange, summary]);

  async function load() {
    setLoading(true);
    try {
      setError(null);
      setExpenses(await api.expenses());
    } catch (err) {
      setError(err instanceof Error ? err.message : "지출 조회 실패");
    } finally {
      setLoading(false);
    }
  }

  function resetDraft() {
    setDraft(sourceDraft);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(draftKey);
    }
    skipNextAutosaveRef.current = true;
    setHasSavedDraft(false);
    setError(null);
  }

  function openNewExpense() {
    setEditingId(null);
    setDraft(emptyExpenseDraft());
    setHasSavedDraft(false);
    setError(null);
    setIsFormOpen(true);
  }

  function beginEdit(expense: Expense) {
    setEditingId(expense.id);
    setDraft(draftFromExpense(expense));
    setHasSavedDraft(false);
    setError(null);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingId(null);
    setDraft(emptyExpenseDraft());
    setError(null);
  }

  function editSelectedAnnualExpense() {
    if (!selectedAnnualRow) return;
    const monthlyMatch = selectedAnnualExpenses.find((expense) => {
      const expectedDate = expense.expectedDate?.slice(0, 10) ?? "";
      return expectedDate ? monthFromDateString(expectedDate) === expenseMonth : false;
    });
    const targetExpense = monthlyMatch ?? selectedAnnualExpenses[0];

    if (!targetExpense) {
      setError("선택한 연간 항목에 연결된 지출 상세가 없어 수정할 수 없습니다.");
      return;
    }

    beginEdit(targetExpense);
  }

  async function saveExpense() {
    if (!draft.item.trim()) {
      setError("항목을 입력해 주세요.");
      return;
    }

    const amount = parseNumber(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("금액을 올바르게 입력해 주세요.");
      return;
    }

    const vatAmount = parseNumber(draft.vatAmount);
    const memo = buildExpenseMemo(draft);
    const payloadBase = {
      category: draft.category,
      item: draft.item.trim(),
      amount,
      vatIncluded: draft.vatIncluded,
      vatAmount: Number.isFinite(vatAmount) ? vatAmount : 0,
      memo,
    };

    setSaving(true);
    try {
      if (editingId) {
        const actualDate = draft.actualDate || null;
        await api.updateExpense(editingId, {
          ...payloadBase,
          expectedDate: draft.expectedDate,
          actualDate,
          status: deriveExpenseStatus(draft.expectedDate, actualDate),
        });
      } else if (draft.fixedCost) {
        const startDate = normalizeDateOrFallback(draft.fixedCostStartDate, "");
        const endDate = normalizeDateOrFallback(draft.fixedCostEndDate, "");
        if (!startDate || !endDate) {
          setError("고정비 시작일과 종료일을 모두 입력해 주세요.");
          return;
        }
        if (startDate > endDate) {
          setError("고정비 시작일은 종료일보다 이전이어야 합니다.");
          return;
        }

        const dates = buildFixedCostDates(startDate, endDate, draft.fixedCostPeriod);
        if (!dates.length) {
          setError("고정비 주기와 기간을 확인해 주세요.");
          return;
        }

        for (const expectedDate of dates) {
          await api.createExpense({
            ...payloadBase,
            expectedDate,
            actualDate: null,
            status: deriveExpenseStatus(expectedDate, null),
            memo,
          });
        }
      } else {
        const actualDate = draft.actualDate || null;
        await api.createExpense({
          ...payloadBase,
          expectedDate: draft.expectedDate,
          actualDate,
          status: deriveExpenseStatus(draft.expectedDate, actualDate),
          memo,
        });
      }
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(draftKey);
      }
      setHasSavedDraft(false);
      closeForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "지출 저장 실패");
    } finally {
      setSaving(false);
    }
  }

  async function removeExpense(expense: Expense) {
    if (
      !window.confirm(
        `"${expense.item}" 지출을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.`,
      )
    ) {
      return;
    }
    setBusyId(expense.id);
    try {
      await api.deleteExpense(expense.id);
      if (editingId === expense.id) {
        closeForm();
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "지출 삭제 실패");
    } finally {
      setBusyId(null);
    }
  }

  async function removeSelectedAnnualExpenseGroup() {
    if (!selectedAnnualRow || selectedAnnualExpenses.length === 0) {
      setError("선택한 연간 항목에 연결된 지출이 없어 삭제할 수 없습니다.");
      return;
    }
    if (
      !window.confirm(
        `"${selectedAnnualRow.item}" 연간 지출 항목 ${selectedAnnualExpenses.length}건을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.`,
      )
    ) {
      return;
    }
    setBusyId(selectedAnnualRow.key);
    try {
      await Promise.all(
        selectedAnnualExpenses.map((expense) => api.deleteExpense(expense.id)),
      );
      if (
        editingId &&
        selectedAnnualExpenses.some((expense) => expense.id === editingId)
      ) {
        closeForm();
      }
      setSelectedAnnualKey(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "연간 지출 삭제 실패");
    } finally {
      setBusyId(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isFormOpen) {
      return;
    }

    hydratingDraftRef.current = true;
    let cancelled = false;
    let nextDraft = sourceDraft;
    let saved = false;

    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) {
        try {
          nextDraft = expenseDraftFromUnknown(JSON.parse(raw), sourceDraft);
          saved = true;
        } catch {
          window.localStorage.removeItem(draftKey);
        }
      }
    }

    skipNextAutosaveRef.current = true;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      setDraft(nextDraft);
      setHasSavedDraft(saved);
      setError(null);
      hydratingDraftRef.current = false;
    });

    return () => {
      cancelled = true;
    };
  }, [isFormOpen, draftKey, sourceDraft]);

  useEffect(() => {
    if (!isFormOpen || hydratingDraftRef.current || typeof window === "undefined") {
      return;
    }
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }

    window.localStorage.setItem(draftKey, JSON.stringify(draft));
    setHasSavedDraft(true);
  }, [isFormOpen, draft, draftKey]);

  const rows = expenseRowsFromApi(monthlyExpenses);
  const amountFieldLabel = draft.fixedCost
    ? editingFixedCost
      ? "실지급 금액"
      : "예상 금액"
    : "금액";
  const amountFieldHint = draft.fixedCost
    ? editingFixedCost
      ? "고정비 기존 내역 수정은 실제 지급된 금액을 입력합니다."
      : "신규 고정비 등록은 예상 금액으로 월별 지출 일정을 생성합니다."
    : null;
  const actualDateLabel = draft.fixedCost ? "실제 지급일" : "실제일";

  const formFields = (
    <div className="mt-4 space-y-3">
      <label className="block text-sm">
        <span className="font-medium text-slate-700">항목</span>
        <input
          value={draft.item}
          onChange={(event) => setDraft({ ...draft, item: event.target.value })}
          placeholder="예: 급여 정산"
          className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-slate-700">구분</span>
          <select
            value={draft.category}
            onChange={(event) =>
              setDraft({ ...draft, category: event.target.value as ExpenseCategory })
            }
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
          >
            {expenseCategoryOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">상태(자동)</span>
          <select
            value={draft.status}
            onChange={(event) =>
              setDraft({ ...draft, status: event.target.value as ExpenseStatus })
            }
            disabled
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
          >
            {expenseStatusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <DateInputField
          label="지출일"
          value={draft.expectedDate}
          onChange={(value) =>
            setDraft((prev) => ({
              ...prev,
              expectedDate: value,
              status: deriveExpenseStatus(value, prev.actualDate || null),
            }))
          }
        />
        <DateInputField
          label={actualDateLabel}
          value={draft.actualDate}
          onChange={(value) =>
            setDraft((prev) => ({
              ...prev,
              actualDate: value,
              status: deriveExpenseStatus(prev.expectedDate, value || null),
            }))
          }
        />
      </div>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">{amountFieldLabel}</span>
        <input
          value={draft.amount}
          onChange={(event) =>
            setDraft({
              ...draft,
              amount: formatNumberInput(event.target.value),
            })
          }
          inputMode="numeric"
          className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="0"
        />
        {amountFieldHint ? (
          <p className="mt-1.5 text-xs text-slate-500">{amountFieldHint}</p>
        ) : null}
      </label>

      <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={draft.vatIncluded}
          onChange={(event) =>
            setDraft({ ...draft, vatIncluded: event.target.checked })
          }
          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
        />
        부가세 포함
      </label>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">부가세</span>
        <input
          value={draft.vatAmount}
          onChange={(event) =>
            setDraft({
              ...draft,
              vatAmount: formatNumberInput(event.target.value),
            })
          }
          inputMode="numeric"
          className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
          placeholder="0"
        />
      </label>

      <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={draft.fixedCost}
            onChange={(event) =>
              setDraft((prev) => {
                const checked = event.target.checked;
                return {
                  ...prev,
                  fixedCost: checked,
                  fixedCostStartDate:
                    checked && !prev.fixedCostStartDate
                      ? prev.expectedDate || todayIso()
                      : prev.fixedCostStartDate,
                  fixedCostEndDate:
                    checked && !prev.fixedCostEndDate
                      ? prev.expectedDate || todayIso()
                      : prev.fixedCostEndDate,
                };
              })
            }
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
          />
          고정비
        </label>
        {draft.fixedCost ? (
          <div className="mt-3 grid gap-3 md:grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)]">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">주기</span>
              <select
                value={draft.fixedCostPeriod}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    fixedCostPeriod: event.target.value as FixedCostPeriod,
                  }))
                }
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              >
                {fixedCostPeriodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <DateInputField
              label="시작일"
              value={draft.fixedCostStartDate}
              onChange={(value) =>
                setDraft((prev) => ({
                  ...prev,
                  fixedCostStartDate: value,
                }))
              }
            />
            <DateInputField
              label="종료일"
              value={draft.fixedCostEndDate}
              onChange={(value) =>
                setDraft((prev) => ({
                  ...prev,
                  fixedCostEndDate: value,
                }))
              }
            />
          </div>
        ) : null}
      </div>

      <label className="block text-sm">
        <span className="font-medium text-slate-700">메모</span>
        <textarea
          rows={3}
          value={draft.memo}
          onChange={(event) => setDraft({ ...draft, memo: event.target.value })}
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          placeholder="선택"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2">
          {hasSavedDraft ? (
            <>
              <span className="text-xs text-slate-500">임시 저장됨</span>
              <button
                type="button"
                onClick={resetDraft}
                disabled={saving}
                className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                초기화
              </button>
            </>
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={closeForm}
            disabled={saving}
            className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => void saveExpense()}
            disabled={saving}
            className="h-9 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? (editingId ? "수정 중..." : "등록 중...") : editingId ? "수정" : "등록"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">연간 지출 내역</h4>
            <p className="mt-1 text-xs text-slate-500">
              {expenseYear}년 기준, 선택한 구분의 월별 지출을 확인합니다. 항목을 선택하면 현재 월 상세를 수정하거나 연간 항목 전체를 삭제할 수 있습니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showAnnualThousands}
                onChange={(event) => setShowAnnualThousands(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
              />
              천원단위 절사
            </label>
            {showAnnualThousands ? (
              <p className="text-xs text-slate-500">금액은 천원 단위로 표시됩니다.</p>
            ) : null}
            <button
              type="button"
              onClick={() => changeExpenseYear(expenseYear - 1)}
              className="h-8 w-8 rounded-lg border border-slate-200 bg-white text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
              aria-label="이전 연도"
            >
              ‹
            </button>
            <div className="min-w-28 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-center text-sm font-semibold text-slate-900">
              {expenseYear}년도
            </div>
            <button
              type="button"
              onClick={() => changeExpenseYear(expenseYear + 1)}
              className="h-8 w-8 rounded-lg border border-slate-200 bg-white text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
              aria-label="다음 연도"
            >
              ›
            </button>
            <button
              type="button"
              onClick={openNewExpense}
              className="h-8 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
            >
              등록
            </button>
            {selectedAnnualRow ? (
              <>
                <button
                  type="button"
                  onClick={editSelectedAnnualExpense}
                  disabled={busyId === selectedAnnualRow.key}
                  className="h-8 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-50"
                >
                  수정
                </button>
                <button
                  type="button"
                  onClick={() => void removeSelectedAnnualExpenseGroup()}
                  disabled={busyId === selectedAnnualRow.key}
                  className="h-8 rounded-lg border border-rose-200 px-3 text-xs font-medium text-rose-700 disabled:opacity-50"
                >
                  삭제
                </button>
              </>
            ) : null}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-separate border-spacing-0">
            <thead>
              <tr className="text-left text-xs uppercase tracking-[0.14em] text-slate-500">
                <th className="border-b border-slate-200 px-3 py-3">항목</th>
                {Array.from({ length: 12 }, (_, index) => (
                  <th key={index} className="border-b border-slate-200 px-2 py-3 text-right">
                    {index + 1}월
                  </th>
                ))}
                <th className="border-b border-slate-200 px-2 py-3 text-right">합계</th>
              </tr>
            </thead>
            <tbody>
              {annualRows.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-3 py-8 text-center text-sm text-slate-500">
                    {expenseYear}년에 조회된 지출 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                annualRows.map((row) => {
                  const selected = activeSelectedAnnualKey === row.key;

                  return (
                  <tr key={row.key} className={selected ? "bg-emerald-50/70" : undefined}>
                    <td className="sticky left-0 z-10 border-b border-r border-slate-100 bg-inherit px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setSelectedAnnualKey(row.key)}
                        className="flex min-w-[16rem] items-start gap-2 text-left"
                      >
                        <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-600">
                          {expenseCategoryLabel(row.category)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{row.item}</p>
                          {row.fixedCost ? (
                            <p className="mt-1 text-[11px] text-slate-500">고정비</p>
                          ) : null}
                        </div>
                      </button>
                    </td>
                    {row.monthly.map((amount, index) => (
                      <td
                        key={index}
                        className="border-b border-r border-slate-100 px-2 py-2 text-right tabular-nums text-sm text-slate-700"
                      >
                        {formatExpenseAnnualAmount(amount, showAnnualThousands)}
                      </td>
                    ))}
                    <td className="border-b border-slate-100 px-2 py-2 text-right text-sm font-semibold tabular-nums text-slate-900">
                      {formatExpenseAnnualAmount(row.total, showAnnualThousands)}
                    </td>
                  </tr>
                );
                })
              )}
              {annualRows.length > 0 ? (
                <tr className="bg-slate-50/70">
                  <td className="sticky left-0 z-10 border-r border-t border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-900">
                    합계
                  </td>
                  {annualTotals.monthly.map((amount, index) => (
                    <td
                      key={index}
                      className="border-r border-t border-slate-200 px-2 py-2 text-right text-sm font-semibold tabular-nums text-slate-900"
                    >
                      {formatExpenseAnnualAmount(amount, showAnnualThousands)}
                    </td>
                  ))}
                  <td className="border-t border-slate-200 px-2 py-2 text-right text-sm font-semibold tabular-nums text-slate-900">
                    {formatExpenseAnnualAmount(annualTotals.total, showAnnualThousands)}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">지출 상세 내역</h4>
            <p className="mt-1 text-xs text-slate-500">
              {loading ? "조회 중..." : `${rows.length}건 조회`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftExpenseMonth(-1)}
                className="h-8 w-8 rounded-lg border border-slate-200 bg-white text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
                aria-label="이전 월"
              >
                ‹
              </button>
              <div className="min-w-32 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-center text-sm font-semibold text-slate-900">
                {formatMonthLabel(expenseMonth)}
              </div>
              <button
                type="button"
                onClick={() => shiftExpenseMonth(1)}
                className="h-8 w-8 rounded-lg border border-slate-200 bg-white text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
                aria-label="다음 월"
              >
                ›
              </button>
            </div>
            <button
              type="button"
              onClick={openNewExpense}
              className="h-8 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
            >
              등록
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {expenseTabs.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setTab(option.value)}
              className={[
                "h-8 rounded-lg border px-3 text-xs font-medium transition",
                tab === option.value
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
              ].join(" ")}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-separate border-spacing-0">
            <thead>
              <tr className="text-left text-xs uppercase tracking-[0.14em] text-slate-500">
                <th className="border-b border-slate-200 px-3 py-3">지출일</th>
                <th className="border-b border-slate-200 px-3 py-3">항목</th>
                <th className="border-b border-slate-200 px-3 py-3">구분</th>
                <th className="border-b border-slate-200 px-3 py-3">금액</th>
                <th className="border-b border-slate-200 px-3 py-3">부가세 포함</th>
                <th className="border-b border-slate-200 px-3 py-3">부가세</th>
                <th className="border-b border-slate-200 px-3 py-3">상태</th>
                <th className="border-b border-slate-200 px-3 py-3 text-right">작업</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-sm text-slate-500">
                    선택한 월에 조회된 지출 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                rows.map((expense) => {
                  const status = expenseDisplayStatus(expense);

                  return (
                  <tr key={expense.id} className="align-top">
                    <td className="sticky left-0 z-10 border-b border-r border-slate-100 bg-white px-3 py-2">
                      <div className="flex min-w-[8rem] items-center gap-2">
                        {expenseIsFixedCost(expense) ? (
                          <span className="inline-flex w-fit rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                            고정비
                          </span>
                        ) : null}
                        <span className="text-sm font-medium text-slate-900">
                          {toDisplayDate(expense.expectedDate)}
                        </span>
                      </div>
                    </td>
                    <td className="border-b border-r border-slate-100 px-2 py-2">
                      <p className="max-w-[14rem] truncate text-sm font-medium text-slate-900">
                        {expense.item}
                      </p>
                    </td>
                    <td className="border-b border-r border-slate-100 px-2 py-2 text-sm text-slate-600">
                      {expenseCategoryLabel(expense.category)}
                    </td>
                    <td className="border-b border-r border-slate-100 px-2 py-2 text-right tabular-nums text-sm font-medium text-slate-900">
                      {formatCurrency(expense.amount)}
                    </td>
                    <td className="border-b border-r border-slate-100 px-2 py-2 text-center text-sm text-slate-600">
                      {expense.vatIncluded ? "포함" : "제외"}
                    </td>
                    <td className="border-b border-r border-slate-100 px-2 py-2 text-right tabular-nums text-sm text-slate-600">
                      {formatCurrency(expense.vatAmount)}
                    </td>
                    <td className="border-b border-r border-slate-100 px-2 py-2">
                      <span
                        className={[
                          "inline-flex h-6 items-center rounded-full border px-2 text-[11px] font-medium",
                          status === "PAID"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : status === "DELAYED"
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-amber-200 bg-amber-50 text-amber-700",
                        ].join(" ")}
                      >
                        {expenseStatusLabel(status)}
                      </span>
                    </td>
                    <td className="border-b border-slate-100 px-2 py-2 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => beginEdit(expense)}
                          disabled={busyId === expense.id}
                          className="h-8 rounded-lg border border-slate-200 px-3 text-xs text-slate-700 disabled:opacity-50"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeExpense(expense)}
                          disabled={busyId === expense.id}
                          className="h-8 rounded-lg border border-rose-200 px-3 text-xs text-rose-700 disabled:opacity-50"
                        >
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                );
                })
              )}
              {rows.length > 0 ? (
                <tr className="bg-slate-50/70">
                  <td
                    className="border-t border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
                    colSpan={3}
                  >
                    합계
                  </td>
                  <td className="border-t border-slate-200 px-2 py-2 text-right text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(detailTotals.amount)}
                  </td>
                  <td className="border-t border-slate-200 px-2 py-2 text-center text-sm text-slate-500">
                    -
                  </td>
                  <td className="border-t border-slate-200 px-2 py-2 text-right text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(detailTotals.vat)}
                  </td>
                  <td className="border-t border-slate-200 px-2 py-2" />
                  <td className="border-t border-slate-200 px-2 py-2" />
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="닫기"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => {
              if (!saving) {
                closeForm();
              }
            }}
          />

          <div className="relative z-10 flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingId ? "지출 수정" : "지출 등록"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                예상일, 실제일, 고정비 주기와 기간, 부가세를 함께 저장합니다.
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {formFields}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
