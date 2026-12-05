import { browserKeyKind, checkConfig, readiness, serverKeyKind } from './config-check';

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (role: string) => `${b64({ alg: 'HS256' })}.${b64({ role })}.sig`;

describe('Supabase key formats', () => {
  it('recognizes new and legacy keys', () => {
    expect(serverKeyKind('sb_secret_abc_123')).toBe('secret');
    expect(serverKeyKind(jwt('service_role'))).toBe('legacy_service_role');
    expect(serverKeyKind('sb_publishable_abc')).toBe('publishable');
    expect(serverKeyKind('SUPABASE_SERVICE_ROLE_KEY')).toBe('unknown');
    expect(browserKeyKind('sb_publishable_abc')).toBe('publishable');
    expect(browserKeyKind(jwt('anon'))).toBe('legacy_anon');
    expect(browserKeyKind('sb_secret_abc')).toBe('secret');
  });
  it('flags a secret key in any browser variable and never echoes values', () => {
    const items = checkConfig({ VITE_SUPABASE_ANON_KEY: 'sb_secret_leak', VITE_OTHER: 'sb_secret_leak' });
    expect(items.filter((i) => i.area === 'Security' || i.name === 'VITE_SUPABASE_ANON_KEY').every((i) => i.status === 'invalid')).toBe(true);
    expect(JSON.stringify(items)).not.toContain('sb_secret_leak');
  });
  it('reports readiness for a complete configuration', () => {
    const env = {
      SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_x_y',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x_y', SUPABASE_DB_URL: 'postgresql://postgres.abc:pw@aws-0-us-east-1.pooler.supabase.com:6543/postgres',
      OPENAI_API_KEY: 'sk-proj-x', ADMIN_EMAILS: 'a@b.com', INGEST_SECRET: 'x'.repeat(40), USAGE_HASH_SALT: 'y'.repeat(40),
    };
    expect(readiness(checkConfig(env))).toEqual({ ready: true, blocking: [] });
    expect(checkConfig(env).find((i) => i.name === 'ALFIE_LIVE')?.status).toBe('off');
  });
});
