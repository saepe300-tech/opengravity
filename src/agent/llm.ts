import Groq from 'groq-sdk';
import { config } from '../config.js';
import { getToolDefinitions } from './tools/index.js';
import type { ChatCompletionMessageParam, ChatCompletion } from 'groq-sdk/resources/chat/completions';
import { createReadStream } from 'fs';

const groq = new Groq({ apiKey: config.llm.groqApiKey });
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

export async function getLLMCompletion(messages: ChatCompletionMessageParam[], tryFallback = true): Promise<ChatCompletion.Choice> {
  try {
    const tools = getToolDefinitions();
    // Only pass tools if there are any registered
    const completionOptions: any = {
      model: DEFAULT_MODEL,
      messages: messages,
      max_tokens: 4096,
      ...(tools.length > 0 && { tools, tool_choice: 'auto' }),
    };

    const completion = await groq.chat.completions.create(completionOptions);
    return completion.choices[0];
  } catch (error: any) {
    if (tryFallback && config.llm.openrouterApiKey) {
      console.warn('Groq failed, attempting fallback to OpenRouter...', error.message);
      return await getOpenRouterCompletion(messages);
    }
    throw error;
  }
}

/**
 * Transcribes an audio file using Groq Whisper.
 * @param filePath The path to the audio file
 */
export async function getTranscription(filePath: string): Promise<string> {
  try {
    const transcription = await groq.audio.transcriptions.create({
      file: createReadStream(filePath),
      model: 'whisper-large-v3'
    });
    
    return transcription.text;
  } catch (error: any) {
    console.error('Error in Groq Transcription:', error.message);
    throw error;
  }
}

async function getOpenRouterCompletion(messages: ChatCompletionMessageParam[]): Promise<ChatCompletion.Choice> {
  const tools = getToolDefinitions();
  const completionOptions: any = {
    model: config.llm.openrouterModel,
    messages: messages,
    max_tokens: 4096,
    ...(tools.length > 0 && { tools, tool_choice: 'auto' }),
  };

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.llm.openrouterApiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://github.com/saepe/OpenGravity', // Recommended for OpenRouter
      'X-Title': 'OpenGravity Agent', // Recommended for OpenRouter
    },
    body: JSON.stringify(completionOptions)
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('OpenRouter error body:', errorBody);
    throw new Error(`OpenRouter API error: ${response.status} ${response.statusText} - ${errorBody}`);
  }

  const data = await response.json();
  return data.choices[0];
}
