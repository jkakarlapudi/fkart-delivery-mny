'use client';
import { useEffect, useRef, useState } from 'react';
import { buildCSV, parseCSV, netOf } from '../lib/csv';

const KEY = 'payment_earnings_tracker_v1';
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const today = () => new Date().toISOString().slice(0, 10);

export default function Page() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [status, setStatus] = useState('Loading from server…');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ id: '', person: '', sent: '', sentDate: today(), received: '', recvDate: '', note: '' });
  const chartRef = useRef(null);

  // Fetch: server (Next.js API -> GitHub CSV) first, but NEVER overwrite a
  // browser entry that failed to save to the server. Merge server + local,
  // and retry saving the merged list. (Bug fix: an empty server CSV used to
  // wipe a locally-entered entry on reload when the server write had failed.)
  useEffect(() => {
    (async () => {
      const local = JSON.parse(localStorage.getItem(KEY) || '[]');
      try {
        const r = await fetch('/api/payments', { cache: 'no-store' });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || ('Server ' + r.status));
        const server = j.items || [];
        const keyOf = i => [i.person, i.sentDate, i.sent, i.recvDate || '', i.received || ''].join('|');
        const serverKeys = new Set(server.map(keyOf));
        const unsaved = local.filter(i => !serverKeys.has(keyOf(i)));
        const merged = [...unsaved, ...server];
        setItems(merged);
        localStorage.setItem(KEY, JSON.stringify(merged));
        if (unsaved.length) {
          setStatus('Found ' + unsaved.length + ' entr' + (unsaved.length === 1 ? 'y' : 'ies') + ' saved only in this browser — retrying server save…');
          const put = await fetch('/api/payments', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: merged }) });
          const pj = await put.json().catch(() => ({}));
          setStatus(put.ok ? 'Saved to server ✓ data/payments.csv updated in GitHub'
                           : 'Entry kept in this browser, server save still failing: ' + (pj.error || ('Server ' + put.status)));
        } else {
          setStatus('Loaded from server ✓ (data/payments.csv via Vercel)');
        }
      } catch (e) {
        setItems(local);
        setStatus('Server not set up yet — showing this browser’s copy. ' + e.message);
      }
    })();
  }, []);

  const completed = items.filter(i => i.received);
  const pending = items.filter(i => !i.received);
  const totalSent = items.reduce((s, i) => s + Number(i.sent || 0), 0);
  const totalRecv = completed.reduce((s, i) => s + Number(i.received || 0), 0);
  const totalProfit = completed.reduce((s, i) => s + netOf(i), 0);
  const pendingAmt = pending.reduce((s, i) => s + Number(i.sent || 0), 0);
  const shown = items.filter(i => filter === 'all' ? true : filter === 'completed' ? !!i.received : !i.received);

  useEffect(() => { drawChart(); }, [items]);

  function drawChart() {
    const c = chartRef.current; if (!c) return;
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
    if (!completed.length) { ctx.fillStyle = '#9ca3af'; ctx.font = '15px sans-serif'; ctx.fillText('No completed payments yet — your line will appear here.', 20, 110); return; }
    const sorted = [...completed].sort((a, b) => (a.recvDate || '').localeCompare(b.recvDate || ''));
    let cum = 0; const pts = sorted.map(it => { cum += netOf(it); return { date: it.recvDate, cum }; });
    const max = Math.max(...pts.map(p => p.cum), 1), min = Math.min(0, ...pts.map(p => p.cum));
    const padL = 58, padR = 16, padT = 18, padB = 28, W = c.width - padL - padR, H = c.height - padT - padB;
    const X = i => padL + (pts.length === 1 ? W / 2 : i / (pts.length - 1) * W);
    const Y = v => padT + (1 - (v - min) / (max - min || 1)) * H;
    ctx.strokeStyle = '#e5e7eb'; ctx.fillStyle = '#6b7280'; ctx.font = '12px sans-serif';
    [min, (min + max) / 2, max].forEach(v => { ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(c.width - padR, Y(v)); ctx.stroke(); ctx.fillText(inr(v), 6, Y(v) + 4); });
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(X(i), Y(p.cum)) : ctx.moveTo(X(i), Y(p.cum))); ctx.strokeStyle = '#059669'; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineTo(X(pts.length - 1), Y(min)); ctx.lineTo(X(0), Y(min)); ctx.closePath(); ctx.fillStyle = 'rgba(5,150,105,.12)'; ctx.fill();
    pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(X(i), Y(p.cum), 5, 0, 7); ctx.fillStyle = '#059669'; ctx.fill(); ctx.fillStyle = '#374151'; ctx.fillText(fmtDate(p.date), X(i) - 28, c.height - 8); });
  }

  // Update: save locally at once, then PUT the whole CSV through the Next.js API.
  async function persist(next) {
    setItems(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    setStatus('Saving to server…');
    try {
      const r = await fetch('/api/payments', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: next }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || ('Server ' + r.status));
      setStatus('Saved to server ✓ data/payments.csv updated in GitHub');
    } catch (e) {
      setStatus('Saved in this browser only. Server: ' + e.message);
    }
  }

  function openForm(it) {
    setForm(it ? { id: it.id, person: it.person, sent: it.sent, sentDate: it.sentDate, received: it.received || '', recvDate: it.recvDate || '', note: it.note || '' }
               : { id: '', person: '', sent: '', sentDate: today(), received: '', recvDate: '', note: '' });
    setOpen(true);
  }
  function submit(e) {
    e.preventDefault();
    const data = { person: form.person.trim(), sent: Number(form.sent), sentDate: form.sentDate, received: form.received ? Number(form.received) : null, recvDate: form.recvDate || null, note: form.note.trim() };
    const next = form.id ? items.map(i => i.id === form.id ? { ...i, ...data } : i) : [{ id: Date.now().toString(), ...data }, ...items];
    setOpen(false); persist(next);
  }
  function del(id) { persist(items.filter(i => i.id !== id)); }
  function downloadCSV() {
    const blob = new Blob([buildCSV(items)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'payment-earnings-' + today() + '.csv'; a.click(); URL.revokeObjectURL(a.href);
  }
  function importCSV(file) {
    const reader = new FileReader();
    reader.onload = () => { const loaded = parseCSV(reader.result); if (!loaded.length) { alert('No rows found in that CSV.'); return; } persist([...loaded, ...items]); };
    reader.readAsText(file);
  }
  const formNet = form.received === '' ? null : Number(form.received) - Number(form.sent || 0);

  return (
    <div style={{ fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif', background: '#f6f7f9', color: '#111827', minHeight: '100vh', paddingBottom: 110 }}>
      <header style={{ position: 'sticky', top: 0, background: '#111827', color: '#fff', padding: '16px 20px', zIndex: 10 }}>
        <h1 style={{ fontSize: 19, margin: 0 }}>💰 Payment &amp; Earnings Tracker</h1>
        <p style={{ fontSize: 13, opacity: .75, margin: '3px 0 0' }}>Send in ₹ • Get back more • See your profit grow</p>
      </header>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: 16 }}>
        <div style={{ background: '#111827', color: '#fff', borderRadius: 16, padding: 16, marginBottom: 14 }}>
          <div style={{ fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', opacity: .7 }}>Total Net Profit</div>
          <div style={{ fontSize: 34, fontWeight: 800, margin: '6px 0 2px' }}>{inr(totalProfit)}</div>
          <div style={{ fontSize: 13, opacity: .8 }}>{completed.length} completed • {pending.length} pending{totalSent ? ' • ' + (totalProfit / totalSent * 100).toFixed(1) + '% return' : ''}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[['Total Sent', inr(totalSent), '#111827'], ['Total Received', inr(totalRecv), '#2563eb'], ['Still Pending (out)', inr(pendingAmt), '#d97706'], ['Cumulative Received', inr(totalRecv), '#059669']].map(([l, v, c]) => (
            <div key={l} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 12 }}>
              <div style={{ fontSize: 12, color: '#6b7280' }}>{l}</div>
              <div style={{ fontSize: 18, fontWeight: 750, marginTop: 4, color: c }}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 16, margin: '14px 0' }}>
          <h2 style={{ fontSize: 16, margin: '0 0 8px' }}>📈 How your money is growing</h2>
          <p style={{ color: '#6b7280', fontSize: 13 }}>Cumulative profit after each repayment.</p>
          <canvas ref={chartRef} width="700" height="220" style={{ width: '100%', height: 220, display: 'block' }} />
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 12, marginBottom: 12, fontSize: 13, color: '#374151' }}>{status}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: 16, margin: 0 }}>Your payments</h2><span style={{ color: '#6b7280', fontSize: 13 }}>{items.length} entries</span>
        </div>
        <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
          {['all', 'pending', 'completed'].map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ flex: 1, padding: 9, borderRadius: 999, border: '1px solid #e5e7eb', background: filter === f ? '#111827' : '#fff', color: filter === f ? '#fff' : '#111827', fontWeight: 600, cursor: 'pointer', textTransform: 'capitalize' }}>{f}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button onClick={downloadCSV} style={{ flex: 1, padding: 11, borderRadius: 12, border: '1px solid #111827', background: '#111827', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>⬇ Save to CSV</button>
          <label style={{ flex: 1, textAlign: 'center', padding: 11, borderRadius: 12, border: '1px solid #e5e7eb', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            ⬆ Import CSV<input type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={e => { if (e.target.files[0]) importCSV(e.target.files[0]); e.target.value = ''; }} />
          </label>
        </div>
        {shown.length === 0 && (
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 16, padding: 28, textAlign: 'center', color: '#6b7280' }}>
            <div style={{ fontSize: 36 }}>➕</div>
            <p><b>No payments yet</b><br />Tap the green <b>+</b> button to add your first payment.<br />Example: Send ₹1,00,000 → Receive ₹1,10,000 = Net +₹10,000</p>
          </div>
        )}
        {shown.map(it => {
          const net = netOf(it);
          return (
            <div key={it.id} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 14, padding: 14, marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <div><div style={{ fontWeight: 750, fontSize: 16 }}>{it.person}</div>
                <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>Sent {fmtDate(it.sentDate)}{it.received ? ' • Received ' + fmtDate(it.recvDate) : ''}</div></div>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '4px 8px', borderRadius: 999, height: 'fit-content', background: it.received ? '#ecfdf5' : '#fffbeb', color: it.received ? '#059669' : '#d97706' }}>{it.received ? '✓ Completed' : '● Pending'}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 12 }}>
                {[['Sent', inr(it.sent), '#111827'], ['Received', it.received ? inr(it.received) : '—', '#111827'], ['Net', net === null ? '—' : (net >= 0 ? '+' : '') + inr(net), net !== null && net < 0 ? '#dc2626' : '#059669']].map(([l, v, c]) => (
                  <div key={l}><div style={{ fontSize: 11, color: '#6b7280' }}>{l}</div><div style={{ fontSize: 15, fontWeight: 700, marginTop: 2, color: c }}>{v}</div></div>
                ))}
              </div>
              {it.note ? <div style={{ fontSize: 13, color: '#6b7280', marginTop: 10 }}>{it.note}</div> : null}
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button onClick={() => openForm(it)} style={{ flex: 1, padding: 9, borderRadius: 10, border: '1px solid ' + (it.received ? '#e5e7eb' : '#059669'), background: it.received ? '#f9fafb' : '#059669', color: it.received ? '#111827' : '#fff', fontWeight: 650, cursor: 'pointer' }}>{it.received ? 'Edit' : '💰 Money received'}</button>
                <button onClick={() => del(it.id)} style={{ flex: '0 0 72px', padding: 9, borderRadius: 10, border: '1px solid #e5e7eb', background: '#f9fafb', color: '#dc2626', fontWeight: 650, cursor: 'pointer' }}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
      <button onClick={() => openForm(null)} aria-label="Add payment" style={{ position: 'fixed', right: 18, bottom: 20, width: 62, height: 62, borderRadius: '50%', background: '#059669', color: '#fff', border: 'none', fontSize: 34, cursor: 'pointer', boxShadow: '0 8px 22px rgba(5,150,105,.4)', zIndex: 20 }}>+</button>
      {open && (
        <div onClick={e => { if (e.target === e.currentTarget) setOpen(false); }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 30 }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: 560, borderRadius: '20px 20px 0 0', padding: 20, maxHeight: '92vh', overflow: 'auto' }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{form.id ? 'Edit / Add received money' : 'Add new payment'}</h2>
            <p style={{ color: '#6b7280', fontSize: 13 }}>Enter sent money now. Add received money later on the same line.</p>
            <form onSubmit={submit}>
              {[['Sent to (person / name)', 'person', 'text', 'e.g. Rahul', true]].map(([label, k, type, ph, req]) => (
                <div key={k}><label style={{ display: 'block', fontSize: 13, fontWeight: 650, margin: '14px 0 5px' }}>{label}</label>
                <input required={req} type={type} placeholder={ph} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 16 }} /></div>
              ))}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div><label style={{ display: 'block', fontSize: 13, fontWeight: 650, margin: '14px 0 5px' }}>Amount sent (₹)</label>
                <input required type="number" min="0" step="1" placeholder="100000" value={form.sent} onChange={e => setForm({ ...form, sent: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 16 }} /></div>
                <div><label style={{ display: 'block', fontSize: 13, fontWeight: 650, margin: '14px 0 5px' }}>Date sent</label>
                <input required type="date" value={form.sentDate} onChange={e => setForm({ ...form, sentDate: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 16 }} /></div>
                <div><label style={{ display: 'block', fontSize: 13, fontWeight: 650, margin: '14px 0 5px' }}>Amount received (₹) — optional</label>
                <input type="number" min="0" step="1" placeholder="110000" value={form.received} onChange={e => setForm({ ...form, received: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 16 }} /></div>
                <div><label style={{ display: 'block', fontSize: 13, fontWeight: 650, margin: '14px 0 5px' }}>Date received</label>
                <input type="date" value={form.recvDate} onChange={e => setForm({ ...form, recvDate: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 16 }} /></div>
              </div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 650, margin: '14px 0 5px' }}>Note (optional)</label>
              <input placeholder="e.g. Will return after his payment" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #d1d5db', borderRadius: 10, fontSize: 16 }} />
              <div style={{ background: '#ecfdf5', borderRadius: 12, padding: 12, marginTop: 14, fontSize: 14 }}>
                {formNet === null ? 'Net: — • Still pending — add received amount when it comes back.' : <>Net: <b style={{ color: '#059669', fontSize: 18 }}>{formNet >= 0 ? '+' : ''}{inr(formNet)}</b>{form.sent ? ' • ' + (formNet / Number(form.sent) * 100).toFixed(1) + '% return' : ''}</>}
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                <button type="button" onClick={() => setOpen(false)} style={{ flex: 1, padding: 13, borderRadius: 12, border: 'none', background: '#f3f4f6', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ flex: 1, padding: 13, borderRadius: 12, border: 'none', background: '#059669', color: '#fff', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
