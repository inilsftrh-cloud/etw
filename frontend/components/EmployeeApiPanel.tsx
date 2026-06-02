"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  type Employee,
} from "../lib/api";
import {
  buildEmployeeWorkbookBlob,
  employeeWorkbookFileName,
  parseEmployeeWorkbookFile,
} from "../lib/employeeWorkbook";
import { PromotionApiPanel } from "./PromotionApiPanel";

const employeeStatusOptions = [
  { value: "ACTIVE", label: "재직" },
  { value: "CONTRACTED", label: "계약" },
  { value: "PLANNED", label: "예정" },
  { value: "ENDING", label: "종료예정" },
  { value: "ENDED", label: "퇴사" },
] as const;

type EmployeeDraft = {
  employeeNo: string;
  status: string;
  name: string;
  position: string;
  department: string;
  hireDate: string;
  salaryPeriod: string;
  retirementDate: string;
  residentRegistrationNumber: string;
  address: string;
  zipCode: string;
  mobile: string;
  email: string;
  school: string;
  major: string;
  graduationDate: string;
  engineer: boolean;
  engineerNumber: string;
  engineerDate: string;
  industrialEngineer: boolean;
  industrialEngineerNumber: string;
  industrialEngineerDate: string;
  bank: string;
  accountNumber: string;
  birthDate: string;
  scienceTechnician: boolean;
  scienceTechnicianNumber: string;
  scienceTechnicianDate: string;
  degreeName: string;
  degreeNumber: string;
  hidden: boolean;
  memo: string;
};

function emptyEmployeeDraft(): EmployeeDraft {
  return {
    employeeNo: "",
    status: "ACTIVE",
    name: "",
    position: "",
    department: "",
    hireDate: "",
    salaryPeriod: "",
    retirementDate: "",
    residentRegistrationNumber: "",
    address: "",
    zipCode: "",
    mobile: "",
    email: "",
    school: "",
    major: "",
    graduationDate: "",
    engineer: false,
    engineerNumber: "",
    engineerDate: "",
    industrialEngineer: false,
    industrialEngineerNumber: "",
    industrialEngineerDate: "",
    bank: "",
    accountNumber: "",
    birthDate: "",
    scienceTechnician: false,
    scienceTechnicianNumber: "",
    scienceTechnicianDate: "",
    degreeName: "",
    degreeNumber: "",
    hidden: false,
    memo: "",
  };
}

function draftFromEmployee(employee: Employee): EmployeeDraft {
  return {
    employeeNo: employee.employeeNo ?? "",
    status: employee.status ?? "ACTIVE",
    name: employee.name ?? "",
    position: employee.position ?? "",
    department: employee.department ?? "",
    hireDate: employee.hireDate?.slice(0, 10) ?? employee.startDate?.slice(0, 10) ?? "",
    salaryPeriod: employee.salaryPeriod ?? "",
    retirementDate: employee.retirementDate?.slice(0, 10) ?? employee.endDate?.slice(0, 10) ?? "",
    residentRegistrationNumber: employee.residentRegistrationNumber ?? "",
    address: employee.address ?? "",
    zipCode: employee.zipCode ?? "",
    mobile: employee.mobile ?? "",
    email: employee.email ?? "",
    school: employee.school ?? "",
    major: employee.major ?? "",
    graduationDate: employee.graduationDate?.slice(0, 10) ?? "",
    engineer: Boolean(employee.engineer),
    engineerNumber: employee.engineerNumber ?? "",
    engineerDate: employee.engineerDate?.slice(0, 10) ?? "",
    industrialEngineer: Boolean(employee.industrialEngineer),
    industrialEngineerNumber: employee.industrialEngineerNumber ?? "",
    industrialEngineerDate: employee.industrialEngineerDate?.slice(0, 10) ?? "",
    bank: employee.bank ?? "",
    accountNumber: employee.accountNumber ?? "",
    birthDate: employee.birthDate?.slice(0, 10) ?? "",
    scienceTechnician: Boolean(employee.scienceTechnician),
    scienceTechnicianNumber: employee.scienceTechnicianNumber ?? "",
    scienceTechnicianDate: employee.scienceTechnicianDate?.slice(0, 10) ?? "",
    degreeName: employee.degreeName ?? "",
    degreeNumber: employee.degreeNumber ?? "",
    hidden: Boolean(employee.hidden),
    memo: employee.memo ?? "",
  };
}

function employeeStatusLabel(value?: string | null) {
  return employeeStatusOptions.find((option) => option.value === value)?.label ?? value ?? "-";
}

function employeeIsActive(employee: Employee) {
  return (employee.status ?? "ACTIVE") !== "ENDED" && !employee.hidden;
}

function employeeSearchText(employee: Employee) {
  return [
    employee.employeeNo ?? "",
    employee.name ?? "",
    employee.position ?? "",
    employee.department ?? "",
    employee.email ?? "",
    employee.mobile ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

function toInputDate(value?: string | null) {
  return value?.slice(0, 10) ?? "";
}

function parseResidentBirthDate(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7) {
    return "";
  }

  const front = digits.slice(0, 6);
  const centuryDigit = digits[6];
  const centuryPrefix = ["1", "2", "5", "6"].includes(centuryDigit) ? "19" : "20";
  const year = Number(`${centuryPrefix}${front.slice(0, 2)}`);
  const month = Number(front.slice(2, 4));
  const day = Number(front.slice(4, 6));

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return "";
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "";
  }

  return date.toISOString().slice(0, 10);
}

function getEmployeeNoPrefix(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
  })
    .formatToParts(date)
    .reduce(
      (acc, part) => {
        if (part.type === "year" || part.type === "month") {
          acc[part.type] = part.value;
        }
        return acc;
      },
      { year: "", month: "" } as { year: string; month: string },
    );
  const { year, month } = parts;
  return `${year}-${month}`;
}

function getNextEmployeeNo(employees: Employee[]) {
  const prefix = getEmployeeNoPrefix();
  const maxSequence = employees.reduce((max, employee) => {
    const employeeNo = employee.employeeNo?.trim();
    if (!employeeNo || !employeeNo.startsWith(`${prefix}-`)) {
      return max;
    }

    const match = employeeNo.match(/^(\d{4}-\d{2})-(\d+)$/);
    if (!match || match[1] !== prefix) {
      return max;
    }

    const sequence = Number(match[2]);
    return Number.isFinite(sequence) && sequence > max ? sequence : max;
  }, 0);

  return `${prefix}-${String(maxSequence + 1).padStart(3, "0")}`;
}

export function EmployeeApiPanel() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [draft, setDraft] = useState<EmployeeDraft>(emptyEmployeeDraft());
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [positionFilter, setPositionFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [employeeCardTab, setEmployeeCardTab] = useState<"personnel" | "technical">("personnel");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const summary = useMemo(() => {
    const activeCount = employees.filter(employeeIsActive).length;
    const hiddenCount = employees.filter((employee) => employee.hidden).length;
    return {
      total: employees.length,
      active: activeCount,
      hidden: hiddenCount,
      projectReady: activeCount,
    };
  }, [employees]);

  const visibleEmployees = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return employees.filter((employee) => {
      if (statusFilter !== "all" && (employee.status ?? "ACTIVE") !== statusFilter) {
        return false;
      }
      if (positionFilter !== "all" && (employee.position ?? "") !== positionFilter) {
        return false;
      }
      if (departmentFilter !== "all" && (employee.department ?? "") !== departmentFilter) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return employeeSearchText(employee).includes(keyword);
    });
  }, [employees, searchText, statusFilter, positionFilter, departmentFilter]);

  const positionOptions = useMemo(() => {
    return Array.from(
      new Set(
        employees
          .map((employee) => employee.position?.trim())
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => left.localeCompare(right, "ko"));
  }, [employees]);

  const departmentOptions = useMemo(() => {
    return Array.from(
      new Set(
        employees
          .map((employee) => employee.department?.trim())
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => left.localeCompare(right, "ko"));
  }, [employees]);

  function resetFilters() {
    setSearchText("");
    setStatusFilter("all");
    setPositionFilter("all");
    setDepartmentFilter("all");
  }

  async function load() {
    setLoading(true);
    try {
      setError(null);
      setEmployees(await api.employees());
    } catch (err) {
      setError(err instanceof Error ? err.message : "인사 정보 조회 실패");
    } finally {
      setLoading(false);
    }
  }

  function openNewEmployee() {
    setEditingEmployeeId(null);
    setDraft({ ...emptyEmployeeDraft(), employeeNo: getNextEmployeeNo(employees) });
    setError(null);
    setEditorOpen(true);
  }

  function beginEdit(employee: Employee) {
    setEditingEmployeeId(employee.id);
    setDraft(draftFromEmployee(employee));
    setError(null);
    setEditorOpen(true);
  }

  function closeEditor() {
    if (saving) {
      return;
    }
    setEditorOpen(false);
    setEditingEmployeeId(null);
    setDraft(emptyEmployeeDraft());
    setError(null);
  }

  async function saveEmployee() {
    if (!draft.name.trim()) {
      setError("이름을 입력해 주세요.");
      return;
    }

    setSaving(true);
    try {
      setError(null);
      const payload = {
        status: draft.retirementDate ? "ENDED" : draft.status,
        name: draft.name.trim(),
        position: draft.position.trim() || null,
        department: draft.department.trim() || null,
        hireDate: draft.hireDate || null,
        salaryPeriod: draft.salaryPeriod.trim() || null,
        retirementDate: draft.retirementDate || null,
        residentRegistrationNumber: draft.residentRegistrationNumber.trim() || null,
        address: draft.address.trim() || null,
        zipCode: draft.zipCode.trim() || null,
        mobile: draft.mobile.trim() || null,
        email: draft.email.trim() || null,
        school: draft.school.trim() || null,
        major: draft.major.trim() || null,
        graduationDate: draft.graduationDate || null,
        engineer: draft.engineer,
        engineerNumber: draft.engineerNumber.trim() || null,
        engineerDate: draft.engineerDate || null,
        industrialEngineer: draft.industrialEngineer,
        industrialEngineerNumber: draft.industrialEngineerNumber.trim() || null,
        industrialEngineerDate: draft.industrialEngineerDate || null,
        bank: draft.bank.trim() || null,
        accountNumber: draft.accountNumber.trim() || null,
        birthDate: draft.birthDate || null,
        scienceTechnician: draft.scienceTechnician,
        scienceTechnicianNumber: draft.scienceTechnicianNumber.trim() || null,
        scienceTechnicianDate: draft.scienceTechnicianDate || null,
        degreeName: draft.degreeName.trim() || null,
        degreeNumber: draft.degreeNumber.trim() || null,
        hidden: draft.hidden,
        memo: draft.memo.trim() || null,
      };

      if (editingEmployeeId) {
        await api.updateEmployee(editingEmployeeId, payload);
      } else {
        await api.createEmployee(payload);
      }

      setDraft(emptyEmployeeDraft());
      setEditingEmployeeId(null);
      await load();
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "인사 정보 저장 실패");
    } finally {
      setSaving(false);
    }
  }

  async function removeEmployee(employee: Employee) {
    if (!window.confirm(`"${employee.name}" 인사 정보를 삭제하시겠습니까?`)) {
      return;
    }

    try {
      setError(null);
      await api.deleteEmployee(employee.id);
      if (editingEmployeeId === employee.id) {
        setDraft(emptyEmployeeDraft());
        setEditingEmployeeId(null);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "인사 정보 삭제 실패");
    }
  }

  async function downloadEmployees() {
    const blob = buildEmployeeWorkbookBlob(employees);
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = employeeWorkbookFileName();
    anchor.click();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
  }

  async function importEmployees(file: File) {
    setUploading(true);
    try {
      setError(null);
      const rows = await parseEmployeeWorkbookFile(file);
      const validRows = rows.filter((row) => Boolean(row.employeeNo && row.name));
      if (validRows.length === 0) {
        setError("업로드 파일에 사용할 수 있는 인사 데이터가 없습니다.");
        return;
      }

      if (
        !window.confirm(
          `${file.name} 파일에서 ${validRows.length}건의 인사 정보를 불러오시겠습니까? 기존 사번이 있으면 덮어씁니다.`,
        )
      ) {
        return;
      }

      await api.bulkUpsertEmployees(validRows as Array<{
        employeeNo?: string | null;
        name: string;
        status?: string;
        position?: string | null;
        department?: string | null;
        hireDate?: string | null;
        salaryPeriod?: string | null;
        retirementDate?: string | null;
        residentRegistrationNumber?: string | null;
        address?: string | null;
        zipCode?: string | null;
        mobile?: string | null;
        email?: string | null;
        school?: string | null;
        major?: string | null;
        graduationDate?: string | null;
        engineer?: boolean;
        engineerNumber?: string | null;
        engineerDate?: string | null;
        industrialEngineer?: boolean;
        industrialEngineerNumber?: string | null;
        industrialEngineerDate?: string | null;
        bank?: string | null;
        accountNumber?: string | null;
        birthDate?: string | null;
        scienceTechnician?: boolean;
        scienceTechnicianNumber?: string | null;
        scienceTechnicianDate?: string | null;
        degreeName?: string | null;
        degreeNumber?: string | null;
        hidden?: boolean;
        memo?: string | null;
      }>);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "엑셀 업로드 실패");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        void load();
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!editorOpen || editingEmployeeId) {
      return;
    }

    setDraft((currentDraft) => ({
      ...currentDraft,
      employeeNo: getNextEmployeeNo(employees),
    }));
  }, [editorOpen, editingEmployeeId, employees]);

  const inputClass =
    "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";
  const textareaClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20";
  const selectClass = inputClass;

  return (
    <section className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">총 인원</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.total}명</p>
          <p className="mt-1 text-sm text-slate-500">등록된 인사 마스터</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">재직</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.active}명</p>
          <p className="mt-1 text-sm text-slate-500">프로젝트 담당자 후보</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">숨김</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.hidden}명</p>
          <p className="mt-1 text-sm text-slate-500">목록 제외 인원</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">프로젝트 연동</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.projectReady}명</p>
          <p className="mt-1 text-sm text-slate-500">담당자 자동 후보</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
            인사 카드 등록
          </p>
          <h3 className="mt-3 text-base font-semibold text-slate-900">인사 마스터 등록은 팝업에서 진행합니다.</h3>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            신규 등록이나 수정은 팝업으로 열고, 목록 카드에서는 조회와 엑셀 작업을 바로 처리합니다.
          </p>

          <div className="mt-5 grid gap-3">
            <button
              type="button"
              onClick={openNewEmployee}
              className="h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white"
            >
              인사 카드 등록
            </button>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              <p className="font-medium text-slate-900">프로젝트 연동</p>
              <p className="mt-1 leading-6">
                재직 인원만 프로젝트 담당자 후보에 사용되고, 숨김 인원은 자동 제외됩니다.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">인사 목록</h3>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                새로고침, 엑셀 다운로드, 엑셀 업로드는 여기서 바로 처리합니다. 테이블은 인사 마스터 항목을 모두 보여줍니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                {loading ? "조회 중" : "새로고침"}
              </button>
              <button
                type="button"
                onClick={() => void downloadEmployees()}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
              >
                엑셀 다운로드
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="h-9 rounded-xl bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {uploading ? "업로드 중" : "엑셀 업로드"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  void importEmployees(file);
                }}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <span>검색</span>
                <input
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  className="w-48 bg-transparent text-sm text-slate-900 outline-none"
                  placeholder="사번/이름/부서/직위/이메일"
                />
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <span>재직</span>
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="bg-transparent text-sm text-slate-900 outline-none"
                >
                  <option value="all">전체</option>
                  {employeeStatusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <span>직위</span>
                <select
                  value={positionFilter}
                  onChange={(event) => setPositionFilter(event.target.value)}
                  className="bg-transparent text-sm text-slate-900 outline-none"
                >
                  <option value="all">전체</option>
                  {positionOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                <span>부서</span>
                <select
                  value={departmentFilter}
                  onChange={(event) => setDepartmentFilter(event.target.value)}
                  className="bg-transparent text-sm text-slate-900 outline-none"
                >
                  <option value="all">전체</option>
                  {departmentOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
              >
                필터 초기화
              </button>
            </div>
            <p className="text-xs leading-5 text-slate-500">
              엑셀 업로드는 사번 기준으로 덮어쓰며, 숨김 인원은 프로젝트 담당자 후보에서 제외됩니다.
            </p>
          </div>

          {error ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="mt-4 rounded-3xl border border-slate-200 bg-slate-50 p-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEmployeeCardTab("personnel")}
                className={[
                  "h-10 rounded-2xl px-4 text-sm font-semibold transition",
                  employeeCardTab === "personnel"
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-500 hover:bg-white/70 hover:text-slate-900",
                ].join(" ")}
                aria-pressed={employeeCardTab === "personnel"}
              >
                인사 카드
              </button>
              <button
                type="button"
                onClick={() => setEmployeeCardTab("technical")}
                className={[
                  "h-10 rounded-2xl px-4 text-sm font-semibold transition",
                  employeeCardTab === "technical"
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-500 hover:bg-white/70 hover:text-slate-900",
                ].join(" ")}
                aria-pressed={employeeCardTab === "technical"}
              >
                기술 카드
              </button>
            </div>

            <div className="mt-2 rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {employeeCardTab === "personnel" ? "인사 카드" : "기술 카드"}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    {employeeCardTab === "personnel"
                      ? "사번, 재직, 이름, 직위, 부서, 입사/퇴사 정보와 연락처를 확인합니다."
                      : "학교, 학과, 졸업일, 학위 및 자격 정보를 중심으로 확인합니다."}
                  </p>
                </div>
                <p className="text-xs text-slate-500">
                  {employeeCardTab === "personnel"
                    ? "좌우로 스크롤해서 넓은 열을 확인할 수 있습니다."
                    : "가로 폭이 넓어서 테이블 스크롤을 지원합니다."}
                </p>
              </div>

              <div className="max-h-[28rem] overflow-auto">
                {employeeCardTab === "personnel" ? (
                  <table className="w-full min-w-[1514px] table-fixed border-separate border-spacing-0">
                    <colgroup>
                      <col className="w-[72px]" />
                      <col className="w-[64px]" />
                      <col className="w-[88px]" />
                      <col className="w-[80px]" />
                      <col className="w-[90px]" />
                      <col className="w-[80px]" />
                      <col className="w-[76px]" />
                      <col className="w-[80px]" />
                      <col className="w-[108px]" />
                      <col className="w-[140px]" />
                      <col className="w-[72px]" />
                      <col className="w-[96px]" />
                      <col className="w-[140px]" />
                      <col className="w-[88px]" />
                      <col className="w-[120px]" />
                      <col className="w-[120px]" />
                    </colgroup>
                    <thead className="sticky top-0 bg-white">
                      <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                        <th className="border-b border-slate-200 px-4 py-3">사번</th>
                        <th className="border-b border-slate-200 px-4 py-3">재직</th>
                        <th className="border-b border-slate-200 px-4 py-3">이름</th>
                        <th className="border-b border-slate-200 px-4 py-3">직위</th>
                        <th className="border-b border-slate-200 px-4 py-3">부서</th>
                        <th className="border-b border-slate-200 px-4 py-3">입사일</th>
                        <th className="border-b border-slate-200 px-4 py-3">연봉시기</th>
                        <th className="border-b border-slate-200 px-4 py-3">퇴사일</th>
                        <th className="border-b border-slate-200 px-4 py-3">주민번호</th>
                        <th className="border-b border-slate-200 px-4 py-3">주소</th>
                        <th className="border-b border-slate-200 px-4 py-3">우편번호</th>
                        <th className="border-b border-slate-200 px-4 py-3">휴대폰</th>
                        <th className="border-b border-slate-200 px-4 py-3">이메일</th>
                        <th className="border-b border-slate-200 px-4 py-3">은행</th>
                        <th className="border-b border-slate-200 px-4 py-3">계좌번호</th>
                        <th className="border-b border-slate-200 px-4 py-3">작업</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleEmployees.length === 0 ? (
                        <tr>
                          <td className="px-4 py-8 text-sm text-slate-500" colSpan={16}>
                            표시할 인사 정보가 없습니다.
                          </td>
                        </tr>
                      ) : (
                        visibleEmployees.map((employee) => {
                          const active = employeeIsActive(employee);
                          const isEditing = employee.id === editingEmployeeId;
                          const rowClass = isEditing ? "bg-slate-50/80 align-top" : "align-top";
                          return (
                            <tr key={employee.id} className={rowClass}>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-700 whitespace-nowrap">
                                {employee.employeeNo ?? "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employeeStatusLabel(employee.status)}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4">
                                <p className="truncate font-medium text-slate-900" title={employee.name}>
                                  {employee.name}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">{active ? "프로젝트 후보" : "후보 제외"}</p>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.position ?? "-"}>
                                  {employee.position ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.department ?? "-"}>
                                  {employee.department ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {toInputDate(employee.hireDate ?? employee.startDate) || "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employee.salaryPeriod ?? "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {toInputDate(employee.retirementDate ?? employee.endDate) || "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span
                                  className="block truncate"
                                  title={employee.residentRegistrationNumber ?? "-"}
                                >
                                  {employee.residentRegistrationNumber ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.address ?? "-"}>
                                  {employee.address ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employee.zipCode ?? "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.mobile ?? "-"}>
                                  {employee.mobile ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.email ?? "-"}>
                                  {employee.email ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.bank ?? "-"}>
                                  {employee.bank ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.accountNumber ?? "-"}>
                                  {employee.accountNumber ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => beginEdit(employee)}
                                    className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                                  >
                                    선택/수정
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void removeEmployee(employee)}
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
                ) : (
                  <table className="w-full min-w-[1414px] table-fixed border-separate border-spacing-0">
                    <colgroup>
                      <col className="w-[72px]" />
                      <col className="w-[64px]" />
                      <col className="w-[88px]" />
                      <col className="w-[80px]" />
                      <col className="w-[90px]" />
                      <col className="w-[140px]" />
                      <col className="w-[140px]" />
                      <col className="w-[88px]" />
                      <col className="w-[140px]" />
                      <col className="w-[140px]" />
                      <col className="w-[92px]" />
                      <col className="w-[72px]" />
                      <col className="w-[88px]" />
                      <col className="w-[120px]" />
                    </colgroup>
                    <thead className="sticky top-0 bg-white">
                      <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                        <th className="border-b border-slate-200 px-4 py-3">사번</th>
                        <th className="border-b border-slate-200 px-4 py-3">재직</th>
                        <th className="border-b border-slate-200 px-4 py-3">이름</th>
                        <th className="border-b border-slate-200 px-4 py-3">직위</th>
                        <th className="border-b border-slate-200 px-4 py-3">부서</th>
                        <th className="border-b border-slate-200 px-4 py-3">학교</th>
                        <th className="border-b border-slate-200 px-4 py-3">학과</th>
                        <th className="border-b border-slate-200 px-4 py-3">졸업일</th>
                        <th className="border-b border-slate-200 px-4 py-3">학위명</th>
                        <th className="border-b border-slate-200 px-4 py-3">학위번호</th>
                        <th className="border-b border-slate-200 px-4 py-3">과학기술인</th>
                        <th className="border-b border-slate-200 px-4 py-3">기사</th>
                        <th className="border-b border-slate-200 px-4 py-3">산업기사</th>
                        <th className="border-b border-slate-200 px-4 py-3">작업</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleEmployees.length === 0 ? (
                        <tr>
                          <td className="px-4 py-8 text-sm text-slate-500" colSpan={14}>
                            표시할 기술 정보가 없습니다.
                          </td>
                        </tr>
                      ) : (
                        visibleEmployees.map((employee) => {
                          const active = employeeIsActive(employee);
                          const isEditing = employee.id === editingEmployeeId;
                          const rowClass = isEditing ? "bg-slate-50/80 align-top" : "align-top";
                          return (
                            <tr key={employee.id} className={rowClass}>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-700 whitespace-nowrap">
                                {employee.employeeNo ?? "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employeeStatusLabel(employee.status)}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4">
                                <p className="truncate font-medium text-slate-900" title={employee.name}>
                                  {employee.name}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">{active ? "프로젝트 후보" : "후보 제외"}</p>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.position ?? "-"}>
                                  {employee.position ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.department ?? "-"}>
                                  {employee.department ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.school ?? "-"}>
                                  {employee.school ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.major ?? "-"}>
                                  {employee.major ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {toInputDate(employee.graduationDate) || "-"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.degreeName ?? "-"}>
                                  {employee.degreeName ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                                <span className="block truncate" title={employee.degreeNumber ?? "-"}>
                                  {employee.degreeNumber ?? "-"}
                                </span>
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employee.scienceTechnician ? "Y" : "N"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employee.engineer ? "Y" : "N"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                                {employee.industrialEngineer ? "Y" : "N"}
                              </td>
                              <td className="border-b border-slate-100 px-4 py-4">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => beginEdit(employee)}
                                    className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                                  >
                                    선택/수정
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void removeEmployee(employee)}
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
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <PromotionApiPanel employees={employees} />

      {editorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="닫기"
            className="absolute inset-0 bg-slate-900/40"
            onClick={closeEditor}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-editor-title"
            className="relative z-10 flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 id="employee-editor-title" className="text-lg font-semibold text-slate-900">
                {editingEmployeeId ? "인사 카드 수정" : "인사 카드 등록"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                인사 마스터 항목을 모두 입력할 수 있습니다.
              </p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
              <div className="grid gap-5 xl:grid-cols-2">
                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">기본 정보</h3>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">사번 (자동 생성)</span>
                        <input
                          value={draft.employeeNo}
                          readOnly
                          aria-readonly="true"
                          className={inputClass}
                          placeholder="예: 2026-06-001"
                        />
                        <p className="text-xs text-slate-500">
                          등록 시 `연도-월-순번` 형식으로 자동 생성됩니다.
                        </p>
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">재직</span>
                        <select
                          value={draft.status}
                          onChange={(event) => setDraft({ ...draft, status: event.target.value })}
                          className={selectClass}
                        >
                          {employeeStatusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-sm md:col-span-2">
                        <span className="text-slate-600">이름</span>
                        <input
                          value={draft.name}
                          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">직위</span>
                        <input
                          value={draft.position}
                          onChange={(event) => setDraft({ ...draft, position: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">부서</span>
                        <input
                          value={draft.department}
                          onChange={(event) => setDraft({ ...draft, department: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">입사일</span>
                        <input
                          type="date"
                          value={draft.hireDate}
                          onChange={(event) => setDraft({ ...draft, hireDate: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">연봉시기</span>
                        <input
                          value={draft.salaryPeriod}
                          onChange={(event) => setDraft({ ...draft, salaryPeriod: event.target.value })}
                          placeholder="예: 1월, 7월"
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">퇴사일</span>
                        <input
                          type="date"
                          value={draft.retirementDate}
                          onChange={(event) => {
                            const value = event.target.value;
                            setDraft((currentDraft) => ({
                              ...currentDraft,
                              retirementDate: value,
                              status: value ? "ENDED" : currentDraft.status === "ENDED" ? "ACTIVE" : currentDraft.status,
                            }));
                          }}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">연락처 / 주소</h3>
                    <div className="mt-4 space-y-3">
                      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px]">
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">주민등록번호</span>
                          <input
                            value={draft.residentRegistrationNumber}
                            onChange={(event) => {
                              const value = event.target.value;
                              const birthDate = parseResidentBirthDate(value);
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                residentRegistrationNumber: value,
                                birthDate: birthDate || currentDraft.birthDate,
                              }));
                            }}
                            className={inputClass}
                          />
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">생년월일</span>
                          <input
                            type="date"
                            value={draft.birthDate}
                            onChange={(event) => setDraft({ ...draft, birthDate: event.target.value })}
                            className={inputClass}
                          />
                        </label>
                      </div>
                      <div className="grid gap-3 md:grid-cols-[160px_minmax(0,1fr)]">
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">우편번호</span>
                          <input
                            value={draft.zipCode}
                            onChange={(event) => setDraft({ ...draft, zipCode: event.target.value })}
                            className={inputClass}
                          />
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">주소</span>
                          <input
                            value={draft.address}
                            onChange={(event) => setDraft({ ...draft, address: event.target.value })}
                            className={inputClass}
                          />
                        </label>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">휴대폰</span>
                          <input
                            value={draft.mobile}
                            onChange={(event) => setDraft({ ...draft, mobile: event.target.value })}
                            className={inputClass}
                          />
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">이메일</span>
                          <input
                            type="email"
                            value={draft.email}
                            onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                            className={inputClass}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">학력 카드</h3>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">학교</span>
                        <input
                          value={draft.school}
                          onChange={(event) => setDraft({ ...draft, school: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">학과</span>
                        <input
                          value={draft.major}
                          onChange={(event) => setDraft({ ...draft, major: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">졸업일</span>
                        <input
                          type="date"
                          value={draft.graduationDate}
                          onChange={(event) => setDraft({ ...draft, graduationDate: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">학위명</span>
                        <input
                          value={draft.degreeName}
                          onChange={(event) => setDraft({ ...draft, degreeName: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm md:col-span-2">
                        <span className="text-slate-600">학위번호</span>
                        <input
                          value={draft.degreeNumber}
                          onChange={(event) => setDraft({ ...draft, degreeNumber: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">자격 카드</h3>
                    <div className="mt-4 space-y-3">
                      <div className="grid gap-3 md:grid-cols-[120px_minmax(0,1fr)_180px] md:items-center">
                        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={draft.engineer}
                            onChange={(event) => setDraft({ ...draft, engineer: event.target.checked })}
                          />
                          기사
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">기사 번호</span>
                          <input
                            value={draft.engineerNumber}
                            onChange={(event) =>
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                engineerNumber: event.target.value,
                                engineer: Boolean(event.target.value.trim() || currentDraft.engineerDate),
                              }))
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">취득일</span>
                          <input
                            type="date"
                            value={draft.engineerDate}
                            onChange={(event) =>
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                engineerDate: event.target.value,
                                engineer: Boolean(currentDraft.engineerNumber.trim() || event.target.value),
                              }))
                            }
                            className={inputClass}
                          />
                        </label>
                      </div>

                      <div className="grid gap-3 md:grid-cols-[120px_minmax(0,1fr)_180px] md:items-center">
                        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={draft.industrialEngineer}
                            onChange={(event) =>
                              setDraft({ ...draft, industrialEngineer: event.target.checked })
                            }
                          />
                          산업기사
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">산업기사 번호</span>
                          <input
                            value={draft.industrialEngineerNumber}
                            onChange={(event) =>
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                industrialEngineerNumber: event.target.value,
                                industrialEngineer: Boolean(
                                  event.target.value.trim() || currentDraft.industrialEngineerDate,
                                ),
                              }))
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">취득일</span>
                          <input
                            type="date"
                            value={draft.industrialEngineerDate}
                            onChange={(event) =>
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                industrialEngineerDate: event.target.value,
                                industrialEngineer: Boolean(
                                  currentDraft.industrialEngineerNumber.trim() || event.target.value,
                                ),
                              }))
                            }
                            className={inputClass}
                          />
                        </label>
                      </div>

                      <div className="grid gap-3 md:grid-cols-[120px_minmax(0,1fr)_180px] md:items-center">
                        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={draft.scienceTechnician}
                            onChange={(event) =>
                              setDraft({ ...draft, scienceTechnician: event.target.checked })
                            }
                          />
                          과학기술인
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">과학기술인 번호</span>
                          <input
                            value={draft.scienceTechnicianNumber}
                            onChange={(event) =>
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                scienceTechnicianNumber: event.target.value,
                                scienceTechnician: Boolean(
                                  event.target.value.trim() || currentDraft.scienceTechnicianDate,
                                ),
                              }))
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="space-y-1 text-sm">
                          <span className="text-slate-600">등록일</span>
                          <input
                            type="date"
                            value={draft.scienceTechnicianDate}
                            onChange={(event) =>
                              setDraft((currentDraft) => ({
                                ...currentDraft,
                                scienceTechnicianDate: event.target.value,
                                scienceTechnician: Boolean(
                                  currentDraft.scienceTechnicianNumber.trim() || event.target.value,
                                ),
                              }))
                            }
                            className={inputClass}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">계좌 카드</h3>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">은행</span>
                        <input
                          value={draft.bank}
                          onChange={(event) => setDraft({ ...draft, bank: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                      <label className="space-y-1 text-sm">
                        <span className="text-slate-600">계좌번호</span>
                        <input
                          value={draft.accountNumber}
                          onChange={(event) => setDraft({ ...draft, accountNumber: event.target.value })}
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">기타 카드</h3>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 md:col-span-2">
                        <input
                          type="checkbox"
                          checked={draft.hidden}
                          onChange={(event) => setDraft({ ...draft, hidden: event.target.checked })}
                        />
                        숨김
                      </label>
                      <label className="space-y-1 text-sm md:col-span-2">
                        <span className="text-slate-600">메모</span>
                        <textarea
                          value={draft.memo}
                          onChange={(event) => setDraft({ ...draft, memo: event.target.value })}
                          rows={4}
                          className={textareaClass}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {error ? (
                <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {error}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
              <div className="text-xs leading-5 text-slate-500">
                등록 후 저장하면 목록과 프로젝트 담당자 후보가 즉시 갱신됩니다.
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={saving}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 disabled:opacity-50"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => void saveEmployee()}
                  disabled={saving}
                  className="h-10 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {saving ? (editingEmployeeId ? "수정 중..." : "등록 중...") : editingEmployeeId ? "수정" : "등록"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
