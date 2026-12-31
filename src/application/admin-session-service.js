const { createOpaqueToken, verifyPassword } = require('../domain/admin-auth');

const SESSION_HOURS = 12;

class AdminSessionService {
  constructor(sessionRepository, { email, passwordHash }) {
    this.sessionRepository = sessionRepository;
    this.email = email;
    this.passwordHash = passwordHash;
  }

  async login(email, password) {
    const suppliedEmail = String(email || '').trim().toLowerCase();
    const suppliedPassword = typeof password === 'string' ? password : '';
    const validPassword = await verifyPassword(suppliedPassword, this.passwordHash);
    if (suppliedEmail !== this.email || !validPassword) return null;

    const token = createOpaqueToken();
    const csrfToken = createOpaqueToken();
    const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
    await this.sessionRepository.create({ token, csrfToken, email: this.email, expiresAt });
    return { token, csrfToken, email: this.email, expiresAt };
  }

  find(token) { return this.sessionRepository.find(token); }
  logout(token) { return this.sessionRepository.delete(token); }
  cleanup() { return this.sessionRepository.deleteExpired(); }
}

module.exports = { AdminSessionService, SESSION_HOURS };
