"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ProjectApiPanel,
  RevenueApiPanel,
  RevenueYearGrid,
  type RevenueYearSummary,
} from "../components/RevenueApiPanel";
import { ExpenseApiPanel, type ExpenseSummary } from "../components/ExpenseApiPanel";
import { EmployeeApiPanel } from "../components/EmployeeApiPanel";
import { RevenueRegisterModal } from "../components/RevenueRegisterModal";
import type { Revenue } from "../lib/api";

type View =
  | "dashboard"
  | "revenue"
  | "project"
  | "employee"
  | "expense"
  | "workforce"
  | "cashflow"
  | "settlement"
  | "scenario"
  | "settings";

type Tone = "emerald" | "sky" | "amber" | "rose" | "violet" | "slate";

type MenuItem = {
  label: string;
  view: View;
};

type TabItem = {
  label: string;
  value: string;
};

type KpiCard = {
  title: string;
  value: string;
  note: string;
  tone: Tone;
};

type RevenueSummaryLine = {
  label: string;
  value: number;
  count?: number;
  tone: Tone;
  note?: string;
};

const emptyRevenueSummary: RevenueYearSummary = {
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
};

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString()}원`;
}

type ReserveRow = {
  label: string;
  amount: string;
  due: string;
  status: string;
  tone: Tone;
};

type ForecastRow = {
  year: string;
  target: string;
  actual: string;
  rate: number;
};

type CashflowForecastRow = {
  period: string;
  opening: string;
  inflow: string;
  outflow: string;
  reserve: string;
  closing: string;
  runway: string;
  note: string;
};

type ReconciliationRow = {
  account: string;
  bankBalance: string;
  systemBalance: string;
  variance: string;
  status: string;
  tone: Tone;
  note: string;
};

type RevenueProjectRow = {
  project: string;
  type: string;
  schedule: string;
  supply: string;
  nextDate: string;
  status: string;
  tone: Tone;
  memo: string;
};

type RevenueSmRow = {
  customer: string;
  cycle: string;
  amount: string;
  nextDate: string;
  status: string;
  tone: Tone;
  memo: string;
};

type RevenueRentalRow = {
  asset: string;
  basis: string;
  amount: string;
  endDate: string;
  status: string;
  tone: Tone;
  memo: string;
};

type RevenueOtherRow = {
  item: string;
  basis: string;
  amount: string;
  expectedDate: string;
  status: string;
  tone: Tone;
  memo: string;
};

type WorkforceRow = {
  name: string;
  role: string;
  project: string;
  employment: string;
  monthlyPay: string;
  status: string;
  tone: Tone;
};

type PayrollRow = {
  month: string;
  date: string;
  amount: string;
  reserve: string;
  status: string;
  tone: Tone;
  memo: string;
};

type TaxReserveRow = {
  item: string;
  basis: string;
  amount: string;
  dueDate: string;
  status: string;
  tone: Tone;
  memo: string;
};

type ProjectPnLRow = {
  project: string;
  revenue: string;
  directCost: string;
  grossProfit: string;
  margin: string;
  tone: Tone;
  memo: string;
};

type ProjectStaffingMember = {
  name: string;
  role: string;
  allocation: number;
  monthlyCost: number;
  tone: Tone;
};

type ProjectPlanningRow = {
  project: string;
  client: string;
  category: string;
  manager: string;
  stage: string;
  startDate: string;
  endDate: string;
  expectedRevenue: number;
  monthlyLaborCost: number;
  expectedGrossProfit: number;
  margin: number;
  staffingNeed: string;
  tone: Tone;
  members: ProjectStaffingMember[];
};

type WorkforceAllocationDraftRow = {
  name: string;
  role: string;
  employment: string;
  primaryProject: string;
  secondaryProject: string;
  allocation: number;
  monthlyCost: number;
  availability: string;
  note: string;
  tone: Tone;
};

type StaffingDemandRow = {
  project: string;
  role: string;
  headcount: string;
  startDate: string;
  urgency: string;
  note: string;
  tone: Tone;
};

type ClosingTaskRow = {
  task: string;
  owner: string;
  due: string;
  status: string;
  tone: Tone;
  memo: string;
};

type CardSettlementRow = {
  merchant: string;
  approvedAt: string;
  settleAt: string;
  amount: string;
  variance: string;
  status: string;
  tone: Tone;
  memo: string;
};

type ScenarioRow = {
  scenario: string;
  revenueGrowth: string;
  collectionDelay: string;
  expenseGrowth: string;
  monthEndCash: string;
  runway: string;
  tone: Tone;
};

type SettingRow = {
  item: string;
  value: string;
  note: string;
};

const menuItems: MenuItem[] = [
  { label: "대시보드", view: "dashboard" },
  { label: "매출 관리", view: "revenue" },
  { label: "프로젝트 관리", view: "project" },
  { label: "인사 관리", view: "employee" },
  { label: "지출 관리", view: "expense" },
  { label: "인건비 관리", view: "workforce" },
  { label: "현금 흐름", view: "cashflow" },
  { label: "정산 관리", view: "settlement" },
  { label: "시뮬레이션", view: "scenario" },
  { label: "설정", view: "settings" },
];

const activeViewStorageKey = "etw.active-view";

function isView(value: string): value is View {
  return menuItems.some((item) => item.view === value);
}

const viewTitles: Record<View, string> = {
  dashboard: "대시보드",
  revenue: "매출 관리",
  project: "프로젝트 관리",
  employee: "인사 관리",
  expense: "지출 관리",
  workforce: "인건비 관리",
  cashflow: "현금 흐름",
  settlement: "정산 관리",
  scenario: "시뮬레이션",
  settings: "설정",
};

const toneStyles: Record<Tone, string> = {
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  sky: "border-sky-200 bg-sky-50 text-sky-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  rose: "border-rose-200 bg-rose-50 text-rose-700",
  violet: "border-violet-200 bg-violet-50 text-violet-700",
  slate: "border-slate-200 bg-slate-50 text-slate-700",
};

const toneBars: Record<Tone, string> = {
  emerald: "bg-emerald-500",
  sky: "bg-sky-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  violet: "bg-violet-500",
  slate: "bg-slate-500",
};

const amountToneStyles: Record<Tone, string> = {
  emerald: "border-emerald-100 bg-emerald-50 text-emerald-800",
  sky: "border-sky-100 bg-sky-50 text-sky-800",
  amber: "border-amber-100 bg-amber-50 text-amber-800",
  rose: "border-rose-100 bg-rose-50 text-rose-800",
  violet: "border-violet-100 bg-violet-50 text-violet-800",
  slate: "border-slate-200 bg-slate-50 text-slate-800",
};

const dashboardKpis: KpiCard[] = [
  {
    title: "실가용현금",
    value: "218,400,000원",
    note: "실제은행잔고에서 예약/충당을 차감한 최종 KPI",
    tone: "emerald",
  },
  {
    title: "실제은행잔고",
    value: "284,900,000원",
    note: "은행 계좌와 카드 실잔고 합산",
    tone: "sky",
  },
  {
    title: "월말예상잔고",
    value: "237,400,000원",
    note: "10일 / 말일 현금 흐름 예측 기준",
    tone: "violet",
  },
  {
    title: "VAT예약",
    value: "9,840,000원",
    note: "다음 납부일 2026.07.25",
    tone: "amber",
  },
  {
    title: "카드결제예정",
    value: "14,250,000원",
    note: "이번 주 정산 예정분",
    tone: "sky",
  },
  {
    title: "급여예정",
    value: "28,400,000원",
    note: "월말 급여 기준",
    tone: "rose",
  },
  {
    title: "퇴직충당",
    value: "3,120,000원",
    note: "월별 충당액 별도 표출",
    tone: "amber",
  },
  {
    title: "연간매출목표달성률",
    value: "66.4%",
    note: "2026년 목표 19.2억 기준",
    tone: "emerald",
  },
];

const dashboardCashBridge = [
  { label: "현금 유입", value: "+84,600,000원", tone: "emerald" as Tone },
  { label: "현금 유출", value: "-63,100,000원", tone: "rose" as Tone },
  { label: "예약/충당", value: "-66,500,000원", tone: "amber" as Tone },
  { label: "실가용현금", value: "218,400,000원", tone: "slate" as Tone },
];

const dashboardDrivers = [
  { label: "운영 현금", percent: 78 },
  { label: "부가세 예약", percent: 22 },
  { label: "급여 충당", percent: 38 },
  { label: "카드 정산", percent: 16 },
];

const dashboardReserveRows: ReserveRow[] = [
  { label: "부가세 예약", amount: "9,840,000원", due: "2026.07.25", status: "예약", tone: "amber" },
  { label: "카드 결제", amount: "14,250,000원", due: "이번 주", status: "예정", tone: "sky" },
  { label: "급여", amount: "28,400,000원", due: "2026.05.31", status: "예약", tone: "rose" },
  { label: "4대보험", amount: "6,210,000원", due: "2026.06.10", status: "충당", tone: "violet" },
  { label: "세금", amount: "11,300,000원", due: "2026.06.25", status: "예약", tone: "amber" },
  { label: "퇴직충당", amount: "3,120,000원", due: "월별 적립", status: "충당", tone: "sky" },
];

const dashboardForecastRows: ForecastRow[] = [
  { year: "2026", target: "1,920,000,000원", actual: "1,274,000,000원", rate: 66.4 },
  { year: "2027", target: "2,250,000,000원", actual: "예측", rate: 0 },
  { year: "2028", target: "2,600,000,000원", actual: "예측", rate: 0 },
];

const cashflowKpis: KpiCard[] = [
  {
    title: "실제은행잔고",
    value: "284,900,000원",
    note: "은행 실잔고와 카드 실잔고 합산",
    tone: "sky",
  },
  {
    title: "시스템예상잔고",
    value: "261,350,000원",
    note: "회계 / 예측 기준 잔고",
    tone: "violet",
  },
  {
    title: "예약/충당",
    value: "66,500,000원",
    note: "VAT, 카드, 급여, 4대보험, 세금, 퇴직충당",
    tone: "amber",
  },
  {
    title: "월말예상잔고",
    value: "237,400,000원",
    note: "운영 현금 브리지 반영",
    tone: "emerald",
  },
  {
    title: "실가용현금",
    value: "218,400,000원",
    note: "최종 KPI",
    tone: "rose",
  },
];

const cashflowForecastRows: CashflowForecastRow[] = [
  {
    period: "2026.05 10일",
    opening: "284,900,000원",
    inflow: "+48,200,000원",
    outflow: "-32,700,000원",
    reserve: "-17,400,000원",
    closing: "282,400,000원",
    runway: "6.3개월",
    note: "중간 점검용 현금 브리지",
  },
  {
    period: "2026.05 말일",
    opening: "282,400,000원",
    inflow: "+84,600,000원",
    outflow: "-63,100,000원",
    reserve: "-66,500,000원",
    closing: "237,400,000원",
    runway: "5.8개월",
    note: "부가세 / 급여 / 카드 예약 반영",
  },
  {
    period: "2026.06 10일",
    opening: "237,400,000원",
    inflow: "+52,000,000원",
    outflow: "-35,400,000원",
    reserve: "-12,600,000원",
    closing: "241,400,000원",
    runway: "5.9개월",
    note: "매출 회수와 인건비 지급 반영",
  },
  {
    period: "2026.06 말일",
    opening: "241,400,000원",
    inflow: "+91,000,000원",
    outflow: "-68,200,000원",
    reserve: "-30,000,000원",
    closing: "234,200,000원",
    runway: "5.7개월",
    note: "대출 실행 및 상환 포함",
  },
];

const bankReconciliationRows: ReconciliationRow[] = [
  {
    account: "국민은행 운영계좌",
    bankBalance: "142,300,000원",
    systemBalance: "136,800,000원",
    variance: "+5,500,000원",
    status: "정상",
    tone: "emerald",
    note: "카드 정산 예정분 반영",
  },
  {
    account: "신한은행 법인계좌",
    bankBalance: "92,600,000원",
    systemBalance: "96,900,000원",
    variance: "-4,300,000원",
    status: "확인",
    tone: "amber",
    note: "미수금 입금 대기",
  },
  {
    account: "카드 정산계좌",
    bankBalance: "50,000,000원",
    systemBalance: "27,650,000원",
    variance: "+22,350,000원",
    status: "주의",
    tone: "rose",
    note: "승인분 / 전표 반영 차이",
  },
];

const revenueTabs: readonly TabItem[] = [
  { label: "프로젝트", value: "프로젝트" },
  { label: "SM", value: "SM" },
  { label: "임대", value: "임대" },
  { label: "기타", value: "기타" },
  { label: "Forecast", value: "Forecast" },
];

const revenueProjectRows: RevenueProjectRow[] = [
  {
    project: "공공 DX 구축",
    type: "SI",
    schedule: "선금 70% / 잔금 30%",
    supply: "420,000,000원",
    nextDate: "2026.06.15",
    status: "입금예정",
    tone: "amber",
    memo: "완료 후 1개월 내 잔금 수금",
  },
  {
    project: "지자체 민원 시스템",
    type: "공공 SI",
    schedule: "1년차 / 2년차 / 최종",
    supply: "580,000,000원",
    nextDate: "2026.12.31",
    status: "계약완료",
    tone: "sky",
    memo: "연차 사업, 12월 말 기준 마일스톤",
  },
  {
    project: "ERP 고도화 컨설팅",
    type: "컨설팅",
    schedule: "착수 50% / 종료 50%",
    supply: "88,000,000원",
    nextDate: "2026.05.20",
    status: "입금완료",
    tone: "emerald",
    memo: "단일 건, 종료 정산 포함",
  },
];

const revenueSmRows: RevenueSmRow[] = [
  {
    customer: "A사 유지보수",
    cycle: "월 결제",
    amount: "12,000,000원",
    nextDate: "2026.06.30",
    status: "입금예정",
    tone: "amber",
    memo: "계약 후 3개월 뒤 첫 수금",
  },
  {
    customer: "B사 운영 대행",
    cycle: "분기 결제",
    amount: "18,000,000원",
    nextDate: "2026.07.02",
    status: "입금예정",
    tone: "sky",
    memo: "익월 말 또는 익익월 초 입금",
  },
  {
    customer: "C사 시스템 운영",
    cycle: "선금/잔금",
    amount: "24,000,000원",
    nextDate: "2026.05.28",
    status: "입금완료",
    tone: "emerald",
    memo: "월 단위 현금흐름 연동",
  },
];

const revenueRentalRows: RevenueRentalRow[] = [
  {
    asset: "강남 사무실",
    basis: "지정일 + 5일",
    amount: "6,500,000원",
    endDate: "2027.03.31",
    status: "입금완료",
    tone: "emerald",
    memo: "계약 만료일까지 지속",
  },
  {
    asset: "서초 창고",
    basis: "지정일 + 5일",
    amount: "3,200,000원",
    endDate: "2026.12.31",
    status: "입금예정",
    tone: "amber",
    memo: "월 기준 지정일 입금",
  },
];

const revenueOtherRows: RevenueOtherRow[] = [
  {
    item: "교육 수입",
    basis: "15일 기준",
    amount: "4,800,000원",
    expectedDate: "2026.06.15",
    status: "입금예정",
    tone: "sky",
    memo: "단일 건 수금",
  },
  {
    item: "라이선스 정산",
    basis: "말일 기준",
    amount: "8,400,000원",
    expectedDate: "2026.06.30",
    status: "지연",
    tone: "rose",
    memo: "계약 후 완료 시점 산정",
  },
];

const revenueForecastRows: ForecastRow[] = [
  { year: "2026", target: "1,920,000,000원", actual: "1,274,000,000원", rate: 66.4 },
  { year: "2027", target: "2,250,000,000원", actual: "예측", rate: 0 },
  { year: "2028", target: "2,600,000,000원", actual: "예측", rate: 0 },
];

const workforceTabs: readonly TabItem[] = [
  { label: "인원현황", value: "인원현황" },
  { label: "급여", value: "급여" },
  { label: "4대보험", value: "4대보험" },
  { label: "퇴직충당", value: "퇴직충당" },
];

const workforceRows: WorkforceRow[] = [
  {
    name: "김민수",
    role: "PM",
    project: "공공 DX 구축",
    employment: "정규직",
    monthlyPay: "6,200,000원",
    status: "재직",
    tone: "emerald",
  },
  {
    name: "박지현",
    role: "Backend",
    project: "ERP 고도화",
    employment: "정규직",
    monthlyPay: "5,800,000원",
    status: "재직",
    tone: "sky",
  },
  {
    name: "이도윤",
    role: "Designer",
    project: "운영 대행",
    employment: "계약직",
    monthlyPay: "4,400,000원",
    status: "채용예정",
    tone: "amber",
  },
];

const projectPlanningRows: ProjectPlanningRow[] = [
  {
    project: "KENCIS 고도화 3차",
    client: "한국환경공단",
    category: "SI",
    manager: "김민수 PM",
    stage: "수행",
    startDate: "2026.04",
    endDate: "2026.12",
    expectedRevenue: 620000000,
    monthlyLaborCost: 24800000,
    expectedGrossProfit: 198000000,
    margin: 31.9,
    staffingNeed: "백엔드 1명 추가 필요",
    tone: "emerald",
    members: [
      { name: "김민수", role: "PM", allocation: 70, monthlyCost: 6200000, tone: "emerald" },
      { name: "박지현", role: "Backend", allocation: 100, monthlyCost: 5800000, tone: "sky" },
      { name: "최유진", role: "Frontend", allocation: 85, monthlyCost: 5400000, tone: "violet" },
      { name: "정서현", role: "QA", allocation: 45, monthlyCost: 3400000, tone: "amber" },
    ],
  },
  {
    project: "MeCar 기능개선",
    client: "한국자동차환경협회",
    category: "SM",
    manager: "박지현 PL",
    stage: "준비",
    startDate: "2026.06",
    endDate: "2026.11",
    expectedRevenue: 180000000,
    monthlyLaborCost: 13100000,
    expectedGrossProfit: 72400000,
    margin: 40.2,
    staffingNeed: "디자이너 0.5명 검토",
    tone: "sky",
    members: [
      { name: "박지현", role: "Backend", allocation: 45, monthlyCost: 5800000, tone: "sky" },
      { name: "오세훈", role: "Frontend", allocation: 55, monthlyCost: 5100000, tone: "emerald" },
      { name: "이도윤", role: "Designer", allocation: 30, monthlyCost: 4400000, tone: "amber" },
    ],
  },
  {
    project: "서울시 위원회 유지관리",
    client: "서울시",
    category: "SM",
    manager: "최유진 PM",
    stage: "안정화",
    startDate: "2026.01",
    endDate: "2026.12",
    expectedRevenue: 132000000,
    monthlyLaborCost: 9600000,
    expectedGrossProfit: 48600000,
    margin: 36.8,
    staffingNeed: "현 수준 유지 가능",
    tone: "amber",
    members: [
      { name: "최유진", role: "Frontend", allocation: 35, monthlyCost: 5400000, tone: "violet" },
      { name: "정서현", role: "QA", allocation: 35, monthlyCost: 3400000, tone: "amber" },
      { name: "한지호", role: "Support", allocation: 40, monthlyCost: 3100000, tone: "slate" },
    ],
  },
];

const workforceAllocationDraftRows: WorkforceAllocationDraftRow[] = [
  {
    name: "김민수",
    role: "PM",
    employment: "정규직",
    primaryProject: "KENCIS 고도화 3차",
    secondaryProject: "사전 제안 검토",
    allocation: 85,
    monthlyCost: 6200000,
    availability: "여유 15%",
    note: "착수 회의와 산출물 승인 담당",
    tone: "emerald",
  },
  {
    name: "박지현",
    role: "Backend",
    employment: "정규직",
    primaryProject: "KENCIS 고도화 3차",
    secondaryProject: "MeCar 기능개선",
    allocation: 100,
    monthlyCost: 5800000,
    availability: "추가 배정 어려움",
    note: "6월 말까지 API 개편 집중",
    tone: "sky",
  },
  {
    name: "최유진",
    role: "Frontend",
    employment: "정규직",
    primaryProject: "MeCar 기능개선",
    secondaryProject: "서울시 위원회 유지관리",
    allocation: 90,
    monthlyCost: 5400000,
    availability: "여유 10%",
    note: "운영 건 병행으로 산출물 일정 주의",
    tone: "violet",
  },
  {
    name: "이도윤",
    role: "Designer",
    employment: "계약직",
    primaryProject: "MeCar 기능개선",
    secondaryProject: "-",
    allocation: 30,
    monthlyCost: 4400000,
    availability: "즉시 추가 가능",
    note: "와이어프레임 이후 투입 확대 가능",
    tone: "amber",
  },
  {
    name: "정서현",
    role: "QA",
    employment: "정규직",
    primaryProject: "서울시 위원회 유지관리",
    secondaryProject: "KENCIS 고도화 3차",
    allocation: 80,
    monthlyCost: 3400000,
    availability: "여유 20%",
    note: "통합테스트 주간에 100% 전환 예정",
    tone: "emerald",
  },
  {
    name: "한지호",
    role: "Support",
    employment: "계약직",
    primaryProject: "서울시 위원회 유지관리",
    secondaryProject: "-",
    allocation: 40,
    monthlyCost: 3100000,
    availability: "즉시 추가 가능",
    note: "SM 고객 대응 및 월 정기 점검 담당",
    tone: "slate",
  },
];

const staffingDemandRows: StaffingDemandRow[] = [
  {
    project: "KENCIS 고도화 3차",
    role: "Backend",
    headcount: "1명",
    startDate: "2026.06.15",
    urgency: "높음",
    note: "중도 검수 전 API 개발 집중 투입 필요",
    tone: "rose",
  },
  {
    project: "MeCar 기능개선",
    role: "Designer",
    headcount: "0.5명",
    startDate: "2026.06.20",
    urgency: "중간",
    note: "운영 화면 리디자인 검토 단계",
    tone: "amber",
  },
  {
    project: "서울시 위원회 유지관리",
    role: "QA",
    headcount: "0.3명",
    startDate: "2026.07.01",
    urgency: "낮음",
    note: "정기 점검 일정에 맞춰 탄력 배정 가능",
    tone: "sky",
  },
];

const payrollRows: PayrollRow[] = [
  {
    month: "2026.05",
    date: "2026.05.31",
    amount: "28,400,000원",
    reserve: "예약 완료",
    status: "예정",
    tone: "amber",
    memo: "급여와 상여 포함",
  },
  {
    month: "2026.06",
    date: "2026.06.30",
    amount: "29,100,000원",
    reserve: "예상 예약",
    status: "예정",
    tone: "sky",
    memo: "증액 반영 예정",
  },
];

const fourInsuranceRows: TaxReserveRow[] = [
  {
    item: "건강보험",
    basis: "월 급여 총액",
    amount: "2,120,000원",
    dueDate: "2026.06.10",
    status: "예정",
    tone: "amber",
    memo: "4대보험 예약",
  },
  {
    item: "국민연금",
    basis: "월 급여 총액",
    amount: "2,980,000원",
    dueDate: "2026.06.10",
    status: "예정",
    tone: "sky",
    memo: "기초 충당",
  },
];

const retirementRows: TaxReserveRow[] = [
  {
    item: "퇴직충당금",
    basis: "월 급여 총액",
    amount: "3,120,000원",
    dueDate: "월별 적립",
    status: "충당",
    tone: "violet",
    memo: "회계 충당과 현금 예약을 분리",
  },
  {
    item: "퇴직급여 추정",
    basis: "누적 근속",
    amount: "24,800,000원",
    dueDate: "연간 재산정",
    status: "충당",
    tone: "emerald",
    memo: "장기 충당 추적",
  },
];

const closingTasks: ClosingTaskRow[] = [
  {
    task: "매출 컷오프 확인",
    owner: "재무",
    due: "말일",
    status: "예정",
    tone: "amber",
    memo: "계약 / 청구 / 입금 분리",
  },
  {
    task: "비용 컷오프 확인",
    owner: "회계",
    due: "말일",
    status: "진행중",
    tone: "sky",
    memo: "예상 / 실제 / 보정 분리",
  },
  {
    task: "VAT / 세금 예약",
    owner: "세무",
    due: "다음 신고일",
    status: "예약",
    tone: "emerald",
    memo: "부가세와 원천세 분리",
  },
];

const cardSettlementRows: CardSettlementRow[] = [
  {
    merchant: "네이버클라우드",
    approvedAt: "2026.05.27",
    settleAt: "2026.05.30",
    amount: "5,400,000원",
    variance: "+120,000원",
    status: "예정",
    tone: "amber",
    memo: "승인분 반영 대기",
  },
  {
    merchant: "구글 워크스페이스",
    approvedAt: "2026.05.25",
    settleAt: "2026.05.28",
    amount: "1,200,000원",
    variance: "0원",
    status: "지급완료",
    tone: "emerald",
    memo: "정산 완료",
  },
];

const taxReserveRows: TaxReserveRow[] = [
  {
    item: "부가세",
    basis: "매출 / 매입 차액",
    amount: "9,840,000원",
    dueDate: "2026.07.25",
    status: "예약",
    tone: "amber",
    memo: "현금 기준으로 별도 표출",
  },
  {
    item: "원천세",
    basis: "급여 / 용역",
    amount: "2,340,000원",
    dueDate: "2026.06.10",
    status: "예약",
    tone: "sky",
    memo: "급여와 분리 관리",
  },
];

const projectPnLRows: ProjectPnLRow[] = [
  {
    project: "공공 DX 구축",
    revenue: "420,000,000원",
    directCost: "284,000,000원",
    grossProfit: "136,000,000원",
    margin: "32.4%",
    tone: "emerald",
    memo: "SI 프로젝트 손익",
  },
  {
    project: "ERP 고도화 컨설팅",
    revenue: "88,000,000원",
    directCost: "34,000,000원",
    grossProfit: "54,000,000원",
    margin: "61.3%",
    tone: "sky",
    memo: "단일 건 프로젝트",
  },
];

const scenarioRows: ScenarioRow[] = [
  {
    scenario: "기본",
    revenueGrowth: "+12%",
    collectionDelay: "+5일",
    expenseGrowth: "+4%",
    monthEndCash: "237,400,000원",
    runway: "5.8개월",
    tone: "emerald",
  },
  {
    scenario: "보수적",
    revenueGrowth: "+8%",
    collectionDelay: "+15일",
    expenseGrowth: "+7%",
    monthEndCash: "198,600,000원",
    runway: "4.9개월",
    tone: "amber",
  },
  {
    scenario: "공격적",
    revenueGrowth: "+18%",
    collectionDelay: "0일",
    expenseGrowth: "+3%",
    monthEndCash: "274,200,000원",
    runway: "6.4개월",
    tone: "sky",
  },
];

const scenarioForecastRows: ForecastRow[] = [
  { year: "2026", target: "1,920,000,000원", actual: "1,274,000,000원", rate: 66.4 },
  { year: "2027", target: "2,250,000,000원", actual: "예측", rate: 0 },
  { year: "2028", target: "2,600,000,000원", actual: "예측", rate: 0 },
];

const settingRows: SettingRow[] = [
  { item: "월 마감 기준일", value: "말일", note: "10일 / 말일 병행 가능" },
  { item: "VAT 납부일", value: "익월 25일", note: "예약/충당 자동 반영" },
  { item: "급여일", value: "매월 31일", note: "휴일이면 전 영업일" },
  { item: "계약 후 첫 수금", value: "3개월", note: "SM 기본 규칙" },
];

const accountMappingRows: SettingRow[] = [
  { item: "국민은행 운영계좌", value: "실제은행잔고", note: "현금흐름 기준 계좌" },
  { item: "법인카드 정산계좌", value: "카드결제예정", note: "카드 승인분 대사" },
  { item: "부가세 충당계정", value: "VAT예약", note: "현금 기준 예약" },
  { item: "퇴직충당계정", value: "퇴직충당", note: "회계/현금 분리" },
];

const policyRows: SettingRow[] = [
  { item: "SI 수금 구조", value: "선금 50~80%", note: "중도금이 없는 경우 70% 기본" },
  { item: "공공 연차사업", value: "1년차 / 2년차 / 최종", note: "12월 말 기준 마일스톤" },
  { item: "SM 수금", value: "월 / 분기 / 선금-잔금", note: "첫 수금은 계약 후 3개월 기준" },
  { item: "임대 수입", value: "지정일 + 5일", note: "계약 만료일까지 지속" },
];

function toneClass(tone: Tone) {
  return toneStyles[tone];
}

function barClass(tone: Tone) {
  return toneBars[tone];
}

function Surface({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={[
        "rounded-lg border border-slate-200 bg-white shadow-sm",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

function PageIntro({
  eyebrow,
  title,
  description,
  asideLabel,
  asideValue,
}: {
  eyebrow: string;
  title: string;
  description: string;
  asideLabel: string;
  asideValue: string;
}) {
  return (
    <Surface className="p-5 sm:p-6">
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
            {eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            {description}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <p className="font-medium text-slate-900">{asideLabel}</p>
          <p className="mt-1 leading-6">{asideValue}</p>
        </div>
      </div>
    </Surface>
  );
}

function MetricCard({ title, value, note, tone }: KpiCard) {
  return (
    <Surface className="p-4">
      <div className={`h-1 w-14 rounded-full ${barClass(tone)}`} />
      <div className="mt-3 flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <span className={`inline-flex rounded-md border px-2 py-1 text-[11px] font-medium ${toneClass(tone)}`}>
          실시간
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-2 text-sm leading-6 text-slate-500">{note}</p>
    </Surface>
  );
}

function RevenueSummaryCard({
  title,
  subtitle,
  tone,
  marker,
  lines,
}: {
  title: string;
  subtitle: string;
  tone: Tone;
  marker: string;
  lines: RevenueSummaryLine[];
}) {
  const amountClass = "text-lg font-semibold tracking-tight";

  return (
    <Surface className="h-full overflow-hidden">
      <div className={`h-1 ${barClass(tone)}`} />
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-bold ${toneClass(tone)}`}
            aria-hidden="true"
          >
            {marker}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>
          </div>
          <span className={`inline-flex shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium ${toneClass(tone)}`}>
            요약
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {lines.map((line) => (
            <div
              key={line.label}
              className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-700">{line.label}</p>
                {line.note ? (
                  <p className="mt-1 text-xs leading-5 text-slate-500">{line.note}</p>
                ) : null}
              </div>
              <div className={`shrink-0 rounded-lg border px-3 py-2 text-right shadow-sm ${amountToneStyles[line.tone]}`}>
                <div className="flex items-baseline justify-end gap-1">
                  {typeof line.count === "number" ? (
                    <span className="text-xs font-medium tabular-nums opacity-70">
                      {line.count.toLocaleString()}건
                    </span>
                  ) : null}
                  <p className={`tabular-nums ${amountClass}`}>{formatWon(line.value)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Surface>
  );
}

function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={[
        "inline-flex rounded-md border px-2 py-1 text-[11px] font-medium",
        toneClass(tone),
      ].join(" ")}
    >
      {children}
    </span>
  );
}

function AllocationBar({ value, tone }: { value: number; tone: Tone }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={["h-full rounded-full", barClass(tone)].join(" ")}
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
      <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-600">
        {value}%
      </span>
    </div>
  );
}

function ProjectPlanningDraftBoard() {
  const assignedPeople = new Set(
    projectPlanningRows.flatMap((row) => row.members.map((member) => member.name)),
  ).size;
  const avgMargin =
    projectPlanningRows.reduce((sum, row) => sum + row.margin, 0) /
    projectPlanningRows.length;
  const totalGrossProfit = projectPlanningRows.reduce(
    (sum, row) => sum + row.expectedGrossProfit,
    0,
  );

  return (
    <section className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="진행 초안 프로젝트" value={`${projectPlanningRows.length}개`} note="배정/수익성 시뮬레이션 기준" tone="sky" />
        <MetricCard title="배정 인원" value={`${assignedPeople}명`} note="중복 제외 기준" tone="emerald" />
        <MetricCard title="평균 예상 마진" value={`${avgMargin.toFixed(1)}%`} note="인건비 반영 초안" tone="amber" />
        <MetricCard title="예상 총이익" value={formatWon(totalGrossProfit)} note="프로젝트별 누적 합산" tone="violet" />
      </section>

      <Surface className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">배정/수익성 초안</h3>
            <p className="mt-1 text-sm text-slate-500">
              프로젝트별 배정 인력, 월 인건비, 예상 마진을 한 화면에서 검토합니다.
            </p>
          </div>
          <Badge tone="slate">프로젝트-인력 연동 초안</Badge>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
          <div className="space-y-3">
            {projectPlanningRows.map((row) => (
              <div key={row.project} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-slate-900">{row.project}</p>
                      <Badge tone={row.tone}>{row.stage}</Badge>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {row.category}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {row.client} · {row.manager} · {row.startDate} ~ {row.endDate}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-slate-500">{row.staffingNeed}</p>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                    <p className="text-xs text-slate-500">배정 인원</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {row.members.length}명
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                    <p className="text-xs text-slate-500">월 인건비</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatWon(row.monthlyLaborCost)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                    <p className="text-xs text-slate-500">예상 매출</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatWon(row.expectedRevenue)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                    <p className="text-xs text-slate-500">예상 총이익</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatWon(row.expectedGrossProfit)} · {row.margin.toFixed(1)}%
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {row.members.map((member) => (
                    <div key={`${row.project}-${member.name}`} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{member.name}</p>
                          <p className="mt-1 text-xs text-slate-500">{member.role}</p>
                        </div>
                        <Badge tone={member.tone}>{member.allocation}% 배정</Badge>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">
                        월 원가 {formatWon(member.monthlyCost)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-semibold text-slate-900">연동 흐름 초안</h4>
              <div className="mt-3 space-y-2">
                {[
                  "인사 관리에서 인원별 기본정보와 가용 상태를 관리합니다.",
                  "프로젝트 관리에서 PM이 프로젝트별 투입 인원을 배정합니다.",
                  "매출관리의 SI/SM 계약 금액과 연결해 예상 수익성을 계산합니다.",
                  "월말에는 실제 투입률과 인건비를 반영해 프로젝트 손익을 보정합니다.",
                ].map((item) => (
                  <div key={item} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-600">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-semibold text-slate-900">현재 배정 요청</h4>
              <div className="mt-3 space-y-2">
                {staffingDemandRows.map((row) => (
                  <div key={`${row.project}-${row.role}`} className="rounded-lg border border-slate-200 bg-white px-3 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{row.project}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {row.role} · {row.headcount} · {row.startDate}
                        </p>
                      </div>
                      <Badge tone={row.tone}>{row.urgency}</Badge>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-slate-500">{row.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Surface>
    </section>
  );
}

function WorkforcePlanningDraftBoard() {
  const averageAllocation =
    workforceAllocationDraftRows.reduce((sum, row) => sum + row.allocation, 0) /
    workforceAllocationDraftRows.length;
  const availableCount = workforceAllocationDraftRows.filter(
    (row) => row.allocation < 60,
  ).length;
  const allocatedLaborCost = workforceAllocationDraftRows.reduce(
    (sum, row) => sum + row.monthlyCost * (row.allocation / 100),
    0,
  );

  return (
    <section className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="핵심 배정 인력" value={`${workforceAllocationDraftRows.length}명`} note="프로젝트 연동 초안 기준" tone="sky" />
        <MetricCard title="평균 투입률" value={`${averageAllocation.toFixed(0)}%`} note="주배정 + 보조배정 포함" tone="emerald" />
        <MetricCard title="즉시 추가 가능" value={`${availableCount}명`} note="현재 60% 미만 배정 인원" tone="amber" />
        <MetricCard title="배부 월 인건비" value={formatWon(allocatedLaborCost)} note="배정률 반영 금액" tone="rose" />
      </section>

      <Surface className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">인력 배정 초안</h3>
            <p className="mt-1 text-sm text-slate-500">
              인원별 투입률과 프로젝트 배정을 관리하고, 프로젝트 수익성 계산의 원가 기초로 사용합니다.
            </p>
          </div>
          <Badge tone="slate">인력관리-프로젝트관리 연결</Badge>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                  <th className="border-b border-slate-200 px-4 py-3">이름</th>
                  <th className="border-b border-slate-200 px-4 py-3">역할</th>
                  <th className="border-b border-slate-200 px-4 py-3">주배정</th>
                  <th className="border-b border-slate-200 px-4 py-3">보조배정</th>
                  <th className="border-b border-slate-200 px-4 py-3">투입률</th>
                  <th className="border-b border-slate-200 px-4 py-3">월 원가</th>
                  <th className="border-b border-slate-200 px-4 py-3">가용 상태</th>
                </tr>
              </thead>
              <tbody>
                {workforceAllocationDraftRows.map((row) => (
                  <tr key={row.name} className="align-top">
                    <td className="border-b border-slate-100 px-4 py-4">
                      <p className="font-medium text-slate-900">{row.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{row.employment}</p>
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                      {row.role}
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                      {row.primaryProject}
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                      {row.secondaryProject}
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <div className="min-w-[132px]">
                        <AllocationBar value={row.allocation} tone={row.tone} />
                      </div>
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                      {formatWon(row.monthlyCost)}
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <Badge tone={row.tone}>{row.availability}</Badge>
                      <p className="mt-2 text-xs leading-5 text-slate-500">{row.note}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-semibold text-slate-900">배정 요청 큐</h4>
              <div className="mt-3 space-y-2">
                {staffingDemandRows.map((row) => (
                  <div key={`queue-${row.project}-${row.role}`} className="rounded-lg border border-slate-200 bg-white px-3 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-slate-900">{row.project}</p>
                      <Badge tone={row.tone}>{row.urgency}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {row.role} · {row.headcount} · {row.startDate}
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">{row.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-semibold text-slate-900">운영 원칙 초안</h4>
              <div className="mt-3 space-y-2">
                {[
                  "한 명의 기본 배정률은 70~85%를 기준으로 두고, 나머지는 운영/제안 대응 여유로 확보합니다.",
                  "프로젝트 손익은 월 원가 x 배정률로 계산하고, 월말에 실제 투입률로 정산합니다.",
                  "SM 운영 인력은 주배정 1개, 보조배정 1개까지를 기본으로 관리합니다.",
                ].map((item) => (
                  <div key={item} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-600">
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Surface>
    </section>
  );
}

function TabStrip({
  tabs,
  active,
  onChange,
}: {
  tabs: readonly TabItem[];
  active: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const isActive = tab.value === active;

        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            className={[
              "rounded-lg border px-3 py-2 text-sm font-medium transition",
              isActive
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
            ].join(" ")}
            aria-pressed={isActive}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function DashboardView() {
  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="CFO 대시보드"
        title="실가용현금을 최종 KPI로 보고, 회계 기준과 현금 기준을 분리합니다."
        description="매출과 지출은 예측과 실적을 따로 보고, 부가세·급여·카드·퇴직충당은 예약 항목으로 묶어서 실가용현금에 즉시 반영합니다."
        asideLabel="현금 기준"
        asideValue="은행 실잔고 284,900,000원 - 예약/충당 66,500,000원 = 실가용현금 218,400,000원"
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {dashboardKpis.map((item) => (
          <MetricCard key={item.title} {...item} />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <Surface className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">현금 / 은행 대사</h3>
              <p className="mt-1 text-sm text-slate-500">
                실제은행잔고와 시스템 예상잔고를 비교합니다.
              </p>
            </div>
            <Badge tone="slate">대사</Badge>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {dashboardCashBridge.map((row) => (
              <div key={row.label} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">{row.label}</p>
                <p className={`mt-3 text-lg font-semibold ${barClass(row.tone)}`}>
                  {row.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-700">운영 현금 브리지</p>
              <p className="text-xs text-slate-500">실적 / 충당 / 예측</p>
            </div>
            <div className="mt-4 space-y-3">
              {dashboardDrivers.map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>{item.label}</span>
                    <span>{item.percent}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Surface>

        <Surface className="p-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">예약 / 충당 큐</h3>
            <p className="mt-1 text-sm text-slate-500">
              부가세, 카드, 급여, 4대보험, 세금, 퇴직충당을 별도 표출합니다.
            </p>
          </div>

          <div className="mt-5 space-y-3">
            {dashboardReserveRows.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[1fr_auto] gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{row.label}</p>
                  <p className="mt-1 text-xs text-slate-500">예정일: {row.due}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">{row.amount}</p>
                  <Badge tone={row.tone}>{row.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Surface>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <Surface className="p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">3개년 매출 목표</h3>
              <p className="mt-1 text-sm text-slate-500">
                향후 3개년 목표와 올해 달성률을 함께 봅니다.
              </p>
            </div>
            <span className="text-xs font-medium text-emerald-700">2026 목표 진행 중</span>
          </div>

          <div className="mt-5 space-y-4">
            {dashboardForecastRows.map((row) => (
              <div key={row.year} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="grid gap-3 sm:grid-cols-[72px_1fr_auto] sm:items-center">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{row.year}</p>
                    <p className="mt-1 text-xs text-slate-500">목표</p>
                  </div>
                  <div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-sky-500"
                        style={{ width: `${row.rate}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>{row.actual}</span>
                      <span>{row.target}</span>
                    </div>
                  </div>
                  <div className="text-right text-sm font-semibold text-slate-900">
                    {row.rate === 0 ? "예측" : `${row.rate}%`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Surface>

        <Surface className="p-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">실가용현금 계산 메모</h3>
            <p className="mt-1 text-sm text-slate-500">
              회계 기준과 현금 기준을 분리해 운영 메모로 남깁니다.
            </p>
          </div>

          <div className="mt-5 space-y-3 text-sm text-slate-700">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="font-medium text-slate-900">현금 기준</p>
              <p className="mt-2 leading-6 text-slate-600">
                시스템 예상잔고에서 부가세, 카드결제, 급여, 4대보험, 세금, 퇴직충당을 차감해 실가용현금을 계산합니다.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="font-medium text-slate-900">회계 기준</p>
              <p className="mt-2 leading-6 text-slate-600">
                매출 예측과 지출 예측은 손익 관점으로 따로 보고, 현금흐름은 실제 입출금으로 분리합니다.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="font-medium text-slate-900">은행 vs 시스템</p>
              <p className="mt-2 leading-6 text-slate-600">
                은행 실잔고와 시스템 예상잔고의 차이를 매일 비교해 대사 상태를 확인합니다.
              </p>
            </div>
          </div>
        </Surface>
      </section>
    </section>
  );
}

function ProjectManagementView() {
  const [projectYear, setProjectYear] = useState(new Date().getFullYear());

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="프로젝트 관리"
        title="프로젝트별 배정 인력과 수익성을 함께 관리하는 초안을 구성합니다."
        description="프로젝트 관리는 인사 관리와 연결되어 누가 어느 프로젝트에 얼마나 투입되는지, 그 결과 월 인건비와 예상 수익성이 어떤지 함께 보는 흐름으로 설계합니다. 이 화면은 배정과 수익성 검토를 위한 초안입니다."
        asideLabel="프로젝트 기준"
        asideValue="프로젝트 기본정보 + 인사 후보 + 배정 인원 + 예상 수익성을 같은 화면에서 검토합니다."
      />

      <ProjectPlanningDraftBoard />

      <Surface className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">프로젝트 기본정보 관리</h3>
            <p className="mt-1 text-sm text-slate-500">
              배정과 수익성 계산의 기준이 되는 프로젝트 기본정보를 등록, 수정, 삭제합니다.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            조회년도
            <input
              type="number"
              value={projectYear}
              onChange={(event) => setProjectYear(Number(event.target.value))}
              className="h-9 w-28 rounded-lg border border-slate-200 px-3 text-sm text-slate-900"
            />
          </label>
        </div>

        <div className="mt-5">
          <ProjectApiPanel year={projectYear} />
        </div>
      </Surface>
    </section>
  );
}

function EmployeeManagementView() {
  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="인사 관리"
        title="사번, 재직 상태, 학력, 자격, 계좌 정보를 한곳에서 관리합니다."
        description="인사 관리에서 등록한 인원을 프로젝트 관리의 담당자 후보로 연결합니다. 엑셀 업로드와 다운로드로 기존 인사 명세도 빠르게 반영할 수 있습니다."
        asideLabel="프로젝트 연동"
        asideValue="재직 인원은 프로젝트 담당자 후보로 자동 연결되고, 숨김 처리된 인원은 목록에서 제외합니다."
      />

      <EmployeeApiPanel />
    </section>
  );
}

function RevenueManagementView() {
  const [tab, setTab] = useState<(typeof revenueTabs)[number]["value"]>("프로젝트");
  const [selectedRevenueKinds, setSelectedRevenueKinds] = useState([
    "SI",
    "SM",
    "컨설팅",
    "임대",
    "기타",
  ]);
  const [revenueYear, setRevenueYear] = useState(new Date().getFullYear());
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editingRevenue, setEditingRevenue] = useState<Revenue | null>(null);
  const [registerNotice, setRegisterNotice] = useState<string | null>(null);
  const [revenueRefreshKey, setRevenueRefreshKey] = useState(0);
  const [revenueSummary, setRevenueSummary] =
    useState<RevenueYearSummary>(emptyRevenueSummary);

  function toggleRevenueKind(kind: string) {
    setSelectedRevenueKinds((prev) =>
      prev.includes(kind)
        ? prev.filter((item) => item !== kind)
        : [...prev, kind],
    );
  }

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="매출 관리"
        title="SI, SM, 컨설팅, 임대사업, 기타 수입을 수금 구조와 예상일 기준으로 관리합니다."
        description="SI는 선금 / 중도금 / 잔금, SM은 월 / 분기 / 선금-잔금, 임대사업은 계약일 선납 월 단위, 기타는 단일 건 수금 규칙으로 관리합니다. SI/SM 용역 프로젝트 정보는 프로젝트 관리 메뉴에서 별도로 관리합니다."
        asideLabel="매출 등록 기준"
        asideValue="예상 완료일이 불명확한 경우 15일 기준 또는 말일 기준을 사용하고, 실제 입금일은 별도로 기록합니다."
      />

      <RevenueYearGrid
        year={revenueYear}
        refreshKey={revenueRefreshKey}
        onSummaryChange={setRevenueSummary}
        onYearChange={setRevenueYear}
        onRegister={() => {
          setRegisterNotice(null);
          setEditingRevenue(null);
          setRegisterOpen(true);
        }}
        onEditRevenue={(revenue) => {
          setRegisterNotice(null);
          setEditingRevenue(revenue);
          setRegisterOpen(true);
        }}
        onChanged={() => setRevenueRefreshKey((prev) => prev + 1)}
      />

      {registerNotice ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {registerNotice}
        </div>
      ) : null}

      <RevenueRegisterModal
        open={registerOpen}
        onClose={() => {
          setRegisterOpen(false);
          setEditingRevenue(null);
        }}
        defaultCategory="SI 용역"
        editRevenue={editingRevenue}
        onSuccess={() => {
          setRegisterNotice(
            editingRevenue ? "매출이 수정되었습니다." : "매출이 등록되었습니다.",
          );
          setRevenueRefreshKey((prev) => prev + 1);
          setEditingRevenue(null);
        }}
      />

      <section className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
        <RevenueSummaryCard
          title="계약 매출"
          subtitle={`${revenueYear}년 확정 기준 · 입금 매출은 현재 연도면 오늘 기준, 과거 연도면 연말 기준`}
          tone="sky"
          marker="계"
          lines={[
            {
              label: "확정 매출",
              value: revenueSummary.confirmedRevenue,
              count: revenueSummary.confirmedRevenueCount,
              tone: "sky",
              note: "당해년도에 계약된 매출 합계",
            },
            {
              label: "수금 매출",
              value: revenueSummary.receivedRevenue,
              count: revenueSummary.receivedRevenueCount,
              tone: "emerald",
              note: "확정일이 당월 기준까지의 합계",
            },
            {
              label: "미수 잔액",
              value: revenueSummary.outstandingRevenue,
              count: revenueSummary.outstandingRevenueCount,
              tone: "rose",
              note: "확정 매출 - 입금 매출",
            },
          ]}
        />
        <RevenueSummaryCard
          title="예상 매출"
          subtitle={`${revenueYear}년 등록 기준`}
          tone="amber"
          marker="예"
          lines={[
            {
              label: "예상 매출",
              value: revenueSummary.forecastRevenue,
              count: revenueSummary.forecastRevenueCount,
              tone: "amber",
              note: "당해년도에 등록된 모든 매출 합계",
            },
            {
              label: "확정 매출",
              value: revenueSummary.confirmedRevenue,
              count: revenueSummary.confirmedRevenueCount,
              tone: "sky",
              note: "당해년도에 계약된 매출 합계",
            },
            {
              label: "목표 매출",
              value: revenueSummary.targetRevenue,
              count: revenueSummary.targetRevenueCount,
              tone: "violet",
              note: "예상 매출 - 확정 매출",
            },
          ]}
        />
      </section>

      <div className="space-y-5">
        {selectedRevenueKinds.includes("매출 목표") ? (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {revenueForecastRows.map((row) => (
              <div key={row.year} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-semibold text-slate-900">{row.year}</p>
                <p className="mt-1 text-xs text-slate-500">목표 {row.target}</p>
                <p className="mt-2 text-sm text-slate-700">{row.actual} / {row.rate === 0 ? "예측" : `${row.rate}%`}</p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-5">
          <RevenueApiPanel
            refreshKey={revenueRefreshKey}
            year={revenueYear}
            onYearChange={setRevenueYear}
            selectedKinds={selectedRevenueKinds}
            onToggleKind={toggleRevenueKind}
            onRegister={() => {
              setRegisterNotice(null);
              setEditingRevenue(null);
              setRegisterOpen(true);
            }}
            onEditRevenue={(revenue) => {
              setRegisterNotice(null);
              setEditingRevenue(revenue);
              setRegisterOpen(true);
            }}
          />
        </div>

        <div className="hidden">
          <TabStrip tabs={revenueTabs} active={tab} onChange={setTab} />
        </div>

        <div className="hidden">
          {tab === "프로젝트" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                SI 프로젝트는 선금 / 중도금 / 잔금 구조로 관리하고, 공공 연차사업은 1년차 / 2년차 / 최종 완료로 분리합니다.
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                      <th className="border-b border-slate-200 px-4 py-3">프로젝트</th>
                      <th className="border-b border-slate-200 px-4 py-3">구분</th>
                      <th className="border-b border-slate-200 px-4 py-3">수금 구조</th>
                      <th className="border-b border-slate-200 px-4 py-3">공급가액</th>
                      <th className="border-b border-slate-200 px-4 py-3">다음 수금</th>
                      <th className="border-b border-slate-200 px-4 py-3">상태</th>
                      <th className="border-b border-slate-200 px-4 py-3">메모</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revenueProjectRows.map((row) => (
                      <tr key={row.project} className="align-top">
                        <td className="border-b border-slate-100 px-4 py-4">
                          <p className="font-medium text-slate-900">{row.project}</p>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.type}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.schedule}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                          {row.supply}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.nextDate}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4">
                          <Badge tone={row.tone}>{row.status}</Badge>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                          {row.memo}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === "SM" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                SM 매출은 월 / 분기 / 선금-잔금으로 관리하고, 첫 수금일은 계약 후 3개월 이후로 예상합니다.
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                      <th className="border-b border-slate-200 px-4 py-3">고객</th>
                      <th className="border-b border-slate-200 px-4 py-3">결제주기</th>
                      <th className="border-b border-slate-200 px-4 py-3">월 수금</th>
                      <th className="border-b border-slate-200 px-4 py-3">다음 입금</th>
                      <th className="border-b border-slate-200 px-4 py-3">상태</th>
                      <th className="border-b border-slate-200 px-4 py-3">메모</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revenueSmRows.map((row) => (
                      <tr key={row.customer} className="align-top">
                        <td className="border-b border-slate-100 px-4 py-4">
                          <p className="font-medium text-slate-900">{row.customer}</p>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.cycle}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                          {row.amount}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.nextDate}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4">
                          <Badge tone={row.tone}>{row.status}</Badge>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                          {row.memo}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === "임대" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                임대 수입은 지정일 기준 5일 이내 입금되며 계약 만료일까지 지속됩니다.
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                      <th className="border-b border-slate-200 px-4 py-3">자산</th>
                      <th className="border-b border-slate-200 px-4 py-3">기준</th>
                      <th className="border-b border-slate-200 px-4 py-3">월 임대료</th>
                      <th className="border-b border-slate-200 px-4 py-3">계약만료</th>
                      <th className="border-b border-slate-200 px-4 py-3">상태</th>
                      <th className="border-b border-slate-200 px-4 py-3">메모</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revenueRentalRows.map((row) => (
                      <tr key={row.asset} className="align-top">
                        <td className="border-b border-slate-100 px-4 py-4">
                          <p className="font-medium text-slate-900">{row.asset}</p>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.basis}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                          {row.amount}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.endDate}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4">
                          <Badge tone={row.tone}>{row.status}</Badge>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                          {row.memo}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === "기타" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                기타 매출은 단일 건으로 수금하고, 계약 완료 시점이 모호하면 15일 기준 또는 말일 기준을 사용합니다.
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                      <th className="border-b border-slate-200 px-4 py-3">항목</th>
                      <th className="border-b border-slate-200 px-4 py-3">기준</th>
                      <th className="border-b border-slate-200 px-4 py-3">금액</th>
                      <th className="border-b border-slate-200 px-4 py-3">예상일</th>
                      <th className="border-b border-slate-200 px-4 py-3">상태</th>
                      <th className="border-b border-slate-200 px-4 py-3">메모</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revenueOtherRows.map((row) => (
                      <tr key={row.item} className="align-top">
                        <td className="border-b border-slate-100 px-4 py-4">
                          <p className="font-medium text-slate-900">{row.item}</p>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.basis}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                          {row.amount}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                          {row.expectedDate}
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4">
                          <Badge tone={row.tone}>{row.status}</Badge>
                        </td>
                        <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                          {row.memo}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                향후 3개년 목표와 올해 달성률을 함께 봅니다.
              </div>
              <div className="space-y-4">
                {revenueForecastRows.map((row) => (
                  <div key={row.year} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="grid gap-3 sm:grid-cols-[72px_1fr_auto] sm:items-center">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{row.year}</p>
                        <p className="mt-1 text-xs text-slate-500">목표</p>
                      </div>
                      <div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${row.rate}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                          <span>{row.actual}</span>
                          <span>{row.target}</span>
                        </div>
                      </div>
                      <div className="text-right text-sm font-semibold text-slate-900">
                        {row.rate === 0 ? "예측" : `${row.rate}%`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function ExpenseManagementView() {
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummary>({
    expectedExpense: 0,
    actualExpense: 0,
    adjustmentAmount: 0,
    reserveAmount: 0,
  });

  const expenseSummaryCards: Array<KpiCard & { marker: string }> = [
    {
      title: "예상지출",
      value: formatWon(expenseSummary.expectedExpense),
      note: "지급 예정 건 합계",
      tone: "amber",
      marker: "예",
    },
    {
      title: "실제지출",
      value: formatWon(expenseSummary.actualExpense),
      note: "지급 완료 건 합계",
      tone: "sky",
      marker: "실",
    },
    {
      title: "보정금액",
      value: formatWon(expenseSummary.adjustmentAmount),
      note: "수정 / 차감 보정",
      tone: "rose",
      marker: "보",
    },
    {
      title: "예약/충당",
      value: formatWon(expenseSummary.reserveAmount),
      note: "고정비 미지급 합계",
      tone: "emerald",
      marker: "충",
    },
  ];

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="지출 관리"
        title="예상금액, 실제금액, 보정금액을 분리해 지출을 관리합니다."
        description="관리비와 운영비는 부가세 포함, 용역비는 부가세 제외, 인건비는 부가세 없음으로 표시합니다. 상태는 예정 / 지급완료 / 지연으로 구분하며, 등록·수정·삭제를 바로 처리합니다."
        asideLabel="지출 관리 기준"
        asideValue="지출은 현금 기준과 회계 기준을 함께 보되, 보정금액을 별도로 두어 실제 현금 유출과 손익을 분리합니다."
      />

      <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {expenseSummaryCards.map((item) => (
          <ExpenseSummaryCard key={item.title} {...item} />
        ))}
      </section>

      <ExpenseApiPanel onSummaryChange={setExpenseSummary} />
    </section>
  );
}

function ExpenseSummaryCard({
  title,
  value,
  note,
  tone,
  marker,
}: KpiCard & { marker: string }) {
  return (
    <Surface className="h-full overflow-hidden">
      <div className={`h-1 ${barClass(tone)}`} />
      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-sm font-bold ${toneClass(tone)}`}
            aria-hidden="true"
          >
            {marker}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">{note}</p>
          </div>
          <span className={`inline-flex shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium ${toneClass(tone)}`}>
            실데이터
          </span>
        </div>
        <div className="mt-4">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
        </div>
      </div>
    </Surface>
  );
}

function WorkforceManagementView() {
  const [tab, setTab] = useState<(typeof workforceTabs)[number]["value"]>("인원현황");

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="인력관리"
        title="인력 풀과 프로젝트 배정을 함께 관리하는 초안을 구성합니다."
        description="인력관리는 단순 급여 관리가 아니라 프로젝트 배정의 기준 정보가 되어야 합니다. 인원별 월 원가, 배정률, 가용 상태를 프로젝트 관리와 연결해 프로젝트 수익성 계산의 기준으로 사용합니다."
        asideLabel="인력관리 기준"
        asideValue="인원별 월 원가와 배정률을 먼저 관리하고, 프로젝트별 투입 인원과 예상 수익성 계산에 연결합니다."
      />

      <WorkforcePlanningDraftBoard />

      <Surface className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">인건비/충당 참고 관리</h3>
            <p className="mt-1 text-sm text-slate-500">
              급여, 4대보험, 퇴직충당은 인력 배정의 원가 기준으로 함께 참고합니다.
            </p>
          </div>
          <Badge tone="slate">원가 기준 데이터</Badge>
        </div>

        <div className="mt-4">
          <TabStrip tabs={workforceTabs} active={tab} onChange={setTab} />
        </div>

        <div className="mt-5">
          {tab === "인원현황" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">이름</th>
                    <th className="border-b border-slate-200 px-4 py-3">역할</th>
                    <th className="border-b border-slate-200 px-4 py-3">프로젝트</th>
                    <th className="border-b border-slate-200 px-4 py-3">고용형태</th>
                    <th className="border-b border-slate-200 px-4 py-3">월 급여</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                  </tr>
                </thead>
                <tbody>
                  {workforceRows.map((row) => (
                    <tr key={row.name} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.name}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.role}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.project}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.employment}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.monthlyPay}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === "급여" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">월</th>
                    <th className="border-b border-slate-200 px-4 py-3">지급일</th>
                    <th className="border-b border-slate-200 px-4 py-3">금액</th>
                    <th className="border-b border-slate-200 px-4 py-3">예약 상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {payrollRows.map((row) => (
                    <tr key={row.month} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.month}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.date}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.amount}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.reserve}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.memo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === "4대보험" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">항목</th>
                    <th className="border-b border-slate-200 px-4 py-3">기준</th>
                    <th className="border-b border-slate-200 px-4 py-3">예상액</th>
                    <th className="border-b border-slate-200 px-4 py-3">납부일</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {fourInsuranceRows.map((row) => (
                    <tr key={row.item} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.item}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.basis}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.amount}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.dueDate}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.memo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {retirementRows.map((row) => (
                <div key={row.item} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-slate-900">{row.item}</p>
                      <p className="mt-1 text-sm text-slate-500">{row.basis}</p>
                    </div>
                    <Badge tone={row.tone}>{row.status}</Badge>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-slate-500">예상액</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{row.amount}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">시점</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{row.dueDate}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-slate-500">{row.memo}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </Surface>
    </section>
  );
}

function CashflowView() {
  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="현금 흐름"
        title="10일과 말일 단위로 현금 흐름을 끊어 실가용현금을 예측합니다."
        description="회계 손익과 현금 입출금을 분리하고, 부가세·카드·급여·4대보험·세금·퇴직충당은 예약 / 충당 항목으로 별도 관리합니다."
        asideLabel="예측 범위"
        asideValue="10일 / 말일 / 월간 기준으로 실제은행잔고와 예상잔고를 함께 추적합니다."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {cashflowKpis.map((item) => (
          <MetricCard key={item.title} {...item} />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Surface className="p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">현금흐름 브리지</h3>
              <p className="mt-1 text-sm text-slate-500">
                실제은행잔고, 시스템 예상잔고, 예약 / 충당, 실가용현금을 한 번에 봅니다.
              </p>
            </div>
            <Badge tone="slate">10일 / 말일</Badge>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {dashboardCashBridge.map((row) => (
              <div key={row.label} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">{row.label}</p>
                <p className={`mt-3 text-lg font-semibold ${barClass(row.tone)}`}>
                  {row.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
            <div className="overflow-x-auto">
              <div className="min-w-[980px]">
                <div className="grid grid-cols-[1.5fr_repeat(6,minmax(0,1fr))] border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                  <div>기간</div>
                  <div className="text-center">기초</div>
                  <div className="text-center">유입</div>
                  <div className="text-center">유출</div>
                  <div className="text-center">예약</div>
                  <div className="text-center">기말</div>
                  <div className="text-center">런웨이</div>
                </div>

                <div className="divide-y divide-slate-100">
                  {cashflowForecastRows.map((row) => (
                    <div
                      key={row.period}
                      className="grid grid-cols-[1.5fr_repeat(6,minmax(0,1fr))]"
                    >
                      <div className="p-4">
                        <p className="text-sm font-medium text-slate-900">{row.period}</p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">{row.note}</p>
                      </div>
                      <div className="p-4 text-center text-sm font-medium text-slate-600">
                        {row.opening}
                      </div>
                      <div className="p-4 text-center text-sm font-medium text-emerald-700">
                        {row.inflow}
                      </div>
                      <div className="p-4 text-center text-sm font-medium text-rose-700">
                        {row.outflow}
                      </div>
                      <div className="p-4 text-center text-sm font-medium text-amber-700">
                        {row.reserve}
                      </div>
                      <div className="p-4 text-center text-sm font-semibold text-slate-900">
                        {row.closing}
                      </div>
                      <div className="p-4 text-center text-sm font-medium text-sky-700">
                        {row.runway}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Surface>

        <div className="space-y-4">
          <Surface className="p-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">은행 / 시스템 대사</h3>
              <p className="mt-1 text-sm text-slate-500">
                은행 실잔고와 시스템 예상잔고의 차이를 매일 비교합니다.
              </p>
            </div>

            <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
              <div className="grid grid-cols-[minmax(170px,1.45fr)_minmax(90px,0.85fr)_minmax(90px,0.85fr)_minmax(80px,0.7fr)_minmax(70px,0.7fr)] border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                <div>계좌</div>
                <div className="text-center">은행</div>
                <div className="text-center">시스템</div>
                <div className="text-center">차이</div>
                <div className="text-center">상태</div>
              </div>

              <div className="divide-y divide-slate-100">
                {bankReconciliationRows.map((row) => (
                  <div
                    key={row.account}
                    className="grid grid-cols-[minmax(170px,1.45fr)_minmax(90px,0.85fr)_minmax(90px,0.85fr)_minmax(80px,0.7fr)_minmax(70px,0.7fr)]"
                  >
                    <div className="p-4">
                      <p className="break-keep text-sm font-medium leading-5 text-slate-900">
                        {row.account}
                      </p>
                      <p className="mt-1 break-keep text-xs leading-5 text-slate-500">
                        {row.note}
                      </p>
                    </div>
                    <div className="p-4 text-center text-sm font-medium text-slate-600">
                      {row.bankBalance}
                    </div>
                    <div className="p-4 text-center text-sm font-medium text-slate-600">
                      {row.systemBalance}
                    </div>
                    <div
                      className={[
                        "p-4 text-center text-sm font-semibold",
                        row.variance.startsWith("+")
                          ? "text-emerald-700"
                          : "text-rose-700",
                      ].join(" ")}
                    >
                      {row.variance}
                    </div>
                    <div className="flex items-center justify-center p-4">
                      <Badge tone={row.tone}>{row.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Surface>

          <Surface className="p-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">예약 / 충당 큐</h3>
              <p className="mt-1 text-sm text-slate-500">
                부가세, 카드결제, 급여, 4대보험, 세금, 퇴직충당을 별도 표출합니다.
              </p>
            </div>

            <div className="mt-5 space-y-3">
              {dashboardReserveRows.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-[1fr_auto] gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{row.label}</p>
                    <p className="mt-1 text-xs text-slate-500">예정일: {row.due}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">{row.amount}</p>
                    <Badge tone={row.tone}>{row.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        </div>
      </section>
    </section>
  );
}

function SettlementView() {
  const [tab, setTab] = useState<"월마감" | "카드정산" | "세금신고" | "프로젝트 손익">(
    "월마감"
  );

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="정산 관리"
        title="월마감, 카드 정산, 세금 신고, 프로젝트 손익을 한 곳에서 봅니다."
        description="정산 관리에는 프로젝트 손익과 비용 마감, 카드 승인과 세금 예약까지 포함합니다. 매출과 지출을 끊어서 월별 결과를 검증합니다."
        asideLabel="프로젝트 포함"
        asideValue="프로젝트 손익은 정산 관리 하위 메뉴로 두고, 매출 / 비용 / 마진을 함께 검토합니다."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="월마감 진행률" value="83%" note="마감 체크리스트 기준" tone="sky" />
        <MetricCard title="카드정산" value="6,600,000원" note="예정 + 완료 합산" tone="amber" />
        <MetricCard title="세금예약" value="12,180,000원" note="VAT / 원천세 / 세금" tone="rose" />
        <MetricCard title="프로젝트손익" value="190,000,000원" note="집계 기준" tone="emerald" />
      </section>

      <Surface className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">정산 하위 메뉴</h3>
            <p className="mt-1 text-sm text-slate-500">
              월마감 / 카드정산 / 세금신고 / 프로젝트 손익을 분리합니다.
            </p>
          </div>
          <Badge tone="slate">월 마감 기준</Badge>
        </div>

        <div className="mt-4">
          <TabStrip
            tabs={[
              { label: "월마감", value: "월마감" },
              { label: "카드정산", value: "카드정산" },
              { label: "세금신고", value: "세금신고" },
              { label: "프로젝트 손익", value: "프로젝트 손익" },
            ]}
            active={tab}
            onChange={(value) => setTab(value as "월마감" | "카드정산" | "세금신고" | "프로젝트 손익")}
          />
        </div>

        <div className="mt-5">
          {tab === "월마감" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">작업</th>
                    <th className="border-b border-slate-200 px-4 py-3">담당</th>
                    <th className="border-b border-slate-200 px-4 py-3">기한</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {closingTasks.map((row) => (
                    <tr key={row.task} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.task}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.owner}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.due}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.memo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === "카드정산" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">가맹점</th>
                    <th className="border-b border-slate-200 px-4 py-3">승인일</th>
                    <th className="border-b border-slate-200 px-4 py-3">정산일</th>
                    <th className="border-b border-slate-200 px-4 py-3">금액</th>
                    <th className="border-b border-slate-200 px-4 py-3">차이</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {cardSettlementRows.map((row) => (
                    <tr key={row.merchant} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.merchant}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.approvedAt}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.settleAt}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.amount}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.variance}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.memo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === "세금신고" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">항목</th>
                    <th className="border-b border-slate-200 px-4 py-3">기준</th>
                    <th className="border-b border-slate-200 px-4 py-3">예약액</th>
                    <th className="border-b border-slate-200 px-4 py-3">납부일</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {taxReserveRows.map((row) => (
                    <tr key={row.item} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.item}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.basis}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.amount}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.dueDate}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.memo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">프로젝트</th>
                    <th className="border-b border-slate-200 px-4 py-3">매출</th>
                    <th className="border-b border-slate-200 px-4 py-3">직접비</th>
                    <th className="border-b border-slate-200 px-4 py-3">이익</th>
                    <th className="border-b border-slate-200 px-4 py-3">마진</th>
                    <th className="border-b border-slate-200 px-4 py-3">상태</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {projectPnLRows.map((row) => (
                    <tr key={row.project} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.project}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.revenue}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.directCost}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.grossProfit}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm text-slate-600">
                        {row.margin}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4">
                        <Badge tone={row.tone}>완료</Badge>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.memo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Surface>
    </section>
  );
}

function ScenarioView() {
  const [tab, setTab] = useState<"기본" | "보수적" | "공격적" | "3개년">("기본");

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="시뮬레이션"
        title="3개년 Forecast와 당해 연도 목표 시뮬레이션을 한 화면에서 비교합니다."
        description="매출 성장, 수금 지연, 비용 증가를 바꾸어 보면서 현금 흐름과 최종 실가용현금을 비교합니다. CFO 관점에서 시나리오별 런웨이를 확인합니다."
        asideLabel="목표 시뮬레이션"
        asideValue="목표 달성률, 월말 잔고, 런웨이를 함께 비교해 올해 목표가 현금에 미치는 영향을 확인합니다."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="기본 시나리오" value="237,400,000원" note="월말 잔고" tone="emerald" />
        <MetricCard title="보수적 시나리오" value="198,600,000원" note="수금 지연 반영" tone="amber" />
        <MetricCard title="공격적 시나리오" value="274,200,000원" note="회수 개선 반영" tone="sky" />
        <MetricCard title="최소 런웨이" value="4.9개월" note="보수적 기준" tone="rose" />
      </section>

      <Surface className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">시나리오 하위 메뉴</h3>
            <p className="mt-1 text-sm text-slate-500">
              기본 / 보수적 / 공격적 / 3개년 Forecast를 분리합니다.
            </p>
          </div>
          <Badge tone="slate">가정 비교</Badge>
        </div>

        <div className="mt-4">
          <TabStrip
            tabs={[
              { label: "기본", value: "기본" },
              { label: "보수적", value: "보수적" },
              { label: "공격적", value: "공격적" },
              { label: "3개년", value: "3개년" },
            ]}
            active={tab}
            onChange={(value) => setTab(value as "기본" | "보수적" | "공격적" | "3개년")}
          />
        </div>

        <div className="mt-5">
          {tab === "3개년" ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                향후 3개년 목표와 올해 달성률을 함께 봅니다.
              </div>
              {scenarioForecastRows.map((row) => (
                <div key={row.year} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="grid gap-3 sm:grid-cols-[72px_1fr_auto] sm:items-center">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{row.year}</p>
                      <p className="mt-1 text-xs text-slate-500">목표</p>
                    </div>
                    <div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-sky-500"
                          style={{ width: `${row.rate}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>{row.actual}</span>
                        <span>{row.target}</span>
                      </div>
                    </div>
                    <div className="text-right text-sm font-semibold text-slate-900">
                      {row.rate === 0 ? "예측" : `${row.rate}%`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
              {scenarioRows
                .filter((row) => row.scenario === tab || tab === "기본")
                .map((row) => (
                  <div key={row.scenario} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{row.scenario}</p>
                        <p className="mt-1 text-xs text-slate-500">가정 / 결과 비교</p>
                      </div>
                      <Badge tone={row.tone}>{row.scenario}</Badge>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-xs text-slate-500">매출 성장</p>
                        <p className="mt-1 text-sm font-medium text-slate-900">{row.revenueGrowth}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">수금 지연</p>
                        <p className="mt-1 text-sm font-medium text-slate-900">{row.collectionDelay}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">비용 증가</p>
                        <p className="mt-1 text-sm font-medium text-slate-900">{row.expenseGrowth}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">월말 잔고</p>
                        <p className="mt-1 text-sm font-medium text-slate-900">{row.monthEndCash}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-slate-500">런웨이 {row.runway}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
      </Surface>
    </section>
  );
}

function SettingsView() {
  const [tab, setTab] = useState<"기준정보" | "계정매핑" | "정책">("기준정보");

  return (
    <section className="space-y-5">
      <PageIntro
        eyebrow="설정"
        title="기준정보, 계정매핑, 정책을 한 번에 관리합니다."
        description="매출, 지출, 인건비, 정산, 시뮬레이션에서 공통으로 쓰는 기준값을 설정합니다."
        asideLabel="기준 데이터"
        asideValue="월 마감일, VAT 납부일, 급여일, 매출 수금 규칙, 충당 규칙을 중앙에서 관리합니다."
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="월 마감 기준" value="말일" note="10일 / 말일 둘 다 지원" tone="sky" />
        <MetricCard title="VAT 납부일" value="익월 25일" note="예약/충당 자동화 기준" tone="amber" />
        <MetricCard title="급여일" value="매월 31일" note="휴일 시 전 영업일" tone="rose" />
        <MetricCard title="계정 매핑 수" value="4개" note="운영계좌 / 카드 / 충당" tone="emerald" />
      </section>

      <Surface className="p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">설정 하위 메뉴</h3>
            <p className="mt-1 text-sm text-slate-500">
              기준정보 / 계정매핑 / 정책을 분리합니다.
            </p>
          </div>
          <Badge tone="slate">중앙 관리</Badge>
        </div>

        <div className="mt-4">
          <TabStrip
            tabs={[
              { label: "기준정보", value: "기준정보" },
              { label: "계정매핑", value: "계정매핑" },
              { label: "정책", value: "정책" },
            ]}
            active={tab}
            onChange={(value) => setTab(value as "기준정보" | "계정매핑" | "정책")}
          />
        </div>

        <div className="mt-5">
          {tab === "기준정보" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">항목</th>
                    <th className="border-b border-slate-200 px-4 py-3">값</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {settingRows.map((row) => (
                    <tr key={row.item} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.item}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.value}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : tab === "계정매핑" ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">항목</th>
                    <th className="border-b border-slate-200 px-4 py-3">매핑</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {accountMappingRows.map((row) => (
                    <tr key={row.item} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.item}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.value}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.16em] text-slate-500">
                    <th className="border-b border-slate-200 px-4 py-3">정책</th>
                    <th className="border-b border-slate-200 px-4 py-3">값</th>
                    <th className="border-b border-slate-200 px-4 py-3">메모</th>
                  </tr>
                </thead>
                <tbody>
                  {policyRows.map((row) => (
                    <tr key={row.item} className="align-top">
                      <td className="border-b border-slate-100 px-4 py-4">
                        <p className="font-medium text-slate-900">{row.item}</p>
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm font-medium text-slate-900">
                        {row.value}
                      </td>
                      <td className="border-b border-slate-100 px-4 py-4 text-sm leading-6 text-slate-500">
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Surface>
    </section>
  );
}

function PlaceholderView({ title }: { title: string }) {
  return (
    <Surface className="p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">2단계</p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
        이 메뉴는 이후 실데이터 연결이나 세부 기능 확장 시 추가할 수 있습니다.
      </p>
    </Surface>
  );
}

export default function Home() {
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [hydratedActiveView, setHydratedActiveView] = useState(false);
  const activeTitle = viewTitles[activeView];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedView = window.localStorage.getItem(activeViewStorageKey);

      if (savedView && isView(savedView)) {
        setActiveView(savedView);
      }

      setHydratedActiveView(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydratedActiveView || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(activeViewStorageKey, activeView);
  }, [activeView, hydratedActiveView]);

  return (
    <main className="finance-light min-h-screen bg-white text-slate-900">
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="space-y-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-sm font-black text-white">
                  CF
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-wide text-slate-900">
                    현금흐름 컨트롤
                  </p>
                  <p className="text-xs text-slate-500">CFO / {activeTitle}</p>
                </div>
              </div>

              <div />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
                {menuItems.map((item) => {
                  const active = item.view === activeView;

                  return (
                    <button
                      key={item.view}
                      type="button"
                      onClick={() => setActiveView(item.view)}
                      className={[
                        "flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-left text-sm font-medium transition",
                        active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900",
                      ].join(" ")}
                      aria-pressed={active}
                    >
                      <span
                        className={[
                          "h-2 w-2 rounded-full",
                          active ? "bg-emerald-500" : "bg-slate-300",
                        ].join(" ")}
                      />
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              <h1 className="hidden shrink-0 text-lg font-semibold text-slate-900 md:block">
                {activeTitle}
              </h1>
            </div>
          </div>
        </header>

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {activeView === "dashboard" ? (
              <DashboardView />
            ) : activeView === "revenue" ? (
              <RevenueManagementView />
            ) : activeView === "project" ? (
              <ProjectManagementView />
            ) : activeView === "employee" ? (
              <EmployeeManagementView />
            ) : activeView === "expense" ? (
              <ExpenseManagementView />
            ) : activeView === "workforce" ? (
              <WorkforceManagementView />
            ) : activeView === "cashflow" ? (
              <CashflowView />
            ) : activeView === "settlement" ? (
              <SettlementView />
            ) : activeView === "scenario" ? (
              <ScenarioView />
            ) : activeView === "settings" ? (
              <SettingsView />
            ) : (
              <PlaceholderView title={activeTitle} />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
