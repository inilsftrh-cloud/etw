const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || `API request failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export type Revenue = {
  id: string;
  projectId?: string | null;
  category: string;
  amountSupply: string | number;
  vatAmount: string | number;
  expectedDate: string;
  actualDate?: string | null;
  status?: string;
  memo?: string | null;
  createdAt?: string;
};

export type Expense = {
  id: string;
  projectId?: string | null;
  category: string;
  item: string;
  amount: string | number;
  vatIncluded: boolean;
  vatAmount: string | number;
  correctionAmount: string | number;
  expectedDate: string;
  actualDate?: string | null;
  status?: string;
  memo?: string | null;
};

export type DashboardSummary = {
  totalRevenue: number;
  totalExpense: number;
  profit: number;
  totalPayroll: number;
  payrollRate: number;
  totalLoanBalance: number;
  projectCount: number;
  generatedAt: string;
};

export const api = {
  dashboardSummary: () => request<DashboardSummary>("/dashboard/summary"),

  revenues: () => request<Revenue[]>("/revenue"),
  createRevenue: (body: {
    category: string;
    amountSupply: number;
    vatAmount?: number;
    expectedDate: string;
    actualDate?: string;
    memo?: string;
  }) =>
    request<Revenue>("/revenue", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  expenses: () => request<Expense[]>("/expense"),
  createExpense: (body: {
    category: string;
    item: string;
    amount: number;
    vatIncluded?: boolean;
    vatAmount?: number;
    correctionAmount?: number;
    expectedDate: string;
    actualDate?: string;
    memo?: string;
  }) =>
    request<Expense>("/expense", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
