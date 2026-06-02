"use client";

import { useEffect, useMemo, useState } from "react";
import { api, type Employee, type Promotion } from "../lib/api";

type PromotionDraft = {
  employeeNo: string;
  name: string;
  beforePosition: string;
  afterPosition: string;
  promotionDate: string;
  serviceYm: string;
  careerYm: string;
  effectiveDate: string;
};

function emptyPromotionDraft(): PromotionDraft {
  return {
    employeeNo: "",
    name: "",
    beforePosition: "",
    afterPosition: "",
    promotionDate: "",
    serviceYm: "",
    careerYm: "",
    effectiveDate: "",
  };
}

function draftFromPromotion(promotion: Promotion): PromotionDraft {
  return {
    employeeNo: promotion.employeeNo ?? "",
    name: promotion.name ?? "",
    beforePosition: promotion.beforePosition ?? "",
    afterPosition: promotion.afterPosition ?? "",
    promotionDate: promotion.promotionDate?.slice(0, 10) ?? "",
    serviceYm: promotion.serviceYm ?? "",
    careerYm: promotion.careerYm ?? "",
    effectiveDate: promotion.effectiveDate?.slice(0, 10) ?? "",
  };
}

function promotionEmployeeLabel(employee: Employee) {
  const employeeNo = employee.employeeNo ?? "-";
  return `${employeeNo} · ${employee.name}`;
}

function toInputDate(value?: string | null) {
  return value?.slice(0, 10) ?? "";
}

export function PromotionApiPanel({ employees }: { employees: Employee[] }) {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [draft, setDraft] = useState<PromotionDraft>(emptyPromotionDraft());
  const [editingPromotionId, setEditingPromotionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const employeeOptions = useMemo(() => {
    return [...employees].sort((left, right) => {
      const leftNo = left.employeeNo ?? "";
      const rightNo = right.employeeNo ?? "";
      return leftNo.localeCompare(rightNo, "ko");
    });
  }, [employees]);

  const promotionCount = promotions.length;

  async function loadPromotions() {
    setLoading(true);
    try {
      setError(null);
      setPromotions(await api.promotions());
    } catch (err) {
      setError(err instanceof Error ? err.message : "승진 이력 조회 실패");
    } finally {
      setLoading(false);
    }
  }

  function beginEdit(promotion: Promotion) {
    setEditingPromotionId(promotion.id);
    setDraft(draftFromPromotion(promotion));
    setError(null);
  }

  function resetForm() {
    if (saving) {
      return;
    }
    setEditingPromotionId(null);
    setDraft(emptyPromotionDraft());
    setError(null);
  }

  function syncEmployeeSelection(employeeNo: string) {
    const selectedEmployee = employeeOptions.find((employee) => employee.employeeNo === employeeNo);
    setDraft((current) => ({
      ...current,
      employeeNo,
      name: selectedEmployee?.name ?? current.name,
      beforePosition: selectedEmployee?.position ?? current.beforePosition,
    }));
  }

  async function savePromotion() {
    if (!draft.employeeNo.trim()) {
      setError("사번을 선택해 주세요.");
      return;
    }
    if (!draft.name.trim()) {
      setError("이름을 입력해 주세요.");
      return;
    }
    if (!draft.beforePosition.trim()) {
      setError("직위(전)을 입력해 주세요.");
      return;
    }
    if (!draft.afterPosition.trim()) {
      setError("직위(후)를 입력해 주세요.");
      return;
    }
    if (!draft.promotionDate) {
      setError("날짜를 입력해 주세요.");
      return;
    }

    setSaving(true);
    try {
      setError(null);
      const payload = {
        employeeNo: draft.employeeNo.trim(),
        name: draft.name.trim(),
        beforePosition: draft.beforePosition.trim(),
        afterPosition: draft.afterPosition.trim(),
        promotionDate: draft.promotionDate,
        serviceYm: draft.serviceYm.trim() || null,
        careerYm: draft.careerYm.trim() || null,
        effectiveDate: draft.effectiveDate || null,
      };

      if (editingPromotionId) {
        await api.updatePromotion(editingPromotionId, payload);
      } else {
        await api.createPromotion(payload);
      }

      await loadPromotions();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "승진 정보 저장 실패");
    } finally {
      setSaving(false);
    }
  }

  async function removePromotion(promotion: Promotion) {
    if (!window.confirm(`"${promotion.name}" 승진 이력을 삭제하시겠습니까?`)) {
      return;
    }

    try {
      setError(null);
      await api.deletePromotion(promotion.id);
      if (editingPromotionId === promotion.id) {
        resetForm();
      }
      await loadPromotions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "승진 정보 삭제 실패");
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void loadPromotions();
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const inputClass =
    "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20";

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">승진 관리</p>
          <h3 className="mt-2 text-base font-semibold text-slate-900">승진 이력 등록 및 조회</h3>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            사번을 기준으로 승진 전후 직위와 시행 정보를 관리합니다.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-500">총 이력</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{promotionCount}건</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                {editingPromotionId ? "승진 정보 수정" : "승진 정보 등록"}
              </h4>
              <p className="mt-1 text-xs text-slate-500">
                사번을 선택하면 이름과 직위(전)이 자동으로 채워집니다.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 disabled:opacity-50"
            >
              새 양식
            </button>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">사번</span>
              <select
                value={draft.employeeNo}
                onChange={(event) => syncEmployeeSelection(event.target.value)}
                className={inputClass}
              >
                <option value="">선택</option>
                {employeeOptions.map((employee) => (
                  <option key={employee.id} value={employee.employeeNo ?? ""}>
                    {promotionEmployeeLabel(employee)}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">이름</span>
              <input
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">직위(전)</span>
              <input
                value={draft.beforePosition}
                onChange={(event) => setDraft({ ...draft, beforePosition: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">직위(후)</span>
              <input
                value={draft.afterPosition}
                onChange={(event) => setDraft({ ...draft, afterPosition: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">날짜</span>
              <input
                type="date"
                value={draft.promotionDate}
                onChange={(event) => setDraft({ ...draft, promotionDate: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">시행일</span>
              <input
                type="date"
                value={draft.effectiveDate}
                onChange={(event) => setDraft({ ...draft, effectiveDate: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">근속 년월</span>
              <input
                value={draft.serviceYm}
                onChange={(event) => setDraft({ ...draft, serviceYm: event.target.value })}
                placeholder="예: 3년 2월"
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-slate-600">경력 년월</span>
              <input
                value={draft.careerYm}
                onChange={(event) => setDraft({ ...draft, careerYm: event.target.value })}
                placeholder="예: 5년 7월"
                className={inputClass}
              />
            </label>
          </div>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs leading-5 text-slate-500">
              등록 후 목록은 즉시 갱신되며, 기존 승진 기록은 선택해서 수정할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={() => void savePromotion()}
              disabled={saving}
              className="h-10 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? (editingPromotionId ? "수정 중..." : "등록 중...") : editingPromotionId ? "수정" : "등록"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <h4 className="text-sm font-semibold text-slate-900">안내</h4>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            승진 목록은 연도별 정리나 인사발령 이력 확인용으로 활용할 수 있습니다.
          </p>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
            <p className="font-medium text-slate-900">표시 기준</p>
            <p className="mt-1 leading-6">
              사번, 이름, 직위(전), 직위(후), 날짜, 근속 년월, 경력 년월, 시행일 순으로 보여줍니다.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="max-h-[28rem] overflow-auto">
          <table className="min-w-[1280px] border-separate border-spacing-0">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                <th className="border-b border-slate-200 px-4 py-3">사번</th>
                <th className="border-b border-slate-200 px-4 py-3">이름</th>
                <th className="border-b border-slate-200 px-4 py-3">직위(전)</th>
                <th className="border-b border-slate-200 px-4 py-3">직위(후)</th>
                <th className="border-b border-slate-200 px-4 py-3">날짜</th>
                <th className="border-b border-slate-200 px-4 py-3">근속 년월</th>
                <th className="border-b border-slate-200 px-4 py-3">경력 년월</th>
                <th className="border-b border-slate-200 px-4 py-3">시행일</th>
                <th className="border-b border-slate-200 px-4 py-3">작업</th>
              </tr>
            </thead>
            <tbody>
              {loading && promotions.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-sm text-slate-500" colSpan={9}>
                    조회 중입니다.
                  </td>
                </tr>
              ) : promotions.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-sm text-slate-500" colSpan={9}>
                    표시할 승진 이력이 없습니다.
                  </td>
                </tr>
              ) : (
                promotions.map((promotion) => {
                  const isEditing = editingPromotionId === promotion.id;
                  const rowClass = isEditing ? "bg-slate-50/80 align-top" : "align-top";
                  return (
                    <tr key={promotion.id} className={rowClass}>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-700">
                        {promotion.employeeNo}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-700">
                        {promotion.name}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {promotion.beforePosition}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {promotion.afterPosition}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {toInputDate(promotion.promotionDate) || "-"}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {promotion.serviceYm ?? "-"}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {promotion.careerYm ?? "-"}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {toInputDate(promotion.effectiveDate) || "-"}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => beginEdit(promotion)}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                          >
                            선택/수정
                          </button>
                          <button
                            type="button"
                            onClick={() => void removePromotion(promotion)}
                            className="h-8 rounded-lg border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700"
                          >
                            삭제
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
