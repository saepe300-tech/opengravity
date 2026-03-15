import dotenv from 'dotenv';
import { resolve } from 'path';
// Load environment variables from .env file
dotenv.config({ path: resolve(process.cwd(), '.env') });
function getConfig() {
    const GROQ_API_KEY = process.env.GROQ_API_KEY;
    if (!GROQ_API_KEY || GROQ_API_KEY === 'SUSTITUYE POR EL TUYO') {
        console.warn('WARNING: GROQ_API_KEY is not set correctly.');
    }
    return {
        llm: {
            groqApiKey: GROQ_API_KEY || '',
            openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
            openrouterModel: process.env.OPENROUTER_MODEL || 'openrouter/free',
        },
        dbPath: process.env.DB_PATH || './memory.db',
        googleCredentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || './service-account.json',
    };
}
export const config = getConfig();
