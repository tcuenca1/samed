// Servicio externo simulado de interacciones medicamentosas (RF-028, RF-029)
// Hospedado como Vercel Serverless Function para evitar consumo de cuota en Render Free.

const KNOWN_INTERACTIONS = [
  {
    pair: ['warfarina', 'ibuprofeno'],
    severity: 'GRAVE',
    description: 'Riesgo elevado de sangrado gastrointestinal (dato sintetico).',
  },
];

export default function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method Not Allowed' });
    return;
  }

  try {
    const parsed =
      typeof req.body === 'string'
        ? JSON.parse(req.body || '{}')
        : (req.body ?? {});

    const list = Array.isArray(parsed.activeIngredients)
      ? parsed.activeIngredients.map((item) => String(item).toLowerCase())
      : [];

    const matches = KNOWN_INTERACTIONS.filter(
      (item) => list.includes(item.pair[0]) && list.includes(item.pair[1]),
    );

    res.status(200).json({ interactions: matches });
  } catch {
    res.status(400).json({ message: 'JSON invalido' });
  }
}
