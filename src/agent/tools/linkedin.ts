import puppeteer from 'puppeteer';
import { AgentTool } from './index.js';
import { config } from '../../config.js';

export const linkedinTool: AgentTool = {
  definition: {
    type: 'function',
    function: {
      name: 'linkedin_action',
      description: 'Realiza acciones en LinkedIn (login, ver feed, ver perfil). Solo usa esta herramienta si el usuario te pide explícitamente entrar en su LinkedIn.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['get_feed', 'get_profile'],
            description: 'La acción a realizar en LinkedIn.'
          }
        },
        required: ['action']
      }
    }
  },
  execute: async ({ action }) => {
    if (!config.linkedin?.email || !config.linkedin?.password) {
      return "Error: No se han configurado las credenciales de LinkedIn (LINKEDIN_EMAIL y LINKEDIN_PASSWORD).";
    }

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    
    try {
      console.log('Logging into LinkedIn...');
      await page.goto('https://www.linkedin.com/login', { waitUntil: 'networkidle2' });
      await page.type('#username', config.linkedin.email);
      await page.type('#password', config.linkedin.password);
      await page.click('[type="submit"]');
      await page.waitForNavigation({ waitUntil: 'networkidle2' });

      if (action === 'get_feed') {
        const posts = await page.evaluate(() => {
          const postElements = document.querySelectorAll('.feed-shared-update-v2__description-wrapper');
          return Array.from(postElements).slice(0, 5).map(el => el.textContent?.trim());
        });
        await browser.close();
        return `Últimos posts en tu feed:\n${posts.join('\n---\n')}`;
      }

      if (action === 'get_profile') {
        await page.goto('https://www.linkedin.com/feed/', { waitUntil: 'networkidle2' });
        const name = await page.evaluate(() => {
            const el = document.querySelector('.t-16.t-black.t-bold');
            return el?.textContent?.trim();
        });
        await browser.close();
        return `Has iniciado sesión correctamente como: ${name}`;
      }

      await browser.close();
      return "Acción completada con éxito.";

    } catch (error: any) {
      await browser.close();
      return `Error en LinkedIn: ${error.message}`;
    }
  }
};
