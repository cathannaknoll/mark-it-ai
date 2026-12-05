import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { SupabaseClient, Session } from '@supabase/supabase-js';
import { Logo } from '../../brand/Mark';
import './admin.css';

/**
 * Administrator knowledge center. Not linked from the public site, noindex,
 * excluded from GA4. Sign-in uses Supabase Auth; the server verifies the token
 * and the administrator allowlist on every request.
 */

const SB_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Publishable key (sb_publishable_...) or the legacy anon key. Never a secret key.
const SB_ANON = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;
const BUCKET = 'knowledge';

type Rights = 'public' | 'licensed_commercial' | 'internal_only' | 'restricted';
const RIGHTS: { id: Rights; label: string; help: string }[] = [
  { id: 'public', label: 'Public', help: 'Freely published and usable, such as government statistics.' },
  { id: 'licensed_commercial', label: 'Licensed for commercial use', help: 'You hold a license that covers use in a commercial AI product.' },
  { id: 'restricted', label: 'Restricted', help: 'Needs written permission recorded in the license note before approval.' },
  { id: 'internal_only', label: 'Internal only', help: 'Stored for reference. Never available to the product.' },
];

interface Doc {
  id: string; title: string; publisher: string | null; source_type: string; source_url: string | null; category: string | null;
  industry: string | null; geography: string | null; published_label: string | null; usage_rights: Rights; license_note: string | null;
  approval_status: 'pending' | 'approved' | 'rejected'; rejected_reason: string | null; status: string; error: string | null;
  current_version: number; updated_at: string; methodology: string | null; sample: string | null;
}
interface Benchmark {
  id: string; metric: string; value: string | number; unit: string; currency: string | null; period: string | null; industry: string | null;
  geography: string | null; company_size: string | null; sample: string | null; methodology: string | null; source_url: string | null;
  publisher: string; published_label: string; usage_rights: Rights; approval_status: string; license_note: string | null;
}

function useApi(session: Session | null) {
  return useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const res = await fetch(`/api/admin/${path}`, {
        ...init,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token ?? ''}`, ...(init.headers ?? {}) },
      });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      return data;
    },
    [session],
  );
}

const fmtDate = (s: string) => new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function Admin() {
  const [sb, setSb] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<{ email: string; role: string } | null>(null);
  const [denied, setDenied] = useState<string | null>(null);
  const [tab, setTab] = useState<'library' | 'add' | 'benchmarks' | 'insights'>('library');
  const api = useApi(session);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    document.title = 'Knowledge center · mark-it ai';
    return () => meta.remove();
  }, []);

  useEffect(() => {
    if (!SB_URL || !SB_ANON) return;
    let unsub = () => {};
    import('@supabase/supabase-js').then(({ createClient }) => {
      const client = createClient(SB_URL, SB_ANON, { auth: { persistSession: true, storageKey: 'markit.admin.auth' } });
      setSb(client);
      client.auth.getSession().then(({ data }) => setSession(data.session));
      const { data } = client.auth.onAuthStateChange((_e, s) => setSession(s));
      unsub = () => data.subscription.unsubscribe();
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!session) { setMe(null); return; }
    api<{ email: string; role: string }>('me').then(setMe).catch((e: Error) => setDenied(e.message));
  }, [session, api]);

  if (!SB_URL || !SB_ANON) {
    return <Shell><p className="mk-admin__empty">The knowledge center is not configured for this deploy.</p></Shell>;
  }
  if (!session) return <Shell><SignIn sb={sb} /></Shell>;
  if (denied) {
    return (
      <Shell>
        <div className="mk-admin__panel">
          <p>{denied}</p>
          <button type="button" className="mk-btn mk-btn--quiet" onClick={() => { sb?.auth.signOut(); setDenied(null); }}>Sign out</button>
        </div>
      </Shell>
    );
  }
  if (!me) return <Shell><p className="mk-admin__empty">Checking access…</p></Shell>;

  return (
    <Shell
      right={
        <span className="mk-admin__who">
          {me.email} · {me.role}
          <button type="button" className="mk-link-btn" onClick={() => sb?.auth.signOut()}>Sign out</button>
        </span>
      }
    >
      <nav className="mk-admin__tabs" aria-label="Knowledge center">
        {(['library', 'add', 'benchmarks', 'insights'] as const).map((t) => (
          <button key={t} type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
            {t === 'library' ? 'Library' : t === 'add' ? 'Add source' : t === 'benchmarks' ? 'Benchmarks' : 'Insights'}
          </button>
        ))}
      </nav>
      {tab === 'library' && <Library api={api} role={me.role} />}
      {tab === 'add' && <AddSource api={api} sb={sb} onDone={() => setTab('library')} />}
      {tab === 'benchmarks' && <Benchmarks api={api} role={me.role} />}
      {tab === 'insights' && <Insights api={api} />}
    </Shell>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mk-admin">
      <header className="mk-admin__bar">
        <span className="mk-admin__brand"><Logo /> <span className="mk-admin__section">Knowledge center</span></span>
        {right}
      </header>
      <main className="mk-admin__main">{children}</main>
    </div>
  );
}

function SignIn({ sb }: { sb: SupabaseClient | null }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sb) return;
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/admin` } });
    setState(error ? 'error' : 'sent');
  };
  return (
    <form className="mk-admin__panel mk-admin__signin" onSubmit={submit}>
      <h1>Sign in</h1>
      <p>Administrators only. We will email you a sign-in link.</p>
      <div className="mk-field">
        <label htmlFor="adm-email">Work email</label>
        <input id="adm-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <button className="mk-btn" type="submit" disabled={!sb}>Email me a link</button>
      {state === 'sent' && <p role="status">If this address has access, a sign-in link is on its way.</p>}
      {state === 'error' && <p role="alert">Sign-in is unavailable right now.</p>}
    </form>
  );
}

type Api = ReturnType<typeof useApi>;

function StatusPill({ d }: { d: Doc }) {
  if (d.status === 'failed') return <span className="mk-pill mk-pill--error">Failed</span>;
  if (d.status !== 'indexed') return <span className="mk-pill">{d.status === 'queued' ? 'Queued' : d.status === 'parsing' ? 'Reading' : 'Indexing'}</span>;
  if (d.approval_status === 'approved') return <span className="mk-pill mk-pill--live">Live</span>;
  if (d.approval_status === 'rejected') return <span className="mk-pill mk-pill--muted">Rejected</span>;
  return <span className="mk-pill mk-pill--pending">Needs approval</span>;
}

function Library({ api, role }: { api: Api; role: string }) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'failed'>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (filter === 'pending' || filter === 'approved') p.set('approval', filter);
    if (filter === 'failed') p.set('status', 'failed');
    if (q.trim()) p.set('q', q.trim());
    api<{ documents: Doc[] }>(`documents?${p}`).then((r) => setDocs(r.documents)).catch((e: Error) => setMsg(e.message));
  }, [api, filter, q]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!docs?.some((d) => !['indexed', 'failed'].includes(d.status))) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [docs, load]);

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setMsg(null);
    try { await fn(); setMsg(done); load(); } catch (e) { setMsg((e as Error).message); }
  };

  return (
    <section>
      <div className="mk-admin__toolbar">
        <div className="mk-admin__filters" role="group" aria-label="Filter">
          {(['all', 'pending', 'approved', 'failed'] as const).map((f) => (
            <button key={f} type="button" className="mk-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : f === 'pending' ? 'Needs approval' : f === 'approved' ? 'Live' : 'Errors'}
            </button>
          ))}
        </div>
        <input className="mk-admin__search" type="search" placeholder="Search title, publisher or category" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the library" />
      </div>
      {msg && <p className="mk-admin__msg" role="status">{msg}</p>}
      {!docs ? <p className="mk-admin__empty">Loading…</p> : docs.length === 0 ? <p className="mk-admin__empty">No sources yet. Add one to get started.</p> : (
        <table className="mk-admin__table">
          <thead><tr><th>Source</th><th>Category</th><th>Rights</th><th>Version</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <DocRow key={d.id} d={d} open={open === d.id} onToggle={() => setOpen(open === d.id ? null : d.id)} role={role}
                onApprove={(note) => act(() => api(`documents/${d.id}/approve`, { method: 'POST', body: JSON.stringify({ licenseNote: note }) }), 'Approved. It is now available to Alfie.')}
                onReject={(reason) => act(() => api(`documents/${d.id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }), 'Rejected.')}
                onReindex={() => act(() => api(`documents/${d.id}/reindex`, { method: 'POST', body: '{}' }), 'Reindexing.')}
                onDelete={() => { if (confirm(`Delete “${d.title}”? It is removed from Alfie immediately.`)) act(() => api(`documents/${d.id}`, { method: 'DELETE' }), 'Deleted.'); }}
              />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function DocRow({ d, open, onToggle, role, onApprove, onReject, onReindex, onDelete }: {
  d: Doc; open: boolean; onToggle: () => void; role: string;
  onApprove: (note: string) => void; onReject: (reason: string) => void; onReindex: () => void; onDelete: () => void;
}) {
  const [note, setNote] = useState(d.license_note ?? '');
  const [reason, setReason] = useState('');
  const needsNote = d.usage_rights === 'restricted' || d.usage_rights === 'licensed_commercial';
  return (
    <>
      <tr className={open ? 'is-open' : undefined}>
        <td>
          <button type="button" className="mk-admin__title" aria-expanded={open} onClick={onToggle}>{d.title}</button>
          <span className="mk-meta">{[d.publisher, d.published_label, d.source_type === 'url' ? 'Web page' : null].filter(Boolean).join(' · ')}</span>
        </td>
        <td>{d.category ?? 'Not set'}</td>
        <td>{RIGHTS.find((r) => r.id === d.usage_rights)?.label}</td>
        <td className="mk-num">v{d.current_version}</td>
        <td><StatusPill d={d} /></td>
        <td>{fmtDate(d.updated_at)}</td>
      </tr>
      {open && (
        <tr className="mk-admin__detail">
          <td colSpan={6}>
            {d.error && <p className="mk-admin__error">{d.error}</p>}
            <dl className="mk-admin__dl">
              {d.source_url && <><dt>URL</dt><dd><a href={d.source_url} target="_blank" rel="noopener noreferrer">{d.source_url}</a></dd></>}
              <dt>Industry</dt><dd>{d.industry ?? 'Not set'}</dd>
              <dt>Geography</dt><dd>{d.geography ?? 'Not set'}</dd>
              <dt>Sample</dt><dd>{d.sample ?? 'Not set'}</dd>
              <dt>Methodology</dt><dd>{d.methodology ?? 'Not set'}</dd>
              {d.rejected_reason && <><dt>Rejected</dt><dd>{d.rejected_reason}</dd></>}
            </dl>
            <div className="mk-admin__actions">
              {role === 'admin' && d.status === 'indexed' && d.approval_status !== 'approved' && d.usage_rights !== 'internal_only' && (
                <div className="mk-admin__approve">
                  {needsNote && (
                    <div className="mk-field">
                      <label htmlFor={`note-${d.id}`}>License note (required)</label>
                      <input id={`note-${d.id}`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Who granted permission, when, and the scope" />
                    </div>
                  )}
                  <button type="button" className="mk-btn" disabled={needsNote && !note.trim()} onClick={() => onApprove(note)}>Approve for Alfie</button>
                </div>
              )}
              {role === 'admin' && d.approval_status !== 'rejected' && (
                <div className="mk-admin__approve">
                  <div className="mk-field">
                    <label htmlFor={`rej-${d.id}`}>Reason</label>
                    <input id={`rej-${d.id}`} value={reason} onChange={(e) => setReason(e.target.value)} />
                  </div>
                  <button type="button" className="mk-btn mk-btn--quiet" onClick={() => onReject(reason)}>{d.approval_status === 'approved' ? 'Withdraw' : 'Reject'}</button>
                </div>
              )}
              <button type="button" className="mk-btn mk-btn--quiet" onClick={onReindex}>Reindex</button>
              {role === 'admin' && <button type="button" className="mk-btn mk-btn--danger" onClick={onDelete}>Delete</button>}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

const EMPTY_META = { title: '', publisher: '', category: '', industry: '', geography: '', companySize: '', sample: '', methodology: '', publishedLabel: '', publishedOn: '', usageRights: 'public' as Rights, licenseNote: '' };

function AddSource({ api, sb, onDone }: { api: Api; sb: SupabaseClient | null; onDone: () => void }) {
  const [kind, setKind] = useState<'file' | 'url'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [meta, setMeta] = useState(EMPTY_META);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY_META) => (e: { target: { value: string } }) => setMeta((m) => ({ ...m, [k]: e.target.value }));
  const cleanMeta = useMemo(() => Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== '')), [meta]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (kind === 'file') {
        if (!file || !sb) throw new Error('Choose a file.');
        const r = await api<{ documentId: string; storagePath: string; upload: { token: string } }>('documents/upload', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, mimeType: file.type, size: file.size, meta: { ...cleanMeta, title: meta.title || file.name.replace(/\.[^.]+$/, '') }, confirmAuthorized: confirmed }),
        });
        const { error } = await sb.storage.from(BUCKET).uploadToSignedUrl(r.storagePath, r.upload.token, file, { contentType: file.type || 'application/octet-stream' });
        if (error) throw new Error(`Upload failed: ${error.message}`);
        await api(`documents/${r.documentId}/uploaded`, { method: 'POST', body: '{}' });
      } else {
        await api('documents/url', { method: 'POST', body: JSON.stringify({ url, meta: cleanMeta, confirmAuthorized: confirmed }) });
      }
      setMeta(EMPTY_META); setFile(null); setUrl(''); setConfirmed(false);
      onDone();
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="mk-admin__panel mk-admin__form" onSubmit={submit}>
      <div className="mk-admin__filters" role="group" aria-label="Source type">
        <button type="button" className="mk-chip" aria-pressed={kind === 'file'} onClick={() => setKind('file')}>Upload a file</button>
        <button type="button" className="mk-chip" aria-pressed={kind === 'url'} onClick={() => setKind('url')}>Public web page</button>
      </div>
      {kind === 'file' ? (
        <div className="mk-field">
          <label htmlFor="src-file">File (PDF, DOCX, PPTX, XLSX, CSV or TXT, up to 25 MB)</label>
          <input id="src-file" type="file" accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt,.md" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required />
        </div>
      ) : (
        <div className="mk-field">
          <label htmlFor="src-url">URL (https, approved domains only)</label>
          <input id="src-url" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
        </div>
      )}
      <div className="mk-admin__grid">
        <div className="mk-field"><label htmlFor="m-title">Title</label><input id="m-title" value={meta.title} onChange={set('title')} /></div>
        <div className="mk-field"><label htmlFor="m-pub">Publisher</label><input id="m-pub" value={meta.publisher} onChange={set('publisher')} /></div>
        <div className="mk-field"><label htmlFor="m-date">Published (as stated)</label><input id="m-date" value={meta.publishedLabel} onChange={set('publishedLabel')} placeholder="2026 or March 2026" /></div>
        <div className="mk-field"><label htmlFor="m-cat">Category</label><input id="m-cat" value={meta.category} onChange={set('category')} placeholder="Benchmarks, framework, case study" /></div>
        <div className="mk-field"><label htmlFor="m-ind">Industry</label><input id="m-ind" value={meta.industry} onChange={set('industry')} /></div>
        <div className="mk-field"><label htmlFor="m-geo">Geography</label><input id="m-geo" value={meta.geography} onChange={set('geography')} /></div>
        <div className="mk-field"><label htmlFor="m-size">Company size</label><input id="m-size" value={meta.companySize} onChange={set('companySize')} /></div>
        <div className="mk-field"><label htmlFor="m-sample">Sample</label><input id="m-sample" value={meta.sample} onChange={set('sample')} placeholder="n = 1,200 B2B marketers" /></div>
      </div>
      <div className="mk-field"><label htmlFor="m-method">Research methodology</label><textarea id="m-method" rows={2} value={meta.methodology} onChange={set('methodology')} /></div>
      <fieldset className="mk-admin__rights">
        <legend>Usage rights</legend>
        {RIGHTS.map((r) => (
          <label key={r.id}>
            <input type="radio" name="rights" value={r.id} checked={meta.usageRights === r.id} onChange={() => setMeta((m) => ({ ...m, usageRights: r.id }))} />
            <span><strong>{r.label}</strong> {r.help}</span>
          </label>
        ))}
      </fieldset>
      {(meta.usageRights === 'restricted' || meta.usageRights === 'licensed_commercial') && (
        <div className="mk-field"><label htmlFor="m-lic">License note</label><input id="m-lic" value={meta.licenseNote} onChange={set('licenseNote')} placeholder="Who granted permission, when, and the scope" /></div>
      )}
      <label className="mk-admin__confirm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        <span>I am authorized to use this source in a commercial product. It is not subscription analyst research, a proprietary analyst framework or a confidential employer document used without written permission.</span>
      </label>
      {msg && <p className="mk-admin__error" role="alert">{msg}</p>}
      <button className="mk-btn" type="submit" disabled={busy || !confirmed}>{busy ? 'Adding…' : 'Add to library'}</button>
      <p className="mk-meta">New sources are indexed, then wait for approval before Alfie can use them.</p>
    </form>
  );
}

const EMPTY_BM = { metric: '', value: '', unit: 'percent', currency: '', period: '', industry: '', geography: '', company_size: '', sample: '', methodology: '', source_url: '', publisher: '', published_label: '', usage_rights: 'public' as Rights, license_note: '' };

function Benchmarks({ api, role }: { api: Api; role: string }) {
  const [rows, setRows] = useState<Benchmark[] | null>(null);
  const [form, setForm] = useState(EMPTY_BM);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(() => { api<{ benchmarks: Benchmark[] }>('benchmarks').then((r) => setRows(r.benchmarks)).catch((e: Error) => setMsg(e.message)); }, [api]);
  useEffect(() => { load(); }, [load]);
  const set = (k: keyof typeof EMPTY_BM) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const add = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== '').map(([k, v]) => [k, k === 'value' ? Number(v) : v]));
      await api('benchmarks', { method: 'POST', body: JSON.stringify(body) });
      setForm(EMPTY_BM);
      load();
    } catch (err) { setMsg((err as Error).message); }
  };
  const act = async (fn: () => Promise<unknown>) => { setMsg(null); try { await fn(); load(); } catch (e) { setMsg((e as Error).message); } };

  return (
    <section>
      <form className="mk-admin__panel mk-admin__form" onSubmit={add}>
        <h2>Add a benchmark</h2>
        <div className="mk-admin__grid">
          <div className="mk-field"><label htmlFor="b-metric">Metric</label><input id="b-metric" required value={form.metric} onChange={set('metric')} /></div>
          <div className="mk-field"><label htmlFor="b-value">Value</label><input id="b-value" required inputMode="decimal" value={form.value} onChange={set('value')} /></div>
          <div className="mk-field"><label htmlFor="b-unit">Unit</label>
            <select id="b-unit" value={form.unit} onChange={set('unit')}>{['percent', 'currency', 'count', 'ratio', 'months', 'days'].map((u) => <option key={u}>{u}</option>)}</select>
          </div>
          <div className="mk-field"><label htmlFor="b-period">Period</label><input id="b-period" value={form.period} onChange={set('period')} /></div>
          <div className="mk-field"><label htmlFor="b-ind">Industry</label><input id="b-ind" value={form.industry} onChange={set('industry')} /></div>
          <div className="mk-field"><label htmlFor="b-geo">Geography</label><input id="b-geo" value={form.geography} onChange={set('geography')} /></div>
          <div className="mk-field"><label htmlFor="b-size">Company size</label><input id="b-size" value={form.company_size} onChange={set('company_size')} /></div>
          <div className="mk-field"><label htmlFor="b-sample">Sample</label><input id="b-sample" value={form.sample} onChange={set('sample')} /></div>
          <div className="mk-field"><label htmlFor="b-pub">Publisher</label><input id="b-pub" required value={form.publisher} onChange={set('publisher')} /></div>
          <div className="mk-field"><label htmlFor="b-date">Published</label><input id="b-date" required value={form.published_label} onChange={set('published_label')} /></div>
          <div className="mk-field"><label htmlFor="b-url">Source URL</label><input id="b-url" type="url" value={form.source_url} onChange={set('source_url')} /></div>
          <div className="mk-field"><label htmlFor="b-rights">Usage rights</label>
            <select id="b-rights" value={form.usage_rights} onChange={set('usage_rights')}>{RIGHTS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
          </div>
        </div>
        <div className="mk-field"><label htmlFor="b-method">Methodology</label><input id="b-method" value={form.methodology} onChange={set('methodology')} /></div>
        {msg && <p className="mk-admin__error" role="alert">{msg}</p>}
        <button className="mk-btn" type="submit">Add benchmark</button>
      </form>
      {rows && rows.length > 0 && (
        <table className="mk-admin__table">
          <thead><tr><th>Metric</th><th>Value</th><th>Context</th><th>Source</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td>{b.metric}</td>
                <td className="mk-num">{b.unit === 'percent' ? `${Number(b.value)}%` : `${Number(b.value).toLocaleString('en-US')} ${b.unit === 'currency' ? b.currency ?? 'USD' : b.unit}`}</td>
                <td>{[b.industry, b.geography, b.company_size, b.period].filter(Boolean).join(' · ') || 'Not set'}</td>
                <td>{b.source_url ? <a href={b.source_url} target="_blank" rel="noopener noreferrer">{b.publisher}</a> : b.publisher}, {b.published_label}</td>
                <td>{b.approval_status === 'approved' ? <span className="mk-pill mk-pill--live">Live</span> : <span className="mk-pill mk-pill--pending">Needs approval</span>}</td>
                <td className="mk-admin__rowact">
                  {role === 'admin' && b.approval_status !== 'approved' && b.usage_rights !== 'internal_only' && <button type="button" className="mk-link-btn" onClick={() => act(() => api(`benchmarks/${b.id}/approve`, { method: 'POST', body: '{}' }))}>Approve</button>}
                  {role === 'admin' && <button type="button" className="mk-link-btn" onClick={() => { if (confirm('Delete this benchmark?')) act(() => api(`benchmarks/${b.id}`, { method: 'DELETE' })); }}>Delete</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

interface InsightsData {
  counts: Record<string, string | number>;
  gaps: { topic: string; occurrences: number; low_ratings: number; no_knowledge: number; last_seen: string }[];
  research: { spend: string | number; searches: string | number; runs: string | number };
  answers: { answers: string | number; avg_knowledge_hits: string | number; citations: string | number; no_knowledge: string | number };
  feedback: { ratings: string | number; avg_rating: string | number; low: string | number };
}

function Insights({ api }: { api: Api }) {
  const [d, setD] = useState<InsightsData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api<InsightsData>('insights').then(setD).catch((e: Error) => setErr(e.message)); }, [api]);
  if (err) return <p className="mk-admin__error">{err}</p>;
  if (!d) return <p className="mk-admin__empty">Loading…</p>;
  const n = (v: string | number) => Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const tiles = [
    ['Live sources', n(d.counts.live)], ['Needs approval', n(d.counts.pending)], ['Errors', n(d.counts.failed)],
    ['Answers, 30 days', n(d.answers.answers)], ['Answers with no stored knowledge', n(d.answers.no_knowledge)], ['Citations shown', n(d.answers.citations)],
    ['Research spend this month (est.)', `$${n(d.research.spend)}`], ['Web searches this month', n(d.research.searches)],
    ['Average rating', Number(d.feedback.ratings) ? `${n(d.feedback.avg_rating)} of 5` : 'No ratings yet'],
  ];
  return (
    <section>
      <div className="mk-admin__tiles">
        {tiles.map(([label, value]) => <div key={label} className="mk-admin__tile"><span>{label}</span><strong className="mk-num">{value}</strong></div>)}
      </div>
      <div className="mk-admin__panel">
        <h2>Knowledge gaps</h2>
        <p className="mk-meta">Topics Alfie had no stored knowledge for, or answers people rated low. Topics are redacted labels, not the questions people asked.</p>
        {d.gaps.length === 0 ? <p className="mk-admin__empty">No gaps recorded yet.</p> : (
          <table className="mk-admin__table">
            <thead><tr><th>Topic</th><th>Times</th><th>No knowledge</th><th>Low ratings</th><th>Last seen</th></tr></thead>
            <tbody>{d.gaps.map((g) => <tr key={g.topic}><td>{g.topic}</td><td className="mk-num">{g.occurrences}</td><td className="mk-num">{g.no_knowledge}</td><td className="mk-num">{g.low_ratings}</td><td>{fmtDate(g.last_seen)}</td></tr>)}</tbody>
          </table>
        )}
      </div>
    </section>
  );
}
