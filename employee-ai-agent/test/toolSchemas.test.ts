import assert from "node:assert/strict";
import test from "node:test";
import { requiresWriteConfirmation, toOpenAiTools, validateToolArguments } from "../src/agent/toolSchemas.js";
import type { DiscoveredTool } from "../src/mcp/client.js";

function tool(overrides: Partial<DiscoveredTool>): DiscoveredTool {
  return {
    name: "sample_tool",
    description: "A dynamically discovered test tool.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    ...overrides,
  } as DiscoveredTool;
}

test("converts discovered MCP tools to OpenAI function tools", () => {
  const discovered = tool({
    name: "get_employee",
    inputSchema: {
      type: "object",
      properties: { employee_id: { type: "string" } },
      required: ["employee_id"],
    },
  });

  const [converted] = toOpenAiTools([discovered]);
  assert.equal(converted.name, "get_employee");
  assert.equal(converted.type, "function");
  assert.deepEqual(converted.parameters, discovered.inputSchema);
});

test("validates discovered arguments and rejects missing required input", () => {
  const discovered = tool({
    name: "get_employee",
    inputSchema: {
      type: "object",
      properties: { employee_id: { type: "string", minLength: 1 } },
      required: ["employee_id"],
      additionalProperties: false,
    },
  });

  assert.equal(validateToolArguments(discovered, { employee_id: "E001" }).valid, true);
  const invalid = validateToolArguments(discovered, {});
  assert.equal(invalid.valid, false);
  if (!invalid.valid) assert.match(invalid.error, /required property/);
});

test("rejects tool names that OpenAI function tools cannot represent", () => {
  assert.throws(() => toOpenAiTools([tool({ name: "invalid/tool" })]), /cannot be represented/);
});

test("requires confirmation for discovered write tools but not annotated read tools", () => {
  assert.equal(requiresWriteConfirmation(tool({ name: "add_employee" })), true);
  assert.equal(requiresWriteConfirmation(tool({ name: "get_employees", annotations: { readOnlyHint: true } })), false);
  assert.equal(requiresWriteConfirmation(tool({ name: "custom_action" })), false);
});
