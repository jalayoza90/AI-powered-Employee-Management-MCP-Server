import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

export type DiscoveredTool = Awaited<ReturnType<Client["listTools"]>>["tools"][number];
export type JsonObject = Record<string, unknown>;

export class EmployeeMcpClient {
  private readonly client = new Client({ name: "employee-ai-agent", version: "1.0.0" });
  private readonly toolsByName = new Map<string, DiscoveredTool>();
  private transport: StdioClientTransport | undefined;
  private connected = false;

  async connect(serverPath: string, workingDirectory: string): Promise<DiscoveredTool[]> {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [serverPath],
      cwd: workingDirectory,
      // Preserve the parent's full environment. The server's dotenv loader then
      // reads its own project-root .env because cwd is its project directory.
      env: Object.fromEntries(
        Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
      ),
    });
    this.transport = transport;

    try {
      await this.client.connect(transport);
      this.connected = true;

      const { tools } = await this.client.listTools();
      for (const tool of tools) {
        this.toolsByName.set(tool.name, tool);
      }
      return tools;
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : "Unknown MCP connection failure.";
      await this.close().catch(() => undefined);
      throw new Error(
        `Could not connect to the MCP server at ${serverPath} using working directory ${workingDirectory}. Check the compiled server path, its .env file, and local MongoDB startup. ${detail}`,
      );
    }
  }

  getTool(name: string): DiscoveredTool | undefined {
    return this.toolsByName.get(name);
  }

  async callTool(name: string, args: JsonObject) {
    if (!this.toolsByName.has(name)) {
      throw new Error(`The MCP server did not advertise a tool named '${name}'.`);
    }
    return this.client.callTool({ name, arguments: args });
  }

  async close(): Promise<void> {
    const transport = this.transport;
    if (!transport) return;
    this.transport = undefined;

    if (!this.connected) {
      await transport.close();
      return;
    }

    this.connected = false;
    try {
      await this.client.close();
    } catch (error: unknown) {
      await transport.close().catch(() => undefined);
      throw error;
    }
  }
}
