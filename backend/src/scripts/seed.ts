import { connectDb, disconnectDb } from '../config/db.js';
import { Organization, Template, User } from '../models/index.js';
import { hashPassword } from '../services/authService.js';
import { env } from '../config/env.js';

/** Dev-only helper: creates one organization and an admin you can sign in with. Refuses to run in production. */
async function main() {
  if (env().NODE_ENV === 'production') throw new Error('seed is disabled in production');
  await connectDb();
  const email = process.env.SEED_EMAIL ?? 'admin@example.com';
  const password = process.env.SEED_PASSWORD ?? 'change-me-please-123';
  if (await User.exists({ email })) { console.log(`User ${email} already exists`); return; }
  const org = await Organization.create({ name: 'Demo Organization', slug: 'demo-org', trialEndsAt: new Date(Date.now() + 30 * 86_400_000) });
  await User.create({ name: 'Admin', email, passwordHash: await hashPassword(password), role: 'admin', organizationId: org._id, agentName: 'Admin' });
  await Template.create({ organizationId: org._id, name: 'Default', description: 'Default analysis template', instructions: '', isDefault: true });
  console.log(`Created ${email} / ${password}  (change this password immediately)`);
}
main().then(disconnectDb).catch(async (e) => { console.error(e.message); await disconnectDb(); process.exit(1); });
