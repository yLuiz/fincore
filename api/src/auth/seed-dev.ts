import { randomBytes } from 'node:crypto';
import { AppDataSource } from '../db/data-source';
import { hashPassword } from './password';

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'O usuário de teste é permitido somente em desenvolvimento.',
    );
  }
  const email = (process.env.FINANCE_DEV_EMAIL ?? 'teste@fincore.local')
    .trim()
    .toLowerCase();
  const password =
    process.env.FINANCE_DEV_PASSWORD ?? randomBytes(18).toString('base64url');
  if (password.length < 12 || password.length > 128) {
    throw new Error('Escolha uma senha de teste entre 12 e 128 caracteres.');
  }
  await AppDataSource.initialize();
  try {
    const users = await AppDataSource.query<{ id: string }[]>(
      `INSERT INTO users (name, email, password_hash)
       VALUES ('Usuário de teste', $1, $2)
       ON CONFLICT (email) DO NOTHING RETURNING id`,
      [email, await hashPassword(password)],
    );
    if (users.length) {
      console.log(`Usuário de teste criado. E-mail: ${email}`);
      if (!process.env.FINANCE_DEV_PASSWORD)
        console.log(`Senha gerada: ${password}`);
      return;
    }
    console.log(`O usuário ${email} já existe e sua senha foi preservada.`);
  } finally {
    await AppDataSource.destroy();
  }
}

void seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
