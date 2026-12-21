import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

function expressApiPlugin(): Plugin {
  return {
    name: 'express-api-plugin',
    configureServer(server) {
      server.middlewares.use('/api/generate', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => {
          body += chunk.toString();
        });

        req.on('end', async () => {
          try {
            const data = JSON.parse(body || '{}');
            const prompt = data.prompt || 'Hello Gemini!';
            const systemInstruction = data.systemInstruction || 'You are a helpful creative AI assistant.';
            const modelName = data.model || 'gemini-3.6-flash';

            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                text: `[Demo Mode - GEMINI_API_KEY is not configured yet]\n\nReceived prompt: "${prompt}"\n\nTo enable live AI generation, configure your GEMINI_API_KEY in the Secrets panel.`
              }));
              return;
            }

            const ai = new GoogleGenAI({
              apiKey,
              httpOptions: {
                headers: {
                  'User-Agent': 'aistudio-build',
                },
              },
            });

            const response = await ai.models.generateContent({
              model: modelName,
              contents: prompt,
              config: {
                systemInstruction,
              },
            });

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ text: response.text || 'No response generated.' }));
          } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Failed to generate content' }));
          }
        });
      });

      server.middlewares.use('/api/download-zip', async (req, res) => {
        const fs = await import('fs');
        const zipPath = path.resolve(__dirname, 'public/Rangpur-College-Project.zip');
        if (fs.existsSync(zipPath)) {
          const stat = fs.statSync(zipPath);
          res.writeHead(200, {
            'Content-Type': 'application/zip',
            'Content-Length': stat.size,
            'Content-Disposition': 'attachment; filename="Rangpur-College-Project.zip"',
          });
          fs.createReadStream(zipPath).pipe(res);
        } else {
          res.statusCode = 404;
          res.end('Zip file not found');
        }
      });

      server.middlewares.use('/api/download-hosting-zip', async (req, res) => {
        const fs = await import('fs');
        const zipPath = path.resolve(__dirname, 'public/Rangpur-College-Domain-Hosting-Ready.zip');
        if (fs.existsSync(zipPath)) {
          const stat = fs.statSync(zipPath);
          res.writeHead(200, {
            'Content-Type': 'application/zip',
            'Content-Length': stat.size,
            'Content-Disposition': 'attachment; filename="Rangpur-College-Domain-Hosting-Ready.zip"',
          });
          fs.createReadStream(zipPath).pipe(res);
        } else {
          res.statusCode = 404;
          res.end('Hosting zip file not found');
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), expressApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
