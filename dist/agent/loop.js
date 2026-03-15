import { getLLMCompletion } from './llm.js';
import { executeToolCall, registerTool } from './tools/index.js';
import { getCurrentTimeTool } from './tools/get_current_time.js';
import { readFileTool } from './tools/read_file.js';
import { createSession, getSessionMessages, saveMessage } from '../db/db.js';
const MAX_ITERATIONS = 5;
// Register all tools upon initialization
registerTool(getCurrentTimeTool);
registerTool(readFileTool);
const SYSTEM_PROMPT = `
You are OpenGravity, a personal AI agent running locally and managing tasks for your user via Telegram.
You must be helpful, concise, and secure. Use the available tools to complete requests.
`;
export async function processAgentTurn(sessionId, userMessage) {
    await createSession(sessionId);
    // Save user message to persistent memory
    await saveMessage({
        session_id: sessionId,
        role: 'user',
        content: userMessage
    });
    // Re-build message history from DB for context
    const history = await getSessionMessages(sessionId);
    let messages = [
        { role: 'system', content: SYSTEM_PROMPT }
    ];
    for (const msg of history) {
        if (msg.role === 'tool') {
            messages.push({
                role: 'tool',
                content: msg.content || '',
                tool_call_id: msg.tool_call_id
            });
        }
        else if (msg.role === 'assistant' && msg.tool_calls) {
            messages.push({
                role: 'assistant',
                content: msg.content,
                tool_calls: JSON.parse(msg.tool_calls)
            });
        }
        else {
            messages.push({
                role: msg.role,
                content: msg.content
            });
        }
    }
    // Agent iteration loop
    let iterations = 0;
    let finalResponse = '';
    while (iterations < MAX_ITERATIONS) {
        iterations++;
        const choice = await getLLMCompletion(messages);
        const message = choice.message;
        // Save assistant message to DB
        await saveMessage({
            session_id: sessionId,
            role: 'assistant',
            content: message.content || null,
            tool_calls: message.tool_calls ? JSON.stringify(message.tool_calls) : null
        });
        messages.push(message);
        if (message.tool_calls && message.tool_calls.length > 0) {
            for (const tCall of message.tool_calls) {
                const toolName = tCall.function.name;
                const toolArgs = JSON.parse(tCall.function.arguments || '{}');
                let toolResultStr = '';
                try {
                    const result = await executeToolCall(toolName, toolArgs);
                    toolResultStr = typeof result === 'string' ? result : JSON.stringify(result);
                }
                catch (err) {
                    toolResultStr = `Error executing tool ${toolName}: ${err.message}`;
                }
                // Save tool response to DB
                await saveMessage({
                    session_id: sessionId,
                    role: 'tool',
                    content: toolResultStr,
                    tool_call_id: tCall.id
                });
                messages.push({
                    role: 'tool',
                    content: toolResultStr,
                    tool_call_id: tCall.id
                });
            }
            // Loop continues with tool results added to messages
        }
        else {
            finalResponse = message.content || 'I completed the task but have no text to return.';
            break;
        }
    }
    if (iterations >= MAX_ITERATIONS) {
        finalResponse += '\n\n(Agent stopped: reached maximum iterations)';
    }
    return finalResponse;
}
