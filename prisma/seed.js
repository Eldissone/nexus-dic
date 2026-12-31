require('dotenv').config();

const { PrismaClient } = require('@prisma/client');
const { seedDefaults } = require('../src/infrastructure/database/seed');

const prisma = new PrismaClient();

seedDefaults(prisma)
  .then(() => console.log('Conteúdo inicial carregado.'))
  .catch((error) => {
    console.error('Não foi possível carregar o conteúdo inicial:', error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
