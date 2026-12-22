# Employee Management MCP Server

A Node.js and TypeScript MCP server that exposes employee operations through stdio and stores records in a local MongoDB Community Server. It does not use MongoDB Atlas.

## Requirements

- Node.js 20 or newer and npm
- MongoDB Community Server running locally on port `27017`
- MongoDB Compass (optional, for viewing the database)

## Configuration

The app loads `MONGODB_URI` and `MONGODB_DATABASE` from the project-root `.env` using dotenv. Keep the existing `.env` file; `.env.example` is only a reference for the expected local settings:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DATABASE=employee_management
```

The employee collection is named `employees`. The app creates a unique index on `employee_id` and inserts the four sample records only when the collection is empty. `.env` is excluded from Git.

## Install and run

```sh
npm install
npm run dev
```

For a compiled run:

```sh
npm run build
npm start
```

The server communicates over stdio. MCP protocol messages use stdout; application logs go to stderr. The MongoDB connection is closed on SIGINT/SIGTERM.

## System architecture

An AI client such as Claude or MCP Inspector communicates with the MCP server over stdio. The server exposes six tools, and employee requests go through the repository before reaching the local MongoDB `employee_management.employees` collection.

![Employee Management MCP server architecture](docs/images/architecture.png)

## MCP tools

- `health_check` — confirm the server is running.
- `get_employees` — list all employee records.
- `get_employee` — look up an employee by ID.
- `get_employees_by_department` — list records for a department, case-insensitively.
- `get_average_salary` — calculate total salary, employee count, and average salary.
- `add_employee` — insert an employee permanently, rejecting duplicate IDs.

All employee operations use the MongoDB repository in `src/data/employeeRepository.ts`. MongoDB documents store `employee_id`; MCP results preserve the existing `id` and `role` fields (`designation` input maps to `role`).

## Test with MCP Inspector

Build first, then launch Inspector with the compiled stdio server:

```sh
npm run build
npx @modelcontextprotocol/inspector node dist/index.js
```

In Inspector, connect to the server and try all six tools. Use a new ID to test `add_employee`, call it again with the same ID to confirm duplicate rejection, and call `get_employee` with that ID. Restart the server and call `get_employee` again to confirm the record persisted. For initial seeding, use MongoDB Compass to inspect `employee_management.employees` after the server starts.

The screenshot below shows the server connected in MCP Inspector with its six registered tools.

![Employee Management MCP server running in MCP Inspector](docs/images/mcp-inspector.png)

## Project structure

```text
src/
  config/
    mongodb.ts              dotenv configuration and MongoDB lifecycle
  data/
    employees.ts            sample seed records and Employee type
    employeeRepository.ts   asynchronous MongoDB data access
  index.ts                  MCP tool registration and stdio lifecycle
.env.example                local MongoDB configuration example
```
