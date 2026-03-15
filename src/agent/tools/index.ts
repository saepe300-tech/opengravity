import type { ChatCompletionTool } from 'groq-sdk/resources/chat/completions';

export interface AgentTool {
  definition: ChatCompletionTool;
  execute: (args: Record<string, any>) => Promise<any> | any;
}

export const toolsRegistry = new Map<string, AgentTool>();

export function registerTool(tool: AgentTool) {
  toolsRegistry.set(tool.definition.function.name, tool);
}

export function getToolDefinitions(): ChatCompletionTool[] {
  return Array.from(toolsRegistry.values()).map(t => t.definition);
}

export async function executeToolCall(name: string, args: any): Promise<any> {
  const tool = toolsRegistry.get(name);
  if (!tool) {
    throw new Error(`Tool ${name} not found`);
  }
  return await tool.execute(args);
}
