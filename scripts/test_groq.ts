import Groq from 'groq-sdk';
import dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables
dotenv.config({ path: resolve('/Volumes/ALMACEN MAC/OPEN GRAVITY SAEPE/OpenGravity/.env') });

const GROQ_API_KEY = process.env.GROQ_API_KEY;

async function testGroq() {
  if (!GROQ_API_KEY) {
    console.error('❌ GROQ_API_KEY is not defined in .env');
    process.exit(1);
  }

  console.log(`Using Groq Key starting with: ${GROQ_API_KEY.substring(0, 10)}...`);
  const groq = new Groq({ apiKey: GROQ_API_KEY });

  // Test 1: Simple message without tools
  console.log('--- Test 1: Simple message, no tools ---');
  try {
    const r1 = await groq.chat.completions.create({
      model: 'llama-3.1-8b-instant',
      messages: [
        { role: 'system', content: 'Eres un asistente útil. Responde en español.' },
        { role: 'user', content: 'Responde solo con: ACTIVO' }
      ],
    });
    console.log('✅ Response:', r1.choices[0].message.content);
  } catch (error: any) {
    console.error('❌ Error in Test 1:', error.message);
  }
}

testGroq().catch(console.error);
