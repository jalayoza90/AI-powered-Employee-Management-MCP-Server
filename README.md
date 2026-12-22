# Employee Management MCP Server and AI Agent

This project contains a TypeScript Employee Management MCP Server and a separate terminal AI Agent. The server exposes employee tools over stdio and stores records in a local MongoDB Community Server. The agent discovers and calls those tools from natural-language requests. No cloud database is used.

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

The user sends a natural-language request to the AI Agent. The agent asks the LLM which discovered MCP tool fits, then the MCP Client invokes that tool over stdio. The MCP Server passes employee operations through its repository to the local MongoDB collection. The result returns to the LLM, which writes the response shown to the user.

![Employee AI Agent, MCP Client, Employee Management MCP Server, and local MongoDB architecture](docs/images/architecture.png)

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

## Run the AI Agent

The separate [employee-ai-agent](employee-ai-agent/README.md) project provides a terminal chat interface and starts the compiled MCP server as a child process. Start local MongoDB first, then build the server and run the agent:

```sh
cd employee-ai-agent
nvm use
cd ..
npm install
npm run build
cd employee-ai-agent
npm install
npm run build
npm start
```

Set `OPENAI_API_KEY` in `employee-ai-agent/.env` before starting. The agent discovers MCP tools dynamically and asks for confirmation before write-like operations.

### Example terminal result

This example shows the agent receiving “Show all employees,” selecting the discovered `get_employees` MCP tool, and presenting the tool result in a natural-language response.

![Employee AI Agent terminal example showing MCP tool discovery and a natural-language employee list response](docs/images/employee-ai-agent-terminal.png)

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
employee-ai-agent/          separate OpenAI Responses API + MCP client application
  src/                      agent, MCP client, config, and terminal chat
```
