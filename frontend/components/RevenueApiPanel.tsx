"use client";

import { useEffect, useState } from "react";
import { api, type Revenue } from "../lib/api";

export function RevenueApiPanel() {
  const [rows, setRows] = useState<Revenue[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      setError(null);
      const data = await api.revenues();
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "매출 조회 실패");
    }
  }

  async function createSample() {
    setSaving(true);

    try {
      await api.createRevenue({
        category: "SI 용역",
        amountSupply: 10000000,
        expectedDate: "2026-06-30",
        memo: "Frontend API 연동 테스트",
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "매출 등록 실패");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const data = await api.revenues();

        if (active) {
          setRows(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "매출 조회 실패");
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-semibold">실데이터 매출 API</h3>
          <p className="mt-1 text-sm text-zinc-500">
            GET /revenue, POST /revenue 연동 테스트 패널입니다.
          </p>
        </div>
        <button
          type="button"
          onClick={createSample}
          disabled={saving}
          className="h-9 rounded-lg bg-emerald-500 px-3 text-sm font-semibold text-emerald-950 disabled:opacity-50"
        >
          {saving ? "등록 중..." : "샘플 매출 등록"}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="mt-5 overflow-hidden rounded-lg border border-zinc-800">
        <div className="divide-y divide-zinc-800">
          {rows.length === 0 ? (
            <div className="px-4 py-6 text-sm text-zinc-500">
              아직 등록된 매출 데이터가 없습니다.
            </div>
          ) : (
            rows.map((row) => (
              <div
                key={row.id}
                className="grid gap-2 px-4 py-4 text-sm md:grid-cols-[1fr_140px_140px_140px]"
              >
                <div>
                  <p className="font-medium">{row.category}</p>
                  <p className="mt-1 text-xs text-zinc-500">{row.memo || "-"}</p>
                </div>
                <p className="text-emerald-300 md:text-right">
                  {Number(row.amountSupply).toLocaleString()}원
                </p>
                <p className="text-zinc-400 md:text-right">
                  VAT {Number(row.vatAmount).toLocaleString()}원
                </p>
                <p className="text-zinc-500 md:text-right">
                  {new Date(row.expectedDate).toLocaleDateString("ko-KR")}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
