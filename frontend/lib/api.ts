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

export type Project = {
  id: string;
  name: string;
  clientName?: string | null;
  manager?: string | null;
  status?: string;
  startDate?: string | null;
  endDate?: string | null;
  memo?: string | null;
  createdAt?: string;
};

export type Employee = {
  id: string;
  employeeNo?: string | null;
  name: string;
  type?: string;
  role?: string | null;
  monthlyCost?: string | number | null;
  annualSalary?: string | number | null;
  startDate?: string | null;
  endDate?: string | null;
  annualRaiseRate?: string | number | null;
  extraCostRate?: string | number | null;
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
  createdAt?: string;
  updatedAt?: string;
};

export type Promotion = {
  id: string;
  employeeNo: string;
  name: string;
  beforePosition: string;
  afterPosition: string;
  promotionDate: string;
  serviceYm?: string | null;
  careerYm?: string | null;
  effectiveDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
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
    projectId?: string | null;
    category: string;
    amountSupply: number;
    vatAmount?: number;
    expectedDate: string;
    actualDate?: string | null;
    status?: string;
    memo?: string;
  }) =>
    request<Revenue>("/revenue", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateRevenue: (
    id: string,
    body: {
      projectId?: string | null;
      category?: string;
      amountSupply?: number;
      vatAmount?: number;
      expectedDate?: string;
      actualDate?: string | null;
      status?: string;
      memo?: string | null;
    },
  ) =>
    request<Revenue>(`/revenue/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteRevenue: (id: string) =>
    request<Revenue>(`/revenue/${id}`, {
      method: "DELETE",
    }),

  projects: () => request<Project[]>("/project"),
  createProject: (body: {
    name: string;
    clientName?: string | null;
    manager?: string | null;
    status?: string;
    startDate?: string | null;
    endDate?: string | null;
    memo?: string | null;
  }) =>
    request<Project>("/project", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateProject: (
    id: string,
    body: {
      name?: string;
      clientName?: string | null;
      manager?: string | null;
      status?: string;
      startDate?: string | null;
      endDate?: string | null;
      memo?: string | null;
    },
  ) =>
    request<Project>(`/project/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteProject: (id: string) =>
    request<Project>(`/project/${id}`, {
      method: "DELETE",
    }),

  employees: () => request<Employee[]>("/employee"),
  createEmployee: (body: {
    employeeNo?: string | null;
    name: string;
    type?: string;
    role?: string | null;
    monthlyCost?: number | null;
    annualSalary?: number | null;
    startDate?: string | null;
    endDate?: string | null;
    annualRaiseRate?: number | null;
    extraCostRate?: number | null;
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
  }) =>
    request<Employee>("/employee", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateEmployee: (
    id: string,
    body: {
      employeeNo?: string | null;
      name?: string;
      type?: string;
      role?: string | null;
      monthlyCost?: number | null;
      annualSalary?: number | null;
      startDate?: string | null;
      endDate?: string | null;
      annualRaiseRate?: number | null;
      extraCostRate?: number | null;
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
    },
  ) =>
    request<Employee>(`/employee/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteEmployee: (id: string) =>
    request<Employee>(`/employee/${id}`, {
      method: "DELETE",
    }),
  bulkUpsertEmployees: (
    body: Array<{
      employeeNo?: string | null;
      name: string;
      type?: string;
      role?: string | null;
      monthlyCost?: number | null;
      annualSalary?: number | null;
      startDate?: string | null;
      endDate?: string | null;
      annualRaiseRate?: number | null;
      extraCostRate?: number | null;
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
    }>,
  ) =>
    request<Employee[]>("/employee/bulk", {
      method: "POST",
      body: JSON.stringify({ rows: body }),
    }),

  promotions: () => request<Promotion[]>("/promotion"),
  createPromotion: (body: {
    employeeNo: string;
    name: string;
    beforePosition: string;
    afterPosition: string;
    promotionDate: string;
    serviceYm?: string | null;
    careerYm?: string | null;
    effectiveDate?: string | null;
  }) =>
    request<Promotion>("/promotion", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updatePromotion: (
    id: string,
    body: {
      employeeNo?: string;
      name?: string;
      beforePosition?: string;
      afterPosition?: string;
      promotionDate?: string;
      serviceYm?: string | null;
      careerYm?: string | null;
      effectiveDate?: string | null;
    },
  ) =>
    request<Promotion>(`/promotion/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deletePromotion: (id: string) =>
    request<Promotion>(`/promotion/${id}`, {
      method: "DELETE",
    }),

  expenses: () => request<Expense[]>("/expense"),
  createExpense: (body: {
    projectId?: string | null;
    category: string;
    item: string;
    amount: number;
    vatIncluded?: boolean;
    vatAmount?: number;
    correctionAmount?: number;
    expectedDate: string;
    actualDate?: string | null;
    status?: string;
    memo?: string | null;
  }) =>
    request<Expense>("/expense", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateExpense: (
    id: string,
    body: {
      projectId?: string | null;
      category?: string;
      item?: string;
      amount?: number;
      vatIncluded?: boolean;
      vatAmount?: number;
      correctionAmount?: number;
      expectedDate?: string;
      actualDate?: string | null;
      status?: string;
      memo?: string | null;
    },
  ) =>
    request<Expense>(`/expense/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteExpense: (id: string) =>
    request<Expense>(`/expense/${id}`, {
      method: "DELETE",
    }),
};
