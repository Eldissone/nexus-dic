const { hashPassword } = require('../src/domain/admin-auth');

if (!process.stdin.isTTY || !process.stdin.setRawMode) {
  console.error('Execute este comando num terminal interactivo para inserir a palavra-passe em segurança.');
  process.exit(1);
}

let password = '';
let finished = false;
process.stdin.setEncoding('utf8');
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdout.write('Nova palavra-passe de administrador (mínimo 12 caracteres): ');

process.stdin.on('data', async (input) => {
  if (finished) return;
  for (const character of input) {
    if (character === '\u0003') {
      process.stdout.write('\nCancelado.\n');
      process.exit(130);
    }
    if (character === '\r' || character === '\n') {
      if (input.length > 1) continue;
      finished = true;
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      if (password.length < 8) {
        console.error('A palavra-passe precisa de pelo menos 12 caracteres.');
        process.exit(1);
      }
      try {
        const hash = await hashPassword(password);
        password = '';
        console.log(`ADMIN_PASSWORD_HASH=${hash}`);
      } catch (error) {
        password = '';
        console.error(`Não foi possível gerar o hash: ${error.message}`);
        process.exitCode = 1;
      }
      return;
    }
    if (character === '\u007f' || character === '\b') {
      if (password.length) {
        password = password.slice(0, -1);
        process.stdout.write('\b \b');
      }
      continue;
    }
    if (character >= ' ') {
      password += character;
      process.stdout.write('*');
    }
  }
});
