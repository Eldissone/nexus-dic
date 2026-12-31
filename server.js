require('dotenv').config();

const { env, validateRuntimeConfig } = require('./src/config/env');
const { createPrismaClient } = require('./src/infrastructure/database/prisma-client');
const { seedAdminAccount, seedDefaults } = require('./src/infrastructure/database/seed');
const { SiteRepository } = require('./src/infrastructure/database/site-repository');
const { SessionRepository } = require('./src/infrastructure/database/session-repository');
const { AdminAccountRepository } = require('./src/infrastructure/database/admin-account-repository');
const { createImageStorage } = require('./src/infrastructure/storage/image-storage');
const { SiteService } = require('./src/application/site-service');
const { AdminSessionService } = require('./src/application/admin-session-service');
const { createApp } = require('./src/interfaces/http/app');

async function start() {
  const prisma = createPrismaClient();
  let siteService = null;
  let adminSessionService = null;

  try {
    if (prisma) {
      validateRuntimeConfig();
      await prisma.$connect();
      await seedDefaults(prisma);
      await seedAdminAccount(prisma, { email: env.adminEmail, password: env.adminPassword });

      const siteRepository = new SiteRepository(prisma);
      siteService = new SiteService(siteRepository, createImageStorage());
      adminSessionService = new AdminSessionService(
        new AdminAccountRepository(prisma),
        new SessionRepository(prisma)
      );
      await adminSessionService.cleanup();
      setInterval(() => adminSessionService.cleanup().catch((error) => console.error('Expired session cleanup failed:', error)), 60 * 60 * 1000)
        .unref();
    } else {
      console.warn('DATABASE_URL not set. The static site is available; the CMS is disabled.');
    }

    const app = createApp({ prisma, siteService, adminSessionService });
    const server = app.listen(env.port, () => {
      console.log(`NEXUS available at http://localhost:${env.port}`);
      console.log(`Backoffice: http://localhost:${env.port}/admin`);
    });

    const shutdown = () => {
      server.close(async () => {
        if (prisma) await prisma.$disconnect();
        process.exit(0);
      });
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    if (prisma) await prisma.$disconnect().catch(() => {});
    throw error;
  }
}

start().catch((error) => {
  console.error('NEXUS startup failed:', error.message);
  process.exitCode = 1;
});
