import { Ajv, type ValidateFunction } from "ajv";
import type OpenAI from "openai";
import type { DiscoveredTool, JsonObject } from "../mcp/client.js";

const ajv = new Ajv({ allErrors: true, strict: false });
const validators = new Map<string, ValidateFunction>();

export function toOpenAiTools(tools: DiscoveredTool[]): OpenAI.Responses.FunctionTool[] {
  return tools.map((tool) => {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(tool.name)) {
      throw new Error(`MCP tool name '${tool.name}' cannot be represented as an OpenAI function name.`);
    }

    const parameters = (tool.inputSchema ?? { type: "object", properties: {} }) as Record<string, unknown>;
    return {
      type: "function",
      name: tool.name,
      description: tool.description ?? `Call the MCP tool ${tool.name}.`,
      parameters,
      strict: false,
    };
  });
}

export function validateToolArguments(tool: DiscoveredTool, value: unknown):
  | { valid: true; arguments: JsonObject }
  | { valid: false; error: string } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, error: "Arguments must be a JSON object." };
  }

  const schema = tool.inputSchema ?? { type: "object", properties: {} };
  let validator: ValidateFunction;
  const cachedValidator = validators.get(tool.name);
  if (cachedValidator) {
    validator = cachedValidator;
  } else {
    try {
      validator = ajv.compile(schema as object);
      validators.set(tool.name, validator);
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : "invalid JSON Schema";
      return { valid: false, error: `The discovered input schema could not be validated: ${detail}` };
    }
  }

  const args = value as JsonObject;
  if (!validator(args)) {
    const details = (validator.errors ?? [])
      .map((entry) => `${entry.instancePath || "/"} ${entry.message ?? "is invalid"}`)
      .join("; ");
    return { valid: false, error: details || "Arguments do not match the discovered input schema." };
  }

  return { valid: true, arguments: args };
}

export function requiresWriteConfirmation(tool: DiscoveredTool): boolean {
  if (tool.annotations?.readOnlyHint === true) return false;
  if (tool.annotations?.readOnlyHint === false || tool.annotations?.destructiveHint === true) return true;

  // MCP servers that omit annotations get a conservative generic name-based safeguard.
  return /^(add|create|update|delete|remove|write|set|insert|save)[_-]/i.test(tool.name);
}
