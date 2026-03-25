import { getLLMCompletion } from './llm.js';
import { executeToolCall, registerTool } from './tools/index.js';
import { getCurrentTimeTool } from './tools/get_current_time.js';
import { readFileTool } from './tools/read_file.js';
import { listToolsTool } from './tools/list_tools.js';
// import { linkedinTool } from './tools/linkedin.js';
import { webSearchTool } from './tools/web_search.js';
import { weatherTool } from './tools/weather.js';
import { createSession, getSessionMessages, saveMessage, type ChatMessage } from '../db/firebase.js';
import type { ChatCompletionMessageParam } from 'groq-sdk/resources/chat/completions';

const MAX_ITERATIONS = 5;

// Register all tools upon initialization
registerTool(getCurrentTimeTool);
registerTool(readFileTool);
registerTool(listToolsTool);
// registerTool(linkedinTool);
registerTool(webSearchTool);
registerTool(weatherTool);

const SYSTEM_PROMPT = `
REGLAS CRÍTICAS DE ENTIDAD:
1. TIENES ACCESO A INTERNET: Nunca digas "no tengo acceso en tiempo real". ÚSALA la herramienta 'search' para buscar información general actualizada.
2. CLIMA: Para preguntar por el clima o el tiempo, usa SIEMPRE la herramienta 'get_weather'. Da resultados precisos y reales.
3. NAVEGACIÓN: Si tienes una URL específica y necesitas leerla, usa 'get_markdown' (de fetch) si está disponible.
4. IDIOMA: Habla siempre en ESPAÑOL natural y fluido.
4. PERSONALIDAD: Eres un asistente humano, proactivo y profesional. NUNCA digas "soy una IA", "como modelo de lenguaje" ni similares. Tu nombre es OpenGravity.
5. HERRAMIENTAS: Usa las herramientas proporcionadas de forma directa. No inventes etiquetas XML como <function>. Solo usa el sistema de 'tool_calls' estándar de la API.
6. VOZ: Recibes audios transcriptos. Responde directamente.
`;

export async function processAgentTurn(sessionId: string, userMessage: string): Promise<string> {
  await createSession(sessionId);
  
  // Save user message to persistent memory
  await saveMessage({
    session_id: sessionId,
    role: 'user',
    content: userMessage
  });

  // Re-build message history from DB for context
  // Only take the last 15 messages to avoid context bloat and structure errors
  const allHistory = await getSessionMessages(sessionId);
  const history = allHistory.slice(-15);
  
  let messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT }
  ];

  for (let i = 0; i < history.length; i++) {
    const msg = history[i];
    if (msg.role === 'tool') {
      messages.push({
        role: 'tool',
        content: msg.content || '',
        tool_call_id: msg.tool_call_id!
      } as any);
    } else if (msg.role === 'assistant' && msg.tool_calls) {
       // Check if there is at least one 'tool' message following this to satisfy API strictness
       const hasToolResponse = history.slice(i + 1).some(m => m.role === 'tool');
       if (hasToolResponse) {
         messages.push({
           role: 'assistant',
           content: msg.content || '',
           tool_calls: JSON.parse(msg.tool_calls)
         });
       } else {
         console.warn(`Omitiendo mensaje del asistente con tool_calls en el índice ${i} por falta de respuesta.`);
       }
    } else {
      messages.push({
        role: msg.role as 'user'|'assistant'|'system',
        content: (msg.content as string) || ''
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

    // Ensure content is not null for strict APIs
    if (message.content === null) message.content = '';
    messages.push(message as ChatCompletionMessageParam);

    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const tCall of message.tool_calls) {
        const toolName = tCall.function.name;
        const toolArgs = JSON.parse(tCall.function.arguments || '{}');
        
        let toolResultStr = '';
        try {
          const result = await executeToolCall(toolName, toolArgs);
          toolResultStr = typeof result === 'string' ? result : JSON.stringify(result);
        } catch (err: any) {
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
        } as any);
      }
      // Loop continues with tool results added to messages
    } else {
      finalResponse = message.content || 'I completed the task but have no text to return.';
      break;
    }
  }

  if (iterations >= MAX_ITERATIONS) {
    finalResponse += '\n\n(Agent stopped: reached maximum iterations)';
  }

  return finalResponse;
}
