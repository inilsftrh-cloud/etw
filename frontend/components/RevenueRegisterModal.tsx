"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { api } from "../lib/api";

const categoryOptions = [
  "SI 용역",
  "SM 용역",
  "임대",
  "기타",
  "컨설팅",
] as const;

const smStructureOptions = [
  { value: "선금-잔금", label: "선금 · 잔금" },
  { value: "월별", label: "월별" },
  { value: "분기별", label: "분기별" },
  { value: "반기별", label: "반기별" },
] as const;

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

type RevenueRegisterModalProps = {
  open: boolean;
  onClose: () => void;
  defaultCategory?: string;
  onSuccess?: () => void;
};

function endOfMonthIso(base = new Date()) {
  const year = base.getFullYear();
  const month = base.getMonth();
  return new Date(year, month + 1, 0).toISOString().slice(0, 10);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function parseAmount(value: string) {
  return Number(value.replace(/,/g, ""));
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
  const [year, month, day] = startDate.split("-").map(Number);
  const start = new Date(year, month - 1, day);
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);
  end.setDate(end.getDate() - 1);
  return end.toISOString().slice(0, 10);
}

function addDaysIso(dateIso: string, days: number) {
  if (!dateIso || !Number.isFinite(days)) {
    return "";
  }
  const [year, month, day] = dateIso.split("-").map(Number);
  if (!year || !month || !day) {
    return "";
  }
  const dt = new Date(year, month - 1, day);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

function midDateIso(startIso: string, endIso: string) {
  if (!startIso || !endIso) {
    return "";
  }
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) {
    return "";
  }
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  const midMs = (start.getTime() + end.getTime()) / 2;
  return new Date(midMs).toISOString().slice(0, 10);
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

type ServiceFormState = {
  startDate: string;
  performanceMonths: string;
  endDate: string;
  endDateManual: boolean;
  totalIncludingVat: string;
  advance: MilestoneFields;
  interim: OptionalMilestone;
  balance: OptionalMilestone;
  memo: string;
};

const emptyServiceForm = (): ServiceFormState => ({
  startDate: "",
  performanceMonths: "12",
  endDate: "",
  endDateManual: false,
  totalIncludingVat: "",
  advance: defaultMilestone("70"),
  interim: defaultOptionalMilestone(false, ""),
  balance: defaultOptionalMilestone(true, "30"),
  memo: "",
});

const emptySmExtras = {
  structure: "선금-잔금" as SmStructure,
  periodicAmount: "",
  periodicSchedule: defaultDateFields(),
};

const emptySimpleForm = {
  startDate: "",
  performanceMonths: "12",
  endDate: "",
  endDateManual: false,
  totalIncludingVat: "",
  expectedDate: "",
  actualDate: "",
  memo: "",
};

function isSiCategory(category: string) {
  return category === "SI 용역";
}

function isSmCategory(category: string) {
  return category === "SM 용역";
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

function validatePaymentSchedule(form: ServiceFormState) {
  if (!form.advance.percent || !form.advance.plannedDate) {
    return "선금의 퍼센트와 예정일을 입력해 주세요.";
  }
  if (form.interim.enabled) {
    if (!form.interim.percent || !form.interim.plannedDate) {
      return "중도금을 사용할 경우 퍼센트와 예정일을 입력해 주세요.";
    }
  }
  if (form.balance.enabled) {
    if (!form.balance.percent || !form.balance.plannedDate) {
      return "잔금을 사용할 경우 퍼센트와 예정일을 입력해 주세요.";
    }
  }
  const advanceOnly =
    !form.interim.enabled &&
    !form.balance.enabled &&
    parseAmount(form.advance.percent) === 100;

  if (!form.interim.enabled && !form.balance.enabled && !advanceOnly) {
    return "선금 단독(100%)이 아니면 중도금 또는 잔금을 선택해 주세요.";
  }
  const total = milestonePercentTotal(form);
  if (total !== 100) {
    return `수금 비율 합계는 100%여야 합니다. (현재 ${total}%)`;
  }
  return null;
}

function ContractPeriodFields({
  startDate,
  performanceMonths,
  endDate,
  onStartChange,
  onMonthsChange,
  onEndChange,
  inputClass,
}: {
  startDate: string;
  performanceMonths: string;
  endDate: string;
  onStartChange: (value: string) => void;
  onMonthsChange: (value: string) => void;
  onEndChange: (value: string) => void;
  inputClass: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="block text-sm">
        <span className="font-medium text-slate-700">시작(계약)일</span>
        <input
          type="date"
          required
          value={startDate}
          onChange={(event) => onStartChange(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700">수행 개월</span>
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
        <input
          type="date"
          required
          value={endDate}
          onChange={(event) => onEndChange(event.target.value)}
          className={inputClass}
        />
        <p className="mt-1 text-xs text-slate-500">수행 개월 기준 자동 계산 · 수정 가능</p>
      </label>
    </div>
  );
}

function ContractAmountFields({
  totalIncludingVat,
  onTotalChange,
  inputClass,
}: {
  totalIncludingVat: string;
  onTotalChange: (value: string) => void;
  inputClass: string;
}) {
  const total = parseAmount(totalIncludingVat);
  const breakdown =
    Number.isFinite(total) && total > 0
      ? splitVatFromTotalIncluding(total)
      : null;

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
      <label className="block text-sm">
        <span className="font-medium text-slate-700">전체 계약금 (부가세 포함, 원)</span>
        <input
          type="number"
          min={1}
          step={1}
          required
          value={totalIncludingVat}
          onChange={(event) => onTotalChange(event.target.value)}
          placeholder="110000000"
          className={inputClass}
        />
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
}: {
  form: ServiceFormState;
  onChange: (next: ServiceFormState) => void;
}) {
  const percentTotal = milestonePercentTotal(form);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">수금 일정</p>
        <span className="text-xs text-slate-500">비율 합계 {percentTotal}%</span>
      </div>
      <MilestoneRow
        label="선금"
        milestone={form.advance}
        onChange={(advance) => onChange({ ...form, advance })}
      />
      <MilestoneRow
        label="중도금"
        milestone={form.interim}
        canDisable
        onChange={(interim) => onChange({ ...form, interim })}
      />
      <MilestoneRow
        label="잔금"
        milestone={form.balance}
        canDisable
        onChange={(balance) => onChange({ ...form, balance })}
      />
      <p className="text-xs text-slate-500">
        예정일·확정일 기본값은 해당 월 말일입니다. 선금만 100%로 설정하면 선금 단독 수금
        프로젝트로 등록됩니다.
      </p>
    </div>
  );
}

function MilestoneRow({
  label,
  milestone,
  onChange,
  canDisable,
}: {
  label: string;
  milestone: MilestoneFields | OptionalMilestone;
  onChange: (next: MilestoneFields | OptionalMilestone) => void;
  canDisable?: boolean;
}) {
  const optional = "enabled" in milestone;
  const enabled = optional ? milestone.enabled : true;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">{label}</p>
        {canDisable && optional ? (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={milestone.enabled}
              onChange={(event) =>
                onChange({ ...milestone, enabled: event.target.checked })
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
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block text-sm">
            <span className="font-medium text-slate-700">퍼센트 (%)</span>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={milestone.percent}
              onChange={(event) =>
                onChange({ ...milestone, percent: event.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">예정일</span>
            <input
              type="date"
              value={milestone.plannedDate}
              onChange={(event) =>
                onChange({ ...milestone, plannedDate: event.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">확정일</span>
            <input
              type="date"
              value={milestone.confirmedDate}
              onChange={(event) =>
                onChange({ ...milestone, confirmedDate: event.target.value })
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-500">체크하면 {label} 수금 일정을 입력할 수 있습니다.</p>
      )}
    </div>
  );
}

function ScheduleDateRow({
  label,
  schedule,
  onChange,
}: {
  label: string;
  schedule: DateFields;
  onChange: (next: DateFields) => void;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-sm font-semibold text-slate-900">{label}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium text-slate-700">예정일</span>
          <input
            type="date"
            value={schedule.plannedDate}
            onChange={(event) =>
              onChange({ ...schedule, plannedDate: event.target.value })
            }
            className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-700">확정일</span>
          <input
            type="date"
            value={schedule.confirmedDate}
            onChange={(event) =>
              onChange({ ...schedule, confirmedDate: event.target.value })
            }
            className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </label>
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
  return next;
}

export function RevenueRegisterModal({
  open,
  onClose,
  defaultCategory = "SI 용역",
  onSuccess,
}: RevenueRegisterModalProps) {
  const titleId = useId();
  const [category, setCategory] = useState<string>("SI 용역");
  const [businessName, setBusinessName] = useState("");
  const [siForm, setSiForm] = useState<ServiceFormState>(emptyServiceForm);
  const [smForm, setSmForm] = useState<ServiceFormState & typeof emptySmExtras>({
    ...emptyServiceForm(),
    ...emptySmExtras,
  });
  const [simpleForm, setSimpleForm] = useState(emptySimpleForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isSi = isSiCategory(category);
  const isSm = isSmCategory(category);
  const totalIncludingVat = isSi
    ? parseAmount(siForm.totalIncludingVat)
    : isSm
      ? parseAmount(smForm.totalIncludingVat)
      : parseAmount(simpleForm.totalIncludingVat);

  const amountBreakdown =
    Number.isFinite(totalIncludingVat) && totalIncludingVat > 0
      ? splitVatFromTotalIncluding(totalIncludingVat)
      : null;

  const supplyAmount = amountBreakdown?.supply ?? 0;

  useEffect(() => {
    if (!open) {
      return;
    }

    const nextCategory = categoryOptions.includes(
      defaultCategory as (typeof categoryOptions)[number],
    )
      ? defaultCategory
      : "SI 용역";

    const today = todayIso();
    const months = 12;
    const endDate = calcEndDateFromMonths(today, months);
    const monthEnd = endOfMonthIso();

    setCategory(nextCategory);
    setBusinessName("");
    setSiForm({
      ...emptyServiceForm(),
      startDate: today,
      performanceMonths: String(months),
      endDate: endDate || "",
      advance: defaultMilestone("100"),
      interim: defaultOptionalMilestone(false, ""),
      balance: defaultOptionalMilestone(false, ""),
    });
    setSmForm({
      ...emptyServiceForm(),
      ...emptySmExtras,
      startDate: today,
      performanceMonths: String(months),
      endDate: endDate || "",
      periodicSchedule: { plannedDate: monthEnd, confirmedDate: monthEnd },
    });
    setSimpleForm({
      ...emptySimpleForm,
      startDate: today,
      performanceMonths: String(months),
      endDate: endDate || "",
      expectedDate: monthEnd,
    });
    setError(null);
  }, [open, defaultCategory]);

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
      return "사업명을 입력해 주세요.";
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
    return validatePaymentSchedule(form);
  }

  function validateSmPeriodic() {
    const periodLabel =
      smForm.structure === "월별"
        ? "월"
        : smForm.structure === "분기별"
          ? "분기"
          : "반기";
    const periodAmount = parseAmount(smForm.periodicAmount);
    if (!Number.isFinite(periodAmount) || periodAmount <= 0) {
      return `${periodLabel} 수금액을 올바르게 입력해 주세요.`;
    }
    if (!smForm.periodicSchedule.plannedDate) {
      return "첫 수금 예정일을 입력해 주세요.";
    }
    return null;
  }

  function buildAmountPayload() {
    const breakdown = splitVatFromTotalIncluding(totalIncludingVat);
    return {
      totalIncludingVat: breakdown.totalIncludingVat,
      vatAmount: breakdown.vat,
      amountSupply: breakdown.supply,
    };
  }

  function buildPaymentSchedulePayload(form: ServiceFormState) {
    return {
      advance: form.advance,
      interim: form.interim.enabled ? form.interim : null,
      balance: form.balance.enabled ? form.balance : null,
    };
  }

  function buildServiceSchedule(
    type: "SI" | "SM",
    form: ServiceFormState,
    extra: Record<string, unknown> = {},
  ) {
    const amounts = buildAmountPayload();
    return {
      type,
      businessName: businessName.trim(),
      startDate: form.startDate,
      performanceMonths: parseAmount(form.performanceMonths),
      endDate: form.endDate,
      ...amounts,
      payments: buildPaymentSchedulePayload(form),
      ...extra,
    };
  }

  function firstDatesFromPayments(form: ServiceFormState) {
    const milestones = enabledMilestones(form);
    const first = milestones[0];
    return {
      planned: first?.plannedDate || form.startDate,
      confirmed: first?.confirmedDate || undefined,
    };
  }

  async function submitService(
    schedule: Record<string, unknown>,
    memoLines: string[],
    supply: number,
  ) {
    const form = isSi ? siForm : smForm;
    const dates = firstDatesFromPayments(form);
    const amounts = buildAmountPayload();

    setSaving(true);
    setError(null);

    try {
      await api.createRevenue({
        category,
        amountSupply: supply,
        vatAmount: amounts.vatAmount,
        expectedDate: dates.planned,
        actualDate: dates.confirmed,
        memo: [
          `사업명: ${businessName.trim()}`,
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
      setError(err instanceof Error ? err.message : "매출 등록에 실패했습니다.");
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
      await submitService(buildServiceSchedule("SI", siForm), [siForm.memo.trim()], supplyAmount);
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

      const schedule = {
        ...buildServiceSchedule("SM", smForm, {
          structure: smForm.structure,
          periodicAmount: parseAmount(smForm.periodicAmount),
          firstCollection: smForm.periodicSchedule,
        }),
        payments: null,
      };

      const dates = smForm.periodicSchedule;
      const amounts = buildAmountPayload();
      setSaving(true);
      setError(null);
      try {
        await api.createRevenue({
          category,
          amountSupply: supplyAmount,
          vatAmount: amounts.vatAmount,
          expectedDate: dates.plannedDate,
          actualDate: dates.confirmedDate || undefined,
          memo: [
            `사업명: ${businessName.trim()}`,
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
        setError(err instanceof Error ? err.message : "매출 등록에 실패했습니다.");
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

    const simpleTotal = parseAmount(simpleForm.totalIncludingVat);
    if (!Number.isFinite(simpleTotal) || simpleTotal <= 0) {
      setError("전체 계약금(부가세 포함)을 올바르게 입력해 주세요.");
      return;
    }
    if (!simpleForm.expectedDate) {
      setError("예상 수금일을 입력해 주세요.");
      return;
    }

    const amounts = splitVatFromTotalIncluding(simpleTotal);
    setSaving(true);
    setError(null);

    try {
      await api.createRevenue({
        category,
        amountSupply: amounts.supply,
        vatAmount: amounts.vat,
        expectedDate: simpleForm.expectedDate,
        actualDate: simpleForm.actualDate || undefined,
        memo: [
          `사업명: ${businessName.trim()}`,
          `시작(계약)일: ${simpleForm.startDate}`,
          `수행개월: ${simpleForm.performanceMonths}개월`,
          `종료일: ${simpleForm.endDate}`,
          `전체계약금(부가세포함): ${amounts.totalIncludingVat.toLocaleString()}원`,
          `부가세: ${amounts.vat.toLocaleString()}원`,
          `공급가액: ${amounts.supply.toLocaleString()}원`,
          simpleForm.memo.trim(),
        ]
          .filter(Boolean)
          .join("\n"),
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "매출 등록에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  }

  function renderServiceForm(
    form: ServiceFormState,
    setForm: React.Dispatch<React.SetStateAction<ServiceFormState>>,
    options?: { showSmStructure?: boolean },
  ) {
    return (
      <>
        <ContractPeriodFields
          startDate={form.startDate}
          performanceMonths={form.performanceMonths}
          endDate={form.endDate}
          onStartChange={(value) =>
            setForm((prev) => applyPeriodChange(prev, { startDate: value }))
          }
          onMonthsChange={(value) =>
            setForm((prev) =>
              applyPeriodChange(prev, { performanceMonths: value, endDateManual: false }),
            )
          }
          onEndChange={(value) =>
            setForm((prev) => ({ ...prev, endDate: value, endDateManual: true }))
          }
          inputClass={inputClass}
        />

        <ContractAmountFields
          totalIncludingVat={form.totalIncludingVat}
          onTotalChange={(value) =>
            setForm((prev) => ({ ...prev, totalIncludingVat: value }))
          }
          inputClass={inputClass}
        />

        {options?.showSmStructure ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900">수금 방식</p>
            <div className="flex flex-wrap gap-2">
              {smStructureOptions.map((option) => {
                const active = (form as typeof smForm).structure === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setSmForm((prev) => ({
                        ...prev,
                        structure: option.value,
                      }))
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

        {options?.showSmStructure &&
        (form as typeof smForm).structure !== "선금-잔금" ? (
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">
                {(form as typeof smForm).structure === "월별"
                  ? "월 수금액 (원)"
                  : (form as typeof smForm).structure === "분기별"
                    ? "분기 수금액 (원)"
                    : "반기 수금액 (원)"}
              </span>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={(form as typeof smForm).periodicAmount}
                onChange={(event) =>
                  setSmForm((prev) => ({
                    ...prev,
                    periodicAmount: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <ScheduleDateRow
              label="첫 수금 일정"
              schedule={(form as typeof smForm).periodicSchedule}
              onChange={(periodicSchedule) =>
                setSmForm((prev) => ({ ...prev, periodicSchedule }))
              }
            />
          </div>
        ) : (
          <PaymentScheduleSection form={form} onChange={setForm} />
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

  const simpleBreakdown =
    Number.isFinite(parseAmount(simpleForm.totalIncludingVat)) &&
    parseAmount(simpleForm.totalIncludingVat) > 0
      ? splitVatFromTotalIncluding(parseAmount(simpleForm.totalIncludingVat))
      : null;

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
        className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">
            매출 등록
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            전체 계약금은 부가세 포함 기준이며, 공급가액·부가세는 자동 계산됩니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-5 py-4">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">매출 구분</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={inputClass}
              >
                {categoryOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-medium text-slate-700">사업명</span>
              <input
                type="text"
                required
                value={businessName}
                onChange={(event) => setBusinessName(event.target.value)}
                placeholder="예: 공공 DX 구축"
                className={inputClass}
              />
            </label>

            {isSi ? (
              renderServiceForm(siForm, setSiForm)
            ) : isSm ? (
              renderServiceForm(smForm, setSmForm, { showSmStructure: true })
            ) : (
              <>
                <ContractPeriodFields
                  startDate={simpleForm.startDate}
                  performanceMonths={simpleForm.performanceMonths}
                  endDate={simpleForm.endDate}
                  onStartChange={(value) => {
                    const months = parseAmount(simpleForm.performanceMonths) || 12;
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

                <ContractAmountFields
                  totalIncludingVat={simpleForm.totalIncludingVat}
                  onTotalChange={(value) =>
                    setSimpleForm((prev) => ({ ...prev, totalIncludingVat: value }))
                  }
                  inputClass={inputClass}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">예상 수금일</span>
                    <input
                      type="date"
                      required
                      value={simpleForm.expectedDate}
                      onChange={(event) =>
                        setSimpleForm((prev) => ({
                          ...prev,
                          expectedDate: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium text-slate-700">실제 입금일 (선택)</span>
                    <input
                      type="date"
                      value={simpleForm.actualDate}
                      onChange={(event) =>
                        setSimpleForm((prev) => ({
                          ...prev,
                          actualDate: event.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </label>
                </div>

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

          <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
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
              {saving ? "등록 중..." : "등록"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
