const CACHE_DURATION_MS = 60 * 1000;
const RESPONSE_CACHE = new Map();
const BOOKMAKER_PRIORITY = [
  'bet365',
  'betano',
  'betfair',
  'pinnacle',
  'williamhill',
  'unibet',
  '1xbet',
  'draftkings',
  'fanduel',
  'betmgm',
  'bovada'
];

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function readOutcome(outcomes, name, draw = false) {
  const expected = normalize(name);
  const outcome = outcomes.find((item) => {
    const actual = normalize(item.name);
    return draw
      ? ['draw', 'tie', 'empate'].includes(actual)
      : actual === expected;
  });
  return Number.isFinite(outcome?.price) ? outcome.price : null;
}

function respondError(res, status, message) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ error: message });
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return respondError(res, 405, 'Solo se permite GET.');
  }

  const apiKey = process.env.THE_ODDS_API_KEY;
  if (!apiKey) {
    return respondError(res, 503, 'Cuotas externas no configuradas: falta THE_ODDS_API_KEY en las variables de entorno de Vercel.');
  }

  const home = String(req.query?.home || '').trim();
  const away = String(req.query?.away || '').trim();
  const commenceTime = String(req.query?.commenceTime || '').trim();
  const targetTime = Date.parse(commenceTime);
  if (!home || !away || home.length > 100 || away.length > 100 || !Number.isFinite(targetTime)) {
    return respondError(res, 400, 'Se requieren los equipos local, visitante y la fecha ISO del partido.');
  }
  if (normalize(home) === normalize(away)) {
    return respondError(res, 400, 'Los equipos local y visitante deben ser diferentes.');
  }
  if (targetTime < Date.now() - 4 * 60 * 60 * 1000 || targetTime > Date.now() + 16 * 24 * 60 * 60 * 1000) {
    return respondError(res, 400, 'La fecha del partido está fuera del rango admitido para cuotas próximas.');
  }

  const cacheKey = `${normalize(home)}:${normalize(away)}:${commenceTime}`;
  const cached = RESPONSE_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < CACHE_DURATION_MS) {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=30');
    return res.status(200).json(cached.payload);
  }

  const url = new URL('https://api.the-odds-api.com/v4/sports/soccer_argentina_primera_division/odds/');
  url.searchParams.set('regions', 'uk,eu,us,au');
  url.searchParams.set('markets', 'h2h');
  url.searchParams.set('oddsFormat', 'decimal');
  url.searchParams.set('dateFormat', 'iso');

  try {
    const response = await fetch(url, { headers: { 'x-api-key': apiKey } });
    if (!response.ok) {
      const message = response.status === 401 || response.status === 403
        ? 'The Odds API rechazó la clave o el plan configurado.'
        : response.status === 429
          ? 'The Odds API alcanzó el límite de solicitudes del plan.'
          : `The Odds API respondió ${response.status}.`;
      return respondError(res, 502, message);
    }

    const events = await response.json();
    if (!Array.isArray(events)) {
      return respondError(res, 502, 'The Odds API devolvió un formato de eventos inesperado.');
    }
    const expectedHome = normalize(home);
    const expectedAway = normalize(away);
    const event = events.find((item) => {
      const sameTeams = normalize(item.home_team) === expectedHome && normalize(item.away_team) === expectedAway;
      const eventTime = Date.parse(item.commence_time);
      return sameTeams && Number.isFinite(eventTime) && Math.abs(eventTime - targetTime) <= 36 * 60 * 60 * 1000;
    });

    const bookmakers = (event?.bookmakers || []).map((bookmaker) => {
      const market = (bookmaker.markets || []).find((item) => item.key === 'h2h');
      if (!market) return null;
      return {
        key: bookmaker.key,
        name: bookmaker.title || bookmaker.key,
        updatedAt: bookmaker.last_update || null,
        home: readOutcome(market.outcomes || [], event.home_team),
        draw: readOutcome(market.outcomes || [], 'Draw', true),
        away: readOutcome(market.outcomes || [], event.away_team)
      };
    }).filter(Boolean);

    const priority = (bookmaker) => {
      const index = BOOKMAKER_PRIORITY.indexOf(normalize(bookmaker.key).replace(/\s/g, ''));
      return index < 0 ? BOOKMAKER_PRIORITY.length : index;
    };
    bookmakers.sort((left, right) => priority(left) - priority(right) || left.name.localeCompare(right.name));

    const payload = {
      source: 'The Odds API',
      updatedAt: new Date().toISOString(),
      providers: bookmakers.slice(0, 10)
    };
    RESPONSE_CACHE.set(cacheKey, { payload, createdAt: Date.now() });
    if (RESPONSE_CACHE.size > 100) {
      const oldestKey = RESPONSE_CACHE.keys().next().value;
      RESPONSE_CACHE.delete(oldestKey);
    }
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=30');
    return res.status(200).json(payload);
  } catch (error) {
    console.error('The Odds API request failed:', error);
    return respondError(res, 502, 'No se pudo consultar The Odds API. Intentá nuevamente más tarde.');
  }
};
