const fs = require('node:fs/promises');
const path = require('node:path');
const { PutObjectCommand, DeleteObjectCommand, S3Client } = require('@aws-sdk/client-s3');
const { env } = require('../../config/env');

class LocalImageStorage {
  constructor(directory) { this.directory = directory; }

  async save(key, buffer) {
    await fs.mkdir(this.directory, { recursive: true });
    await fs.writeFile(path.join(this.directory, key), buffer, { flag: 'wx' });
    return `/uploads/${key}`;
  }

  async delete(key) {
    await fs.rm(path.join(this.directory, path.basename(key)), { force: true });
  }
}

class S3ImageStorage {
  constructor() {
    this.client = new S3Client({
      region: env.s3Region,
      endpoint: env.s3Endpoint || undefined,
      forcePathStyle: Boolean(env.s3Endpoint),
      credentials: { accessKeyId: env.s3AccessKeyId, secretAccessKey: env.s3SecretAccessKey }
    });
  }

  async save(key, buffer) {
    await this.client.send(new PutObjectCommand({
      Bucket: env.s3Bucket,
      Key: key,
      Body: buffer,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable'
    }));
    return `${env.s3PublicBaseUrl}/${key}`;
  }

  async delete(key) {
    await this.client.send(new DeleteObjectCommand({ Bucket: env.s3Bucket, Key: key }));
  }
}

function createImageStorage() {
  return env.mediaStorage === 's3' ? new S3ImageStorage() : new LocalImageStorage(env.uploadDirectory);
}

module.exports = { createImageStorage };
