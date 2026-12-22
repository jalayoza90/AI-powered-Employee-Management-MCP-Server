import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { closeMongoConnection, connectToMongo } from "./config/mongodb.js";
import {
  addEmployee,
  DuplicateEmployeeError,
  getAllEmployees,
  getEmployeeById,
  getEmployeesByDepartment,
  getSalarySummary,
  initializeEmployeeCollection,
} from "./data/employeeRepository.js";

const server = new McpServer({
  name: "employee-management-server",
  version: "1.0.0",
});

function failDatabaseOperation(operation: string, error: unknown): never {
  const errorType = error instanceof Error ? error.name : "unknown error";
  console.error(`MongoDB operation failed (${operation}; ${errorType}).`);
  throw new Error("The employee database could not complete this request. Check the local MongoDB service and try again.");
}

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

// Publish all employee records in the existing structured result shape.
const employeeRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  department: z.string(),
  role: z.string(),
  salary: z.number(),
});

const employeesOutputSchema = z.object({
  employees: z.array(employeeRecordSchema),
});

server.registerTool(
  "get_employees",
  {
    description:
      "Return all employee records, including each employee's ID, name, department, role, and salary.",
    outputSchema: employeesOutputSchema,
  },
  async () => {
    try {
      const employees = await getAllEmployees();
      return {
        content: [{ type: "text", text: JSON.stringify(employees) }],
        structuredContent: { employees },
      };
    } catch (error: unknown) {
      return failDatabaseOperation("get_employees", error);
    }
  },
);

const employeeOutputSchema = z.object({
  employee: employeeRecordSchema.nullable(),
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
    try {
      const employee = await getEmployeeById(employee_id);
      const message = employee
        ? `Employee ${employee_id} found.`
        : `No employee found with ID ${employee_id}. Please check the ID and try again.`;

      return {
        content: [{ type: "text", text: employee ? JSON.stringify(employee) : message }],
        structuredContent: { employee, message },
      };
    } catch (error: unknown) {
      return failDatabaseOperation("get_employee", error);
    }
  },
);

const departmentEmployeesOutputSchema = z.object({
  department: z.string(),
  employees: z.array(employeeRecordSchema),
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
    try {
      const matchingEmployees = await getEmployeesByDepartment(department);
      const message = matchingEmployees.length
        ? `Found ${matchingEmployees.length} employee${matchingEmployees.length === 1 ? "" : "s"} in the ${department} department.`
        : `No employees were found in the ${department} department.`;

      return {
        content: [{
          type: "text",
          text: matchingEmployees.length ? JSON.stringify(matchingEmployees) : message,
        }],
        structuredContent: {
          department,
          employees: matchingEmployees,
          message,
        },
      };
    } catch (error: unknown) {
      return failDatabaseOperation("get_employees_by_department", error);
    }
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
    try {
      const result = await getSalarySummary();
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch (error: unknown) {
      return failDatabaseOperation("get_average_salary", error);
    }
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
  employee: employeeRecordSchema.nullable(),
  message: z.string(),
});

server.registerTool(
  "add_employee",
  {
    description:
      "Add a new employee record to the local MongoDB database. Employee IDs must be unique. Returns the created record or an error if the ID already exists.",
    inputSchema: addEmployeeInputSchema,
    outputSchema: addEmployeeOutputSchema,
  },
  async ({ employee_id, name, department, designation, salary }) => {
    try {
      const employee = await addEmployee({ employee_id, name, department, designation, salary });
      return {
        content: [{ type: "text", text: JSON.stringify(employee) }],
        structuredContent: {
          employee,
          message: `Employee ${employee_id} was added successfully.`,
        },
      };
    } catch (error: unknown) {
      if (error instanceof DuplicateEmployeeError) {
        return {
          content: [{ type: "text", text: error.message }],
          structuredContent: { employee: null, message: error.message },
          isError: true,
        };
      }
      return failDatabaseOperation("add_employee", error);
    }
  },
);

let serverConnected = false;
let shutdownStarted = false;

server.server.onclose = () => {
  void closeMongoConnection().catch(() => {
    console.error("Could not close the MongoDB connection after the stdio session ended.");
  });
};

async function main(): Promise<void> {
  await connectToMongo();
  await initializeEmployeeCollection();

  const transport = new StdioServerTransport();
  await server.connect(transport);
  serverConnected = true;
  console.error("Employee Management MCP Server connected to local MongoDB and stdio.");
}

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shutdownStarted) return;
  shutdownStarted = true;
  console.error(`Received ${signal}; shutting down the MCP server.`);

  if (serverConnected) {
    try {
      await server.close();
    } catch {
      console.error("Could not close the MCP server cleanly.");
    }
  }

  try {
    await closeMongoConnection();
  } catch {
    console.error("Could not close the MongoDB connection cleanly.");
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown startup error.";
  console.error(`Failed to start Employee Management MCP Server: ${message}`);
  process.exitCode = 1;
  await closeMongoConnection().catch(() => undefined);
});
