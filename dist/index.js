import { config } from './config.js';
import { initDb } from './db/db.js';
import { processAgentTurn } from './agent/loop.js';
import * as readline from 'readline';
async function main() {
    console.log('Starting OpenGravity CLI...');
    if (!config.llm.groqApiKey || config.llm.groqApiKey === 'SUSTITUYE POR EL TUYO') {
        console.error('CRITICAL: GROQ_API_KEY is missing.');
        process.exit(1);
    }
    // Database initialization
    try {
        console.log('Initializing Database at', config.dbPath);
        await initDb();
    }
    catch (e) {
        console.error('CRITICAL: Failed to initialize the database:', e.message);
        process.exit(1);
    }
    console.log('\n=============================================');
    console.log('🤖 OpenGravity Agent is Ready (CLI Mode)!');
    console.log('Type your message and press ENTER. Type "exit" to quit.');
    console.log('=============================================\n');
    // Hardcoded CLI session ID to maintain history in the database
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
        }
        catch (error) {
            console.error(`\n\x1b[31mError processing request:\x1b[0m ${error.message}\n`);
        }
        rl.prompt();
    }).on('close', () => {
        console.log('\nGoodbye!');
        process.exit(0);
    });
}
// Global process error handlers to prevent sudden crashes
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
main().catch(console.error);
