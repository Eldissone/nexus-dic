# Backoffice NEXUS

O backoffice usa Node.js, Express, Prisma e PostgreSQL. A separação segue domínio, aplicação, infraestrutura e HTTP. O Prisma schema é a fonte do modelo de dados; as alterações da base são versionadas em `prisma/migrations`.

## Preparar ambiente local

1. Instale as dependências com `npm install`, copie `.env.example` para `.env` e ajuste a ligação PostgreSQL.
2. Inicie a base local com `docker compose up -d postgres`.
3. Defina `ADMIN_EMAIL` e `ADMIN_PASSWORD` no `.env`. Se já estiveres a usar `ADMIN_PASSWORD_HASH` com a palavra-passe em texto simples, essa variável também continua aceite. Usa pelo menos 8 caracteres.
4. Gere o cliente e aplique as migrações:

   ```sh
   npm run db:generate
   npm run db:deploy
   ```

5. Inicie a aplicação com `npm run dev` e abra `http://localhost:3000/admin`.

Na primeira inicialização, o servidor cria as secções e projectos de exemplo sem substituir conteúdo já editado e grava a conta de administrador com a palavra-passe em hash. Também pode executar `npm run db:seed` para repetir esse seed com segurança.

## Conteúdo e imagens

O painel permite editar o hero principal, o hero e as fases de Construção Fácil, projectos e as imagens da galeria. Os uploads são convertidos para WebP. Por omissão ficam em `public/uploads`; para produção, configure um bucket S3 compatível com variáveis `S3_*` e `MEDIA_STORAGE=s3`.

O seed grava a conta de administrador na tabela `admin_accounts` e guarda a palavra-passe como hash scrypt. As sessões são opacas, guardadas na base apenas como hash, com cookie `HttpOnly`, protecção CSRF e limite de tentativas de login.
