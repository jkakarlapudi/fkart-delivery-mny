import { put, get } from '@vercel/blob';
import { buildCSV, parseCSV } from '../../../lib/csv';

// Storage is Vercel Blob: one private CSV file, data/payments.csv.
// No GitHub token, nothing to paste in the browser. Vercel adds
// BLOB_READ_WRITE_TOKEN automatically when you connect a Blob store
// (Project > Storage > Create Database > Blob > Private > Connect).
// Vercel's filesystem is ephemeral, so the CSV cannot live on disk there.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PATHNAME = process.env.CSV_PATH || 'data/payments.csv';

function noStore() {
  return Response.json(
    { error: 'Vercel Blob is not connected yet. In Vercel: Project > Storage > Create Database > Blob > choose Private > Connect to this project, then Redeploy. Entries still save in this browser and via Save to CSV download.' },
    { status: 501 }
  );
}
function blobError(e) {
  return Response.json(
    { error: 'Vercel Blob: ' + (e?.message || String(e)) + '. Check the Blob store is connected to this project (BLOB_READ_WRITE_TOKEN in Environment Variables) and redeployed after connecting it.' },
    { status: 502 }
  );
}
// Try private first (recommended), fall back to public if the store was created public.
async function withAccess(fn) {
  try { return await fn('private'); }
  catch (e) {
    if (/access|public|private/i.test(e?.message || '')) return fn('public');
    throw e;
  }
}

export async function GET() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return noStore();
  try {
    const result = await withAccess(access => get(PATHNAME, { access, useCache: false }));
    if (!result || result.statusCode === 404 || !result.stream) return Response.json({ items: [] });
    const csv = await new Response(result.stream).text();
    return Response.json({ items: parseCSV(csv), csv });
  } catch (e) {
    if (e?.name === 'BlobNotFoundError' || /not found/i.test(e?.message || '')) return Response.json({ items: [] });
    return blobError(e);
  }
}

export async function PUT(req) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return noStore();
  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : null;
  if (!items) return Response.json({ error: 'Expected { items: [...] }' }, { status: 400 });
  try {
    const csv = buildCSV(items);
    const blob = await withAccess(access => put(PATHNAME, csv, {
      access,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'text/csv',
      cacheControlMaxAge: 60,
    }));
    return Response.json({ ok: true, pathname: blob.pathname });
  } catch (e) {
    return blobError(e);
  }
}

export const POST = PUT;
