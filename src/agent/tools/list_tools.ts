import { AgentTool } from './index.js';
import { toolsRegistry } from './index.js';

export const listToolsTool: AgentTool = {
  definition: {
    type: 'function',
    function: {
      name: 'list_my_skills',
      description: 'Muestra una lista de todas las herramientas y habilidades técnicas que el agente tiene registradas actualmente. Úsala cuando el usuario pregunte qué puedes hacer o para diagnosticar tus capacidades.',
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  execute: async () => {
    const list = Array.from(toolsRegistry.keys());
    return `Mis habilidades técnicas actuales son: ${list.join(', ')}. (Nota: Estas son herramientas que puedo ejecutar directamente).`;
  }
};
