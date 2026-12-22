import { MongoServerError, type Collection } from "mongodb";
import { getMongoDatabase } from "../config/mongodb.js";
import { sampleEmployees, type Employee } from "./employees.js";

interface EmployeeDocument {
  employee_id: string;
  name: string;
  department: string;
  role: string;
  salary: number;
}

export interface NewEmployee {
  employee_id: string;
  name: string;
  department: string;
  designation: string;
  salary: number;
}

export interface SalarySummary {
  total_salary: number;
  employee_count: number;
  average_salary: number;
}

export class DuplicateEmployeeError extends Error {
  constructor(employeeId: string) {
    super(`An employee with ID ${employeeId} already exists. Choose a unique employee ID.`);
    this.name = "DuplicateEmployeeError";
  }
}

function getEmployeeCollection(): Collection<EmployeeDocument> {
  return getMongoDatabase().collection<EmployeeDocument>("employees");
}

function toDocument(employee: Employee): EmployeeDocument {
  return {
    employee_id: employee.id,
    name: employee.name,
    department: employee.department,
    role: employee.role,
    salary: employee.salary,
  };
}

function toEmployee(document: EmployeeDocument): Employee {
  return {
    id: document.employee_id,
    name: document.name,
    department: document.department,
    role: document.role,
    salary: document.salary,
  };
}

export async function initializeEmployeeCollection(): Promise<void> {
  const collection = getEmployeeCollection();
  await collection.createIndex({ employee_id: 1 }, { unique: true, name: "unique_employee_id" });

  if ((await collection.countDocuments()) === 0) {
    await collection.insertMany(sampleEmployees.map(toDocument));
  }
}

export async function getAllEmployees(): Promise<Employee[]> {
  const documents = await getEmployeeCollection().find().sort({ employee_id: 1 }).toArray();
  return documents.map(toEmployee);
}

export async function getEmployeeById(employeeId: string): Promise<Employee | null> {
  const document = await getEmployeeCollection().findOne({ employee_id: employeeId });
  return document ? toEmployee(document) : null;
}

export async function getEmployeesByDepartment(department: string): Promise<Employee[]> {
  const documents = await getEmployeeCollection()
    .find({ department })
    .collation({ locale: "en", strength: 2 })
    .sort({ employee_id: 1 })
    .toArray();
  return documents.map(toEmployee);
}

export async function getSalarySummary(): Promise<SalarySummary> {
  const [summary] = await getEmployeeCollection()
    .aggregate<SalarySummary>([
      {
        $group: {
          _id: null,
          total_salary: { $sum: "$salary" },
          employee_count: { $sum: 1 },
          average_salary: { $avg: "$salary" },
        },
      },
      {
        $project: {
          _id: 0,
          total_salary: 1,
          employee_count: 1,
          average_salary: 1,
        },
      },
    ])
    .toArray();

  return summary ?? { total_salary: 0, employee_count: 0, average_salary: 0 };
}

export async function addEmployee(input: NewEmployee): Promise<Employee> {
  const employee: Employee = {
    id: input.employee_id,
    name: input.name,
    department: input.department,
    role: input.designation,
    salary: input.salary,
  };

  try {
    await getEmployeeCollection().insertOne(toDocument(employee));
  } catch (error: unknown) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new DuplicateEmployeeError(input.employee_id);
    }
    throw error;
  }

  return employee;
}
