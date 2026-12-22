export interface Employee {
  id: string;
  name: string;
  department: string;
  role: string;
  salary: number;
}

export const sampleEmployees: readonly Employee[] = [
  {
    id: "E001",
    name: "Rahul Sharma",
    department: "IT",
    role: "Software Engineer",
    salary: 90_000,
  },
  {
    id: "E002",
    name: "Priya Patel",
    department: "HR",
    role: "HR Manager",
    salary: 120_000,
  },
  {
    id: "E003",
    name: "Amit Shah",
    department: "IT",
    role: "Senior Developer",
    salary: 85_000,
  },
  {
    id: "E004",
    name: "Neha Mehta",
    department: "Finance",
    role: "Accountant",
    salary: 70_000,
  },
];
