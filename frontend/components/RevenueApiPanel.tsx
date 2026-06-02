"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type Employee, type Project, type Revenue } from "../lib/api";
import {
  normalizeRevenuePlanStage,
  revenuePlanStageBadge,
  revenuePlanStageFromStartDate,
  todayIso,
  type RevenuePlanStage,
} from "../lib/revenuePlan";
import { revenueStatusFromConfirmedDate } from "../lib/revenueStatus";

const projectStatusOptions = [
  { value: "PLANNED", label: "예정" },
  { value: "IN_PROGRESS", label: "수행" },
  { value: "CLOSING", label: "마감" },
  { value: "COMPLETED", label: "완료" },
  { value: "HOLD", label: "보류" },
] as const;

type RevenueDraft = {
  category: string;
  amountSupply: string;
  vatAmount: string;
  expectedDate: string;
  actualDate: string;
  status: string;
  memo: string;
};

type ProjectDraft = {
  name: string;
  clientName: string;
  manager: string;
  status: string;
  startDate: string;
  endDate: string;
  memo: string;
};

type RevenueApiPanelProps = {
  onEditRevenue?: (revenue: Revenue) => void;
  onRegister?: () => void;
  refreshKey?: number;
  selectedKinds: string[];
  year: number;
  onYearChange?: (year: number) => void;
  onToggleKind?: (kind: string) => void;
};

type ProjectApiPanelProps = {
  year: number;
};

type RevenueYearGridProps = {
  year: number;
  refreshKey?: number;
  onChanged?: () => void;
  onEditRevenue?: (revenue: Revenue) => void;
  onSummaryChange?: (summary: RevenueYearSummary) => void;
  onYearChange?: (year: number) => void;
  onRegister?: () => void;
};

export type RevenueYearSummary = {
  confirmedRevenue: number;
  confirmedRevenueCount: number;
  receivedRevenue: number;
  receivedRevenueCount: number;
  outstandingRevenue: number;
  outstandingRevenueCount: number;
  forecastRevenue: number;
  forecastRevenueCount: number;
  targetRevenue: number;
  targetRevenueCount: number;
};

type RevenueGridRow = {
  key: string;
  name: string;
  category: string;
  planStage: RevenuePlanStage;
  contractDate: string;
  contractEndDate: string;
  project?: Project;
  primaryRevenue?: Revenue;
  revenueIds: string[];
  monthly: number[];
  total: number;
};

type RevenueGridEntry = {
  date: Date;
  amount: number;
  confirmedDate?: string | null;
};

type RevenueGridSortKey = "contractDate" | "businessName" | "businessType" | "total";

const revenueCategoryOrder = ["SI 용역", "SM 용역", "컨설팅", "임대사업", "기타"];

function dateFromInput(value: string) {
  const [year, month, day] = value.split(/[-/]/).map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function toIsoDate(value: string) {
  const date = dateFromInput(value);
  if (!date) return value;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toDisplayDate(value?: string | null) {
  if (!value) return "";
  const sliced = value.slice(0, 10);
  return dateFromInput(sliced) ? toIsoDate(sliced).replaceAll("-", "/") : sliced;
}

function parseNumber(value: string) {
  return Number(value.replace(/,/g, ""));
}

function revenueKind(row: Revenue) {
  if (row.category.includes("SM")) return "SM";
  if (row.category.includes("컨설팅")) return "컨설팅";
  if (row.category.includes("임대")) return "임대";
  if (row.category.includes("기타")) return "기타";
  return "SI";
}

function normalizedRevenueCategory(category: string | null | undefined) {
  const value = category ?? "";
  if (value.includes("SM")) return "SM 용역";
  if (value.includes("컨설팅")) return "컨설팅";
  if (value.includes("임대")) return "임대사업";
  if (value.includes("기타")) return "기타";
  return "SI 용역";
}

function revenueCategoryRank(category: string) {
  const index = revenueCategoryOrder.indexOf(normalizedRevenueCategory(category));
  return index === -1 ? revenueCategoryOrder.length : index;
}

function compareText(a: string, b: string) {
  return a.localeCompare(b);
}

function compareDateText(a: string, b: string) {
  return (a || "9999-12-31").localeCompare(b || "9999-12-31");
}

function revenueCategoryIcon(category: string) {
  const normalized = normalizedRevenueCategory(category);
  if (normalized === "SM 용역") return { label: "SM", className: "bg-sky-100 text-sky-700" };
  if (normalized === "컨설팅") return { label: "CT", className: "bg-violet-100 text-violet-700" };
  if (normalized === "임대사업") return { label: "RT", className: "bg-amber-100 text-amber-700" };
  if (normalized === "기타") return { label: "OT", className: "bg-slate-100 text-slate-700" };
  return { label: "SI", className: "bg-emerald-100 text-emerald-700" };
}

function revenueCategoryTooltip(category: string) {
  const normalized = normalizedRevenueCategory(category);
  if (normalized === "SM 용역") return "SM 용역";
  if (normalized === "컨설팅") return "컨설팅";
  if (normalized === "임대사업") return "임대사업";
  if (normalized === "기타") return "기타";
  return "SI 용역";
}

function truncateToThousandUnits(amount: number) {
  return Math.floor(amount / 1000);
}

function formatGridAmount(amount: number, useThousands: boolean) {
  if (!amount) {
    return "-";
  }

  const displayAmount = useThousands ? truncateToThousandUnits(amount) : amount;
  return displayAmount.toLocaleString();
}

function contractSpanBadge(row: RevenueGridRow, year: number) {
  const contractStart = row.contractDate
    ? dateFromInput(row.contractDate.slice(0, 10))
    : null;
  if (!contractStart) {
    return null;
  }

  const startYear = contractStart.getFullYear();
  if (startYear < year) {
    return {
      label: "이",
      title: "전년도 계약",
      className: "bg-slate-100 text-slate-700 border-slate-200",
    };
  }

  if (startYear > year) {
    return null;
  }

  const contractEnd = row.contractEndDate
    ? dateFromInput(row.contractEndDate.slice(0, 10))
    : null;
  if (contractEnd && contractEnd.getFullYear() > year) {
    return {
      label: "차",
      title: "당해년도 계약 후 차기년도까지 진행",
      className: "bg-amber-100 text-amber-700 border-amber-200",
    };
  }

  return {
    label: "당",
    title: "당해년도 계약",
    className: "bg-emerald-100 text-emerald-700 border-emerald-200",
  };
}

function revenuePlanStageFromRevenue(revenue: Revenue) {
  const schedule = scheduleFromMemo(revenue.memo);
  const contractDate = contractDateFromRevenue(revenue);
  return normalizeRevenuePlanStage(
    typeof schedule?.revenuePlanStage === "string" ? schedule.revenuePlanStage : null,
    revenuePlanStageFromStartDate(contractDate),
  );
}

function contractEndDateFromRevenue(revenue: Revenue) {
  const schedule = scheduleFromMemo(revenue.memo);
  const scheduleEnd = typeof schedule?.endDate === "string" ? schedule.endDate : "";
  return scheduleEnd || revenue.expectedDate || "";
}

function performanceMonthsFromRevenue(revenue: Revenue) {
  const schedule = scheduleFromMemo(revenue.memo);
  const scheduleMonths = schedule?.performanceMonths;
  const parsedScheduleMonths =
    typeof scheduleMonths === "number"
      ? scheduleMonths
      : typeof scheduleMonths === "string"
        ? Number(scheduleMonths)
        : Number.NaN;
  if (Number.isFinite(parsedScheduleMonths) && parsedScheduleMonths > 0) {
    return Math.round(parsedScheduleMonths);
  }

  const memoMonths = memoField(revenue.memo, "수행개월").replace(/[^\d.-]/g, "");
  const parsedMemoMonths = Number(memoMonths);
  return Number.isFinite(parsedMemoMonths) && parsedMemoMonths > 0
    ? Math.round(parsedMemoMonths)
    : 0;
}

function totalIncludingVatFromRevenue(revenue: Revenue) {
  return Math.round((Number(revenue.amountSupply) || 0) + (Number(revenue.vatAmount) || 0));
}

function businessNameFromRevenue(row: Revenue) {
  const memo = row.memo ?? "";
  const match = memo.match(/사업\(용역\)명:\s*([^\n]+)/);
  if (match?.[1]?.trim()) return match[1].trim();
  return row.category || "미지정 사업";
}

function memoField(memo: string | null | undefined, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = (memo ?? "").match(new RegExp(`${escaped}:\\s*([^\\n]+)`));
  return match?.[1]?.trim() ?? "";
}

function scheduleFromMemo(memo: string | null | undefined) {
  const match = (memo ?? "").match(/\[수금일정\]\s*(\{[\s\S]*\})/);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function confirmedDateFromUnknown(value: unknown) {
  if (!value || typeof value !== "object") {
    return "";
  }

  const confirmedDate = (value as Record<string, unknown>).confirmedDate;
  return typeof confirmedDate === "string" ? confirmedDate : "";
}

function firstConfirmedDateFromSchedule(
  schedule: Record<string, unknown> | null,
) {
  if (!schedule) {
    return "";
  }

  const periodicRows = Array.isArray(schedule.periodicRows)
    ? schedule.periodicRows
    : [];
  for (const row of periodicRows) {
    const confirmedDate = confirmedDateFromUnknown(row);
    if (confirmedDate) return confirmedDate;
  }

  const annualRows = Array.isArray(schedule.annualRows)
    ? schedule.annualRows
    : [];
  for (const row of annualRows) {
    if (!row || typeof row !== "object") continue;
    const annualRow = row as Record<string, unknown>;
    const confirmedDate =
      confirmedDateFromUnknown(annualRow.advance) ||
      confirmedDateFromUnknown(annualRow.balance);
    if (confirmedDate) return confirmedDate;
  }

  const payments =
    schedule.payments && typeof schedule.payments === "object"
      ? (schedule.payments as Record<string, unknown>)
      : {};
  return (
    confirmedDateFromUnknown(payments.advance) ||
    confirmedDateFromUnknown(payments.interim) ||
    confirmedDateFromUnknown(payments.balance)
  );
}

function confirmedDateFromRevenue(revenue: Revenue) {
  return (
    revenue.actualDate ||
    firstConfirmedDateFromSchedule(scheduleFromMemo(revenue.memo))
  );
}

function supplyFromTotalIncludingVat(value: unknown) {
  const total =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? parseNumber(value)
        : Number.NaN;

  return Number.isFinite(total) && total > 0 ? Math.round(total / 1.1) : 0;
}

function numberFromUnknown(value: unknown) {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    return parseNumber(value);
  }
  return Number.NaN;
}

function amountFromTotalPercent(totalIncludingVat: unknown, percent: unknown) {
  const total = numberFromUnknown(totalIncludingVat);
  const ratio = numberFromUnknown(percent);
  if (
    !Number.isFinite(total) ||
    total <= 0 ||
    !Number.isFinite(ratio) ||
    ratio <= 0
  ) {
    return 0;
  }
  return Math.round((total / 1.1) * (ratio / 100));
}

function entryFromMilestone(
  milestone: unknown,
  totalIncludingVat: unknown,
  year: number,
) {
  if (!milestone || typeof milestone !== "object") {
    return null;
  }
  const item = milestone as Record<string, unknown>;
  const plannedDate =
    typeof item.plannedDate === "string" ? item.plannedDate : "";
  const date = dateFromInput(plannedDate.slice(0, 10));
  if (!date || date.getFullYear() !== year) {
    return null;
  }
  const amount = amountFromTotalPercent(totalIncludingVat, item.percent);
  return amount > 0
    ? { date, amount, confirmedDate: confirmedDateFromUnknown(milestone) }
    : null;
}

function milestoneEntriesFromSchedule(
  schedule: Record<string, unknown>,
  revenue: Revenue,
  year: number,
) {
  const entries: Array<{ date: Date; amount: number }> = [];
  const annualRows = Array.isArray(schedule.annualRows)
    ? schedule.annualRows
    : null;

  if (annualRows) {
    annualRows.forEach((row) => {
      const annualRow =
        row && typeof row === "object"
          ? (row as Record<string, unknown>)
          : {};
      [annualRow.advance, annualRow.balance].forEach((milestone) => {
        const entry = entryFromMilestone(
          milestone,
          annualRow.totalIncludingVat,
          year,
        );
        if (entry) entries.push(entry);
      });
    });
    return entries;
  }

  const payments =
    schedule.payments && typeof schedule.payments === "object"
      ? (schedule.payments as Record<string, unknown>)
      : null;
  if (!payments) {
    return entries;
  }

  const fallbackTotal =
    Number(revenue.amountSupply || 0) + Number(revenue.vatAmount || 0);
  const totalIncludingVat = schedule.totalIncludingVat || fallbackTotal;
  [payments.advance, payments.interim, payments.balance].forEach((milestone) => {
    const entry = entryFromMilestone(milestone, totalIncludingVat, year);
    if (entry) entries.push(entry);
  });
  return entries;
}

function gridEntriesFromRevenue(revenue: Revenue, year: number): RevenueGridEntry[] {
  const schedule = scheduleFromMemo(revenue.memo);
  const periodicRows = Array.isArray(schedule?.periodicRows)
    ? schedule.periodicRows
    : null;
  const periodicStructure =
    schedule?.structure === "월별" || schedule?.structure === "분기별";

  if (periodicStructure && periodicRows) {
    return periodicRows
      .map((row) => {
        const item =
          row && typeof row === "object"
            ? (row as Record<string, unknown>)
            : {};
        const plannedDate =
          typeof item.plannedDate === "string" ? item.plannedDate : "";
        const date = dateFromInput(plannedDate.slice(0, 10));
        return {
          date,
          amount: supplyFromTotalIncludingVat(item.amountIncludingVat),
          confirmedDate: confirmedDateFromUnknown(row),
        };
      })
      .filter(
        (entry) =>
          entry.date &&
          entry.date.getFullYear() === year &&
          entry.amount > 0,
      ) as RevenueGridEntry[];
  }

  if (schedule) {
    const milestoneEntries = milestoneEntriesFromSchedule(schedule, revenue, year);
    if (milestoneEntries.length > 0) {
      return milestoneEntries;
    }
  }

  const date = dateFromInput(revenue.expectedDate.slice(0, 10));
  if (!date || date.getFullYear() !== year) {
    return [];
  }
  return [
    {
      date,
      amount: Number(revenue.amountSupply) || 0,
      confirmedDate: confirmedDateFromRevenue(revenue),
    },
  ];
}

function contractDateFromRevenue(revenue: Revenue) {
  const schedule = scheduleFromMemo(revenue.memo);
  const scheduleStart =
    typeof schedule?.startDate === "string" ? schedule.startDate : "";
  return scheduleStart || memoField(revenue.memo, "시작(계약)일") || revenue.expectedDate;
}

function sameYear(value: string | null | undefined, year: number) {
  return Boolean(value && dateFromInput(value.slice(0, 10))?.getFullYear() === year);
}

function projectActiveInYear(project: Project, year: number) {
  const yearStart = new Date(year, 0, 1).getTime();
  const yearEnd = new Date(year, 11, 31).getTime();
  const start = project.startDate ? dateFromInput(project.startDate.slice(0, 10))?.getTime() : yearStart;
  const end = project.endDate ? dateFromInput(project.endDate.slice(0, 10))?.getTime() : yearEnd;
  const activeStatus = !["COMPLETED", "HOLD"].includes(project.status ?? "");
  return activeStatus && (start ?? yearStart) <= yearEnd && (end ?? yearEnd) >= yearStart;
}

function emptyProjectDraft(): ProjectDraft {
  return {
    name: "",
    clientName: "",
    manager: "",
    status: "IN_PROGRESS",
    startDate: "",
    endDate: "",
    memo: "",
  };
}

function draftFromProject(project: Project): ProjectDraft {
  return {
    name: project.name,
    clientName: project.clientName ?? "",
    manager: project.manager ?? "",
    status: project.status ?? "IN_PROGRESS",
    startDate: toDisplayDate(project.startDate),
    endDate: toDisplayDate(project.endDate),
    memo: project.memo ?? "",
  };
}

export function RevenueYearGrid({
  year,
  refreshKey = 0,
  onChanged,
  onEditRevenue,
  onSummaryChange,
  onYearChange,
  onRegister,
}: RevenueYearGridProps) {
  const [revenues, setRevenues] = useState<Revenue[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<RevenueGridSortKey>("businessType");
  const [showThousands, setShowThousands] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo<RevenueGridRow[]>(() => {
    const map = new Map<string, RevenueGridRow>();

    projects
      .filter((project) => projectActiveInYear(project, year))
      .forEach((project) => {
        map.set(`project:${project.id}`, {
          key: `project:${project.id}`,
          name: project.name,
          category: "SI 용역",
          planStage: revenuePlanStageFromStartDate(project.startDate?.slice(0, 10)),
          contractDate: project.startDate?.slice(0, 10) || "",
          contractEndDate: project.endDate?.slice(0, 10) || "",
          project,
          revenueIds: [],
          monthly: Array.from({ length: 12 }, () => 0),
          total: 0,
        });
      });

    revenues.forEach((revenue) => {
        const entries = gridEntriesFromRevenue(revenue, year);
        if (entries.length === 0) return;

        const projectKey = revenue.projectId ? `project:${revenue.projectId}` : null;
        const fallbackName = businessNameFromRevenue(revenue);
        const key =
          projectKey && map.has(projectKey)
            ? projectKey
            : `revenue:${fallbackName}`;
        const existing =
          map.get(key) ??
          {
            key,
            name: fallbackName,
            category: normalizedRevenueCategory(revenue.category),
            planStage: revenuePlanStageFromRevenue(revenue),
            contractDate: contractDateFromRevenue(revenue).slice(0, 10),
            contractEndDate: contractEndDateFromRevenue(revenue).slice(0, 10),
            revenueIds: [],
            monthly: Array.from({ length: 12 }, () => 0),
            total: 0,
          };
        if (!existing.revenueIds.includes(revenue.id)) {
          existing.revenueIds.push(revenue.id);
        }
        if (
          !existing.primaryRevenue ||
          revenue.expectedDate < existing.primaryRevenue.expectedDate
        ) {
          existing.primaryRevenue = revenue;
          existing.category = normalizedRevenueCategory(revenue.category);
          existing.planStage = revenuePlanStageFromRevenue(revenue);
        }
        const contractDate = contractDateFromRevenue(revenue).slice(0, 10);
        if (
          contractDate &&
          (!existing.contractDate || contractDate < existing.contractDate)
        ) {
          existing.contractDate = contractDate;
        }

        const contractEndDate = contractEndDateFromRevenue(revenue).slice(0, 10);
        if (
          contractEndDate &&
          (!existing.contractEndDate || contractEndDate > existing.contractEndDate)
        ) {
          existing.contractEndDate = contractEndDate;
        }

        entries.forEach((entry) => {
          const monthIndex = entry.date.getMonth();
          existing.monthly[monthIndex] += entry.amount;
          existing.total += entry.amount;
        });
        map.set(key, existing);
      });

    return [...map.values()].sort((a, b) => {
      if (sortKey === "businessName") {
        return compareText(a.name, b.name);
      }
      if (sortKey === "businessType") {
        return (
          revenueCategoryRank(a.category) - revenueCategoryRank(b.category) ||
          compareDateText(a.contractDate, b.contractDate) ||
          a.name.localeCompare(b.name)
        );
      }
      if (sortKey === "contractDate") {
        return (
          compareDateText(a.contractDate, b.contractDate) ||
          revenueCategoryRank(a.category) - revenueCategoryRank(b.category) ||
          compareText(a.name, b.name)
        );
      }
      if (sortKey === "total") {
        return b.total - a.total || a.name.localeCompare(b.name);
      }
      return b.total - a.total || compareText(a.name, b.name);
    });
  }, [projects, revenues, sortKey, year]);

  const summary = useMemo<RevenueYearSummary>(() => {
    const currentYear = new Date().getFullYear();
    const receiptCutoff = year === currentYear ? todayIso() : `${year}-12-31`;

    const totals = revenues.reduce<RevenueYearSummary>(
      (acc, revenue) => {
        const entries = gridEntriesFromRevenue(revenue, year);
        const amount = entries.reduce((sum, entry) => sum + entry.amount, 0);
        if (amount <= 0) {
          return acc;
        }

        const planStage = revenuePlanStageFromRevenue(revenue);
        acc.forecastRevenue += amount;
        acc.forecastRevenueCount += 1;
        if (planStage === "CONFIRMED") {
          acc.confirmedRevenue += amount;
          acc.confirmedRevenueCount += 1;
          const receivedAmount = entries.reduce((sum, entry) => {
            const confirmedDate = entry.confirmedDate?.slice(0, 10) || "";
            return confirmedDate && confirmedDate <= receiptCutoff
              ? sum + entry.amount
              : sum;
          }, 0);
          acc.receivedRevenue += receivedAmount;
          if (receivedAmount > 0) {
            acc.receivedRevenueCount += 1;
          }
          if (receivedAmount < amount) {
            acc.outstandingRevenueCount += 1;
          }
        }

        return acc;
      },
      {
        confirmedRevenue: 0,
        confirmedRevenueCount: 0,
        receivedRevenue: 0,
        receivedRevenueCount: 0,
        outstandingRevenue: 0,
        outstandingRevenueCount: 0,
        forecastRevenue: 0,
        forecastRevenueCount: 0,
        targetRevenue: 0,
        targetRevenueCount: 0,
      },
    );

    return {
      ...totals,
      targetRevenue: Math.max(0, totals.forecastRevenue - totals.confirmedRevenue),
      targetRevenueCount: Math.max(
        0,
        totals.forecastRevenueCount - totals.confirmedRevenueCount,
      ),
      outstandingRevenue: Math.max(0, totals.confirmedRevenue - totals.receivedRevenue),
    };
  }, [revenues, year]);

  const selectedRow = rows.find((row) => row.key === selectedKey) ?? null;
  const amountColumnWidth = showThousands ? 84 : 104;
  const totalColumnWidth = showThousands ? 96 : 128;
  const tableMinWidth = showThousands ? 1392 : 1664;
  const annualTotals = useMemo(() => {
    return rows.reduce(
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
  }, [rows]);

  async function load() {
    try {
      setError(null);
      const [revenueData, projectData] = await Promise.all([
        api.revenues(),
        api.projects(),
      ]);
      setRevenues(revenueData);
      setProjects(projectData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "사업별 매출 조회 실패");
    }
  }

  function editSelected() {
    if (!selectedRow) return;
    const revenue =
      selectedRow.primaryRevenue ??
      revenues.find((item) => selectedRow.revenueIds.includes(item.id));
    if (!revenue) {
      setError("선택한 사업에 연결된 매출 내역이 없어 수정할 수 없습니다.");
      return;
    }
    onEditRevenue?.(revenue);
  }

  async function deleteSelected() {
    if (!selectedRow) return;
    if (
      !window.confirm(
        `"${selectedRow.name}" 사업과 관련 매출 내역을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      if (selectedRow.project) {
        await Promise.all(selectedRow.revenueIds.map((id) => api.deleteRevenue(id)));
        await api.deleteProject(selectedRow.project.id);
      } else {
        await Promise.all(selectedRow.revenueIds.map((id) => api.deleteRevenue(id)));
      }
      setSelectedKey(null);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "삭제 실패");
    } finally {
      setBusy(false);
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
  }, [year, refreshKey]);

  useEffect(() => {
    onSummaryChange?.(summary);
  }, [onSummaryChange, summary]);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            연간 매출 내역
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            좌측 사업명을 선택하면 수정 또는 삭제할 수 있습니다.
          </p>
        </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
          <label className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={showThousands}
              onChange={(event) => setShowThousands(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
            />
            천원단위 절사
          </label>
          {showThousands ? (
            <p className="text-xs text-slate-500">금액은 천원 단위로 표시됩니다.</p>
          ) : null}
          <label className="flex h-9 items-center gap-2 text-sm text-slate-600">
            정렬
            <select
              value={sortKey}
              onChange={(event) =>
                setSortKey(event.target.value as RevenueGridSortKey)
              }
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-700"
            >
              <option value="businessType">사업유형</option>
              <option value="contractDate">계약일</option>
              <option value="businessName">사업명</option>
              <option value="total">합계금액</option>
            </select>
          </label>
          <div className="flex h-9 items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              aria-label="이전 사업년도"
              onClick={() => onYearChange?.(year - 1)}
              className="h-9 w-9 text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              ‹
            </button>
            <div className="flex h-9 min-w-28 items-center justify-center border-x border-slate-200 px-3 text-sm font-semibold text-slate-900">
              {year}년도
            </div>
            <button
              type="button"
              aria-label="다음 사업년도"
              onClick={() => onYearChange?.(year + 1)}
              className="h-9 w-9 text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              ›
            </button>
          </div>
          {onRegister ? (
            <button
              type="button"
              onClick={onRegister}
              className="h-9 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              등록
            </button>
          ) : null}
          {selectedRow ? (
            <>
            <button
              type="button"
              onClick={editSelected}
              disabled={busy}
              className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              수정
            </button>
            <button
              type="button"
              onClick={() => void deleteSelected()}
              disabled={busy}
              className="h-9 rounded-lg border border-rose-200 px-3 text-sm font-medium text-rose-700 disabled:opacity-50"
            >
              삭제
            </button>
            </>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table
          className="min-w-full border-separate border-spacing-0 text-sm"
          style={{ minWidth: `${tableMinWidth}px` }}
        >
          <thead>
            <tr className="text-left text-xs uppercase tracking-[0.14em] text-slate-500">
              <th className="sticky left-0 z-10 w-[18rem] border-b border-r border-slate-200 bg-white px-3 py-3">
                사업명
              </th>
              {Array.from({ length: 12 }, (_, index) => (
                <th
                  key={index}
                  className="border-b border-r border-slate-200 px-3 py-3 text-right"
                  style={{ width: `${amountColumnWidth}px` }}
                >
                  {index + 1}월
                </th>
              ))}
              <th
                className="border-b border-slate-200 px-3 py-3 text-right"
                style={{ width: `${totalColumnWidth}px` }}
              >
                합계
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={14} className="px-3 py-8 text-center text-slate-500">
                  {year}년에 조회된 사업 매출이 없습니다.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const selected = selectedKey === row.key;
                const planBadge = revenuePlanStageBadge(row.planStage);
                const yearBadge = contractSpanBadge(row, year);
                return (
                  <tr key={row.key} className={selected ? "bg-emerald-50 align-top" : "align-top"}>
                    <td className="sticky left-0 z-10 w-[18rem] border-b border-r border-slate-100 bg-inherit px-3 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedKey(row.key);
                        }}
                        className="flex max-w-full items-center gap-2 text-sm font-medium text-slate-900 underline-offset-2 hover:underline"
                      >
                        <span className="flex shrink-0 items-center gap-1">
                          <span
                            className={[
                              "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-bold",
                              revenueCategoryIcon(row.category).className,
                            ].join(" ")}
                            title={revenueCategoryTooltip(row.category)}
                          >
                            {revenueCategoryIcon(row.category).label}
                          </span>
                          <span
                            className={[
                              "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold",
                              planBadge.className,
                            ].join(" ")}
                            title={planBadge.title}
                          >
                            {planBadge.label}
                          </span>
                          {yearBadge ? (
                            <span
                              className={[
                                "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold",
                                yearBadge.className,
                              ].join(" ")}
                              title={yearBadge.title}
                            >
                              {yearBadge.label}
                            </span>
                          ) : null}
                        </span>
                        <span className="min-w-0 max-w-[16em] truncate">{row.name}</span>
                      </button>
                    </td>
                    {row.monthly.map((amount, index) => (
                      <td
                        key={index}
                        className="border-b border-r border-slate-100 px-3 py-3 text-right tabular-nums text-sm text-slate-700"
                        style={{ width: `${amountColumnWidth}px` }}
                      >
                        {formatGridAmount(amount, showThousands)}
                      </td>
                    ))}
                    <td
                      className="border-b border-slate-100 px-3 py-3 text-right text-sm font-medium tabular-nums text-slate-900"
                      style={{ width: `${totalColumnWidth}px` }}
                    >
                      {formatGridAmount(row.total, showThousands)}
                    </td>
                  </tr>
                );
              })
            )}
            {rows.length > 0 ? (
              <tr className="bg-slate-50/70">
                <td className="sticky left-0 z-10 border-r border-t border-slate-200 bg-slate-50/70 px-3 py-3 text-sm font-semibold text-slate-900">
                  합계
                </td>
                {annualTotals.monthly.map((amount, index) => (
                  <td
                    key={index}
                    className="border-r border-t border-slate-200 px-3 py-3 text-right text-sm font-semibold tabular-nums text-slate-900"
                    style={{ width: `${amountColumnWidth}px` }}
                  >
                    {formatGridAmount(amount, showThousands)}
                  </td>
                ))}
                <td
                  className="border-t border-slate-200 px-3 py-3 text-right text-sm font-semibold tabular-nums text-slate-900"
                  style={{ width: `${totalColumnWidth}px` }}
                >
                  {formatGridAmount(annualTotals.total, showThousands)}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ProjectApiPanel({ year }: ProjectApiPanelProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [projectDraft, setProjectDraft] = useState<ProjectDraft>(emptyProjectDraft);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const visibleProjects = useMemo(
    () => projects.filter((project) => projectActiveInYear(project, year)),
    [projects, year],
  );

  const activeEmployeeOptions = useMemo(
    () => employees.filter((employee) => (employee.status ?? "ACTIVE") !== "ENDED" && !employee.hidden),
    [employees],
  );

  async function load() {
    setLoading(true);
    try {
      setError(null);
      const [projectData, employeeData] = await Promise.all([api.projects(), api.employees()]);
      setProjects(projectData);
      setEmployees(employeeData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "프로젝트 조회 실패");
    } finally {
      setLoading(false);
    }
  }

  async function saveProject() {
    if (!projectDraft.name.trim()) {
      setError("프로젝트명을 입력해 주세요.");
      return;
    }
    const currentBusyId = editingProjectId ?? "new-project";
    setBusyId(currentBusyId);
    try {
      const body = {
        name: projectDraft.name.trim(),
        clientName: projectDraft.clientName.trim() || null,
        manager: projectDraft.manager.trim() || null,
        status: projectDraft.status,
        startDate: projectDraft.startDate ? toIsoDate(projectDraft.startDate) : null,
        endDate: projectDraft.endDate ? toIsoDate(projectDraft.endDate) : null,
        memo: projectDraft.memo.trim() || null,
      };
      if (editingProjectId) {
        await api.updateProject(editingProjectId, body);
      } else {
        await api.createProject(body);
      }
      setProjectDraft(emptyProjectDraft());
      setEditingProjectId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "프로젝트 저장 실패");
    } finally {
      setBusyId(null);
    }
  }

  async function removeProject(project: Project) {
    if (
      !window.confirm(
        `"${project.name}" 프로젝트를 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.`,
      )
    ) {
      return;
    }
    setBusyId(project.id);
    try {
      await api.deleteProject(project.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "프로젝트 삭제 실패");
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

  return (
    <div className="space-y-5">
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <section className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">프로젝트 등록</h4>
              <p className="mt-1 text-xs text-slate-500">SI/SM 용역 프로젝트 기준 정보</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingProjectId(null);
                setProjectDraft(emptyProjectDraft());
              }}
              className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              신규
            </button>
          </div>
          <div className="mt-3 space-y-2">
            <input value={projectDraft.name} onChange={(e) => setProjectDraft({ ...projectDraft, name: e.target.value })} placeholder="프로젝트명" className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            <input value={projectDraft.clientName} onChange={(e) => setProjectDraft({ ...projectDraft, clientName: e.target.value })} placeholder="발주기관" className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            <div>
              <input
                list="project-manager-options"
                value={projectDraft.manager}
                onChange={(e) => setProjectDraft({ ...projectDraft, manager: e.target.value })}
                placeholder="담당자"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
              />
              <datalist id="project-manager-options">
                {activeEmployeeOptions.map((employee) => (
                  <option
                    key={employee.id}
                    value={employee.name}
                    label={[employee.employeeNo, employee.department, employee.position]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                ))}
              </datalist>
              <p className="mt-1 text-xs text-slate-500">
                인사 관리에서 등록한 재직 인원을 담당자 후보로 불러옵니다.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input value={projectDraft.startDate} onChange={(e) => setProjectDraft({ ...projectDraft, startDate: e.target.value })} placeholder="시작 yyyy/mm/dd" className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
              <input value={projectDraft.endDate} onChange={(e) => setProjectDraft({ ...projectDraft, endDate: e.target.value })} placeholder="종료 yyyy/mm/dd" className="h-9 rounded-lg border border-slate-200 px-3 text-sm" />
            </div>
            <select value={projectDraft.status} onChange={(e) => setProjectDraft({ ...projectDraft, status: e.target.value })} className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm">
              {projectStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <textarea value={projectDraft.memo} onChange={(e) => setProjectDraft({ ...projectDraft, memo: e.target.value })} placeholder="메모" rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <button type="button" onClick={() => void saveProject()} disabled={busyId === (editingProjectId ?? "new-project")} className="h-9 w-full rounded-lg bg-slate-900 text-sm font-semibold text-white disabled:opacity-50">
              {editingProjectId ? "프로젝트 수정" : "프로젝트 등록"}
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">프로젝트 목록</h4>
              <p className="mt-1 text-xs text-slate-500">{year}년 수행 기준</p>
            </div>
            <button type="button" onClick={() => void load()} disabled={loading} className="h-9 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 disabled:opacity-50">{loading ? "조회 중" : "조회"}</button>
          </div>
          <div className="mt-4 max-h-[32rem] overflow-y-auto rounded-lg border border-slate-200 bg-white">
            {visibleProjects.length === 0 ? (
              <p className="px-3 py-8 text-sm text-slate-500">해당년도 수행 중인 프로젝트가 없습니다.</p>
            ) : visibleProjects.map((project) => {
              const statusLabel = projectStatusOptions.find((option) => option.value === project.status)?.label ?? project.status ?? "-";

              return (
                <div key={project.id} className="border-b border-slate-100 px-3 py-3 last:border-b-0">
                  <button type="button" onClick={() => { setEditingProjectId(project.id); setProjectDraft(draftFromProject(project)); }} className="block w-full text-left">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">{project.name}</span>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">{statusLabel}</span>
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">{project.clientName || "-"} · {toDisplayDate(project.startDate) || "-"} ~ {toDisplayDate(project.endDate) || "-"}</span>
                    {project.memo ? <span className="mt-2 line-clamp-2 block text-xs leading-5 text-slate-500">{project.memo}</span> : null}
                  </button>
                  <div className="mt-2 flex justify-end gap-2">
                    <button type="button" onClick={() => { setEditingProjectId(project.id); setProjectDraft(draftFromProject(project)); }} className="h-7 rounded-lg border border-slate-200 px-2 text-xs text-slate-700">선택/수정</button>
                    <button type="button" onClick={() => void removeProject(project)} className="h-7 rounded-lg border border-rose-200 px-2 text-xs text-rose-700">삭제</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

export function RevenueApiPanel({
  onEditRevenue,
  onRegister,
  refreshKey = 0,
  selectedKinds,
  year,
  onYearChange,
  onToggleKind,
}: RevenueApiPanelProps) {
  const [rows, setRows] = useState<Revenue[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RevenueDraft | null>(null);
  const [sortKey, setSortKey] = useState<RevenueGridSortKey>("businessType");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeKinds = selectedKinds.filter((kind) => kind !== "매출 목표");
  const visibleRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          sameYear(row.expectedDate, year) &&
          activeKinds.includes(revenueKind(row)),
      ),
    [rows, activeKinds, year],
  );

  const sortedRows = useMemo(() => {
    return [...visibleRows].sort((a, b) => {
      const categoryA = normalizedRevenueCategory(a.category);
      const categoryB = normalizedRevenueCategory(b.category);
      const contractDateA = contractDateFromRevenue(a).slice(0, 10);
      const contractDateB = contractDateFromRevenue(b).slice(0, 10);
      const businessNameA = businessNameFromRevenue(a);
      const businessNameB = businessNameFromRevenue(b);
      const totalA = totalIncludingVatFromRevenue(a);
      const totalB = totalIncludingVatFromRevenue(b);

      if (sortKey === "businessName") {
        return compareText(businessNameA, businessNameB);
      }
      if (sortKey === "businessType") {
        return (
          revenueCategoryRank(categoryA) - revenueCategoryRank(categoryB) ||
          compareDateText(contractDateA, contractDateB) ||
          businessNameA.localeCompare(businessNameB)
        );
      }
      if (sortKey === "contractDate") {
        return (
          compareDateText(contractDateA, contractDateB) ||
          revenueCategoryRank(categoryA) - revenueCategoryRank(categoryB) ||
          compareText(businessNameA, businessNameB)
        );
      }
      if (sortKey === "total") {
        return totalB - totalA || businessNameA.localeCompare(businessNameB);
      }
      return totalB - totalA || compareText(businessNameA, businessNameB);
    });
  }, [sortKey, visibleRows]);
  const detailTotal = useMemo(
    () =>
      sortedRows.reduce(
        (sum, row) => sum + totalIncludingVatFromRevenue(row),
        0,
      ),
    [sortedRows],
  );

  async function load() {
    try {
      setError(null);
      setRows(await api.revenues());
    } catch (err) {
      setError(err instanceof Error ? err.message : "데이터 조회 실패");
    }
  }

  async function saveEdit(id: string) {
    if (!draft) return;
    const amountSupply = parseNumber(draft.amountSupply);
    const vatAmount = parseNumber(draft.vatAmount);
    const actualDate = draft.actualDate.trim()
      ? toIsoDate(draft.actualDate)
      : null;
    if (!draft.category.trim() || !Number.isFinite(amountSupply) || amountSupply <= 0 || !draft.expectedDate.trim()) {
      setError("매출 구분, 공급가액, 예정일을 확인해 주세요.");
      return;
    }
    setBusyId(id);
    try {
      await api.updateRevenue(id, {
        category: draft.category.trim(),
        amountSupply,
        vatAmount: Number.isFinite(vatAmount) ? vatAmount : undefined,
        expectedDate: toIsoDate(draft.expectedDate),
        actualDate,
        status: revenueStatusFromConfirmedDate(actualDate, draft.status),
        memo: draft.memo.trim() || null,
      });
      setEditingId(null);
      setDraft(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "매출 수정 실패");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(row: Revenue) {
    if (
      !window.confirm(
        "선택한 매출 내역을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.",
      )
    ) {
      return;
    }
    setBusyId(row.id);
    try {
      await api.deleteRevenue(row.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "매출 삭제 실패");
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
  }, [refreshKey]);

  return (
    <div className="space-y-5">
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <section>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">매출 상세 내역</h4>
              <p className="mt-1 text-xs text-slate-500">{year}년 기준, 선택한 구분 누적 조회</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <label className="flex h-9 items-center gap-2 text-sm text-slate-600">
                정렬
                <select
                  value={sortKey}
                  onChange={(event) =>
                    setSortKey(event.target.value as RevenueGridSortKey)
                  }
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-700"
                >
                  <option value="businessType">사업유형</option>
                  <option value="contractDate">계약일</option>
                  <option value="businessName">사업명</option>
                  <option value="total">합계금액</option>
                </select>
              </label>
              <div className="flex h-9 items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                <button
                  type="button"
                  aria-label="이전 사업년도"
                  onClick={() => onYearChange?.(year - 1)}
                  className="h-9 w-9 text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  ‹
                </button>
                <div className="flex h-9 min-w-28 items-center justify-center border-x border-slate-200 px-3 text-sm font-semibold text-slate-900">
                  {year}년도
                </div>
                <button
                  type="button"
                  aria-label="다음 사업년도"
                  onClick={() => onYearChange?.(year + 1)}
                  className="h-9 w-9 text-lg font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  ›
                </button>
              </div>
              <button type="button" onClick={onRegister} className="h-9 rounded-lg bg-emerald-600 px-3 text-sm font-semibold text-white">
                등록
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {[
              { value: "SI", label: "SI", title: "SI 용역" },
              { value: "SM", label: "SM", title: "SM 용역" },
              { value: "컨설팅", label: "컨설팅", title: "컨설팅" },
              { value: "임대", label: "임대", title: "임대" },
              { value: "기타", label: "기타", title: "기타" },
              { value: "매출 목표", label: "매출 목표" },
            ].map((kind) => (
              <label
                key={kind.value}
                {...(kind.title ? { title: kind.title } : {})}
                className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedKinds.includes(kind.value)}
                  onChange={() => onToggleKind?.(kind.value)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/30"
                />
                {kind.label}
              </label>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.14em] text-slate-500">
                  <th className="border-b border-slate-200 px-3 py-3">사업</th>
                  <th className="border-b border-slate-200 px-3 py-3">사업명</th>
                  <th className="border-b border-slate-200 px-3 py-3">상태</th>
                  <th className="border-b border-slate-200 px-3 py-3">시작월</th>
                  <th className="border-b border-slate-200 px-3 py-3">수행개월</th>
                  <th className="border-b border-slate-200 px-3 py-3">전체계약금액</th>
                  <th className="border-b border-slate-200 px-3 py-3 text-right">작업</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.length === 0 ? (
                  <tr><td colSpan={7} className="px-3 py-8 text-center text-sm text-slate-500">조회된 매출 상세 내역이 없습니다.</td></tr>
                ) : sortedRows.map((row) => {
                  const editing = editingId === row.id && draft;
                  const planBadge = revenuePlanStageBadge(
                    revenuePlanStageFromRevenue(row),
                  );
                  const totalIncludingVat = totalIncludingVatFromRevenue(row);
                  const contractDate = contractDateFromRevenue(row);
                  const contractMonth = contractDate
                    ? toDisplayDate(contractDate).slice(0, 7).replaceAll("/", ".")
                    : "";
                  const performanceMonths = performanceMonthsFromRevenue(row);
                  return (
                    <tr key={row.id} className="align-top">
                      <td className="border-b border-slate-100 px-3 py-3">
                        <span
                          className={[
                            "inline-flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold",
                            revenueCategoryIcon(row.category).className,
                          ].join(" ")}
                          title={revenueCategoryTooltip(row.category)}
                        >
                          {revenueCategoryIcon(row.category).label}
                        </span>
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3">
                        {editing ? (
                          <input
                            value={draft.category}
                            onChange={(e) =>
                              setDraft({ ...draft, category: e.target.value })
                            }
                            className="h-9 w-28 rounded-lg border border-slate-200 px-2 text-sm"
                          />
                        ) : (
                          <span className="text-sm font-medium text-slate-900">
                            {businessNameFromRevenue(row)}
                          </span>
                        )}
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3">
                        <span
                          className={[
                            "inline-flex h-6 items-center rounded-full border px-2 text-[11px] font-medium",
                            planBadge.className,
                          ].join(" ")}
                          title={planBadge.title}
                        >
                          {planBadge.label}
                        </span>
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-sm text-slate-600">
                        {contractMonth || "-"}
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-sm text-slate-600">
                        {performanceMonths ? `${performanceMonths}개월` : "-"}
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-sm font-medium tabular-nums text-slate-900">
                        {totalIncludingVat
                          ? `${totalIncludingVat.toLocaleString()}원`
                          : "-"}
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3 text-right">
                        {editing ? (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void saveEdit(row.id)}
                              disabled={busyId === row.id}
                              className="h-8 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              저장
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setDraft(null);
                              }}
                              disabled={busyId === row.id}
                              className="h-8 rounded-lg border border-slate-200 px-3 text-xs text-slate-700 disabled:opacity-50"
                            >
                              취소
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onEditRevenue?.(row)}
                              disabled={busyId === row.id}
                              className="h-8 rounded-lg border border-slate-200 px-3 text-xs text-slate-700 disabled:opacity-50"
                            >
                              수정
                            </button>
                            <button
                              type="button"
                              onClick={() => void remove(row)}
                              disabled={busyId === row.id}
                              className="h-8 rounded-lg border border-rose-200 px-3 text-xs text-rose-700 disabled:opacity-50"
                            >
                              삭제
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {sortedRows.length > 0 ? (
                  <tr className="bg-slate-50/70">
                    <td
                      className="border-t border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
                      colSpan={5}
                    >
                      합계
                    </td>
                    <td className="border-t border-slate-200 px-3 py-2 text-right text-sm font-semibold tabular-nums text-slate-900">
                      {detailTotal ? `${detailTotal.toLocaleString()}원` : "-"}
                    </td>
                    <td className="border-t border-slate-200 px-3 py-2" />
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
