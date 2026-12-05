// Dependency-free secret scan. Run before every commit/release: npm run scan:secrets
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['node_modules', 'dist', '.git', '.local-storage', '.test-storage', 'build', '.gradle']);
const PATTERNS = [
  [/AIza[0-9A-Za-z_-]{30,}/, 'Google API key'], [/sk-[A-Za-z0-9]{20,}/, 'API secret key'], [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'], [/mongodb(\+srv)?:\/\/[^'"\s:@]+:[^'"\s@]+@/, 'MongoDB URI with credentials'],
];
const hits = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name); const st = statSync(p);
    if (st.isDirectory()) { walk(p); continue; }
    if (name === '.env' || name.startsWith('.env.') && name !== '.env.example') hits.push([p, 'real .env file present']);
    if (st.size > 2_000_000 || /\.(png|jpg|zip|woff2?|ico|jar)$/i.test(name) || p.includes(`${path.sep}tests${path.sep}`)) continue;
    const text = readFileSync(p, 'utf8');
    for (const [re, label] of PATTERNS) if (re.test(text)) hits.push([p, label]);
  }
})('.');
if (hits.length) { console.error('Possible secrets found:'); hits.forEach(([f, l]) => console.error(` - ${f}: ${l}`)); process.exit(1); }
console.log('No secrets found.');
