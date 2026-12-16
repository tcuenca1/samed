import http from 'node:http';

const PORT = Number(process.env.PORT ?? 4020);
const FAIL_MODE = process.env.INTERACTIONS_FAIL_MODE ?? 'ok';

const KNOWN_INTERACTIONS = [
  {
    pair: ['warfarina', 'ibuprofeno'],
    severity: 'GRAVE',
    description: 'Riesgo elevado de sangrado gastrointestinal (dato sintetico).',
  },
];

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', mode: FAIL_MODE }));
    return;
  }

  if (req.method === 'POST' && req.url === '/interactions/check') {
    if (FAIL_MODE === 'error') {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Servicio simulado no disponible' }));
      return;
    }
    if (FAIL_MODE === 'timeout') {
      setTimeout(() => {
        res.writeHead(504, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Timeout simulado' }));
      }, 6000);
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const list = Array.isArray(parsed.activeIngredients)
          ? parsed.activeIngredients.map((s) => String(s).toLowerCase())
          : [];
        const matches = KNOWN_INTERACTIONS.filter(
          (item) => list.includes(item.pair[0]) && list.includes(item.pair[1]),
        );
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ interactions: matches }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'JSON invalido' }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: 'Not Found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(JSON.stringify({ level: 'info', service: 'interactions-mock', port: PORT, mode: FAIL_MODE }));
});
