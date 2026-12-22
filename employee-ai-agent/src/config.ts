import dotenv from "dotenv";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Anchor both agent configuration and relative MCP_SERVER_PATH values to this
// project, even when the CLI is launched from another working directory.
const agentProjectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(agentProjectDirectory, ".env") });

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey || apiKey === "your_openai_api_key") {
  throw new Error("Set OPENAI_API_KEY in employee-ai-agent/.env before starting the agent.");
}

const configuredServerPath = process.env.MCP_SERVER_PATH ?? "../dist/index.js";
const mcpServerPath = path.resolve(agentProjectDirectory, configuredServerPath);
if (!existsSync(mcpServerPath) || !statSync(mcpServerPath).isFile()) {
  throw new Error(`MCP server entry point was not found at ${mcpServerPath}. Build the server first or set MCP_SERVER_PATH.`);
}

function findMcpServerProjectDirectory(entryPath: string): string {
  let directory = path.dirname(entryPath);
  while (true) {
    if (
      existsSync(path.join(directory, "package.json")) &&
      existsSync(path.join(directory, ".env"))
    ) {
      return directory;
    }
    const parent = path.dirname(directory);
    if (parent === directory) return path.dirname(entryPath);
    directory = parent;
  }
}

const configuredMcpWorkingDirectory = process.env.MCP_SERVER_CWD?.trim();
const mcpServerWorkingDirectory = configuredMcpWorkingDirectory
  ? path.resolve(agentProjectDirectory, configuredMcpWorkingDirectory)
  : findMcpServerProjectDirectory(mcpServerPath);
const mcpServerEnvPath = path.join(mcpServerWorkingDirectory, ".env");
if (!existsSync(mcpServerEnvPath)) {
  throw new Error(`MCP server .env file was not found at ${mcpServerEnvPath}. Set MCP_SERVER_CWD to the MCP server project directory.`);
}

const mcpServerEnv = dotenv.parse(readFileSync(mcpServerEnvPath));
const missingMcpSettings = ["MONGODB_URI", "MONGODB_DATABASE"].filter(
  (name) => !mcpServerEnv[name]?.trim(),
);
if (missingMcpSettings.length > 0) {
  throw new Error(
    `MCP server .env at ${mcpServerEnvPath} is missing ${missingMcpSettings.join(" and ")}. Add the required setting(s) to the MCP server .env file.`,
  );
}

export const config = {
  openaiApiKey: apiKey,
  openaiModel: process.env.OPENAI_MODEL?.trim() || "gpt-6.3-astra",
  mcpServerPath,
  mcpServerWorkingDirectory,
  maxToolExecutions: 5,
  requestTimeoutMs: 30_000,
} as const;
