import OpenAI from "openai";
import { config } from "../config.js";
import { EmployeeMcpClient, type DiscoveredTool } from "../mcp/client.js";
import { requiresWriteConfirmation, toOpenAiTools, validateToolArguments } from "./toolSchemas.js";

const instructions = `You are an employee assistant. Use only the MCP tools provided for employee facts or actions. Never invent employee records or results. If a tool reports missing required arguments, ask the user for the missing details instead of guessing. Before a write tool is executed, the application will request user confirmation.`;

export type ConfirmToolCall = (tool: DiscoveredTool, args: Record<string, unknown>) => Promise<boolean>;

export class EmployeeAgent {
  private readonly openai: OpenAI;
  private previousResponseId: string | undefined;

  constructor(
    private readonly mcpClient: EmployeeMcpClient,
    private readonly tools: DiscoveredTool[],
    private readonly confirmToolCall: ConfirmToolCall,
  ) {
    this.openai = new OpenAI({
      apiKey: config.openaiApiKey,
      timeout: config.requestTimeoutMs,
      maxRetries: 1,
    });
  }

  async respond(userMessage: string): Promise<string> {
    const openAiTools = toOpenAiTools(this.tools);
    let response = await this.openai.responses.create({
      model: config.openaiModel,
      instructions,
      input: userMessage,
      tools: openAiTools,
      ...(this.previousResponseId ? { previous_response_id: this.previousResponseId } : {}),
    });

    let executedTools = 0;
    let rounds = 0;
    while (rounds < 10) {
      this.previousResponseId = response.id;
      const functionCalls = response.output.filter((item) => item.type === "function_call");
      if (functionCalls.length === 0) {
        return response.output_text || "I could not produce a text response. Please try again.";
      }

      const outputs: OpenAI.Responses.ResponseInputItem[] = [];
      for (const functionCall of functionCalls) {
        const tool = this.mcpClient.getTool(functionCall.name);
        if (!tool) {
          outputs.push({
            type: "function_call_output",
            call_id: functionCall.call_id,
            output: JSON.stringify({ error: "This function was not discovered from the connected MCP server." }),
          });
          continue;
        }

        let parsedArguments: unknown;
        try {
          parsedArguments = JSON.parse(functionCall.arguments) as unknown;
        } catch {
          outputs.push({
            type: "function_call_output",
            call_id: functionCall.call_id,
            output: JSON.stringify({ error: "Tool arguments were not valid JSON. Ask the user for the required details." }),
          });
          continue;
        }

        const validation = validateToolArguments(tool, parsedArguments);
        if (!validation.valid) {
          outputs.push({
            type: "function_call_output",
            call_id: functionCall.call_id,
            output: JSON.stringify({
              error: `Arguments for ${tool.name} are invalid: ${validation.error}`,
              instruction: "Do not call this tool again until the user provides the missing or corrected details.",
            }),
          });
          continue;
        }

        if (executedTools >= config.maxToolExecutions) {
          outputs.push({
            type: "function_call_output",
            call_id: functionCall.call_id,
            output: JSON.stringify({ error: `The maximum of ${config.maxToolExecutions} tool executions for this request has been reached.` }),
          });
          continue;
        }

        if (requiresWriteConfirmation(tool)) {
          const confirmed = await this.confirmToolCall(tool, validation.arguments);
          if (!confirmed) {
            outputs.push({
              type: "function_call_output",
              call_id: functionCall.call_id,
              output: JSON.stringify({ cancelled: true, message: "The user did not confirm this write operation." }),
            });
            continue;
          }
        }

        try {
          const result = await this.mcpClient.callTool(tool.name, validation.arguments);
          executedTools += 1;
          outputs.push({
            type: "function_call_output",
            call_id: functionCall.call_id,
            output: JSON.stringify({
              isError: result.isError ?? false,
              structuredContent: result.structuredContent ?? null,
              content: result.content,
            }),
          });
        } catch (error: unknown) {
          executedTools += 1;
          const detail = error instanceof Error ? error.message : "Unknown MCP call failure.";
          outputs.push({
            type: "function_call_output",
            call_id: functionCall.call_id,
            output: JSON.stringify({ error: `MCP tool execution failed: ${detail}` }),
          });
        }
      }

      rounds += 1;
      response = await this.openai.responses.create({
        model: config.openaiModel,
        instructions,
        previous_response_id: response.id,
        input: outputs,
        tools: openAiTools,
      });
    }

    return `I stopped after ${config.maxToolExecutions} tool executions or repeated tool-call rounds. Please narrow the request and try again.`;
  }
}
