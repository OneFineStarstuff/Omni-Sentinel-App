import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const API_SCRIPT = path.join(REPO_ROOT, 'sentinel_vardata_api.py');

function runVardataAction(action: string, payload: Record<string, unknown> = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'python3',
      [API_SCRIPT, '--action', action, '--payload-json', JSON.stringify(payload)],
      { cwd: REPO_ROOT, timeout: 15000, maxBuffer: 10 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error(stderr || err.message));
          return;
        }
        resolve(stdout.trim());
      }
    );
  });
}

function readRequestBody(req: NodeJS.ReadableStream): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += String(chunk);
    });
    req.on('end', () => {
      if (!data.trim()) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(data);
        resolve(typeof parsed === 'object' && parsed !== null ? parsed : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function createVardataMiddlewarePlugin(): Plugin {
  const registerMiddleware = (middlewares: any) => {
    middlewares.use('/api/vardata', async (req: any, res: any, next: any) => {
      const urlPath = (req.url || '/').split('?')[0].replace(/\/+$/, '') || '/';
      const method = (req.method || 'GET').toUpperCase();

      const sendJson = (status: number, body: string) => {
        res.statusCode = status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      };

      try {
        if (method === 'GET' && urlPath === '/health') {
          sendJson(
            200,
            JSON.stringify({ status: 'ok', service: 'vite-vardata-bridge', timestamp: new Date().toISOString() })
          );
          return;
        }
        if (method === 'GET' && urlPath === '/overview') {
          sendJson(200, await runVardataAction('overview'));
          return;
        }
        if (method === 'GET' && urlPath === '/worm-validation') {
          sendJson(200, await runVardataAction('worm-validation'));
          return;
        }
        if (method === 'GET' && urlPath === '/tee-status') {
          sendJson(200, await runVardataAction('tee-status'));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/worm-commit') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('worm-commit', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/run-validator') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('run-validator', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/tee-restore') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('tee-restore', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/remediate/tee-simulate-mismatch') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('tee-simulate-mismatch', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/alerts/ack') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('ack-alert', payload));
          return;
        }
        if (method === 'GET' && urlPath === '/gsri-monitor') {
          sendJson(200, await runVardataAction('gsri-monitor'));
          return;
        }
        if (method === 'GET' && urlPath === '/schedule-verification') {
          sendJson(200, await runVardataAction('schedule-verification'));
          return;
        }
        if (method === 'POST' && urlPath === '/monitor/evaluate') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('evaluate-gsri-monitor', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/monitor/verify-worm-tee') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('verify-worm-tee', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/test-delivery') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-test-delivery', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/batch-test') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-batch-test', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/verify-hmac') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-verify-hmac', payload));
          return;
        }
        if (method === 'POST' && urlPath === '/webhook/test-replay') {
          const payload = await readRequestBody(req);
          sendJson(200, await runVardataAction('webhook-test-replay', payload));
          return;
        }
        next();
      } catch (error: any) {
        sendJson(
          500,
          JSON.stringify({ error: error?.message || 'Failed to invoke vardata backend API' })
        );
      }
    });
  };

  return {
    name: 'sentinel-vardata-api-middleware',
    configureServer(server) {
      registerMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      registerMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), createVardataMiddlewarePlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('recharts')) return 'vendor-recharts';
          if (id.includes('d3')) return 'vendor-d3';
          if (id.includes('jspdf') || id.includes('html2canvas') || id.includes('canvg')) return 'vendor-pdf';
          if (id.includes('framer-motion')) return 'vendor-motion';
          if (id.includes('firebase')) return 'vendor-firebase';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
            return 'vendor-react';
          }
          if (id.includes('rxjs') || id.includes('ajv') || id.includes('fuse.js')) {
            return 'vendor-utils';
          }
        },
      },
    },
  },
});