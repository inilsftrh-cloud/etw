export const PLANNED_REVENUE_STATUS = "PLANNED";
export const RECEIVED_REVENUE_STATUS = "RECEIVED";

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

export function isRevenueConfirmed(confirmedDate?: string | null) {
  const confirmed = normalizeIsoDate(confirmedDate);
  return Boolean(confirmed && confirmed <= todayIso());
}

export function revenueStatusFromConfirmedDate(
  confirmedDate?: string | null,
  fallbackStatus = PLANNED_REVENUE_STATUS,
) {
  if (!confirmedDate) {
    return fallbackStatus;
  }

  if (isRevenueConfirmed(confirmedDate)) {
    return RECEIVED_REVENUE_STATUS;
  }

  return fallbackStatus === RECEIVED_REVENUE_STATUS
    ? PLANNED_REVENUE_STATUS
    : fallbackStatus;
}
