"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import { api, type Project, type Revenue } from "../lib/api";
import { DateTextInputWithPicker } from "./DateTextInputWithPicker";
import { revenueStatusFromConfirmedDate } from "../lib/revenueStatus";
import {
  normalizeRevenuePlanStage,
  revenuePlanStageFromStartDate,
  revenuePlanStageLabel,
  revenuePlanStageOptions,
  type RevenuePlanStage,
} from "../lib/revenuePlan";

const categoryOptions = [
  { value: "SI 용역", label: "SI 용역" },
  { value: "SM 용역", label: "SM 용역" },
  { value: "컨설팅", label: "컨설팅" },
  { value: "임대사업", label: "임대사업" },
  { value: "기타", label: "기타" },
] as const;

const clientNameOptions = [
  "한국환경공단",
  "국립환경과학원",
  "서울시",
] as const;

const smStructureOptions = [
  { value: "선금-잔금", label: "선금 · 잔금" },
  { value: "월별", label: "월별" },
  { value: "분기별", label: "분기별" },
] as const;

const defaultPerformanceMonths = 6;
const advanceOffsetDays = 20;
const balanceConfirmedOffsetDays = 20;

type RevenueCategory = (typeof categoryOptions)[number]["value"];
type SmStructure = (typeof smStructureOptions)[number]["value"];

type DateFields = {
  plannedDate: string;
  confirmedDate: string;
};

type MilestoneFields = DateFields & {
  percent: string;
};

type OptionalMilestone = MilestoneFields & {
  enabled: boolean;
};

type AnnualPaymentRow = {
  yearNo: number;
  startDate: string;
  endDate: string;
  totalIncludingVat: string;
  advance: MilestoneFields;
  balance: MilestoneFields;
};

type PeriodicPaymentRow = DateFields & {
  sequence: number;
  label: string;
  periodStart: string;
  periodEnd: string;
  amountIncludingVat: string;
};

type RevenueRegisterModalProps = {
  open: boolean;
  onClose: () => void;
  defaultCategory?: string;
  editRevenue?: Revenue | null;
  onSuccess?: () => void;
};

type RevenueRegisterDraft = {
  category: string;
  revenuePlanStage: RevenuePlanStage;
  syncProjectManagement: boolean;
  businessName: string;
  clientName: string;
  siForm: ServiceFormState;
  smForm: ServiceFormState & SmExtras;
  simpleForm: typeof emptySimpleForm;
};

function formatDateIso(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromIso(dateIso: string) {
  const [year, month, day] = dateIso.split(/[-/]/).map(Number);
  if (!year || !month || !day) {
    return null;
  }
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

function formatDisplayDate(dateIso: string) {
  const date = dateFromIso(dateIso);
  return date ? formatDateIso(date).replaceAll("-", "/") : dateIso;
}

function normalizeDateInput(value: string) {
  const trimmed = value.trim();
  const compact = trimmed.replace(/\D/g, "");
  const normalized =
    compact.length === 8
      ? `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`
      : trimmed.replaceAll("/", "-");
  const date = dateFromIso(normalized);
  return date ? formatDateIso(date) : value;
}

function withoutMarginTop(className: string) {
  return className.replace(/\bmt-1\.5\b/g, "").replace(/\s+/g, " ").trim();
}

function normalizeAmountInput(value: string) {
  const negative = value.trim().startsWith("-");
  const digits = value.replace(/\D/g, "");
  if (!digits) {
    return negative ? "-" : "";
  }
  return `${negative ? "-" : ""}${Number(digits).toLocaleString()}`;
}

function formatAmountInput(value: string) {
  return normalizeAmountInput(value);
}

function endOfMonthIso(base = new Date()) {
  const year = base.getFullYear();
  const month = base.getMonth();
  return formatDateIso(new Date(year, month + 1, 0));
}

function todayIso() {
  return formatDateIso(new Date());
}

function parseAmount(value: string) {
  return Number(value.replace(/,/g, ""));
}

function totalIncludingVatFromInput(value: string, vatIncluded = true) {
  const amount = parseAmount(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return amount;
  }
  return vatIncluded ? amount : Math.round(amount * 1.1);
}

function splitVatFromTotalIncluding(totalIncludingVat: number) {
  const supply = Math.round(totalIncludingVat / 1.1);
  const vat = totalIncludingVat - supply;
  return { totalIncludingVat, supply, vat };
}

function calcEndDateFromMonths(startDate: string, months: number) {
  if (!startDate || !Number.isFinite(months) || months <= 0) {
    return "";
  }
  const start = dateFromIso(startDate);
  if (!start) {
    return "";
  }
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);
  end.setDate(end.getDate() - 1);
  return formatDateIso(end);
}

function addDaysIso(dateIso: string, days: number) {
  const date = dateFromIso(dateIso);
  if (!date || !Number.isFinite(days)) {
    return "";
  }
  date.setDate(date.getDate() + days);
  return formatDateIso(date);
}

function addMonthsIso(dateIso: string, months: number) {
  const date = dateFromIso(dateIso);
  if (!date || !Number.isFinite(months)) {
    return "";
  }
  date.setMonth(date.getMonth() + months);
  return formatDateIso(date);
}

function midDateIso(startIso: string, endIso: string) {
  const start = dateFromIso(startIso);
  const end = dateFromIso(endIso);
  if (!start || !end) {
    return "";
  }
  return formatDateIso(new Date((start.getTime() + end.getTime()) / 2));
}

function defaultDateFields(): DateFields {
  const monthEnd = endOfMonthIso();
  return { plannedDate: monthEnd, confirmedDate: monthEnd };
}

function defaultMilestone(percent: string): MilestoneFields {
  return { percent, ...defaultDateFields() };
}

function defaultOptionalMilestone(
  enabled: boolean,
  percent: string,
): OptionalMilestone {
  return { enabled, ...defaultMilestone(percent) };
}

function defaultMonthsForCategory(category: string) {
  if (category === "SM 용역" || category === "임대" || category === "임대사업") {
    return 12;
  }
  if (category === "기타" || category === "컨설팅") {
    return 1;
  }
  return defaultPerformanceMonths;
}

type ServiceFormState = {
  startDate: string;
  performanceMonths: string;
  endDate: string;
  endDateManual: boolean;
  totalIncludingVat: string;
  vatIncluded: boolean;
  advance: OptionalMilestone;
  interim: OptionalMilestone;
  balance: OptionalMilestone;
  annualContract: boolean;
  annualRows: AnnualPaymentRow[];
  memo: string;
};

type SmExtras = {
  structure: SmStructure;
  periodicAmount: string;
  periodicSchedule: DateFields;
  periodicRows: PeriodicPaymentRow[];
};

const emptyServiceForm = (): ServiceFormState => ({
  startDate: "",
  performanceMonths: String(defaultPerformanceMonths),
  endDate: "",
  endDateManual: false,
  totalIncludingVat: "",
  vatIncluded: true,
  advance: defaultOptionalMilestone(true, "70"),
  interim: defaultOptionalMilestone(false, ""),
  balance: defaultOptionalMilestone(true, "30"),
  annualContract: false,
  annualRows: [],
  memo: "",
});

const emptySmExtras: SmExtras = {
  structure: "선금-잔금",
  periodicAmount: "",
  periodicSchedule: defaultDateFields(),
  periodicRows: [],
};

const emptySimpleForm = {
  startDate: "",
  performanceMonths: String(defaultPerformanceMonths),
  endDate: "",
  endDateManual: false,
  totalIncludingVat: "",
  vatIncluded: true,
  depositAmount: "",
  expectedDate: "",
  actualDate: "",
  memo: "",
};

function emptySmForm(): ServiceFormState & SmExtras {
  return {
    ...emptyServiceForm(),
    ...emptySmExtras,
  };
}

function extractMemoField(memo: string | null | undefined, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = (memo ?? "").match(new RegExp(`${escaped}:\\s*([^\\n]+)`));
  return match?.[1]?.trim() ?? "";
}

function extractMemoAmount(memo: string | null | undefined, label: string) {
  const value = extractMemoField(memo, label).replace(/[^\d.-]/g, "");
  return value || "";
}

function scheduleFromMemo(memo: string | null | undefined) {
  const match = (memo ?? "").match(/\[수금일정\]\s*(\{[\s\S]*\})/);
  if (!match?.[1]) {
    return null;
  }
  try {
    return JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function removeGeneratedMemoLines(memo: string | null | undefined) {
  return (memo ?? "")
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      return (
        trimmed &&
        !trimmed.startsWith("매출구분:") &&
        !trimmed.startsWith("사업(용역)명:") &&
        !trimmed.startsWith("발주기관:") &&
        !trimmed.startsWith("시작(계약)일:") &&
        !trimmed.startsWith("수행개월:") &&
        !trimmed.startsWith("종료일:") &&
        !trimmed.startsWith("전체계약금(부가세포함):") &&
        !trimmed.startsWith("부가세:") &&
        !trimmed.startsWith("공급가액:") &&
        !trimmed.startsWith("연차사업:") &&
        !trimmed.startsWith("[수금일정]")
      );
    })
    .join("\n");
}

function isSiCategory(category: string) {
  return category === "SI 용역";
}

function isSmCategory(category: string) {
  return category === "SM 용역";
}

function isProjectManagedCategory(category: string) {
  return isSiCategory(category) || isSmCategory(category);
}

function isRevenueCategory(category: string): category is RevenueCategory {
  return categoryOptions.some((option) => option.value === category);
}

function normalizeRevenueCategory(category: string) {
  if (category === "임대") {
    return "임대사업";
  }
  return isRevenueCategory(category) ? category : "SI 용역";
}

function isRentalCategory(category: string) {
  return category === "임대" || category === "임대사업";
}

function isSmFormState(
  form: ServiceFormState,
): form is ServiceFormState & SmExtras {
  return "structure" in form;
}

function validateContractPeriod(startDate: string, endDate: string) {
  if (!startDate) {
    return "시작(계약)일을 입력해 주세요.";
  }
  if (!endDate) {
    return "종료일을 입력해 주세요.";
  }
  if (startDate > endDate) {
    return "종료일은 시작(계약)일 이후여야 합니다.";
  }
  return null;
}

function enabledMilestones(form: ServiceFormState) {
  return [
    { key: "선금", ...form.advance },
    form.interim.enabled ? { key: "중도금", ...form.interim } : null,
    form.balance.enabled ? { key: "잔금", ...form.balance } : null,
  ].filter(Boolean) as Array<MilestoneFields & { key: string }>;
}

function milestonePercentTotal(form: ServiceFormState) {
  return enabledMilestones(form).reduce(
    (sum, item) => sum + (parseAmount(item.percent) || 0),
    0,
  );
}

function performanceMonthsNumber(form: ServiceFormState) {
  const months = parseAmount(form.performanceMonths);
  return Number.isFinite(months) ? months : 0;
}

function shouldShowBalance(form: ServiceFormState) {
  return performanceMonthsNumber(form) >= 1;
}

function milestonePercentValue(milestone: MilestoneFields | OptionalMilestone) {
  if ("enabled" in milestone && !milestone.enabled) {
    return 0;
  }
  return parseAmount(milestone.percent) || 0;
}

function calculateBalancePercent(form: ServiceFormState) {
  const advance = milestonePercentValue(form.advance);
  const interim = milestonePercentValue(form.interim);
  return String(Math.max(0, 100 - advance - interim));
}

function calculatedMilestoneAmount(totalIncludingVat: string | number, percent: string) {
  const total =
    typeof totalIncludingVat === "number"
      ? totalIncludingVat
      : parseAmount(totalIncludingVat);
  const parsedPercent = parseAmount(percent);
  if (
    !Number.isFinite(total) ||
    total <= 0 ||
    !Number.isFinite(parsedPercent)
  ) {
    return null;
  }
  return Math.round((total * parsedPercent) / 100);
}

function splitAmountAcrossRows(totalIncludingVat: string, rowCount: number) {
  return splitAmountAcrossRowsFromTotal(parseAmount(totalIncludingVat), rowCount);
}

function splitAmountAcrossRowsFromTotal(total: number, rowCount: number) {
  if (!Number.isFinite(total) || total <= 0 || rowCount <= 0) {
    return Array.from({ length: rowCount }, () => "");
  }
  const base = Math.floor(total / rowCount);
  return Array.from({ length: rowCount }, (_, index) =>
    String(index === rowCount - 1 ? total - base * (rowCount - 1) : base),
  );
}

function annualRowCount(form: ServiceFormState) {
  return Math.max(1, Math.ceil(performanceMonthsNumber(form) / 12));
}

function buildAnnualRows(form: ServiceFormState): AnnualPaymentRow[] {
  if (!form.startDate || !form.endDate || performanceMonthsNumber(form) < 12) {
    return [];
  }

  const count = annualRowCount(form);
  const distributedAmounts = splitAmountAcrossRowsFromTotal(
    totalIncludingVatFromInput(form.totalIncludingVat, form.vatIncluded),
    count,
  );
  const existingByYear = new Map(
    form.annualRows.map((row) => [row.yearNo, row] as const),
  );

  return Array.from({ length: count }, (_, index) => {
    const yearNo = index + 1;
    const existing = existingByYear.get(yearNo);
    const yearStart = addMonthsIso(form.startDate, index * 12);
    const nextYearStart = addMonthsIso(form.startDate, (index + 1) * 12);
    const calculatedEnd = nextYearStart ? addDaysIso(nextYearStart, -1) : "";
    const yearEnd =
      index === count - 1 || !calculatedEnd || calculatedEnd > form.endDate
        ? form.endDate
        : calculatedEnd;
    const advanceDate = addDaysIso(yearStart, advanceOffsetDays);
    const balanceConfirmedDate = addDaysIso(
      yearEnd,
      balanceConfirmedOffsetDays,
    );

    return {
      yearNo,
      startDate: yearStart,
      endDate: yearEnd,
      totalIncludingVat:
        existing?.totalIncludingVat || distributedAmounts[index] || "",
      advance: {
        percent: existing?.advance.percent || "70",
        plannedDate: existing?.advance.plannedDate || advanceDate,
        confirmedDate: existing?.advance.confirmedDate || advanceDate,
      },
      balance: {
        percent: String(
          Math.max(0, 100 - (parseAmount(existing?.advance.percent || "70") || 0)),
        ),
        plannedDate: existing?.balance.plannedDate || yearEnd,
        confirmedDate: existing?.balance.confirmedDate || balanceConfirmedDate,
      },
    };
  });
}

function syncAnnualRows<T extends ServiceFormState>(form: T): T {
  if (!form.annualContract || performanceMonthsNumber(form) < 12) {
    return { ...form, annualContract: false, annualRows: [] } as T;
  }
  return { ...form, annualRows: buildAnnualRows(form) } as T;
}

function periodicIntervalMonths(structure: SmStructure) {
  if (structure === "월별") {
    return 1;
  }
  if (structure === "분기별") {
    return 3;
  }
  return 0;
}

function availableSmStructureOptions() {
  return smStructureOptions;
}

function dateInMonthOffsetIso(dateIso: string, monthOffset: number, day: number) {
  const date = dateFromIso(dateIso);
  if (!date) {
    return "";
  }
  return formatDateIso(
    new Date(date.getFullYear(), date.getMonth() + monthOffset, day),
  );
}

function periodicCollectionDateIso(periodStart: string, periodEnd: string, isLast: boolean) {
  return isLast ? periodEnd : dateInMonthOffsetIso(periodStart, 1, 25);
}

function quarterCollectionDateIso(periodStart: string) {
  const date = dateFromIso(periodStart);
  if (!date) {
    return "";
  }
  const year = date.getFullYear();
  const month = date.getMonth();
  if (month <= 2) {
    return formatDateIso(new Date(year, 3, 25));
  }
  if (month <= 5) {
    return formatDateIso(new Date(year, 6, 25));
  }
  if (month <= 8) {
    return formatDateIso(new Date(year, 9, 25));
  }
  return formatDateIso(new Date(year, 11, 25));
}

function quarterEndIso(dateIso: string) {
  const date = dateFromIso(dateIso);
  if (!date) {
    return "";
  }
  const quarterEndMonth = Math.floor(date.getMonth() / 3) * 3 + 2;
  return formatDateIso(new Date(date.getFullYear(), quarterEndMonth + 1, 0));
}

function buildQuarterlyRows(form: ServiceFormState & SmExtras) {
  const descriptors: Array<{
    periodStart: string;
    periodEnd: string;
    plannedDate: string;
  }> = [];
  let currentStart = form.startDate;

  while (currentStart && currentStart <= form.endDate && descriptors.length < 40) {
    const calculatedQuarterEnd = quarterEndIso(currentStart);
    const periodEnd =
      !calculatedQuarterEnd || calculatedQuarterEnd > form.endDate
        ? form.endDate
        : calculatedQuarterEnd;

    descriptors.push({
      periodStart: currentStart,
      periodEnd,
      plannedDate: quarterCollectionDateIso(currentStart),
    });

    const nextStart = addDaysIso(periodEnd, 1);
    if (!nextStart || nextStart > form.endDate) {
      break;
    }
    currentStart = nextStart;
  }

  const distributedAmounts = splitAmountAcrossRowsFromTotal(
    totalIncludingVatFromInput(form.totalIncludingVat, form.vatIncluded),
    descriptors.length,
  );
  const existingBySequence = new Map(
    form.periodicRows.map((row) => [row.sequence, row] as const),
  );

  return descriptors.map((descriptor, index) => {
    const sequence = index + 1;
    const existing = existingBySequence.get(sequence);
    const canKeepExistingDates =
      existing?.periodStart === descriptor.periodStart &&
      existing?.periodEnd === descriptor.periodEnd;

    return {
      sequence,
      label: `${sequence}회차`,
      periodStart: descriptor.periodStart,
      periodEnd: descriptor.periodEnd,
      amountIncludingVat:
        existing?.amountIncludingVat ||
        form.periodicAmount ||
        distributedAmounts[index] ||
        "",
      plannedDate:
        canKeepExistingDates && existing?.plannedDate
          ? existing.plannedDate
          : descriptor.plannedDate,
      confirmedDate:
        canKeepExistingDates && existing?.confirmedDate
          ? existing.confirmedDate
          : descriptor.plannedDate,
    };
  });
}

function buildPeriodicRows(form: ServiceFormState & SmExtras) {
  const intervalMonths = periodicIntervalMonths(form.structure);
  if (!form.startDate || !form.endDate || intervalMonths <= 0) {
    return [];
  }

  if (form.structure === "분기별") {
    return buildQuarterlyRows(form);
  }

  const rows: PeriodicPaymentRow[] = [];
  const existingBySequence = new Map(
    form.periodicRows.map((row) => [row.sequence, row] as const),
  );
  let currentStart = form.startDate;

  while (currentStart && currentStart <= form.endDate && rows.length < 120) {
    const sequence = rows.length + 1;
    const existing = existingBySequence.get(sequence);
    const nextStart = addMonthsIso(currentStart, intervalMonths);
    const calculatedEnd = nextStart ? addDaysIso(nextStart, -1) : "";
    const periodEnd =
      !calculatedEnd || calculatedEnd > form.endDate
        ? form.endDate
        : calculatedEnd;
    const isLast = !nextStart || nextStart > form.endDate;
    const collectionDate = periodicCollectionDateIso(
      currentStart,
      periodEnd,
      isLast,
    );
    const canKeepExistingDates =
      existing?.periodStart === currentStart && existing?.periodEnd === periodEnd;

    rows.push({
      sequence,
      label: `${sequence}회차`,
      periodStart: currentStart,
      periodEnd,
      amountIncludingVat:
        existing?.amountIncludingVat || form.periodicAmount || "",
      plannedDate:
        canKeepExistingDates && existing?.plannedDate
          ? existing.plannedDate
          : collectionDate,
      confirmedDate:
        canKeepExistingDates && existing?.confirmedDate
          ? existing.confirmedDate
          : collectionDate,
    });

    if (!nextStart || nextStart > form.endDate) {
      break;
    }
    currentStart = nextStart;
  }

  return rows;
}

function calculatedPeriodicAmount(form: ServiceFormState & SmExtras) {
  if (form.structure !== "분기별") {
    return "";
  }
  const rowCount = buildQuarterlyRows({ ...form, periodicAmount: "" }).length;
  const amounts = splitAmountAcrossRows(form.totalIncludingVat, rowCount);
  return amounts[0] || "";
}

function effectivePeriodicAmount(form: ServiceFormState & SmExtras) {
  return form.periodicAmount || calculatedPeriodicAmount(form);
}

function syncPeriodicRows<T extends ServiceFormState & SmExtras>(form: T): T {
  if (form.structure === "선금-잔금") {
    return { ...form, periodicRows: [] } as T;
  }
  return { ...form, periodicRows: buildPeriodicRows(form) } as T;
}

function syncDerivedSchedules<T extends ServiceFormState>(form: T): T {
  const next = syncPaymentSchedule(form, { updateDates: true });
  return isSmFormState(next) ? (syncPeriodicRows(next) as T) : next;
}

function totalIncludingVatFromAnnualRows(rows: AnnualPaymentRow[]) {
  return rows.reduce((sum, row) => {
    const amount = parseAmount(row.totalIncludingVat);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
}

function totalIncludingVatFromPeriodicRows(rows: PeriodicPaymentRow[]) {
  return rows.reduce((sum, row) => {
    const amount = parseAmount(row.amountIncludingVat);
    return sum + (Number.isFinite(amount) ? amount : 0);
  }, 0);
}

function buildRentalMonthlyRows(form: typeof emptySimpleForm, monthlyIncludingVat: number) {
  if (!form.startDate || !form.endDate) {
    return [];
  }

  const rows: PeriodicPaymentRow[] = [];
  let currentStart = form.startDate;

  while (currentStart && currentStart <= form.endDate && rows.length < 120) {
    const sequence = rows.length + 1;
    const nextStart = addMonthsIso(currentStart, 1);
    const calculatedEnd = nextStart ? addDaysIso(nextStart, -1) : "";
    const periodEnd =
      !calculatedEnd || calculatedEnd > form.endDate
        ? form.endDate
        : calculatedEnd;

    rows.push({
      sequence,
      label: `${sequence}회차`,
      periodStart: currentStart,
      periodEnd,
      amountIncludingVat:
        Number.isFinite(monthlyIncludingVat) && monthlyIncludingVat > 0
          ? String(monthlyIncludingVat)
          : "",
      plannedDate: currentStart,
      confirmedDate: currentStart,
    });

    if (!nextStart || nextStart > form.endDate) {
      break;
    }
    currentStart = nextStart;
  }

  return rows;
}

function totalIncludingVatFromRows(rows: PeriodicPaymentRow[]) {
  return rows.reduce((sum, row) => sum + (parseAmount(row.amountIncludingVat) || 0), 0);
}

function amountPayloadFromTotal(totalIncludingVatValue: number) {
  const breakdown = splitVatFromTotalIncluding(totalIncludingVatValue);
  return {
    totalIncludingVat: breakdown.totalIncludingVat,
    vatAmount: breakdown.vat,
    amountSupply: breakdown.supply,
  };
}

function contractTotalForForm(form: Pick<ServiceFormState, "totalIncludingVat" | "vatIncluded">) {
  return totalIncludingVatFromInput(form.totalIncludingVat, form.vatIncluded);
}

function syncPaymentSchedule<T extends ServiceFormState>(
  form: T,
  options: { updateDates?: boolean } = {},
): T {
  const showBalance = shouldShowBalance(form);
  const advanceDate = addDaysIso(form.startDate, advanceOffsetDays);
  const interimDate = midDateIso(form.startDate, form.endDate);
  const balanceConfirmedDate = addDaysIso(
    form.endDate,
    balanceConfirmedOffsetDays,
  );

  const next: T = {
    ...form,
    balance: {
      ...form.balance,
      enabled: showBalance,
      percent: showBalance ? calculateBalancePercent(form) : form.balance.percent,
    },
  } as T;

  if (!options.updateDates) {
    return syncAnnualRows(next);
  }

  return syncAnnualRows({
    ...next,
    advance: {
      ...next.advance,
      plannedDate: advanceDate || next.advance.plannedDate,
      confirmedDate: advanceDate || next.advance.confirmedDate,
    },
    interim: {
      ...next.interim,
      plannedDate: interimDate || next.interim.plannedDate,
      confirmedDate: interimDate || next.interim.confirmedDate,
    },
    balance: {
      ...next.balance,
      plannedDate: next.endDate || next.balance.plannedDate,
      confirmedDate: balanceConfirmedDate || next.balance.confirmedDate,
    },
  } as T);
}

function validatePaymentSchedule(form: ServiceFormState) {
  const hasAdvance = form.advance.enabled;
  const hasInterim = form.interim.enabled;
  const hasBalance = form.balance.enabled;

  if (!hasAdvance && !hasInterim && !hasBalance) {
    return "선금, 중도금, 잔금 중 하나 이상을 선택해 주세요.";
  }

  if (hasAdvance && (!form.advance.percent || !form.advance.plannedDate)) {
    return "선금의 퍼센트와 예정일을 입력해 주세요.";
  }
  if (hasInterim) {
    if (!form.interim.percent || !form.interim.plannedDate) {
      return "중도금을 사용할 경우 퍼센트와 예정일을 입력해 주세요.";
    }
  }
  if (hasBalance) {
    if (!form.balance.percent || !form.balance.plannedDate) {
      return "잔금을 사용할 경우 퍼센트와 예정일을 입력해 주세요.";
    }
  }
  const total = milestonePercentTotal(form);
  if (total !== 100) {
    return `수금 비율 합계는 100%여야 합니다. (현재 ${total}%)`;
  }
  return null;
}

function ContractPeriodFields({
  revenuePlanStage,
  startDate,
  performanceMonths,
  endDate,
  monthsLabel = "수행 개월",
  endHint = "수행 개월 기준 자동 계산 · 수정 가능",
  onRevenuePlanStageChange,
  onStartChange,
  onMonthsChange,
  onEndChange,
  inputClass,
}: {
  revenuePlanStage?: RevenuePlanStage;
  startDate: string;
  performanceMonths: string;
  endDate: string;
  monthsLabel?: string;
  endHint?: string;
  onRevenuePlanStageChange?: (value: RevenuePlanStage) => void;
  onStartChange: (value: string) => void;
  onMonthsChange: (value: string) => void;
  onEndChange: (value: string) => void;
  inputClass: string;
}) {
  const showRevenuePlanStage =
    revenuePlanStage !== undefined && onRevenuePlanStageChange !== undefined;
  const dateInputClass = withoutMarginTop(inputClass);

  return (
    <div className={showRevenuePlanStage ? "grid gap-4 sm:grid-cols-4" : "grid gap-4 sm:grid-cols-3"}>
      {showRevenuePlanStage ? (
        <RevenuePlanStageField
          value={revenuePlanStage}
          onChange={onRevenuePlanStageChange}
          inputClass={inputClass}
        />
      ) : null}
      <label className="block text-sm">
        <span className="font-medium text-slate-700">시작(계약)일</span>
        <DateTextInputWithPicker
          value={startDate}
          onChange={onStartChange}
          placeholder="yyyy/mm/dd"
          required
          inputClassName={dateInputClass}
        />
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700">{monthsLabel}</span>
        <input
          type="number"
          min={1}
          step={1}
          required
          value={performanceMonths}
          onChange={(event) => onMonthsChange(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700">종료일</span>
        <DateTextInputWithPicker
          value={endDate}
          onChange={onEndChange}
          placeholder="yyyy/mm/dd"
          required
          inputClassName={dateInputClass}
        />
        <p className="mt-1 text-xs text-slate-500">{endHint}</p>
      </label>
    </div>
  );
}

function RevenuePlanStageField({
  value,
  onChange,
  inputClass,
}: {
  value: RevenuePlanStage;
  onChange: (value: RevenuePlanStage) => void;
  inputClass: string;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-slate-700">매출구분</span>
      <select
        value={value}
        onChange={(event) =>
          onChange(normalizeRevenuePlanStage(event.target.value, value))
        }
        className={inputClass}
      >
        {revenuePlanStageOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ContractAmountFields({
  totalIncludingVat,
  vatIncluded,
  amountLabel = "전체 계약금 (원)",
  onTotalChange,
  onVatIncludedChange,
  inputClass,
}: {
  totalIncludingVat: string;
  vatIncluded: boolean;
  amountLabel?: string;
  onTotalChange: (value: string) => void;
  onVatIncludedChange: (value: boolean) => void;
  inputClass: string;
}) {
  const total = totalIncludingVatFromInput(totalIncludingVat, vatIncluded);
  const breakdown =
    Number.isFinite(total) && total > 0
      ? splitVatFromTotalIncluding(total)
      : null;

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
      <label className="block text-sm">
        <span className="font-medium text-slate-700">{amountLabel}</span>
        <input
          type="text"
          inputMode="numeric"
          required
          value={formatAmountInput(totalIncludingVat)}
          onChange={(event) => onTotalChange(normalizeAmountInput(event.target.value))}
          placeholder="110000000"
          className={inputClass}
        />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={vatIncluded}
          onChange={(event) => onVatIncludedChange(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
        />
        입력 금액은 부가세 포함
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">부가세 포함</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {breakdown ? `${breakdown.totalIncludingVat.toLocaleString()}원` : "-"}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">부가세 (10%)</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {breakdown ? `${breakdown.vat.toLocaleString()}원` : "-"}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
          <p className="text-xs text-slate-500">공급가액</p>
          <p className="mt-1 text-sm font-semibold text-emerald-700">
            {breakdown ? `${breakdown.supply.toLocaleString()}원` : "-"}
          </p>
        </div>
      </div>
    </div>
  );
}

function PaymentScheduleSection({
  form,
  onChange,
  totalIncludingVat,
}: {
  form: ServiceFormState;
  onChange: (next: ServiceFormState) => void;
  totalIncludingVat: string;
}) {
  const percentTotal = milestonePercentTotal(form);
  const showBalance = shouldShowBalance(form);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">수금 일정</p>
        <span className="text-xs text-slate-500">비율 합계 {percentTotal}%</span>
      </div>
      <MilestoneRow
        label="선금"
        milestone={form.advance}
        canDisable
        amount={calculatedMilestoneAmount(totalIncludingVat, form.advance.percent)}
        onChange={(advance) =>
          onChange(syncPaymentSchedule({ ...form, advance }))
        }
      />
      <MilestoneRow
        label="중도금"
        milestone={form.interim}
        canDisable
        amount={calculatedMilestoneAmount(totalIncludingVat, form.interim.percent)}
        onChange={(interim) =>
          onChange(
            syncPaymentSchedule(
              { ...form, interim },
              { updateDates: interim.enabled !== form.interim.enabled },
            ),
          )
        }
      />
      {showBalance ? (
        <MilestoneRow
          label="잔금"
          milestone={form.balance}
          amount={calculatedMilestoneAmount(totalIncludingVat, form.balance.percent)}
          percentReadOnly
          onChange={(balance) =>
            onChange(syncPaymentSchedule({ ...form, balance }))
          }
        />
      ) : null}
    </div>
  );
}

function MilestoneRow<T extends MilestoneFields | OptionalMilestone>({
  label,
  milestone,
  onChange,
  amount,
  canDisable,
  percentReadOnly,
}: {
  label: string;
  milestone: T;
  onChange: (next: T) => void;
  amount: number | null;
  canDisable?: boolean;
  percentReadOnly?: boolean;
}) {
  const optional = "enabled" in milestone;
  const enabled = optional ? milestone.enabled : true;
  const amountBreakdown =
    amount === null ? null : splitVatFromTotalIncluding(amount);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">{label}</p>
        {canDisable && optional ? (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={milestone.enabled}
              onChange={(event) =>
                onChange({ ...milestone, enabled: event.target.checked } as T)
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
            />
            사용
          </label>
        ) : (
          <span className="text-xs font-medium text-emerald-700">필수</span>
        )}
      </div>

      {enabled ? (
        <div className="mt-3 grid gap-2 md:grid-cols-[92px_repeat(4,minmax(0,1fr))] md:items-start">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">퍼센트 (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              readOnly={percentReadOnly}
              value={milestone.percent}
              onChange={(event) =>
                onChange({ ...milestone, percent: event.target.value } as T)
              }
              className={[
                "mt-1.5 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20",
                percentReadOnly ? "bg-slate-100" : "bg-white",
              ].join(" ")}
            />
          </label>
          <div className="block text-sm">
            <span className="font-medium text-slate-700">금액(부가세 포함)</span>
            <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
              <p className="text-sm font-semibold text-slate-900 tabular-nums">
                {amountBreakdown === null
                  ? "-"
                  : `${amountBreakdown.totalIncludingVat.toLocaleString()}원`}
              </p>
            </div>
          </div>
          <div className="block text-sm">
            <span className="font-medium text-slate-700">공급가액</span>
            <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
              <p className="text-sm font-semibold text-slate-900 tabular-nums">
                {amountBreakdown === null
                  ? "-"
                  : `${amountBreakdown.supply.toLocaleString()}원`}
              </p>
            </div>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">예정일</span>
            <DateTextInputWithPicker
              value={milestone.plannedDate}
              onChange={(value) =>
                onChange({
                  ...milestone,
                  plannedDate: value,
                } as T)
              }
              placeholder="yyyy/mm/dd"
              inputClassName="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">확정일</span>
            <DateTextInputWithPicker
              value={milestone.confirmedDate}
              onChange={(value) =>
                onChange({
                  ...milestone,
                  confirmedDate: value,
                } as T)
              }
              placeholder="yyyy/mm/dd"
              inputClassName="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">체크하면 {label} 수금 일정을 입력할 수 있습니다.</p>
      )}
    </div>
  );
}

function AnnualContractSection({
  form,
  onChange,
  inputClass,
}: {
  form: ServiceFormState;
  onChange: (next: ServiceFormState) => void;
  inputClass: string;
}) {
  const canUseAnnual = performanceMonthsNumber(form) >= 12;

  if (!canUseAnnual) {
    return null;
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-4">
      <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <input
          type="checkbox"
          checked={form.annualContract}
          onChange={(event) =>
            onChange(
              syncAnnualRows({
                ...form,
                annualContract: event.target.checked,
              }),
            )
          }
          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
        />
        연차사업
      </label>

      {form.annualContract ? (
        <div className="space-y-3">
          {form.annualRows.map((row) => (
            <div
              key={row.yearNo}
              className="rounded-lg border border-slate-200 bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  {row.yearNo}차년도
                </p>
                <span className="text-xs text-slate-500">
                  {row.startDate} ~ {row.endDate}
                </span>
              </div>
              <label className="mt-3 block text-sm">
                <span className="font-medium text-slate-700">
                  {row.yearNo}차년도 계약금 (부가세 포함, 원)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatAmountInput(row.totalIncludingVat)}
                  onChange={(event) =>
                    onChange({
                      ...form,
                      annualRows: form.annualRows.map((item) =>
                        item.yearNo === row.yearNo
                          ? {
                              ...item,
                              totalIncludingVat: normalizeAmountInput(
                                event.target.value,
                              ),
                            }
                          : item,
                      ),
                    })
                  }
                  className={inputClass}
                />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <MilestoneRow
                  label={`${row.yearNo}차년도 선금`}
                  milestone={row.advance}
                  amount={calculatedMilestoneAmount(
                    row.totalIncludingVat,
                    row.advance.percent,
                  )}
                  onChange={(advance) =>
                    onChange({
                      ...form,
                      annualRows: form.annualRows.map((item) =>
                        item.yearNo === row.yearNo
                          ? {
                              ...item,
                              advance,
                              balance: {
                                ...item.balance,
                                percent: String(
                                  Math.max(
                                    0,
                                    100 - (parseAmount(advance.percent) || 0),
                                  ),
                                ),
                              },
                            }
                          : item,
                      ),
                    })
                  }
                />
                <MilestoneRow
                  label={`${row.yearNo}차년도 잔금`}
                  milestone={row.balance}
                  amount={calculatedMilestoneAmount(
                    row.totalIncludingVat,
                    row.balance.percent,
                  )}
                  percentReadOnly
                  onChange={(balance) =>
                    onChange({
                      ...form,
                      annualRows: form.annualRows.map((item) =>
                        item.yearNo === row.yearNo ? { ...item, balance } : item,
                      ),
                    })
                  }
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PeriodicPaymentRowsSection({
  form,
  onChange,
  inputClass,
}: {
  form: ServiceFormState & SmExtras;
  onChange: (next: ServiceFormState & SmExtras) => void;
  inputClass: string;
}) {
  if (form.structure === "선금-잔금") {
    return null;
  }

  const dateInputClass = withoutMarginTop(inputClass);
  const total = totalIncludingVatFromPeriodicRows(form.periodicRows);

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">지급 회차</p>
        <span className="text-xs text-slate-500">
          합계 {total.toLocaleString()}원
        </span>
      </div>
      <div className="space-y-3">
        {form.periodicRows.map((row) => (
          <div
            key={row.sequence}
            className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3 lg:grid-cols-[1.1fr_1fr_1fr_1fr]"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">{row.label}</p>
              <p className="mt-1 text-xs text-slate-500">
                {row.periodStart} ~ {row.periodEnd}
              </p>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">
                지급액 (부가세 포함)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={formatAmountInput(row.amountIncludingVat)}
                onChange={(event) =>
                  onChange({
                    ...form,
                    periodicRows: form.periodicRows.map((item) =>
                      item.sequence === row.sequence
                        ? {
                            ...item,
                            amountIncludingVat: normalizeAmountInput(
                              event.target.value,
                            ),
                          }
                        : item,
                    ),
                  })
                }
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">예정일</span>
              <DateTextInputWithPicker
                value={row.plannedDate}
                onChange={(value) =>
                  onChange({
                    ...form,
                    periodicRows: form.periodicRows.map((item) =>
                      item.sequence === row.sequence
                        ? {
                            ...item,
                            plannedDate: value,
                          }
                        : item,
                    ),
                  })
                }
                placeholder="yyyy/mm/dd"
                inputClassName={dateInputClass}
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">확정일</span>
              <DateTextInputWithPicker
                value={row.confirmedDate}
                onChange={(value) =>
                  onChange({
                    ...form,
                    periodicRows: form.periodicRows.map((item) =>
                      item.sequence === row.sequence
                        ? {
                            ...item,
                            confirmedDate: value,
                          }
                        : item,
                    ),
                  })
                }
                placeholder="yyyy/mm/dd"
                inputClassName={dateInputClass}
              />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}

function applyPeriodChange(
  prev: ServiceFormState,
  patch: Partial<ServiceFormState>,
): ServiceFormState {
  const next = { ...prev, ...patch };
  if (!next.endDateManual) {
    const months = parseAmount(next.performanceMonths);
    if (next.startDate && Number.isFinite(months) && months > 0) {
      next.endDate = calcEndDateFromMonths(next.startDate, months);
    }
  }
  return syncDerivedSchedules(next);
}

function stringValue(value: unknown, fallback = "") {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : fallback;
}

function boolValue(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function milestoneFromUnknown(
  value: unknown,
  fallback: MilestoneFields,
): MilestoneFields {
  const item = recordValue(value) as Partial<MilestoneFields>;
  return {
    percent: stringValue(item.percent, fallback.percent),
    plannedDate: stringValue(item.plannedDate, fallback.plannedDate),
    confirmedDate: stringValue(item.confirmedDate, fallback.confirmedDate),
  };
}

function optionalMilestoneFromUnknown(
  value: unknown,
  fallback: OptionalMilestone,
): OptionalMilestone {
  const item = recordValue(value) as Partial<OptionalMilestone>;
  return {
    enabled: boolValue(item.enabled, fallback.enabled),
    ...milestoneFromUnknown(value, fallback),
  };
}

function annualRowsFromUnknown(value: unknown): AnnualPaymentRow[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((row, index) => {
    const item = recordValue(row) as Partial<AnnualPaymentRow>;
    return {
      yearNo:
        typeof item.yearNo === "number" && Number.isFinite(item.yearNo)
          ? item.yearNo
          : index + 1,
      startDate: stringValue(item.startDate),
      endDate: stringValue(item.endDate),
      totalIncludingVat: stringValue(item.totalIncludingVat),
      advance: optionalMilestoneFromUnknown(item.advance, defaultOptionalMilestone(true, "70")),
      balance: milestoneFromUnknown(item.balance, defaultMilestone("30")),
    };
  });
}

function periodicRowsFromUnknown(value: unknown): PeriodicPaymentRow[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((row, index) => {
    const item = recordValue(row) as Partial<PeriodicPaymentRow>;
    return {
      sequence:
        typeof item.sequence === "number" && Number.isFinite(item.sequence)
          ? item.sequence
          : index + 1,
      label: stringValue(item.label, `${index + 1}회차`),
      periodStart: stringValue(item.periodStart),
      periodEnd: stringValue(item.periodEnd),
      amountIncludingVat: stringValue(item.amountIncludingVat),
      plannedDate: stringValue(item.plannedDate),
      confirmedDate: stringValue(item.confirmedDate),
    };
  });
}

function dateFieldsFromUnknown(value: unknown, fallback: DateFields): DateFields {
  const item = recordValue(value) as Partial<DateFields>;
  return {
    plannedDate: stringValue(item.plannedDate, fallback.plannedDate),
    confirmedDate: stringValue(item.confirmedDate, fallback.confirmedDate),
  };
}

function serviceFormFromUnknown<T extends ServiceFormState>(
  value: unknown,
  fallback: T,
): T {
  const item = recordValue(value) as Partial<ServiceFormState>;
  return syncPaymentSchedule(
    {
      ...fallback,
      startDate: stringValue(item.startDate, fallback.startDate),
      performanceMonths: stringValue(
        item.performanceMonths,
        fallback.performanceMonths,
      ),
      endDate: stringValue(item.endDate, fallback.endDate),
      endDateManual: boolValue(item.endDateManual, fallback.endDateManual),
      totalIncludingVat: stringValue(
        item.totalIncludingVat,
        fallback.totalIncludingVat,
      ),
      vatIncluded: boolValue(item.vatIncluded, fallback.vatIncluded),
      advance: optionalMilestoneFromUnknown(item.advance, fallback.advance),
      interim: optionalMilestoneFromUnknown(item.interim, fallback.interim),
      balance: optionalMilestoneFromUnknown(item.balance, fallback.balance),
      annualContract: boolValue(item.annualContract, fallback.annualContract),
      annualRows: annualRowsFromUnknown(item.annualRows),
      memo: stringValue(item.memo, fallback.memo),
    } as T,
    { updateDates: false },
  );
}

function smFormFromUnknown(
  value: unknown,
  fallback: ServiceFormState & SmExtras,
) {
  const item = recordValue(value);
  const structure = smStructureOptions.some(
    (option) => option.value === item.structure,
  )
    ? (item.structure as SmStructure)
    : fallback.structure;

  return syncPeriodicRows({
    ...serviceFormFromUnknown(value, fallback),
    structure,
    periodicAmount: stringValue(item.periodicAmount, fallback.periodicAmount),
    periodicSchedule: dateFieldsFromUnknown(
      item.periodicSchedule,
      fallback.periodicSchedule,
    ),
    periodicRows: periodicRowsFromUnknown(item.periodicRows),
  });
}

function simpleFormFromUnknown(
  value: unknown,
  fallback: typeof emptySimpleForm,
) {
  const item = recordValue(value) as Partial<typeof emptySimpleForm>;
  return {
    ...fallback,
    startDate: stringValue(item.startDate, fallback.startDate),
    performanceMonths: stringValue(
      item.performanceMonths,
      fallback.performanceMonths,
    ),
    endDate: stringValue(item.endDate, fallback.endDate),
    endDateManual: boolValue(item.endDateManual, fallback.endDateManual),
    totalIncludingVat: stringValue(
      item.totalIncludingVat,
      fallback.totalIncludingVat,
    ),
    vatIncluded: boolValue(item.vatIncluded, fallback.vatIncluded),
    depositAmount: stringValue(item.depositAmount, fallback.depositAmount),
    expectedDate: stringValue(item.expectedDate, fallback.expectedDate),
    actualDate: stringValue(item.actualDate, fallback.actualDate),
    memo: stringValue(item.memo, fallback.memo),
  };
}

function draftFromUnknown(
  value: unknown,
  fallback: RevenueRegisterDraft,
): RevenueRegisterDraft {
  const item = recordValue(value);
  return {
    category: normalizeRevenueCategory(stringValue(item.category, fallback.category)),
    revenuePlanStage: normalizeRevenuePlanStage(
      stringValue(item.revenuePlanStage, fallback.revenuePlanStage),
      fallback.revenuePlanStage,
    ),
    syncProjectManagement: boolValue(
      item.syncProjectManagement,
      fallback.syncProjectManagement,
    ),
    businessName: stringValue(item.businessName, fallback.businessName),
    clientName: stringValue(item.clientName, fallback.clientName),
    siForm: serviceFormFromUnknown(item.siForm, fallback.siForm),
    smForm: smFormFromUnknown(item.smForm, fallback.smForm),
    simpleForm: simpleFormFromUnknown(item.simpleForm, fallback.simpleForm),
  };
}

function buildDefaultDraft(defaultCategory: string): RevenueRegisterDraft {
  const nextCategory = normalizeRevenueCategory(defaultCategory);
  const today = todayIso();
  const siMonths = defaultMonthsForCategory("SI 용역");
  const smMonths = defaultMonthsForCategory("SM 용역");
  const simpleMonths = defaultMonthsForCategory(nextCategory);
  const siEndDate = calcEndDateFromMonths(today, siMonths);
  const smEndDate = calcEndDateFromMonths(today, smMonths);
  const simpleEndDate = calcEndDateFromMonths(today, simpleMonths);
  const monthEnd = endOfMonthIso();

  return {
    category: nextCategory,
    revenuePlanStage: revenuePlanStageFromStartDate(today),
    syncProjectManagement: isProjectManagedCategory(nextCategory),
    businessName: "",
    clientName: "",
    siForm: syncPaymentSchedule(
      {
        ...emptyServiceForm(),
        startDate: today,
        performanceMonths: String(siMonths),
        endDate: siEndDate || "",
        advance: defaultOptionalMilestone(true, "70"),
        interim: defaultOptionalMilestone(false, ""),
        balance: defaultOptionalMilestone(true, "30"),
      },
      { updateDates: true },
    ),
    smForm: syncPeriodicRows({
      ...syncPaymentSchedule(
        {
          ...emptyServiceForm(),
          startDate: today,
          performanceMonths: String(smMonths),
          endDate: smEndDate || "",
        },
        { updateDates: true },
      ),
      ...emptySmExtras,
      periodicSchedule: {
        plannedDate: monthEnd,
        confirmedDate: monthEnd,
      },
    }),
    simpleForm: {
      ...emptySimpleForm,
      startDate: today,
      performanceMonths: String(simpleMonths),
      endDate: simpleEndDate || "",
      expectedDate: monthEnd,
    },
  };
}

function draftFromRevenue(
  revenue: Revenue,
  defaultCategory: string,
): RevenueRegisterDraft {
  const draft = buildDefaultDraft(revenue.category || defaultCategory);
  const memo = revenue.memo ?? "";
  const schedule = scheduleFromMemo(memo);
  const category = normalizeRevenueCategory(revenue.category || draft.category);
  const businessName =
    stringValue(schedule?.businessName) ||
    extractMemoField(memo, "사업(용역)명") ||
    "";
  const clientName =
    stringValue(schedule?.clientName) || extractMemoField(memo, "발주기관");
  const startDate =
    stringValue(schedule?.startDate) ||
    normalizeDateInput(extractMemoField(memo, "시작(계약)일"));
  const revenuePlanStage = normalizeRevenuePlanStage(
    stringValue(schedule?.revenuePlanStage) || extractMemoField(memo, "매출구분"),
    revenuePlanStageFromStartDate(startDate || draft.simpleForm.startDate),
  );
  const endDate =
    stringValue(schedule?.endDate) ||
    normalizeDateInput(extractMemoField(memo, "종료일"));
  const performanceMonths =
    stringValue(schedule?.performanceMonths) ||
    extractMemoField(memo, "수행개월").replace(/[^\d.-]/g, "");
  const totalIncludingVat =
    stringValue(schedule?.monthlyAmountIncludingVat) ||
    stringValue(schedule?.totalIncludingVat) ||
    extractMemoAmount(memo, "월임대료(부가세포함)") ||
    extractMemoAmount(memo, "월 임대료(부가세포함)") ||
    extractMemoAmount(memo, "월계약금(부가세포함)") ||
    extractMemoAmount(memo, "전체계약금(부가세포함)") ||
    String((Number(revenue.amountSupply) || 0) + (Number(revenue.vatAmount) || 0));
  const memoOnly = removeGeneratedMemoLines(memo);

  if (isSiCategory(category)) {
    const payments =
      schedule?.payments && typeof schedule.payments === "object"
        ? (schedule.payments as Record<string, unknown>)
        : {};
    const siForm = syncPaymentSchedule(
      {
        ...draft.siForm,
        startDate: startDate || draft.siForm.startDate,
        performanceMonths: performanceMonths || draft.siForm.performanceMonths,
        endDate: endDate || draft.siForm.endDate,
        endDateManual: Boolean(endDate),
        totalIncludingVat,
        advance: optionalMilestoneFromUnknown(payments.advance, draft.siForm.advance),
        interim: optionalMilestoneFromUnknown(
          payments.interim,
          draft.siForm.interim,
        ),
        balance: optionalMilestoneFromUnknown(
          payments.balance,
          draft.siForm.balance,
        ),
        annualContract: boolValue(schedule?.annualContract, false),
        annualRows: annualRowsFromUnknown(schedule?.annualRows),
        memo: memoOnly,
      },
      { updateDates: false },
    );
  return {
    ...draft,
    category,
    revenuePlanStage,
    syncProjectManagement: isProjectManagedCategory(category),
    businessName,
    clientName,
    siForm,
  };
  }

  if (isSmCategory(category)) {
    const payments =
      schedule?.payments && typeof schedule.payments === "object"
        ? (schedule.payments as Record<string, unknown>)
        : {};
    const structure = smStructureOptions.some(
      (option) => option.value === schedule?.structure,
    )
      ? (schedule?.structure as SmStructure)
      : "선금-잔금";
    const smForm = syncPeriodicRows(
      syncPaymentSchedule(
        {
          ...draft.smForm,
          startDate: startDate || draft.smForm.startDate,
          performanceMonths: performanceMonths || draft.smForm.performanceMonths,
          endDate: endDate || draft.smForm.endDate,
          endDateManual: Boolean(endDate),
          totalIncludingVat,
          advance: optionalMilestoneFromUnknown(payments.advance, draft.smForm.advance),
          interim: optionalMilestoneFromUnknown(
            payments.interim,
            draft.smForm.interim,
          ),
          balance: optionalMilestoneFromUnknown(
            payments.balance,
            draft.smForm.balance,
          ),
          structure,
          periodicAmount: stringValue(schedule?.periodicAmount),
          periodicRows: periodicRowsFromUnknown(schedule?.periodicRows),
          memo: memoOnly,
        },
        { updateDates: false },
      ),
    );
    return {
    ...draft,
    category,
    revenuePlanStage,
    syncProjectManagement: isProjectManagedCategory(category),
    businessName,
    clientName,
    smForm,
  };
  }

  return {
    ...draft,
    category,
    revenuePlanStage,
    syncProjectManagement: isProjectManagedCategory(category),
    businessName,
    clientName,
    simpleForm: {
      ...draft.simpleForm,
      startDate: startDate || draft.simpleForm.startDate,
      performanceMonths: performanceMonths || draft.simpleForm.performanceMonths,
      endDate: endDate || draft.simpleForm.endDate,
      endDateManual: Boolean(endDate),
      totalIncludingVat,
      depositAmount: extractMemoAmount(memo, "보증금"),
      expectedDate: revenue.expectedDate?.slice(0, 10) || draft.simpleForm.expectedDate,
      actualDate: revenue.actualDate?.slice(0, 10) || "",
      memo: memoOnly,
    },
  };
}

export function RevenueRegisterModal({
  open,
  onClose,
  defaultCategory = "SI 용역",
  editRevenue = null,
  onSuccess,
}: RevenueRegisterModalProps) {
  const titleId = useId();
  const businessNameListId = useId();
  const clientNameListId = useId();
  const [category, setCategory] = useState<string>("SI 용역");
  const [revenuePlanStage, setRevenuePlanStage] = useState<RevenuePlanStage>("CONFIRMED");
  const [syncProjectManagement, setSyncProjectManagement] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [clientName, setClientName] = useState("");
  const [siForm, setSiForm] = useState<ServiceFormState>(emptyServiceForm);
  const [smForm, setSmForm] = useState<ServiceFormState & SmExtras>(emptySmForm);
  const [simpleForm, setSimpleForm] = useState(emptySimpleForm);
  const [referenceProjects, setReferenceProjects] = useState<Project[]>([]);
  const [referenceRevenues, setReferenceRevenues] = useState<Revenue[]>([]);
  const [loadingReferenceData, setLoadingReferenceData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const skipNextAutosaveRef = useRef(false);
  const hydratingDraftRef = useRef(false);
  const draftKey = useMemo(
    () =>
      editRevenue
        ? `revenue-register-draft:edit:${editRevenue.id}`
        : "revenue-register-draft:create",
    [editRevenue],
  );
  const sourceDraft = useMemo(
    () =>
      editRevenue
        ? draftFromRevenue(editRevenue, defaultCategory)
        : buildDefaultDraft(defaultCategory),
    [defaultCategory, editRevenue],
  );
  const editMode = Boolean(editRevenue);
  const businessNameOptions = useMemo(() => {
    const names = new Set<string>();

    referenceProjects.forEach((project) => {
      const name = project.name.trim();
      if (name) names.add(name);
    });

    referenceRevenues.forEach((revenue) => {
      const memo = revenue.memo ?? "";
      const schedule = scheduleFromMemo(memo);
      const name =
        stringValue(schedule?.businessName) ||
        extractMemoField(memo, "사업(용역)명") ||
        "";
      if (name.trim()) {
        names.add(name.trim());
      }
    });

    return [...names].sort((a, b) => a.localeCompare(b));
  }, [referenceProjects, referenceRevenues]);

  const isSi = isSiCategory(category);
  const isSm = isSmCategory(category);
  const isRental = isRentalCategory(category);
  const totalIncludingVat = isSi
    ? contractTotalForForm(siForm)
    : isSm
      ? contractTotalForForm(smForm)
      : totalIncludingVatFromInput(
          simpleForm.totalIncludingVat,
          simpleForm.vatIncluded,
        );

  const amountBreakdown =
    Number.isFinite(totalIncludingVat) && totalIncludingVat > 0
      ? splitVatFromTotalIncluding(totalIncludingVat)
      : null;

  const supplyAmount = amountBreakdown?.supply ?? 0;

  function applyDraft(nextDraft: RevenueRegisterDraft) {
    setCategory(nextDraft.category);
    setRevenuePlanStage(nextDraft.revenuePlanStage);
    setSyncProjectManagement(nextDraft.syncProjectManagement);
    setBusinessName(nextDraft.businessName);
    setClientName(nextDraft.clientName);
    setSiForm(nextDraft.siForm);
    setSmForm(nextDraft.smForm);
    setSimpleForm(nextDraft.simpleForm);
  }

  function resetSavedDraft() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(draftKey);
    }
    skipNextAutosaveRef.current = true;
    applyDraft(sourceDraft);
    setHasSavedDraft(false);
    setError(null);
  }

  async function importExistingBusinessData() {
    const targetName = businessName.trim();
    if (!targetName) {
      setError("사업명을 먼저 입력해 주세요.");
      return;
    }

    const matchedProject =
      referenceProjects.find((project) => project.name.trim() === targetName) ??
      referenceProjects.find((project) => project.name.trim().includes(targetName)) ??
      null;

    const relatedRevenues = matchedProject
      ? referenceRevenues.filter((revenue) => revenue.projectId === matchedProject.id)
      : referenceRevenues.filter((revenue) => {
          const memo = revenue.memo ?? "";
          const schedule = scheduleFromMemo(memo);
          const name =
            stringValue(schedule?.businessName) ||
            extractMemoField(memo, "사업(용역)명") ||
            "";
          return name.trim() === targetName || name.trim().includes(targetName);
        });

    const matchedRevenue = [...relatedRevenues].sort((left, right) => {
      const leftTime = new Date(left.createdAt ?? left.expectedDate).getTime();
      const rightTime = new Date(right.createdAt ?? right.expectedDate).getTime();
      return rightTime - leftTime;
    })[0];

    if (!matchedRevenue && !matchedProject) {
      setError("불러올 기존 자료를 찾지 못했습니다.");
      return;
    }

    if (matchedRevenue) {
      const importedDraft = draftFromRevenue(matchedRevenue, defaultCategory);
      applyDraft({
        ...importedDraft,
        businessName: matchedProject?.name ?? importedDraft.businessName,
        clientName: matchedProject?.clientName ?? importedDraft.clientName,
      });
      setHasSavedDraft(true);
      setError(null);
      return;
    }

    const nextDraft = { ...sourceDraft, businessName: matchedProject!.name, clientName: matchedProject!.clientName ?? "" };
    applyDraft(nextDraft);
    setHasSavedDraft(true);
    setError(null);
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    hydratingDraftRef.current = true;
    let nextDraft = sourceDraft;
    let saved = false;

    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) {
        try {
      const savedDraft = draftFromUnknown(JSON.parse(raw), sourceDraft);
          if (editMode && savedDraft.category !== sourceDraft.category) {
            window.localStorage.removeItem(draftKey);
          } else {
            nextDraft = editMode
              ? savedDraft
              : { ...savedDraft, category: sourceDraft.category };
            saved = true;
          }
        } catch {
          window.localStorage.removeItem(draftKey);
        }
      }
    }

    skipNextAutosaveRef.current = true;
    queueMicrotask(() => {
      applyDraft(nextDraft);
      setHasSavedDraft(saved);
      setError(null);
      hydratingDraftRef.current = false;
    });
  }, [open, draftKey, sourceDraft, editMode]);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      setLoadingReferenceData(true);
      void Promise.all([api.projects(), api.revenues()])
        .then(([projects, revenues]) => {
          if (cancelled) {
            return;
          }
          setReferenceProjects(projects);
          setReferenceRevenues(revenues);
        })
        .catch(() => {
          if (cancelled) {
            return;
          }
          setReferenceProjects([]);
          setReferenceRevenues([]);
        })
        .finally(() => {
          if (!cancelled) {
            setLoadingReferenceData(false);
          }
        });
    });

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || hydratingDraftRef.current || typeof window === "undefined") {
      return;
    }
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    const nextDraft: RevenueRegisterDraft = {
      category,
      revenuePlanStage,
      syncProjectManagement,
      businessName,
      clientName,
      siForm,
      smForm,
      simpleForm,
    };
    window.localStorage.setItem(draftKey, JSON.stringify(nextDraft));
    setHasSavedDraft(true);
  }, [
    open,
    draftKey,
    category,
    revenuePlanStage,
    syncProjectManagement,
    businessName,
    clientName,
    siForm,
    smForm,
    simpleForm,
  ]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose, saving]);

  function validateBusinessName() {
    if (!businessName.trim()) {
      return "사업(용역)명을 입력해 주세요.";
    }
    return null;
  }

  function updateRevenuePlanStageForStartDate(nextStartDate: string) {
    setRevenuePlanStage((prev) => {
      const inferred = revenuePlanStageFromStartDate(nextStartDate);
      if (inferred === "CONFIRMED") {
        return "CONFIRMED";
      }
      return prev === "CONFIRMED" ? "PLANNED" : prev;
    });
  }

  function applyDefaultMonthsToServiceForm<T extends ServiceFormState>(
    form: T,
    nextCategory: string,
  ) {
    const months = defaultMonthsForCategory(nextCategory);
    const startDate = form.startDate || todayIso();
    return syncDerivedSchedules({
      ...form,
      startDate,
      performanceMonths: String(months),
      endDate: calcEndDateFromMonths(startDate, months),
      endDateManual: false,
    });
  }

  function applyDefaultMonthsToSimpleForm(nextCategory: string) {
    const months = defaultMonthsForCategory(nextCategory);
    setSimpleForm((prev) => {
      const startDate = prev.startDate || todayIso();
      return {
        ...prev,
        startDate,
        performanceMonths: String(months),
        endDate: calcEndDateFromMonths(startDate, months),
        endDateManual: false,
      };
    });
  }

  function handleCategoryChange(nextCategory: string) {
    setCategory(nextCategory);
    setSyncProjectManagement(isProjectManagedCategory(nextCategory));
    if (isSiCategory(nextCategory)) {
      setSiForm((prev) =>
        applyDefaultMonthsToServiceForm(prev, nextCategory),
      );
      return;
    }
    if (isSmCategory(nextCategory)) {
      setSmForm((prev) =>
        syncPeriodicRows(
          applyDefaultMonthsToServiceForm(prev, nextCategory),
        ),
      );
      return;
    }
    applyDefaultMonthsToSimpleForm(nextCategory);
  }

  function validateAnnualRows(form: ServiceFormState) {
    if (!form.annualContract) {
      return null;
    }
    if (form.annualRows.length === 0) {
      return "연차사업 수금 일정을 확인해 주세요.";
    }
    for (const row of form.annualRows) {
      const amount = parseAmount(row.totalIncludingVat);
      if (!Number.isFinite(amount) || amount <= 0) {
        return `${row.yearNo}차년도 계약금을 입력해 주세요.`;
      }
      if (!row.advance.percent || !row.advance.plannedDate) {
        return `${row.yearNo}차년도 선금 정보를 입력해 주세요.`;
      }
      if (!row.balance.percent || !row.balance.plannedDate) {
        return `${row.yearNo}차년도 잔금 정보를 입력해 주세요.`;
      }
      const totalPercent =
        (parseAmount(row.advance.percent) || 0) +
        (parseAmount(row.balance.percent) || 0);
      if (totalPercent !== 100) {
        return `${row.yearNo}차년도 수금 비율 합계는 100%여야 합니다.`;
      }
    }
    return null;
  }

  function validateServiceForm(form: ServiceFormState) {
    const nameError = validateBusinessName();
    if (nameError) {
      return nameError;
    }
    const periodError = validateContractPeriod(form.startDate, form.endDate);
    if (periodError) {
      return periodError;
    }
    const months = parseAmount(form.performanceMonths);
    if (!Number.isFinite(months) || months <= 0) {
      return "수행 개월을 올바르게 입력해 주세요.";
    }
    if (!Number.isFinite(totalIncludingVat) || totalIncludingVat <= 0) {
      return "전체 계약금(부가세 포함)을 올바르게 입력해 주세요.";
    }
    if (form.annualContract) {
      return validateAnnualRows(form);
    }
    return validatePaymentSchedule(form);
  }

  function validateSmPeriodic() {
    const periodLabel =
      smForm.structure === "월별" ? "월" : "분기";
    const periodAmount = parseAmount(effectivePeriodicAmount(smForm));
    if (!Number.isFinite(periodAmount) || periodAmount <= 0) {
      return `${periodLabel} 수금액을 올바르게 입력해 주세요.`;
    }
    if (smForm.periodicRows.length === 0) {
      return "지급 회차를 확인해 주세요.";
    }
    for (const row of smForm.periodicRows) {
      const amount = parseAmount(row.amountIncludingVat);
      if (!Number.isFinite(amount) || amount <= 0) {
        return `${row.label} 지급액을 입력해 주세요.`;
      }
      if (!row.plannedDate) {
        return `${row.label} 예정일을 입력해 주세요.`;
      }
    }
    return null;
  }

  function buildAmountPayload(totalOverride?: number) {
    return amountPayloadFromTotal(totalOverride ?? totalIncludingVat);
  }

  async function syncProjectManagementEntry(details: {
    projectId?: string | null;
    name: string;
    clientName: string;
    startDate?: string | null;
    endDate?: string | null;
  }) {
    if (!syncProjectManagement || !isProjectManagedCategory(category)) {
      return null;
    }

    const name = details.name.trim();
    if (!name) {
      return null;
    }

    const clientName = details.clientName.trim();
    const projects = await api.projects();
    const matchedProject =
      (details.projectId
        ? projects.find((project) => project.id === details.projectId)
        : null) ||
      projects.find(
        (project) =>
          project.name.trim() === name &&
          (project.clientName ?? "").trim() === clientName,
      ) ||
      null;

    const projectPayload = {
      name,
      clientName: clientName || null,
      startDate: details.startDate || null,
      endDate: details.endDate || null,
    };

    if (matchedProject) {
      await api.updateProject(matchedProject.id, projectPayload);
      return matchedProject.id;
    }

    const created = await api.createProject({
      ...projectPayload,
      status: "IN_PROGRESS",
    });
    return created.id;
  }

  async function resolveProjectId(startDate: string, endDate: string) {
    if (!syncProjectManagement || !isProjectManagedCategory(category)) {
      return null;
    }
    return syncProjectManagementEntry({
      projectId: editRevenue?.projectId ?? null,
      name: businessName,
      clientName,
      startDate,
      endDate,
    });
  }

  function buildPaymentSchedulePayload(form: ServiceFormState) {
    return {
      advance: form.advance.enabled ? form.advance : null,
      interim: form.interim.enabled ? form.interim : null,
      balance: form.balance.enabled ? form.balance : null,
    };
  }

  function buildServiceSchedule(
    type: "SI" | "SM",
    form: ServiceFormState,
    extra: Record<string, unknown> = {},
    totalOverride?: number,
  ) {
    const amounts = buildAmountPayload(totalOverride);
    return {
      type,
      businessName: businessName.trim(),
      clientName: clientName.trim() || null,
      revenuePlanStage,
      startDate: form.startDate,
      performanceMonths: parseAmount(form.performanceMonths),
      endDate: form.endDate,
      ...amounts,
      payments: buildPaymentSchedulePayload(form),
      ...extra,
    };
  }

  function firstDatesFromPayments(form: ServiceFormState) {
    if (form.annualContract && form.annualRows[0]) {
      return {
        planned: form.annualRows[0].advance.plannedDate || form.startDate,
        confirmed: form.annualRows[0].advance.confirmedDate || undefined,
      };
    }
    const milestones = enabledMilestones(form);
    const first = milestones[0];
    return {
      planned: first?.plannedDate || form.startDate,
      confirmed: first?.confirmedDate || undefined,
    };
  }

  async function saveRevenuePayload(body: {
    projectId?: string | null;
    category: string;
    amountSupply: number;
    vatAmount?: number;
    expectedDate: string;
    actualDate?: string;
    memo?: string;
  }) {
    const payload = {
      ...body,
      actualDate: body.actualDate || null,
      status: revenueStatusFromConfirmedDate(body.actualDate),
      projectId: body.projectId ?? null,
    };

    if (editRevenue) {
      await api.updateRevenue(editRevenue.id, payload);
    } else {
      await api.createRevenue(payload);
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(draftKey);
    }
    setHasSavedDraft(false);
  }

  async function submitService(
    schedule: Record<string, unknown>,
    memoLines: string[],
    supply: number,
    totalOverride?: number,
  ) {
    const form = isSi ? siForm : smForm;
    const dates = firstDatesFromPayments(form);
    const amounts = buildAmountPayload(totalOverride);
    const projectId = await resolveProjectId(
      typeof schedule.startDate === "string" ? schedule.startDate : form.startDate,
      typeof schedule.endDate === "string" ? schedule.endDate : form.endDate,
    );

    setSaving(true);
    setError(null);

    try {
      await saveRevenuePayload({
        projectId,
        category,
        amountSupply: supply,
        vatAmount: amounts.vatAmount,
        expectedDate: dates.planned,
        actualDate: dates.confirmed,
        memo: [
          `매출구분: ${revenuePlanStageLabel(revenuePlanStage)}`,
          `사업(용역)명: ${businessName.trim()}`,
          clientName.trim() ? `발주기관: ${clientName.trim()}` : null,
          `시작(계약)일: ${schedule.startDate as string}`,
          `수행개월: ${schedule.performanceMonths as number}개월`,
          `종료일: ${schedule.endDate as string}`,
          `전체계약금(부가세포함): ${amounts.totalIncludingVat.toLocaleString()}원`,
          `부가세: ${amounts.vatAmount.toLocaleString()}원`,
          `공급가액: ${amounts.amountSupply.toLocaleString()}원`,
          ...memoLines,
          `[수금일정] ${JSON.stringify(schedule)}`,
        ]
          .filter(Boolean)
          .join("\n"),
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : `매출 ${editMode ? "수정" : "등록"}에 실패했습니다.`);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (isSi) {
      const validationError = validateServiceForm(siForm);
      if (validationError) {
        setError(validationError);
        return;
      }
      if (siForm.annualContract) {
        const annualTotal = totalIncludingVatFromAnnualRows(siForm.annualRows);
        const annualSupply = splitVatFromTotalIncluding(annualTotal).supply;
        await submitService(
          buildServiceSchedule(
            "SI",
            siForm,
            {
              annualContract: true,
              annualRows: siForm.annualRows,
            },
            annualTotal,
          ),
          [
            `연차사업: ${siForm.annualRows.length}개년`,
            siForm.memo.trim(),
          ],
          annualSupply,
          annualTotal,
        );
        return;
      }
      await submitService(
        buildServiceSchedule("SI", siForm),
        [siForm.memo.trim()],
        supplyAmount,
      );
      return;
    }

    if (isSm) {
      const baseError = validateBusinessName();
      if (baseError) {
        setError(baseError);
        return;
      }
      const periodError = validateContractPeriod(smForm.startDate, smForm.endDate);
      if (periodError) {
        setError(periodError);
        return;
      }
      if (!Number.isFinite(totalIncludingVat) || totalIncludingVat <= 0) {
        setError("전체 계약금(부가세 포함)을 올바르게 입력해 주세요.");
        return;
      }

      if (smForm.structure === "선금-잔금") {
        const scheduleError = validatePaymentSchedule(smForm);
        if (scheduleError) {
          setError(scheduleError);
          return;
        }
        await submitService(
          buildServiceSchedule("SM", smForm, { structure: "선금-잔금" }),
          [smForm.memo.trim()],
          supplyAmount,
        );
        return;
      }

      const periodicError = validateSmPeriodic();
      if (periodicError) {
        setError(periodicError);
        return;
      }

      const periodicTotal = totalIncludingVatFromPeriodicRows(smForm.periodicRows);
      const schedule = {
        ...buildServiceSchedule("SM", smForm, {
          structure: smForm.structure,
          periodicAmount: parseAmount(effectivePeriodicAmount(smForm)),
          periodicRows: smForm.periodicRows,
        }, periodicTotal),
        payments: null,
      };

      const dates = smForm.periodicRows[0] ?? smForm.periodicSchedule;
      const amounts = buildAmountPayload(periodicTotal);
      const projectId = await resolveProjectId(smForm.startDate, smForm.endDate);
      setSaving(true);
      setError(null);
      try {
        await saveRevenuePayload({
          projectId,
          category,
          amountSupply: amounts.amountSupply,
          vatAmount: amounts.vatAmount,
          expectedDate: dates.plannedDate,
          actualDate: dates.confirmedDate || undefined,
          memo: [
            `매출구분: ${revenuePlanStageLabel(revenuePlanStage)}`,
            `사업(용역)명: ${businessName.trim()}`,
            clientName.trim() ? `발주기관: ${clientName.trim()}` : null,
            `시작(계약)일: ${smForm.startDate}`,
            `수행개월: ${smForm.performanceMonths}개월`,
            `종료일: ${smForm.endDate}`,
            `전체계약금(부가세포함): ${amounts.totalIncludingVat.toLocaleString()}원`,
            `부가세: ${amounts.vatAmount.toLocaleString()}원`,
            `공급가액: ${amounts.amountSupply.toLocaleString()}원`,
            smForm.memo.trim(),
            `[수금일정] ${JSON.stringify(schedule)}`,
          ]
            .filter(Boolean)
            .join("\n"),
        });
        onSuccess?.();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : `매출 ${editMode ? "수정" : "등록"}에 실패했습니다.`);
      } finally {
        setSaving(false);
      }
      return;
    }

    const nameError = validateBusinessName();
    if (nameError) {
      setError(nameError);
      return;
    }
    const periodError = validateContractPeriod(
      simpleForm.startDate,
      simpleForm.endDate,
    );
    if (periodError) {
      setError(periodError);
      return;
    }

    const simpleTotal = totalIncludingVatFromInput(
      simpleForm.totalIncludingVat,
      simpleForm.vatIncluded,
    );
    if (!Number.isFinite(simpleTotal) || simpleTotal <= 0) {
      setError("전체 계약금(부가세 포함)을 올바르게 입력해 주세요.");
      return;
    }
    if (!isRental && !simpleForm.expectedDate) {
      setError("예상 수금일을 입력해 주세요.");
      return;
    }

    const rentalRows = isRental
      ? buildRentalMonthlyRows(simpleForm, simpleTotal)
      : [];
    const rentalTotal = isRental ? totalIncludingVatFromRows(rentalRows) : simpleTotal;
    const amounts = splitVatFromTotalIncluding(rentalTotal);
    const simpleSchedule = isRental
      ? {
          type: "RENTAL",
          structure: "월별",
          businessName: businessName.trim(),
          clientName: clientName.trim() || null,
          revenuePlanStage,
          startDate: simpleForm.startDate,
          performanceMonths: parseAmount(simpleForm.performanceMonths),
          endDate: simpleForm.endDate,
          monthlyAmountIncludingVat: simpleTotal,
          depositAmount: parseAmount(simpleForm.depositAmount) || 0,
          ...amounts,
          periodicRows: rentalRows,
        }
      : null;
    const projectId = await resolveProjectId(simpleForm.startDate, simpleForm.endDate);
    setSaving(true);
    setError(null);

    try {
      await saveRevenuePayload({
        projectId,
        category,
        amountSupply: amounts.supply,
        vatAmount: amounts.vat,
        expectedDate: rentalRows[0]?.plannedDate || simpleForm.expectedDate,
        actualDate:
          rentalRows[0]?.confirmedDate || simpleForm.actualDate || undefined,
        memo: [
          `매출구분: ${revenuePlanStageLabel(revenuePlanStage)}`,
          `사업(용역)명: ${businessName.trim()}`,
          clientName.trim() ? `발주기관: ${clientName.trim()}` : null,
          `시작(계약)일: ${simpleForm.startDate}`,
          `${isRental ? "계약기간" : "수행개월"}: ${simpleForm.performanceMonths}개월`,
          `종료일: ${simpleForm.endDate}`,
          isRental
            ? `월 임대료(부가세포함): ${simpleTotal.toLocaleString()}원`
            : `전체계약금(부가세포함): ${amounts.totalIncludingVat.toLocaleString()}원`,
          isRental && simpleForm.depositAmount.trim()
            ? `보증금: ${(parseAmount(simpleForm.depositAmount) || 0).toLocaleString()}원`
            : null,
          isRental
            ? `전체계약금(부가세포함): ${amounts.totalIncludingVat.toLocaleString()}원`
            : null,
          `부가세: ${amounts.vat.toLocaleString()}원`,
          `공급가액: ${amounts.supply.toLocaleString()}원`,
          simpleForm.memo.trim(),
          simpleSchedule ? `[수금일정] ${JSON.stringify(simpleSchedule)}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : `매출 ${editMode ? "수정" : "등록"}에 실패했습니다.`);
    } finally {
      setSaving(false);
    }
  }

  function renderServiceForm<T extends ServiceFormState>(
    form: T,
    setForm: Dispatch<SetStateAction<T>>,
    options?: { showSmStructure?: boolean },
  ) {
    const smDetails =
      options?.showSmStructure && isSmFormState(form) ? form : null;

    return (
      <>
        <ContractPeriodFields
          revenuePlanStage={revenuePlanStage}
          startDate={form.startDate}
          performanceMonths={form.performanceMonths}
          endDate={form.endDate}
          onRevenuePlanStageChange={setRevenuePlanStage}
          onStartChange={(value) => {
            updateRevenuePlanStageForStartDate(value);
            setForm((prev) => ({
              ...prev,
              ...applyPeriodChange(prev, { startDate: value }),
            }));
          }}
          onMonthsChange={(value) =>
            setForm((prev) => ({
              ...prev,
              ...applyPeriodChange(prev, {
                performanceMonths: value,
                endDateManual: false,
              }),
            }))
          }
          onEndChange={(value) =>
            setForm((prev) =>
              syncPaymentSchedule(
                { ...prev, endDate: value, endDateManual: true },
                { updateDates: true },
              ),
            )
          }
          inputClass={inputClass}
        />

        <ContractAmountFields
          totalIncludingVat={form.totalIncludingVat}
          vatIncluded={form.vatIncluded}
          onTotalChange={(value) =>
            setForm((prev) =>
              syncDerivedSchedules({ ...prev, totalIncludingVat: value }),
            )
          }
          onVatIncludedChange={(value) =>
            setForm((prev) =>
              syncDerivedSchedules({ ...prev, vatIncluded: value }),
            )
          }
          inputClass={inputClass}
        />

        {isSi ? (
          <AnnualContractSection
            form={form}
            onChange={(next) =>
              setForm((prev) => ({
                ...prev,
                ...next,
              }))
            }
            inputClass={inputClass}
          />
        ) : null}

        {smDetails ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">수금 방식</p>
            <div className="flex flex-wrap gap-2">
              {availableSmStructureOptions().map((option) => {
                const active = smDetails.structure === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setSmForm((prev) =>
                        syncPeriodicRows({
                          ...prev,
                          structure: option.value,
                        }),
                      )
                    }
                    className={[
                      "rounded-lg border px-3 py-2 text-sm font-medium transition",
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {smDetails && smDetails.structure !== "선금-잔금" ? (
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">
                {smDetails.structure === "월별"
                  ? "월 수금액 (원)"
                  : "분기 수금액 (원)"}
              </span>
              <input
                type="text"
                inputMode="numeric"
                required
                value={formatAmountInput(effectivePeriodicAmount(smDetails))}
                onChange={(event) =>
                  setSmForm((prev) => {
                    const periodicAmount = normalizeAmountInput(event.target.value);
                    return syncPeriodicRows({
                      ...prev,
                      periodicAmount,
                      periodicRows: prev.periodicRows.map((row) => ({
                        ...row,
                        amountIncludingVat: periodicAmount,
                      })),
                    });
                  })
                }
                className={inputClass}
              />
            </label>
            <PeriodicPaymentRowsSection
              form={smDetails}
              onChange={(next) =>
                setSmForm((prev) => ({
                  ...prev,
                  ...next,
                }))
              }
              inputClass={inputClass}
            />
          </div>
        ) : form.annualContract ? null : (
          <PaymentScheduleSection
            form={form}
            totalIncludingVat={String(contractTotalForForm(form))}
            onChange={(next) =>
              setForm((prev) => ({
                ...prev,
                ...next,
              }))
            }
          />
        )}

        <label className="block text-sm">
          <span className="font-medium text-slate-700">메모 (선택)</span>
          <textarea
            rows={2}
            value={form.memo}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, memo: event.target.value }))
            }
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </label>
      </>
    );
  }

  if (!open) {
    return null;
  }

  const inputClass =
    "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";
  const dateInputClass = withoutMarginTop(inputClass);

  const simpleTotalForDisplay = totalIncludingVatFromInput(
    simpleForm.totalIncludingVat,
    simpleForm.vatIncluded,
  );
  const simpleBreakdown =
    Number.isFinite(simpleTotalForDisplay) && simpleTotalForDisplay > 0
      ? splitVatFromTotalIncluding(simpleTotalForDisplay)
      : null;
  const rentalPreviewRows = isRental
    ? buildRentalMonthlyRows(simpleForm, simpleTotalForDisplay)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="닫기"
        className="absolute inset-0 bg-slate-900/40"
        onClick={() => {
          if (!saving) {
            onClose();
          }
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">
            {editMode ? "매출 수정" : "매출 등록"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            전체 계약금은 부가세 포함 기준이며, 입력 중인 내용은 자동 임시 저장됩니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <label className="block text-sm">
                <span className="font-medium text-slate-700">사업 유형</span>
                <select
                  value={category}
                  onChange={(event) => handleCategoryChange(event.target.value)}
                  className={inputClass}
                >
                  {categoryOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              {isProjectManagedCategory(category) ? (
                <label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={syncProjectManagement}
                    onChange={(event) =>
                      setSyncProjectManagement(event.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
                  />
                  프로젝트 관리 연계
                </label>
              ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">사업(용역)명</span>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(event) => setBusinessName(event.target.value)}
                    list={businessNameListId}
                    placeholder="예: 공공 DX 구축"
                    className={inputClass}
                  />
                  <datalist id={businessNameListId}>
                    {businessNameOptions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </label>
                <button
                  type="button"
                  onClick={() => void importExistingBusinessData()}
                  disabled={loadingReferenceData}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {loadingReferenceData ? "불러오는 중..." : "기존 자료 가져오기"}
                </button>
              </div>
              <label className="block text-sm">
                <span className="font-medium text-slate-700">발주기관</span>
                <input
                  type="text"
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  list={clientNameListId}
                  placeholder="예: 한국환경공단"
                  className={inputClass}
                />
                <datalist id={clientNameListId}>
                  {clientNameOptions.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
              </label>
            </div>

            {isSi ? (
              renderServiceForm(siForm, setSiForm)
            ) : isSm ? (
              renderServiceForm(smForm, setSmForm, { showSmStructure: true })
            ) : (
              <>
                <ContractPeriodFields
                  revenuePlanStage={revenuePlanStage}
                  startDate={simpleForm.startDate}
                  performanceMonths={simpleForm.performanceMonths}
                  endDate={simpleForm.endDate}
                  monthsLabel={isRental ? "계약 기간" : "수행 개월"}
                  endHint={
                    isRental
                      ? "계약 기간 기준 자동 계산 · 수정 가능"
                      : "수행 개월 기준 자동 계산 · 수정 가능"
                  }
                  onRevenuePlanStageChange={setRevenuePlanStage}
                  onStartChange={(value) => {
                    updateRevenuePlanStageForStartDate(value);
                    const months =
                      parseAmount(simpleForm.performanceMonths) ||
                      defaultMonthsForCategory(category);
                    const end = calcEndDateFromMonths(value, months);
                    setSimpleForm((prev) => ({
                      ...prev,
                      startDate: value,
                      endDate: prev.endDateManual ? prev.endDate : end,
                    }));
                  }}
                  onMonthsChange={(value) => {
                    const months = parseAmount(value) || 0;
                    const end = calcEndDateFromMonths(simpleForm.startDate, months);
                    setSimpleForm((prev) => ({
                      ...prev,
                      performanceMonths: value,
                      endDateManual: false,
                      endDate: end || prev.endDate,
                    }));
                  }}
                  onEndChange={(value) =>
                    setSimpleForm((prev) => ({
                      ...prev,
                      endDate: value,
                      endDateManual: true,
                    }))
                  }
                  inputClass={inputClass}
                />

                {isRental ? (
                  <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
                    <ContractAmountFields
                      totalIncludingVat={simpleForm.totalIncludingVat}
                      vatIncluded={simpleForm.vatIncluded}
                      amountLabel="월 임대료 (원)"
                      onTotalChange={(value) =>
                        setSimpleForm((prev) => ({
                          ...prev,
                          totalIncludingVat: value,
                        }))
                      }
                      onVatIncludedChange={(value) =>
                        setSimpleForm((prev) => ({ ...prev, vatIncluded: value }))
                      }
                      inputClass={inputClass}
                    />
                    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                      <label className="block text-sm">
                        <span className="font-medium text-slate-700">
                          보증금 (원)
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatAmountInput(simpleForm.depositAmount)}
                          onChange={(event) =>
                            setSimpleForm((prev) => ({
                              ...prev,
                              depositAmount: normalizeAmountInput(event.target.value),
                            }))
                          }
                          placeholder="0"
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <ContractAmountFields
                    totalIncludingVat={simpleForm.totalIncludingVat}
                    vatIncluded={simpleForm.vatIncluded}
                    amountLabel="전체 계약금 (원)"
                    onTotalChange={(value) =>
                      setSimpleForm((prev) => ({ ...prev, totalIncludingVat: value }))
                    }
                    onVatIncludedChange={(value) =>
                      setSimpleForm((prev) => ({ ...prev, vatIncluded: value }))
                    }
                    inputClass={inputClass}
                  />
                )}

                {isRental ? (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        예상 수금일
                      </p>
                      <span className="text-xs text-slate-500">
                        계약일 선납 · {rentalPreviewRows.length}개월
                      </span>
                    </div>
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                      {rentalPreviewRows.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-slate-500">
                          계약일과 계약 기간을 입력하면 월별 선납 일정이 표시됩니다.
                        </p>
                      ) : (
                        rentalPreviewRows.map((row) => (
                          <div
                            key={row.sequence}
                            className="grid gap-2 border-b border-slate-100 px-3 py-2 text-sm last:border-b-0 sm:grid-cols-[72px_1fr_1fr]"
                          >
                            <span className="font-medium text-slate-900">
                              {row.label}
                            </span>
                            <span className="text-slate-500">
                              {formatDisplayDate(row.periodStart)} ~{" "}
                              {formatDisplayDate(row.periodEnd)}
                            </span>
                            <span className="text-right font-medium tabular-nums text-slate-700">
                              {formatDisplayDate(row.plannedDate)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm">
                      <span className="font-medium text-slate-700">예상 수금일</span>
                      <DateTextInputWithPicker
                        value={simpleForm.expectedDate}
                        onChange={(value) =>
                          setSimpleForm((prev) => ({
                            ...prev,
                            expectedDate: value,
                          }))
                        }
                        placeholder="yyyy/mm/dd"
                        required
                        inputClassName={dateInputClass}
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="font-medium text-slate-700">실제 입금일 (선택)</span>
                      <DateTextInputWithPicker
                        value={simpleForm.actualDate}
                        onChange={(value) =>
                          setSimpleForm((prev) => ({
                            ...prev,
                            actualDate: value,
                          }))
                        }
                        placeholder="yyyy/mm/dd"
                        inputClassName={dateInputClass}
                      />
                    </label>
                  </div>
                )}

                {simpleBreakdown ? (
                  <p className="text-xs text-slate-500">
                    API 등록 공급가액: {simpleBreakdown.supply.toLocaleString()}원
                  </p>
                ) : null}

                <label className="block text-sm">
                  <span className="font-medium text-slate-700">메모 (선택)</span>
                  <textarea
                    rows={2}
                    value={simpleForm.memo}
                    onChange={(event) =>
                      setSimpleForm((prev) => ({ ...prev, memo: event.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </label>
              </>
            )}

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              {hasSavedDraft ? (
                <>
                  <span className="text-xs text-slate-500">임시 저장됨</span>
                  <button
                    type="button"
                    onClick={resetSavedDraft}
                    disabled={saving}
                    className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    초기화
                  </button>
                </>
              ) : null}
            </div>
            <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? (editMode ? "수정 중..." : "등록 중...") : editMode ? "수정" : "등록"}
            </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
