import { buildCSV, parseCSV } from '../../../lib/csv';

// CSV lives in the GitHub repo (data/payments.csv), NOT on Vercel's filesystem
// (Vercel functions have an ephemeral, read-only filesystem - writes there vanish).
// This route is the backend: the browser only talks to /api/payments, and the
// GitHub token stays server-side in a Vercel environment variable.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OWNER = process.env.GITHUB_OWNER || 'jkakarlapudi';
const REPO = process.env.GITHUB_REPO || 'fkart-delivery-mny';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const PATH = process.env.CSV_PATH || 'data/payments.csv';

function ghHeaders() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return null;
  return { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
}
function noToken() {
  return Response.json(
    { error: 'GITHUB_TOKEN is not set in Vercel. Add it in Vercel > Project > Settings > Environment Variables (fine-grained token, only this repo, Contents: Read and write), then redeploy. Entries still save in this browser and via Save to CSV download.' },
    { status: 501 }
  );
}
async function ghError(res) {
  let msg = '';
  try { msg = (await res.clone().json()).message || ''; } catch {}
  return Response.json(
    { error: 'GitHub ' + res.status + (msg ? ': ' + msg : '') + '. Check GITHUB_TOKEN in Vercel: fine-grained, only fkart-delivery-mny, Contents: Read and write, not expired.' },
    { status: 502 }
  );
}

export async function GET() {
  const headers = ghHeaders();
  if (!headers) return noToken();
  const url = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/' + PATH + '?ref=' + BRANCH;
  const res = await fetch(url, { headers, cache: 'no-store' });
  if (res.status === 404) return Response.json({ items: [], sha: null });
  if (!res.ok) return ghError(res);
  const j = await res.json();
  const csv = Buffer.from(j.content.replace(/\n/g, ''), 'base64').toString('utf8');
  return Response.json({ items: parseCSV(csv), sha: j.sha, csv });
}

export async function PUT(req) {
  const headers = ghHeaders();
  if (!headers) return noToken();
  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : null;
  if (!items) return Response.json({ error: 'Expected { items: [...] }' }, { status: 400 });
  const csv = buildCSV(items);
  const url = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/' + PATH;

  // Always re-read the current sha right before writing, so concurrent edits don't clobber.
  let sha = body.sha || null;
  const get = await fetch(url + '?ref=' + BRANCH, { headers, cache: 'no-store' });
  if (get.ok) sha = (await get.json()).sha;
  else if (get.status !== 404) return ghError(get);

  const put = await fetch(url, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'Update payments.csv from Payment & Earnings Tracker (Vercel)',
      content: Buffer.from(csv, 'utf8').toString('base64'),
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!put.ok) return ghError(put);
  const j = await put.json();
  return Response.json({ ok: true, sha: j.content?.sha || null, commit: j.commit?.sha || null });
}

export const POST = PUT;
