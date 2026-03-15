import { Telegraf } from 'telegraf';
import { message } from 'telegraf/filters';
import { config } from '../config.js';
import { processAgentTurn } from '../agent/loop.js';
import { getTranscription } from '../agent/llm.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFile, readFile, unlink } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

const execPromise = promisify(exec);

export async function initTelegramBot() {
  const token = config.telegram.botToken;
  const allowedUserIds = config.telegram.allowedUserIds;

  if (!token || token === 'SUSTITUYE POR EL TUYO') {
    console.warn('Telegram Bot Token is missing. Telegram interface will not be available.');
    return null;
  }

  const bot = new Telegraf(token);

  // Middleware to check for allowed users
  bot.use(async (ctx, next) => {
    const userId = ctx.from?.id.toString();
    if (userId && allowedUserIds.includes(userId)) {
      return next();
    }
    await ctx.reply('Sorry, you are not authorized to use this bot.');
  });

  bot.on('text', async (ctx) => {
    const text = ctx.message.text;
    const sessionId = `telegram_${ctx.from.id}`;

    try {
      // Eliminamos sendChatAction para evitar timeouts innecesarios en Cloud Run
      const response = await processAgentTurn(sessionId, text);
      await ctx.reply(response);
    } catch (error: any) {
      console.error('Error in Telegram bot:', error);
      await ctx.reply('Lo siento, ha ocurrido un error al procesar tu mensaje.');
    }
  });

  bot.on(message('voice'), async (ctx) => {
    const sessionId = `telegram_${ctx.from.id}`;
    
    try {
      // Obtenemos el enlace del archivo desde Telegram
      const fileId = ctx.message.voice.file_id;
      const fileLink = await ctx.telegram.getFileLink(fileId);
      
      // Descargamos el audio
      const response = await fetch(fileLink.toString());
      if (!response.ok) throw new Error('Failed to download voice file');
      
      const arrayBuffer = await response.arrayBuffer();
      const inputBuffer = Buffer.from(arrayBuffer);
      
      // Rutas temporales para la conversión
      const tempInput = join(tmpdir(), `voice_${fileId}.oga`);
      const tempOutput = join(tmpdir(), `voice_${fileId}.mp3`);
      
      // Guardamos el archivo original
      await writeFile(tempInput, inputBuffer);
      
      try {
        // Convertimos a MP3 usando ffmpeg (libmp3lame es estándar)
        // Usamos -ac 1 para mono y -ar 16000 para optimizar si fuera necesario, pero el default está bien
        await execPromise(`ffmpeg -i "${tempInput}" -y "${tempOutput}"`);
        
        // El agente transcribe el audio usando Groq Whisper (ahora le pasamos la RUTA directa)
        const transcription = await getTranscription(tempOutput);
        
        await ctx.reply(`🎙️ **He transcrito tu audio:**\n_"${transcription}"_`, { parse_mode: 'Markdown' });
        
        // Procesamos el texto de la transcripción
        const agentResponse = await processAgentTurn(sessionId, transcription);
        await ctx.reply(agentResponse);
        
      } finally {
        // Limpiamos archivos temporales
        await unlink(tempInput).catch(() => {});
        await unlink(tempOutput).catch(() => {});
      }
      
    } catch (error: any) {
      console.error('Error in Voice Telegram bot:', error);
      await ctx.reply(`Lo siento, ha ocurrido un error al procesar tu audio: ${error.message}`);
    }
  });

  // Solo lanzamos bot.launch() si NO estamos en la nube
  const isCloud = !!process.env.K_SERVICE || !!process.env.PORT;
  
  if (!isCloud) {
    bot.launch()
      .then(() => console.log('✅ Telegram Bot is running (Polling)...'))
      .catch((err) => console.error('Failed to launch Telegram Bot:', err));
  } else {
    // En la nube NO lanzamos bot.launch(), Telegram nos avisará vía Webhook
    console.log('✅ Telegram Bot initialized (Webhook Mode)');
  }
  
  // Enable graceful stop
  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));

  return bot;
}
