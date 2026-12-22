import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { config } from "./config.js";
import { EmployeeAgent } from "./agent/employeeAgent.js";
import { EmployeeMcpClient, type DiscoveredTool } from "./mcp/client.js";

async function confirmToolCall(tool: DiscoveredTool, args: Record<string, unknown>): Promise<boolean> {
  console.log(`\nThis tool may change employee data: ${tool.name}`);
  console.log(JSON.stringify(args, null, 2));
  const answer = await readline.question("Run this write operation? [y/N] ");
  return /^(y|yes)$/i.test(answer.trim());
}

const readline = createInterface({ input: stdin, output: stdout });
const mcpClient = new EmployeeMcpClient();

async function main(): Promise<void> {
  console.log("Starting Employee AI Assistant...");
  const tools = await mcpClient.connect(config.mcpServerPath, config.mcpServerWorkingDirectory);
  const agent = new EmployeeAgent(mcpClient, tools, confirmToolCall);

  console.log("Employee AI Assistant started.");
  console.log(`Connected to MCP server. Discovered ${tools.length} tools: ${tools.map((tool) => tool.name).join(", ")}`);
  console.log("Enter a request, or type exit to quit.");

  while (true) {
    const userMessage = (await readline.question("\nYou: ")).trim();
    if (!userMessage) continue;
    if (/^(exit|quit)$/i.test(userMessage)) break;

    try {
      const answer = await agent.respond(userMessage);
      console.log(`\nAssistant: ${answer}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Unknown error.";
      console.error(`\nRequest failed: ${message}`);
    }
  }
}

try {
  await main();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : "Unknown startup error.";
  console.error(`Could not start the Employee AI Assistant: ${message}`);
  process.exitCode = 1;
} finally {
  try {
    await mcpClient.close();
  } catch {
    console.error("Could not close the MCP connection cleanly.");
    process.exitCode = 1;
  }
  readline.close();
}
