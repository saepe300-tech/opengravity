// @ts-ignore
import weather from 'weather-js';
import { AgentTool } from './index.js';

export const weatherTool: AgentTool = {
  definition: {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Obtiene el clima actual y el pronóstico para una ubicación específica (ciudad, país).',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'string',
            description: 'La ubicación para la cual obtener el clima (ej. "Malaga, Spain")'
          }
        },
        required: ['location']
      }
    }
  },
  execute: async ({ location }) => {
    return new Promise((resolve) => {
      // @ts-ignore
      weather.find({ search: location, degreeType: 'C' }, (err: any, result: any) => {
        if (err || !result || result.length === 0) {
          resolve(`No se pudo encontrar el clima para "${location}". Intenta con un nombre de ciudad más específico.`);
          return;
        }

        const data = result[0];
        const current = data.current;
        const forecast = data.forecast;
        
        let output = `Clima actual en ${data.location.name}:\n`;
        output += `🌡️ Temperatura: ${current.temperature}°C (Sensación: ${current.feelslike}°C)\n`;
        output += `☁️ Condición: ${current.skytext}\n`;
        output += `💧 Humedad: ${current.humidity}%\n`;
        output += `💨 Viento: ${current.winddisplay}\n\n`;
        
        output += `Pronóstico para mañana:\n`;
        const tomorrow = forecast[1];
        if (tomorrow) {
          output += `📅 ${tomorrow.day}: ${tomorrow.skytextlow}/${tomorrow.skytexthigh} (${tomorrow.low}-${tomorrow.high}°C)`;
        }

        resolve(output);
      });
    });
  }
};
