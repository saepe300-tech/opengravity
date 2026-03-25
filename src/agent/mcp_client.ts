import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { readFile } from "fs/promises";
import { registerTool } from "./tools/index.js";
import { join } from "path";

export async function initMcpServers() {
  try {
    const configPath = join(process.cwd(), "mcp_config.json");
    const configData = await readFile(configPath, "utf-8");
    const config = JSON.parse(configData);

    if (!config.mcpServers) return;

    for (const [name, serverConfig] of Object.entries(config.mcpServers) as [string, any][]) {
      try {
        console.log(`🔌 Connecting to MCP Server: ${name}...`);
        
        const transport = new StdioClientTransport({
          command: serverConfig.command,
          args: serverConfig.args,
          env: { ...process.env, ...(serverConfig.env || {}) }
        });

        // Add error handling to transport
        transport.onerror = (error) => {
          console.error(`[MCP Transport Error] ${name}:`, error);
        };

        const client = new Client(
          { name: "OpenGravity-Client", version: "1.0.0" },
          { capabilities: {} }
        );

        // Utility to wrap server initialization with a timeout
        const initializeServer = async () => {
          await client.connect(transport);
          const { tools } = await client.listTools();
          return tools;
        };

        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error(`Initialization timeout for MCP server ${name}`)), 15000)
        );

        const tools = await Promise.race([initializeServer(), timeoutPromise]) as any[];
        
        for (const tool of tools) {
          console.log(`   🧰 Registering tool: ${tool.name} from ${name}`);
          
          registerTool({
            definition: {
              type: "function",
              function: {
                name: tool.name,
                description: tool.description || "",
                parameters: tool.inputSchema as any
              }
            },
            execute: async (args) => {
              const result = await client.callTool({
                name: tool.name,
                arguments: args
              });
              return result.content;
            }
          });
        }
        
        console.log(`✅ MCP Server ${name} connected and tools registered.`);
      } catch (err: any) {
        console.error(`❌ Failed to initialize MCP server "${name}":`, err.message || err);
        // Continue to the next server instead of breaking the whole initialization
      }
    }
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      console.log("ℹ️ No mcp_config.json found, skipping MCP initialization.");
    } else {
      console.error("❌ Fatal error in MCP initialization:", error.message);
    }
  }
}
