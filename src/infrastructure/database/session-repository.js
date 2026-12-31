const { createHash } = require('node:crypto');

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

class SessionRepository {
  constructor(prisma) { this.prisma = prisma; }

  async create({ token, csrfToken, email, expiresAt }) {
    await this.prisma.adminSession.create({
      data: { tokenHash: tokenHash(token), csrfToken, adminEmail: email, expiresAt }
    });
  }

  async find(token) {
    if (!token) return null;
    const session = await this.prisma.adminSession.findFirst({
      where: { tokenHash: tokenHash(token), expiresAt: { gt: new Date() } }
    });
    return session
      ? { email: session.adminEmail, csrfToken: session.csrfToken, expiresAt: session.expiresAt }
      : null;
  }

  async delete(token) {
    if (!token) return;
    await this.prisma.adminSession.deleteMany({ where: { tokenHash: tokenHash(token) } });
  }

  async deleteExpired() {
    await this.prisma.adminSession.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  }
}

module.exports = { SessionRepository };
