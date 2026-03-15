import { search, SafeSearchType } from 'duck-duck-scrape';
import { AgentTool } from './index.js';

export const webSearchTool: AgentTool = {
  definition: {
    type: 'function',
    function: {
      name: 'search',
      description: 'Busca en internet información actualizada (noticias, datos, clima, etc.) usando DuckDuckGo. Úsala cuando no sepas algo o necesites datos en tiempo real.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'La consulta de búsqueda'
          }
        },
        required: ['query']
      }
    }
  },
  execute: async ({ query }) => {
    try {
      const searchResults = await search(query, { 
        safeSearch: SafeSearchType.STRICT 
      });
      
      if (!searchResults.results || searchResults.results.length === 0) {
        return "No se encontraron resultados para esta búsqueda.";
      }

      const results = searchResults.results.slice(0, 5).map((r: any, i: number) => 
        `${i + 1}. ${r.title}\n   Resumen: ${r.description}\n   URL: ${r.url}`
      ).join('\n\n');

      return `Resultados de búsqueda para "${query}":\n\n${results}`;
    } catch (error: any) {
      return `Error en la búsqueda web: ${error.message}`;
    }
  }
};
