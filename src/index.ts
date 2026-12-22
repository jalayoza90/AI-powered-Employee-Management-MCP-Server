import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";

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
