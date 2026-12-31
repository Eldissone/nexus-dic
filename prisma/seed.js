require('dotenv').config();

const { PrismaClient } = require('@prisma/client');
const { seedAdminAccount, seedDefaults } = require('../src/infrastructure/database/seed');
const { env, validateRuntimeConfig } = require('../src/config/env');

const prisma = new PrismaClient();

validateRuntimeConfig();

Promise.all([
  seedDefaults(prisma),
  seedAdminAccount(prisma, { email: env.adminEmail, password: env.adminPassword })
])
  .then(() => console.log('Conteúdo inicial carregado.'))
  .catch((error) => {
    console.error('Não foi possível carregar o conteúdo inicial:', error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
