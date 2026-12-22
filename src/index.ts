import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { employees } from "./data/employees.js";

const server = new McpServer({
  name: "employee-management-server",
  version: "1.0.0",
});

// A small connectivity check to confirm that an MCP client can reach the server.
server.registerTool(
  "health_check",
  {
    description: "Check whether the Employee Management MCP Server is running.",
  },
  async () => ({
    content: [
      {
        type: "text",
        text: "Employee Management MCP Server is running",
      },
    ],
  }),
);

// Publish the full sample employee list as structured MCP tool output.
const employeesOutputSchema = z.object({
  employees: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      department: z.string(),
      role: z.string(),
      salary: z.number(),
    }),
  ),
});

server.registerTool(
  "get_employees",
  {
    description:
      "Return all employee records, including each employee's ID, name, department, role, and salary.",
    outputSchema: employeesOutputSchema,
  },
  async () => ({
    content: [
      {
        type: "text",
        text: JSON.stringify(employees),
      },
    ],
    structuredContent: { employees },
  }),
);

const employeeOutputSchema = z.object({
  employee: z
    .object({
      id: z.string(),
      name: z.string(),
      department: z.string(),
      role: z.string(),
      salary: z.number(),
    })
    .nullable(),
  message: z.string(),
});

server.registerTool(
  "get_employee",
  {
    description:
      "Find one employee by their exact employee ID and return the complete record, or a clear message if no employee has that ID.",
    inputSchema: z.object({
      employee_id: z.string().trim().min(1).describe("The employee ID to look up, such as E001."),
    }),
    outputSchema: employeeOutputSchema,
  },
  async ({ employee_id }) => {
    const employee = employees.find((record) => record.id === employee_id) ?? null;
    const message = employee
      ? `Employee ${employee_id} found.`
      : `No employee found with ID ${employee_id}. Please check the ID and try again.`;

    return {
      content: [
        {
          type: "text",
          text: employee ? JSON.stringify(employee) : message,
        },
      ],
      structuredContent: { employee, message },
    };
  },
);

const departmentEmployeesOutputSchema = z.object({
  department: z.string(),
  employees: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      department: z.string(),
      role: z.string(),
      salary: z.number(),
    }),
  ),
  message: z.string(),
});

server.registerTool(
  "get_employees_by_department",
  {
    description:
      "Return all employee records for a department. Department matching is case-insensitive; if there are no matches, the result explains that no employees were found.",
    inputSchema: z.object({
      department: z.string().trim().min(1).describe("Department name, such as IT, HR, or Finance."),
    }),
    outputSchema: departmentEmployeesOutputSchema,
  },
  async ({ department }) => {
    const matchingEmployees = employees.filter(
      (employee) => employee.department.toLowerCase() === department.toLowerCase(),
    );
    const message = matchingEmployees.length
      ? `Found ${matchingEmployees.length} employee${matchingEmployees.length === 1 ? "" : "s"} in the ${department} department.`
      : `No employees were found in the ${department} department.`;

    return {
      content: [
        {
          type: "text",
          text: matchingEmployees.length ? JSON.stringify(matchingEmployees) : message,
        },
      ],
      structuredContent: {
        department,
        employees: matchingEmployees,
        message,
      },
    };
  },
);

const averageSalaryOutputSchema = z.object({
  total_salary: z.number(),
  employee_count: z.number().int(),
  average_salary: z.number(),
});

server.registerTool(
  "get_average_salary",
  {
    description:
      "Calculate the total salary, employee count, and average salary across all employee records.",
    outputSchema: averageSalaryOutputSchema,
  },
  async () => {
    const totalSalary = employees.reduce((total, employee) => total + employee.salary, 0);
    const employeeCount = employees.length;
    const averageSalary = employeeCount === 0 ? 0 : totalSalary / employeeCount;
    const result = {
      total_salary: totalSalary,
      employee_count: employeeCount,
      average_salary: averageSalary,
    };

    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
      structuredContent: result,
    };
  },
);

const addEmployeeInputSchema = z.object({
  employee_id: z.string().trim().min(1).describe("Unique ID for the new employee."),
  name: z.string().trim().min(1).describe("Employee's full name."),
  department: z.string().trim().min(1).describe("Employee's department."),
  designation: z.string().trim().min(1).describe("Employee's job title or designation."),
  salary: z.number().positive().finite().describe("Employee's salary; must be greater than zero."),
});

const addEmployeeOutputSchema = z.object({
  employee: z
    .object({
      id: z.string(),
      name: z.string(),
      department: z.string(),
      role: z.string(),
      salary: z.number(),
    })
    .nullable(),
  message: z.string(),
});

server.registerTool(
  "add_employee",
  {
    description:
      "Add a new employee record in memory. Employee IDs must be unique. Returns the created record or an error if the ID already exists.",
    inputSchema: addEmployeeInputSchema,
    outputSchema: addEmployeeOutputSchema,
  },
  async ({ employee_id, name, department, designation, salary }) => {
    if (employees.some((employee) => employee.id === employee_id)) {
      return {
        content: [
          {
            type: "text",
            text: `An employee with ID ${employee_id} already exists. Choose a unique employee ID.`,
          },
        ],
        structuredContent: {
          employee: null,
          message: `An employee with ID ${employee_id} already exists. Choose a unique employee ID.`,
        },
        isError: true,
      };
    }

    const employee = {
      id: employee_id,
      name,
      department,
      role: designation,
      salary,
    };
    employees.push(employee);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(employee),
        },
      ],
      structuredContent: {
        employee,
        message: `Employee ${employee_id} was added successfully.`,
      },
    };
  },
);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Employee Management MCP Server connected over stdio.");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  console.error(`Failed to start Employee Management MCP Server: ${message}`);
  process.exitCode = 1;
});
