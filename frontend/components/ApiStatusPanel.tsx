"use client";

import { useEffect, useState } from "react";
import { api, type DashboardSummary } from "../lib/api";

export function ApiStatusPanel() {
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);

    try {
      const data = await api.dashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "API 연결 실패");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const data = await api.dashboardSummary();

        if (active) {
          setSummary(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "API 연결 실패");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInitial();

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-950 p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Backend API 연결 상태</h3>
          <p className="mt-1 text-sm text-zinc-500">
            GET /dashboard/summary 응답을 기준으로 확인합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="h-9 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-200 hover:bg-zinc-800"
        >
          새로고침
        </button>
      </div>

      <div className="mt-5">
        {loading ? (
          <p className="text-sm text-zinc-500">API 확인 중...</p>
        ) : error ? (
          <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">
            API 연결 실패: {error}
          </div>
        ) : summary ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-zinc-800 bg-[#0d0d10] p-4">
              <p className="text-sm text-zinc-500">총 매출</p>
              <p className="mt-2 font-semibold text-emerald-300">
                {summary.totalRevenue.toLocaleString()}원
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#0d0d10] p-4">
              <p className="text-sm text-zinc-500">총 지출</p>
              <p className="mt-2 font-semibold text-rose-300">
                {summary.totalExpense.toLocaleString()}원
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#0d0d10] p-4">
              <p className="text-sm text-zinc-500">이익</p>
              <p className="mt-2 font-semibold">
                {summary.profit.toLocaleString()}원
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-[#0d0d10] p-4">
              <p className="text-sm text-zinc-500">프로젝트 수</p>
              <p className="mt-2 font-semibold">{summary.projectCount}개</p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
