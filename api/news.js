const ESPN_LEAGUES = [
  { code: 'arg.1', name: 'Liga Profesional' },
  { code: 'arg.2', name: 'Primera Nacional' },
  { code: 'arg.3', name: 'Primera B' },
  { code: 'arg.4', name: 'Primera C' }
];
const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const OLE_URL = 'https://www.ole.com.ar/rss/';
const LPF_URL = 'https://www.ligaprofesional.ar/feed/';
const OLE_ARGENTINE_FOOTBALL_SECTIONS = new Set([
  'futbol-primera', 'futbol-ascenso', 'seleccion-argentina',
  'boca-juniors', 'river-plate', 'independiente', 'independiente-rivadavia',
  'racing', 'san-lorenzo', 'rosario-central', 'estudiantes', 'newells',
  'newells-old-boys', 'velez-sarsfield', 'huracan', 'talleres', 'belgrano',
  'union', 'lanus', 'argentinos-juniors', 'gimnasia', 'central-cordoba',
  'barracas-central', 'defensa-y-justicia', 'instituto', 'platense', 'banfield',
  'sarmiento', 'tigre', 'aldosivi', 'godoy-cruz', 'quilmes', 'ferro-carril-oeste',
  'chacarita-juniors', 'colon', 'atletico-tucuman', 'san-martin-tucuman'
]);
const SOURCE_PRIORITY = { 'LPF oficial': 0, 'Olé': 1, ESPN: 2 };

function respondError(res, status, message) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ error: message });
}

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name) => ({
      amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '
    })[name]);
}

function xmlValue(item, tag) {
  const expression = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  return decodeXml(item.match(expression)?.[1] || '');
}

function stripMarkup(value) {
  return decodeXml(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function allowedOleStory(link) {
  try {
    const url = new URL(link);
    if (url.hostname.replace(/^www\./, '') !== 'ole.com.ar') return false;
    return OLE_ARGENTINE_FOOTBALL_SECTIONS.has(url.pathname.split('/').filter(Boolean)[0]);
  } catch {
    return false;
  }
}

function parseRss(xml, sourceName, isRelevant) {
  return (xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [])
    .map((item) => {
      const headline = stripMarkup(xmlValue(item, 'title'));
      const link = xmlValue(item, 'link').trim();
      const publishedTime = new Date(xmlValue(item, 'pubDate')).getTime();
      const published = Number.isFinite(publishedTime) ? new Date(publishedTime).toISOString() : '';
      const description = stripMarkup(xmlValue(item, 'description'));
      const byline = stripMarkup(xmlValue(item, 'dc:creator') || xmlValue(item, 'author'));
      return {
        id: link,
        headline,
        description,
        published,
        lastModified: published,
        byline,
        sourceName,
        links: { web: { href: link } },
        categories: []
      };
    })
    .filter((article) => article.headline && article.published && article.links.web.href && isRelevant(article));
}

async function fetchWithTimeout(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json, application/rss+xml, application/xml, text/xml' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchEspnLeague(league) {
  const url = `${ESPN_BASE}/${league.code}/news?limit=20&region=ar&lang=es`;
  const content = await fetchWithTimeout(url);
  const payload = JSON.parse(content);
  return (payload.articles || payload.headlines || []).map((article) => ({
    ...article,
    sourceName: 'ESPN',
    leagueName: league.name
  }));
}

async function fetchOle() {
  const xml = await fetchWithTimeout(OLE_URL);
  return parseRss(xml, 'Olé', (article) => allowedOleStory(article.links.web.href));
}

async function fetchLpf() {
  const xml = await fetchWithTimeout(LPF_URL);
  return parseRss(xml, 'LPF oficial', (article) => {
    try {
      return new URL(article.links.web.href).hostname.replace(/^www\./, '') === 'ligaprofesional.ar';
    } catch {
      return false;
    }
  });
}

function mergeArticles(groups) {
  const unique = new Map();
  groups.flat().forEach((article) => {
    const published = new Date(article.published || article.lastModified).getTime();
    const url = article.links?.web?.href;
    if (!article.headline || !url || !Number.isFinite(published) || published > Date.now()) return;

    const titleKey = normalize(article.headline);
    const existing = unique.get(titleKey);
    const priority = SOURCE_PRIORITY[article.sourceName] ?? 9;
    const existingPriority = SOURCE_PRIORITY[existing?.sourceName] ?? 9;
    const existingDate = new Date(existing?.published || existing?.lastModified).getTime() || 0;
    if (!existing || published > existingDate || (published === existingDate && priority < existingPriority)) {
      unique.set(titleKey, article);
    }
  });

  return [...unique.values()]
    .sort((a, b) => new Date(b.published || b.lastModified) - new Date(a.published || a.lastModified))
    .slice(0, 50);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return respondError(res, 405, 'Solo se permite GET.');
  }

  const providers = [
    ...ESPN_LEAGUES.map((league) => ({ name: `ESPN · ${league.name}`, fetch: () => fetchEspnLeague(league) })),
    { name: 'Olé', fetch: fetchOle },
    { name: 'LPF oficial', fetch: fetchLpf }
  ];
  const results = await Promise.allSettled(providers.map((provider) => provider.fetch()));
  const groups = [];
  const unavailable = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      groups.push(result.value);
    } else {
      unavailable.push(providers[index].name);
      console.error(`News source unavailable (${providers[index].name}):`, result.reason);
    }
  });

  const articles = mergeArticles(groups);
  if (articles.length < 10) {
    console.warn(`Only ${articles.length} Argentine football news items were returned by available sources.`);
  }
  if (!articles.length) {
    return respondError(res, 502, 'No se pudieron consultar noticias del fútbol argentino.');
  }

  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  return res.status(200).json({ articles, unavailableSources: unavailable });
};
