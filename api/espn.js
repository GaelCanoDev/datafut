const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer/arg.1';
const NEWS_PATH = '/news?limit=50&region=ar&lang=es';
const newsHandler = require('./news');
const ALLOWED_PATHS = [
  /^\/teams\?limit=100$/,
  /^\/scoreboard\?limit=100$/,
  /^\/news\?limit=50&region=ar&lang=es$/,
  /^\/teams\/\d+\/schedule\?season=\d{4}$/,
  /^\/summary\?event=\d+$/
];

function respondError(res, status, message) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ error: message });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return respondError(res, 405, 'Solo se permite GET.');
  }

  const path = typeof req.query?.path === 'string' ? req.query.path : '';
  if (!ALLOWED_PATHS.some((pattern) => pattern.test(path))) {
    return respondError(res, 400, 'La consulta de datos de ESPN no está permitida.');
  }
  if (path === NEWS_PATH) return newsHandler(req, res);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${ESPN_BASE}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) {
      return respondError(res, 502, `ESPN respondió ${response.status} al consultar los datos.`);
    }

    const payload = await response.json();
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=30');
    return res.status(200).json(payload);
  } catch (error) {
    console.error('ESPN proxy request failed:', error);
    const message = error.name === 'AbortError'
      ? 'ESPN tardó demasiado en responder. Intenta nuevamente.'
      : 'No se pudo conectar con ESPN desde el servidor. Intenta nuevamente.';
    return respondError(res, 502, message);
  } finally {
    clearTimeout(timeout);
  }
};
