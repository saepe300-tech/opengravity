import Groq from 'groq-sdk';
import { config } from '../config.js';
import { getToolDefinitions } from './tools/index.js';
const groq = new Groq({ apiKey: config.llm.groqApiKey });
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';
export async function getLLMCompletion(messages, tryFallback = true) {
    try {
        const tools = getToolDefinitions();
        // Only pass tools if there are any registered
        const completionOptions = {
            model: DEFAULT_MODEL,
            messages: messages,
            ...(tools.length > 0 && { tools, tool_choice: 'auto' }),
        };
        const completion = await groq.chat.completions.create(completionOptions);
        return completion.choices[0];
    }
    catch (error) {
        if (tryFallback && config.llm.openrouterApiKey) {
            console.warn('Groq failed, attempting fallback to OpenRouter...', error.message);
            return await getOpenRouterCompletion(messages);
        }
        throw error;
    }
}
async function getOpenRouterCompletion(messages) {
    const tools = getToolDefinitions();
    const completionOptions = {
        model: config.llm.openrouterModel,
        messages: messages,
        ...(tools.length > 0 && { tools }),
    };
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${config.llm.openrouterApiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(completionOptions)
    });
    if (!response.ok) {
        throw new Error(`OpenRouter API error: ${response.statusText}`);
    }
    const data = await response.json();
    return data.choices[0];
}
