export const revenuePlanStageOptions = [
  { value: "PLANNED", label: "예정", shortLabel: "예", tone: "amber" },
  { value: "TARGET", label: "목표", shortLabel: "목", tone: "violet" },
  { value: "CONFIRMED", label: "확정", shortLabel: "확", tone: "emerald" },
] as const;

export type RevenuePlanStage = (typeof revenuePlanStageOptions)[number]["value"];

type RevenuePlanTone = (typeof revenuePlanStageOptions)[number]["tone"];

function formatDateIso(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeIsoDate(value?: string | null) {
  if (!value) {
    return "";
  }

  const normalized = value.slice(0, 10).replaceAll("/", "-");
  const [year, month, day] = normalized.split("-").map(Number);
  if (!year || !month || !day) {
    return "";
  }

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return "";
  }

  return formatDateIso(date);
}

export function todayIso() {
  return formatDateIso(new Date());
}

export function normalizeRevenuePlanStage(
  value?: string | null,
  fallback: RevenuePlanStage = "PLANNED",
): RevenuePlanStage {
  const normalized = (value ?? "").trim().toUpperCase();
  if (normalized === "PLANNED" || normalized === "예정") {
    return "PLANNED";
  }
  if (normalized === "TARGET" || normalized === "목표") {
    return "TARGET";
  }
  if (normalized === "CONFIRMED" || normalized === "확정" || normalized === "계약") {
    return "CONFIRMED";
  }
  return fallback;
}

export function revenuePlanStageFromStartDate(startDate?: string | null) {
  const normalized = normalizeIsoDate(startDate);
  if (!normalized) {
    return "PLANNED" as const;
  }
  return normalized <= todayIso() ? "CONFIRMED" : "PLANNED";
}

export function revenuePlanStageLabel(stage: RevenuePlanStage) {
  return revenuePlanStageOptions.find((option) => option.value === stage)?.label ?? "예정";
}

export function revenuePlanStageBadge(stage: RevenuePlanStage) {
  const option =
    revenuePlanStageOptions.find((item) => item.value === stage) ??
    revenuePlanStageOptions[0];

  const toneClassMap: Record<RevenuePlanTone, string> = {
    amber: "bg-amber-100 text-amber-700 border-amber-200",
    violet: "bg-violet-100 text-violet-700 border-violet-200",
    emerald: "bg-emerald-100 text-emerald-700 border-emerald-200",
  };

  return {
    label: option.shortLabel,
    title: option.value === "CONFIRMED" ? "계약" : option.label,
    className: toneClassMap[option.tone],
  };
}
