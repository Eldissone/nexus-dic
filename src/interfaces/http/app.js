const express = require('express');
const helmet = require('helmet');
const multer = require('multer');
const path = require('node:path');
const { env } = require('../../config/env');
const { CATEGORIES } = require('../../domain/content');

const COOKIE_NAME = 'nexus_admin_session';
const COOKIE_MAX_AGE = 12 * 60 * 60;
const loginAttempts = new Map();

function createApp({ prisma, siteService, adminSessionService }) {
  const app = express();
  const publicDirectory = path.join(__dirname, '..', '..', '..', 'public');
  const adminPage = path.join(publicDirectory, 'admin', 'index.html');

  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  }));
  app.use(express.json({ limit: '48kb' }));
  app.use('/api/admin', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_request, response) => {
    response.json({ ok: true, databaseConfigured: Boolean(prisma) });
  });

  app.get('/api/site', async (_request, response) => {
    if (!prisma) return response.status(503).json({ error: 'PostgreSQL ainda não está configurado.' });
    response.set('Cache-Control', 'no-store');
    response.json(await siteService.getPublicSite());
  });

  app.get('/api/admin/session', async (request, response) => {
    if (!prisma || !adminSessionService) return response.status(503).json({ error: 'Configure PostgreSQL e a conta de administrador.' });
    const session = await adminSessionService.find(readCookie(request, COOKIE_NAME));
    response.set('Cache-Control', 'no-store');
    response.json(session
      ? { authenticated: true, email: session.email, csrfToken: session.csrfToken, expiresAt: session.expiresAt }
      : { authenticated: false });
  });

  app.post('/api/admin/login', async (request, response) => {
    if (!prisma || !adminSessionService) return response.status(503).json({ error: 'Configure PostgreSQL e a conta de administrador.' });
    const ip = request.ip || request.socket.remoteAddress || 'unknown';
    const now = Date.now();
    for (const [address, state] of loginAttempts) {
      if (state.startedAt <= now - 15 * 60 * 1000 && state.lockedUntil <= now) loginAttempts.delete(address);
    }
    const attempt = loginAttempts.get(ip);
    if (attempt && attempt.lockedUntil > now) {
      response.set('Retry-After', String(Math.ceil((attempt.lockedUntil - now) / 1000)));
      return response.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' });
    }

    const session = await adminSessionService.login(request.body?.email, request.body?.password);
    if (!session) {
      const previousCount = attempt && attempt.startedAt > now - 15 * 60 * 1000 ? attempt.count : 0;
      const count = previousCount + 1;
      loginAttempts.set(ip, {
        count,
        startedAt: attempt?.startedAt || now,
        lockedUntil: count >= 5 ? now + 15 * 60 * 1000 : 0
      });
      return response.status(count >= 5 ? 429 : 401).json({ error: 'Email ou palavra-passe incorrectos.' });
    }

    loginAttempts.delete(ip);
    setSessionCookie(response, session.token);
    response.json({ authenticated: true, email: session.email, csrfToken: session.csrfToken, expiresAt: session.expiresAt });
  });

  const requireAdmin = async (request, response, next) => {
    if (!prisma || !adminSessionService) return response.status(503).json({ error: 'PostgreSQL ou administrador não configurado.' });
    try {
      const session = await adminSessionService.find(readCookie(request, COOKIE_NAME));
      if (!session) return response.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)
        && request.get('x-csrf-token') !== session.csrfToken) {
        return response.status(403).json({ error: 'A sessão expirou. Actualize a página e tente novamente.' });
      }
      request.adminSession = session;
      next();
    } catch (error) {
      next(error);
    }
  };

  app.post('/api/admin/logout', requireAdmin, async (request, response) => {
    await adminSessionService.logout(readCookie(request, COOKIE_NAME));
    clearSessionCookie(response);
    response.json({ authenticated: false });
  });

  app.get('/api/admin/sections', requireAdmin, async (_request, response) => {
    response.json({ sections: await siteService.getSections() });
  });

  app.put('/api/admin/sections/:sectionKey', requireAdmin, async (request, response) => {
    response.json({ section: await siteService.saveSection(request.params.sectionKey, request.body) });
  });

  app.get('/api/admin/projects', requireAdmin, async (_request, response) => {
    response.json({ projects: await siteService.listProjects(), categories: CATEGORIES });
  });

  app.post('/api/admin/projects', requireAdmin, async (request, response) => {
    response.status(201).json({ project: await siteService.createProject(request.body) });
  });

  app.put('/api/admin/projects/:id', requireAdmin, async (request, response) => {
    const project = await siteService.updateProject(request.params.id, request.body);
    if (!project) return response.status(404).json({ error: 'Projecto não encontrado.' });
    response.json({ project });
  });

  app.delete('/api/admin/projects/:id', requireAdmin, async (request, response) => {
    if (!await siteService.deleteProject(request.params.id)) return response.status(404).json({ error: 'Projecto não encontrado.' });
    response.status(204).end();
  });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 12 * 1024 * 1024, files: 1 },
    fileFilter: (_request, file, callback) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      callback(allowed.includes(file.mimetype) ? null : new Error('Use uma imagem JPEG, PNG ou WebP.'), allowed.includes(file.mimetype));
    }
  });

  app.post('/api/admin/media', requireAdmin, upload.single('image'), async (request, response) => {
    const media = await siteService.processUpload(request.file);
    response.status(201).json({ media });
  });

  app.get('/api/admin/media', requireAdmin, async (_request, response) => {
    response.json({ media: await siteService.listMedia() });
  });

  app.delete('/api/admin/media/:id', requireAdmin, async (request, response) => {
    const result = await siteService.deleteMedia(request.params.id);
    if (!result.found) return response.status(404).json({ error: 'Imagem não encontrada.' });
    if (result.referenced) return response.status(409).json({ error: 'A imagem ainda está usada numa secção ou projecto.' });
    response.status(204).end();
  });

  app.post('/api/admin/projects/:id/images', requireAdmin, upload.single('image'), async (request, response) => {
    const image = await siteService.addProjectImage(request.params.id, request.file, request.body || {});
    if (!image) return response.status(404).json({ error: 'Projecto não encontrado.' });
    response.status(201).json({ image });
  });

  app.put('/api/admin/projects/:id/images/:imageId', requireAdmin, async (request, response) => {
    const image = await siteService.updateProjectImage(request.params.id, request.params.imageId, request.body);
    if (!image) return response.status(404).json({ error: 'Imagem do projecto não encontrada.' });
    response.json({ image });
  });

  app.delete('/api/admin/projects/:id/images/:imageId', requireAdmin, async (request, response) => {
    if (!await siteService.deleteProjectImage(request.params.id, request.params.imageId)) {
      return response.status(404).json({ error: 'Imagem do projecto não encontrada.' });
    }
    response.status(204).end();
  });

  app.get('/admin', (_request, response) => response.sendFile(adminPage));
  app.use(express.static(publicDirectory, {
    maxAge: env.isProduction ? '1h' : 0,
    setHeaders(response, filePath) {
      if (filePath.includes(`${path.sep}uploads${path.sep}`)) {
        response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    }
  }));
  app.get('/', (_request, response) => response.sendFile(path.join(publicDirectory, 'index.html')));

  app.use((error, _request, response, _next) => {
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'A imagem ultrapassa o limite de 12 MB.' : 'Não foi possível processar o envio.';
      return response.status(400).json({ error: message });
    }
    if (error?.code === 'P2002') return response.status(409).json({ error: 'Já existe um registo com este identificador.' });
    if (error?.code === 'P2023' || error?.code === 'P2025') return response.status(400).json({ error: 'Identificador inválido ou registo inexistente.' });
    if (error instanceof Error && !error.code && !error.stack?.includes('node_modules')) {
      return response.status(400).json({ error: error.message });
    }
    console.error('Erro HTTP:', error);
    response.status(500).json({ error: 'O servidor não conseguiu concluir o pedido.' });
  });

  return app;
}

function readCookie(request, name) {
  const prefix = `${name}=`;
  const entry = (request.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
  if (!entry) return '';
  try { return decodeURIComponent(entry.slice(prefix.length)); } catch { return ''; }
}

function setSessionCookie(response, token) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Max-Age=${COOKIE_MAX_AGE}`,
    'Path=/api/admin',
    'HttpOnly',
    'SameSite=Strict'
  ];
  if (env.isProduction) parts.push('Secure');
  response.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(response) {
  const parts = [`${COOKIE_NAME}=`, 'Max-Age=0', 'Path=/api/admin', 'HttpOnly', 'SameSite=Strict'];
  if (env.isProduction) parts.push('Secure');
  response.setHeader('Set-Cookie', parts.join('; '));
}

module.exports = { createApp };
