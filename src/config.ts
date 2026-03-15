import dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables from .env file
dotenv.config({ path: resolve(process.cwd(), '.env') });

export interface Config {
  llm: {
    groqApiKey: string;
    openrouterApiKey: string;
    openrouterModel: string;
  };
  dbPath: string;
  googleCredentialsPath: string;
  telegram: {
    botToken: string;
    allowedUserIds: string[];
  };
  linkedin?: {
    email: string;
    password?: string;
  };
}

function getConfig(): Config {
  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GROQ_API_KEY || GROQ_API_KEY === 'SUSTITUYE POR EL TUYO') {
    console.warn('WARNING: GROQ_API_KEY is not set correctly.');
  }

  return {
    llm: {
      groqApiKey: GROQ_API_KEY || '',
      openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
      openrouterModel: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.1-8b-instruct:free',
    },
    dbPath: process.env.DB_PATH || './memory.db',
    googleCredentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || './service-account.json',
    telegram: {
      botToken: process.env.TELEGRAM_BOT_TOKEN || '',
      allowedUserIds: (process.env.TELEGRAM_ALLOWED_USER_IDS || '').split(',').map(id => id.trim()).filter(id => id !== ''),
    },
    linkedin: {
      email: process.env.LINKEDIN_EMAIL || '',
      password: process.env.LINKEDIN_PASSWORD || '',
    }
  };
}

export const config = getConfig();
