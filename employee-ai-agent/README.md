# Employee AI Agent

A separate terminal chat app that connects to the Employee Management MCP Server over stdio. The agent discovers tools from the server at runtime, lets an OpenAI model select them through the Responses API, validates the proposed arguments against each discovered JSON Schema, and calls approved tools through the official MCP TypeScript Client SDK.

The agent contains no employee business logic or MongoDB queries. The MCP server remains responsible for database access.

## Architecture

```text
Terminal user
    ↓ natural-language request
Employee AI Agent ──discovered function schemas──> OpenAI Responses API
    │                                                    │
    │ MCP callTool(name, validated arguments) <── function call
    ↓
MCP Client + stdio child process
    ↓
Employee Management MCP Server (../dist/index.js)
    ↓
Employee repository → local MongoDB Community Server
```

On startup, `EmployeeMcpClient` launches the compiled MCP server with `StdioClientTransport`, lists the server's tools, and keeps a name-indexed allowlist. `EmployeeAgent` maps those discovered names, descriptions, and input schemas to OpenAI function tools. It parses and validates every model-produced argument object before calling only a name in that allowlist.

The Responses API loop sends tool output back with the matching `call_id` and continues until the model returns text. It allows at most five tool executions for one user request. Missing or invalid arguments are sent back to the model with an instruction to ask the user for clarification. Tools marked read-only do not need approval. Write-like tools, including `add_employee`, require an explicit terminal confirmation.

## Requirements

- Node.js 20 or newer
- A built Employee Management MCP Server
- Local MongoDB Community Server running with the MCP server's own `.env` configuration
- An OpenAI API key with access to the configured Responses API model

The default model is `gpt-6.3-astra`, which supports function tools through the Responses API. Set another supported model with `OPENAI_MODEL` if needed. See [OpenAI function calling](https://developers.openai.com/api/docs/guides/function-calling) and the [model catalog](https://developers.openai.com/api/docs/models).

## Configuration

This project has its own `.env`, separate from the MCP server's `.env`:

```dotenv
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-6.3-astra
MCP_SERVER_PATH=../dist/index.js
```

The agent `.env` is ignored by Git. `MCP_SERVER_PATH` is resolved relative to the agent project directory and can be set to an absolute path. The agent locates the MCP project root by walking up from the compiled entry point to the directory containing its `package.json` and `.env`; `MCP_SERVER_CWD` can override that directory when needed. It checks that the MCP server `.env` contains non-empty `MONGODB_URI` and `MONGODB_DATABASE` settings without printing their values. The child process inherits the agent process environment, then the MCP server loads its own project-root `.env` from `cwd`.

This project includes `.nvmrc` for Node.js 22.24.0. If you use nvm, select it from this directory before installing or running commands:

```sh
nvm use
node --version
```

Node.js 14 is not supported by the MCP v2 client or current TypeScript toolchain.

## Install and run

Build the MCP server first so `dist/index.js` exists:

```sh
cd ..
npm install
npm run build
cd employee-ai-agent
```

Set your OpenAI API key in `employee-ai-agent/.env`, then install, build, and start the agent:

```sh
npm install
npm run build
npm start
```

For development:

```sh
npm run dev
```

The agent starts the MCP server itself. Do not start a second copy just for the agent. Type `exit` or `quit` to end the session; the MCP client closes its stdio child process.

## Example conversation

```text
Employee AI Assistant started.
You: Show me all employees.
Assistant: Here are the employee records ...
You: Who has the highest salary?
Assistant: Priya Patel has the highest salary at ...
You: Add Rahul as a Senior Developer in Engineering with salary 75000.
Assistant: What employee ID should I use for Rahul?
You: E005
This tool may change employee data: add_employee
Run this write operation? [y/N] y
Assistant: Rahul was added ...
You: exit
```

If required details are missing, the agent asks a follow-up question. If the user declines a write confirmation, no MCP tool call is made.

## Test

Run the offline unit checks for discovered-tool conversion, JSON Schema validation, and confirmation policy:

```sh
npm test
```

For an end-to-end run, make sure local MongoDB is running, the MCP server `.env` is configured, and the OpenAI key is set. Then use the terminal chat examples above. Useful checks include asking for all employees, filtering a department, asking for the highest salary, adding a new employee and declining/accepting confirmation, and trying the same employee ID twice. Restart the agent and server to check MongoDB persistence.

## Troubleshooting

- **MCP server path not found:** build the parent project or set `MCP_SERVER_PATH` to its compiled `dist/index.js`.
- **MCP connection closes during startup:** start local MongoDB and confirm the MCP server's own `.env` has its URI and database settings.
- **OpenAI authentication/model error:** check the agent `.env`, API key access, and `OPENAI_MODEL` value. The key is never printed by this app.
- **Tool arguments rejected:** the agent validates arguments against schemas returned by the MCP server; provide any missing details requested by the assistant.
- **Write was not executed:** answer `y` or `yes` at the confirmation prompt. Any other answer cancels the operation.
- **Too many tool calls:** the agent stops after five successful/attempted MCP executions in one user turn.

## Source layout

```text
src/
  agent/
    employeeAgent.ts   Responses API tool-call loop and conversation context
    toolSchemas.ts     OpenAI tool conversion, Ajv validation, write policy
  mcp/
    client.ts          MCP stdio process, dynamic discovery and allowlisted calls
  cli.ts               terminal chat and write confirmation
  config.ts            dotenv and runtime configuration
test/
  toolSchemas.test.ts  offline unit tests
```
