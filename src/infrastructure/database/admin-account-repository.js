class AdminAccountRepository {
  constructor(prisma) { this.prisma = prisma; }

  findPrimary() {
    return this.prisma.adminAccount.findUnique({ where: { id: 'primary' } });
  }
}

module.exports = { AdminAccountRepository };
