const { createOpaqueToken, verifyPassword } = require('../domain/admin-auth');

const SESSION_HOURS = 12;

class AdminSessionService {
  constructor(adminAccountRepository, sessionRepository) {
    this.adminAccountRepository = adminAccountRepository;
    this.sessionRepository = sessionRepository;
  }

  async login(email, password) {
    const suppliedEmail = String(email || '').trim().toLowerCase();
    const suppliedPassword = typeof password === 'string' ? password : '';
    const admin = await this.adminAccountRepository.findPrimary();
    const validPassword = await verifyPassword(suppliedPassword, admin?.passwordHash);
    if (!admin || suppliedEmail !== admin.email || !validPassword) return null;

    const token = createOpaqueToken();
    const csrfToken = createOpaqueToken();
    const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
    await this.sessionRepository.create({ token, csrfToken, email: admin.email, expiresAt });
    return { token, csrfToken, email: admin.email, expiresAt };
  }

  find(token) { return this.sessionRepository.find(token); }
  logout(token) { return this.sessionRepository.delete(token); }
  cleanup() { return this.sessionRepository.deleteExpired(); }
}

module.exports = { AdminSessionService, SESSION_HOURS };
