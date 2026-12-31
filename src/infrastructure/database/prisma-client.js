const { PrismaClient } = require('@prisma/client');
const { env } = require('../../config/env');

function createPrismaClient() {
  if (!env.databaseUrl) return null;
  return new PrismaClient({ log: env.isProduction ? ['error'] : ['warn', 'error'] });
}

module.exports = { createPrismaClient };
