const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const oddsHandler = require('./api/odds');
const espnHandler = require('./api/espn');
const newsHandler = require('./api/news');

const port = Number(process.env.PORT) || 3000;
const indexPath = path.join(__dirname, 'index.html');
const apiHandlers = new Map([
  ['/api/espn', espnHandler],
  ['/api/news', newsHandler],
  ['/api/odds', oddsHandler]
]);

function allowLocalOrigin(response, origin) {
  const isLocalOrigin = origin === 'null'
    || /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin || '');
  if (isLocalOrigin) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
  }
  return isLocalOrigin;
}

function createApiResponse(response, origin) {
  allowLocalOrigin(response, origin);
  return {
    setHeader(name, value) {
      response.setHeader(name, value);
    },
    status(code) {
      response.statusCode = code;
      return this;
    },
    json(payload) {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.end(JSON.stringify(payload));
      return this;
    }
  };
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || '127.0.0.1'}`);
  const apiHandler = apiHandlers.get(url.pathname);
  if (apiHandler) {
    if (request.method === 'OPTIONS' && allowLocalOrigin(response, request.headers.origin)) {
      response.statusCode = 204;
      response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      response.end();
      return;
    }

    const query = Object.fromEntries(url.searchParams.entries());
    try {
      await apiHandler({ method: request.method, query }, createApiResponse(response, request.headers.origin));
    } catch (error) {
      console.error('Local API request failed:', error);
      if (!response.headersSent) {
        response.statusCode = 500;
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(JSON.stringify({ error: 'Falló la solicitud local de datos.' }));
      }
    }
    return;
  }

  if (request.method !== 'GET' || !['/', '/index.html'].includes(url.pathname)) {
    response.statusCode = request.method === 'GET' ? 404 : 405;
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    response.end(request.method === 'GET' ? 'Not found' : 'Method not allowed');
    return;
  }

  fs.readFile(indexPath, (error, html) => {
    if (error) {
      console.error('Unable to read index.html:', error);
      response.statusCode = 500;
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.end('No se pudo cargar index.html.');
      return;
    }
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(html);
  });
});

server.on('error', (error) => {
  console.error(`No se pudo iniciar el servidor local en el puerto ${port}:`, error.message);
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`elDataFut listo en http://127.0.0.1:${port}`);
});
