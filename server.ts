import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

interface ExtractedLabel {
  cargaNumber: string;
  loja: string;
  setor: string;
  empresa: string;
  labelDate: string;
  labelTimestamp: string;
  confidenceNote: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-label', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'Imagem não enviada.' });
        return;
      }

      const normalizedMime =
        typeof mimeType === 'string' && ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())
          ? mimeType.toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : mimeType.toLowerCase()
          : 'image/jpeg';

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
      if (!cleanBase64 || cleanBase64.length > 10_000_000) {
        res.status(400).json({ error: 'Imagem inválida ou muito grande (máximo ~7 MB).' });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch {
        res.status(503).json({
          error:
            'Chave GEMINI_API_KEY não configurada. Adicione-a em Settings > Secrets ou preencha os campos manualmente.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Você é um especialista em leitura de etiquetas logísticas e de paletes no Brasil. ' +
          'Extraia com máxima precisão o número da carga/lote (ex: M301128, código próximo ao QR/DataMatrix ou código de barras), ' +
          'a loja ou destino (ex: LOJA 95), o setor/operação (ex: SORTER, EXPEDIÇÃO), a empresa emissora (ex: COMERCIAL ZAFFARI LTDA), ' +
          'a data convertida para YYYY-MM-DD (ex: 29/12/2026 -> 2026-12-29) e o carimbo completo de data/hora impresso na etiqueta. ' +
          'Se algum campo não estiver visível na foto, retorne string vazia.',
        input: [
          {
            type: 'image',
            mime_type: normalizedMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: 'Leia esta etiqueta logística e extraia os campos estruturados.',
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              cargaNumber: {
                type: 'string',
                description: 'Código ou número da carga na etiqueta (ex: M301128).',
              },
              loja: {
                type: 'string',
                description: 'Nome ou número da loja/destino (ex: LOJA 95).',
              },
              setor: {
                type: 'string',
                description: 'Setor ou tipo de operação (ex: SORTER).',
              },
              empresa: {
                type: 'string',
                description: 'Nome da empresa na etiqueta (ex: COMERCIAL ZAFFARI LTDA).',
              },
              labelDate: {
                type: 'string',
                description: 'Data impressa convertida para YYYY-MM-DD, ou vazio se ausente.',
              },
              labelTimestamp: {
                type: 'string',
                description: 'Texto exato de data e hora impresso (ex: 29/12/2026 07:26:03).',
              },
              confidenceNote: {
                type: 'string',
                description: 'Observação curta em português sobre a leitura.',
              },
            },
            required: [
              'cargaNumber',
              'loja',
              'setor',
              'empresa',
              'labelDate',
              'labelTimestamp',
              'confidenceNote',
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Não foi possível extrair texto da etiqueta. Preencha os dados manualmente.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Partial<ExtractedLabel>;
      res.json({
        cargaNumber: String(parsed.cargaNumber ?? '').trim().slice(0, 40),
        loja: String(parsed.loja ?? '').trim().slice(0, 80),
        setor: String(parsed.setor ?? '').trim().slice(0, 80),
        empresa: String(parsed.empresa ?? '').trim().slice(0, 100),
        labelDate: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.labelDate ?? '').trim())
          ? String(parsed.labelDate ?? '').trim()
          : '',
        labelTimestamp: String(parsed.labelTimestamp ?? '').trim().slice(0, 40),
        confidenceNote: String(parsed.confidenceNote ?? '').trim().slice(0, 160),
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Erro desconhecido';
      console.error('Error analyzing label:', message);

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Chave Gemini inválida ou sem permissão. Verifique em Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Limite de leitura atingido no momento. Preencha manualmente ou tente novamente.',
        });
        return;
      }

      res.status(500).json({
        error: 'Falha ao ler a etiqueta com IA. Você ainda pode preencher os dados manualmente.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ConfereCarga server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
