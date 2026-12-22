import "dotenv/config";
import * as argon2 from "argon2";
import { Pool } from "pg";

async function main() {
  const email = process.env.ADMIN_EMAIL || "admin@greenbells.in";
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || "Green Bells Admin";

  if (!password || password.length < 10) {
    throw new Error("Set ADMIN_PASSWORD env var (at least 10 characters)");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const hash = await argon2.hash(password, { type: argon2.argon2id });

  await pool.query(
    `INSERT INTO users (role, name, email, password_hash, mfa_enabled)
     VALUES ('ADMIN', $1, $2, $3, FALSE)
     ON CONFLICT ((LOWER(email))) WHERE email IS NOT NULL
     DO UPDATE SET password_hash = EXCLUDED.password_hash, name = EXCLUDED.name, is_active = TRUE`,
    [name, email, hash],
  );
  await pool.end();
  console.log(`Admin account ready: ${email} (enable 2FA via POST /api/v1/auth/admin/mfa/setup)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
