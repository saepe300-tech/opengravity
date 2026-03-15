import { config } from './config.js';
import { initDb } from './db/firebase.js';
import { processAgentTurn } from './agent/loop.js';
import { initTelegramBot } from './bot/bot.js';
import { initMcpServers } from './agent/mcp_client.js';
import * as readline from 'readline';
import * as http from 'http';

async function main() {
  console.log('Starting OpenGravity...');

  // Simple HTTP server for Cloud Run health checks and Telegram Webhooks
  const port = process.env.PORT || 8080;
  
  // Initialize MCP Servers (Dynamic Skills)
  await initMcpServers();
  
  // Log all registered tools for debugging
  const { toolsRegistry } = await import('./agent/tools/index.js');
  console.log(`🛠️ Registered Tools (${toolsRegistry.size}): ${Array.from(toolsRegistry.keys()).join(', ')}`);

  // Initialize Telegram Bot first to get the instance
  const bot = await initTelegramBot();

  const server = http.createServer(async (req, res) => {
    // Si la petición es POST, asumimos que viene de Telegram (Webhook)
    if (req.method === 'POST' && bot) {
      console.log(`📩 Webhook received: ${req.method} ${req.url}`);
      const webhookCallback = bot.webhookCallback('/');
      return webhookCallback(req, res);
    }
    
    // Si es GET, respondemos con el estado de salud
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OpenGravity Agent is running\n');
      return;
    }

    res.writeHead(404);
    res.end();
  });

  server.listen(port, async () => {
    console.log(`✅ Server listening on port ${port} (Health + Webhooks)`);
    
    // Si estamos en la nube, intentamos registrar el webhook automáticamente
    const webhookUrl = process.env.WEBHOOK_URL;
    if (webhookUrl && bot) {
      try {
        await bot.telegram.setWebhook(webhookUrl);
        console.log(`✅ Webhook registration attempt: ${webhookUrl}`);
      } catch (e: any) {
        console.error(`❌ Failed to set Webhook: ${e.message}`);
      }
    } else if (!webhookUrl && !!process.env.K_SERVICE) {
      console.warn('⚠️ WARNING: WEBHOOK_URL is missing in Cloud Run environment!');
    }
  });

  if (!config.llm.groqApiKey || config.llm.groqApiKey === 'SUSTITUYE POR EL TUYO') {
    console.error('CRITICAL: GROQ_API_KEY is missing.');
    process.exit(1);
  }

  // Database initialization
  try {
    console.log('Initializing Database at', config.dbPath);
    await initDb();
  } catch (e: any) {
    console.error('CRITICAL: Failed to initialize the database:', e.message);
    process.exit(1);
  }

  // Initialize Telegram Bot
  // El bot ya ha sido inicializado arriba

  // Detectamos si estamos en la nube (Cloud Run define el puerto 8080 o K_SERVICE)
  const isCloud = !!process.env.K_SERVICE || !!process.env.PORT;

  if (!isCloud && process.stdin.isTTY) {
    console.log('\n=============================================');
    console.log('🤖 OpenGravity Agent is Ready (CLI Mode)!');
    console.log('Type your message and press ENTER. Type "exit" to quit.');
    console.log('=============================================\n');

    const cliSessionId = "local_cli_user";

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: '\x1b[36mYou: \x1b[0m' // Cyan color
    });

    rl.prompt();

    rl.on('line', async (line) => {
      const input = line.trim();
      if (input.toLowerCase() === 'exit' || input.toLowerCase() === 'quit') {
        console.log('Goodbye!');
        process.exit(0);
      }

      if (input === '') {
        rl.prompt();
        return;
      }

      try {
        console.log('\x1b[90mAgent is thinking...\x1b[0m'); // Gray color
        const response = await processAgentTurn(cliSessionId, input);
        console.log(`\n\x1b[32mOpenGravity:\x1b[0m\n${response}\n`); // Green color
      } catch (error: any) {
        console.error(`\n\x1b[31mError processing request:\x1b[0m ${error.message}\n`);
      }

      rl.prompt();
    });
    // Eliminamos el evento .on('close') porque en Cloud Run mata el proceso innecesariamente
  } else {
    console.log('=============================================');
    console.log('☁️ OpenGravity Agent is Ready (Cloud Mode)');
    console.log('Telegram Bot active and listening...');
    console.log('=============================================\n');
    
    // Mantenemos el proceso vivo indefinidamente
    setInterval(() => {}, 1000 * 60 * 60); 
  }
}

// Global process error handlers to prevent sudden crashes
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

main().catch(console.error);
