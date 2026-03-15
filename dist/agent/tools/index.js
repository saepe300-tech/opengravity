export const toolsRegistry = new Map();
export function registerTool(tool) {
    toolsRegistry.set(tool.definition.function.name, tool);
}
export function getToolDefinitions() {
    return Array.from(toolsRegistry.values()).map(t => t.definition);
}
export async function executeToolCall(name, args) {
    const tool = toolsRegistry.get(name);
    if (!tool) {
        throw new Error(`Tool ${name} not found`);
    }
    return await tool.execute(args);
}
