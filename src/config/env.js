const path = require('node:path');

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT || '3000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD_HASH ?? '',
  mediaStorage: process.env.MEDIA_STORAGE || 'local',
  uploadDirectory: path.join(__dirname, '..', '..', 'public', 'uploads'),
  s3Bucket: process.env.S3_BUCKET || '',
  s3Region: process.env.S3_REGION || 'auto',
  s3Endpoint: process.env.S3_ENDPOINT || '',
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || '',
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  s3PublicBaseUrl: (process.env.S3_PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  isProduction: process.env.NODE_ENV === 'production'
};

function validateRuntimeConfig() {
  if (!env.databaseUrl) return;
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error('Configure ADMIN_EMAIL e ADMIN_PASSWORD antes de iniciar o backoffice.');
  }
  if (env.adminPassword.length < 8) {
    throw new Error('A palavra-passe de administrador precisa de pelo menos 8 caracteres.');
  }
  if (env.mediaStorage === 's3') {
    const required = ['s3Bucket', 's3AccessKeyId', 's3SecretAccessKey', 's3PublicBaseUrl'];
    const missing = required.filter((key) => !env[key]);
    if (missing.length) throw new Error(`Configuração S3 incompleta: ${missing.join(', ')}.`);
  } else if (env.mediaStorage !== 'local') {
    throw new Error('MEDIA_STORAGE precisa ser "local" ou "s3".');
  }
}

module.exports = { env, validateRuntimeConfig };
