import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import * as XLSX from 'xlsx';

const TYPES = { stock: 'Stock', urgent: 'Urgente', stock_pap: 'Stock P@P', urgent_pap: 'Urgente P@P' };
const CATEGORIES = { ricambi: 'Ricambi', olio: 'Olio', attrezzatura: 'Attrezzatura' };
const STATUSES = { open: 'APERTO', invoiced: 'FATTURATO', partially_invoiced: 'FATTURATO PARZIALMENTE', cancelled: 'ANNULLATO', partially_cancelled: 'ANNULLATO PARZIALMENTE' };
const euro = n => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);
const today = () => new Date().toISOString().slice(0, 10);
const money = v => Math.round((Number(v) || 0) * 100) / 100;

export default function SellIn({ permission = 'view' }) {
  const canEdit = ['edit', 'full'].includes(permission);
  const canDelete = permission === 'full';
  const [tab, setTab] = useState('dashboard');
  const [orders, setOrders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [credits, setCredits] = useState([]);
  const [goal, setGoal] = useState({ parts_year: 0, parts_quarter: 0, oil_year: 0, oil_quarter: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [creditEditing, setCreditEditing] = useState(null);
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [reportMonth, setReportMonth] = useState(today().slice(0, 7));
  const [goalForm, setGoalForm] = useState({ parts_year: 0, parts_quarter: 0, oil_year: 0, oil_quarter: 0 });
  const [restoreFile, setRestoreFile] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [o, i, c, g] = await Promise.all([
        supabase.from('sell_in_orders').select('*').order('order_date', { ascending: false }),
        supabase.from('sell_in_order_invoices').select('*').order('invoice_date', { ascending: false }),
        supabase.from('sell_in_credit_notes').select('*').order('credit_note_date', { ascending: false }),
        supabase.from('sell_in_goal_settings').select('*').limit(1).maybeSingle()
      ]);
      for (const r of [o, i, c, g]) if (r.error) throw r.error;
      setOrders(o.data || []); setInvoices(i.data || []); setCredits(c.data || []);
      const gv = g.data || { parts_year: 0, parts_quarter: 0, oil_year: 0, oil_quarter: 0 };
      setGoal(gv); setGoalForm({ parts_year: gv.parts_year || 0, parts_quarter: gv.parts_quarter || 0, oil_year: gv.oil_year || 0, oil_quarter: gv.oil_quarter || 0 });
    } catch (e) { setError(e.message || 'Errore nel caricamento dei dati SELL IN.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const invoicesFor = id => invoices.filter(x => x.order_id === id);
  const creditsFor = id => credits.filter(x => x.order_id === id);
  const invoiced = o => invoicesFor(o.id).reduce((s, x) => s + Number(x.amount || 0), 0);
  const statusOf = o => o.status || (invoiced(o) >= Number(o.order_amount) - .005 ? 'invoiced' : invoiced(o) > 0 ? 'partially_invoiced' : 'open');
  const effective = o => statusOf(o) === 'cancelled' ? 0 : Math.max(0, Number(o.order_amount || 0) - Number(o.cancelled_amount || 0));
  const visibleOrders = useMemo(() => orders
    .filter(o => !search || String(o.order_number || '').toLowerCase().includes(search.toLowerCase()))
    .filter(o => !filterYear || o.order_date?.slice(0, 4) === filterYear)
    .filter(o => !filterStatus || statusOf(o) === filterStatus)
    .sort((a, b) => String(b.order_number || '').localeCompare(String(a.order_number || ''), 'it', { numeric: true, sensitivity: 'base' })),
    [orders, search, filterYear, filterStatus, invoices]);
  const currentMonth = today().slice(0, 7);
  const monthInvoices = invoices.filter(i => i.invoice_date?.slice(0, 7) === currentMonth).reduce((s, i) => s + Number(i.amount), 0) - credits.filter(c => c.credit_note_date?.slice(0, 7) === currentMonth).reduce((s, c) => s + Number(c.amount), 0);
  const orderSum = orders.filter(o => o.order_date?.slice(0, 7) === currentMonth && statusOf(o) !== 'cancelled').reduce((s, o) => s + effective(o), 0);
const activeOrderDays = new Set(
  orders
    .filter(o =>
      o.order_date?.slice(0, 7) === currentMonth &&
      statusOf(o) !== 'cancelled' &&
      effective(o) > 0
    )
    .map(o => o.order_date)
).size;

const averageDailyOrder = activeOrderDays > 0
  ? orderSum / activeOrderDays
  : 0;

  async function saveOrder(e) {
    e.preventDefault(); if (!canEdit) return;
    const f = new FormData(e.currentTarget);
    const number = String(f.get('order_number') || '').trim();
    const amount = money(f.get('order_amount')); const status = f.get('status');
    const cancel = status === 'partially_cancelled' ? money(f.get('cancelled_amount')) : 0;
    const inv = [...e.currentTarget.querySelectorAll('.si-invoice-row')].map(row => ({ invoice_date: row.querySelector('[name="invoice_date"]').value, amount: money(row.querySelector('[name="invoice_amount"]').value) })).filter(x => x.invoice_date && x.amount > 0);
    if (!number || !f.get('order_date') || amount <= 0) return setError('Compila numero, data e importo dell’ordine.');
    if (orders.some(o => o.order_number.trim().toUpperCase() === number.toUpperCase() && o.id !== editing?.id)) return setError('Questo numero ordine è già presente.');
    const realStatus = status === 'partially_invoiced' && Math.abs(inv.reduce((s, x) => s + x.amount, 0) - (amount - cancel)) < .006 ? 'invoiced' : status;
    const sum = inv.reduce((s, x) => s + x.amount, 0); const effectiveAmount = realStatus === 'cancelled' ? 0 : amount - cancel;
    if (realStatus === 'open' && sum > 0) return setError('Un ordine APERTO non può avere fatture associate.');
    if (realStatus === 'invoiced' && (sum <= 0 || Math.abs(sum - effectiveAmount) > .005)) return setError(`Per FATTURATO le fatture devono raggiungere ${euro(effectiveAmount)}.`);
    if (realStatus === 'partially_invoiced' && (sum <= 0 || sum >= effectiveAmount)) return setError('Per FATTURATO PARZIALMENTE inserisci un importo inferiore al totale effettivo.');
    if (sum > effectiveAmount + .005) return setError('Le fatture superano il valore effettivo dell’ordine.');
    if (realStatus === 'partially_cancelled' && (cancel <= 0 || cancel >= amount)) return setError('L’importo annullato deve essere compreso tra zero e il totale ordine.');
    setSaving(true); setError('');
    try {
      const row = { order_number: number, order_date: f.get('order_date'), order_amount: amount, order_type: f.get('order_type'), category: f.get('category'), status: realStatus, cancelled_amount: cancel, notes: f.get('notes') || null, customer_id: null };
      let orderId = editing?.id;
      if (orderId) { const r = await supabase.from('sell_in_orders').update(row).eq('id', orderId); if (r.error) throw r.error; }
      else { const r = await supabase.from('sell_in_orders').insert(row).select('id').single(); if (r.error) throw r.error; orderId = r.data.id; }
      const del = await supabase.from('sell_in_order_invoices').delete().eq('order_id', orderId); if (del.error) throw del.error;
      if (realStatus !== 'cancelled' && inv.length) { const r = await supabase.from('sell_in_order_invoices').insert(inv.map(x => ({ ...x, order_id: orderId }))); if (r.error) throw r.error; }
      setEditing(null); await load();
    } catch (e2) { setError('Salvataggio non completato: ' + e2.message + '. Verifica l’ordine prima di riprovare.'); }
    finally { setSaving(false); }
  }
  async function removeOrder(o) {
    if (!canDelete || !window.confirm(`Eliminare l’ordine ${o.order_number}? Saranno eliminate anche fatture e note credito collegate.`)) return;
    const r = await supabase.from('sell_in_orders').delete().eq('id', o.id); if (r.error) setError(r.error.message); else await load();
  }
  async function saveCredit(e) {
    e.preventDefault(); if (!canEdit) return;
    const f = new FormData(e.currentTarget); const row = { order_id: f.get('order_id'), credit_note_number: f.get('credit_note_number') || null, credit_note_date: f.get('credit_note_date'), amount: money(f.get('amount')), reference_purchase_order: f.get('reference_purchase_order') || null, notes: f.get('notes') || null };
    if (!row.order_id || !row.credit_note_date || row.amount <= 0) return setError('Compila ordine, data e importo della nota credito.');
    setSaving(true); setError(''); const r = creditEditing ? await supabase.from('sell_in_credit_notes').update(row).eq('id', creditEditing.id) : await supabase.from('sell_in_credit_notes').insert(row);
    if (r.error) setError(r.error.message); else { setCreditEditing(null); await load(); } setSaving(false);
  }
  async function saveGoals(e) {
    e.preventDefault(); if (!canEdit) return; setSaving(true); setError('');
    const row = { ...goalForm, updated_at: new Date().toISOString() };
    const r = goal.id ? await supabase.from('sell_in_goal_settings').update(row).eq('id', goal.id) : await supabase.from('sell_in_goal_settings').insert(row).select('*').single();
    if (r.error) setError(r.error.message); else await load(); setSaving(false);
  }
  const statusLabel = o => STATUSES[statusOf(o)] || statusOf(o);
  const orderName = id => orders.find(o => o.id === id)?.order_number || 'Ordine non trovato';
  const downloadBackup = () => { const data = { orders, invoices, credits, goal, exported_at: new Date().toISOString() }; const a = document.createElement('a'); const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.href = u; a.download = `SELL_IN_backup_cloud_${today()}.json`; a.click(); URL.revokeObjectURL(u); };

  async function restoreBackup() {
    if (!canEdit || !restoreFile || saving) return;
    if (!window.confirm('Procedere con il ripristino? I dati contenuti nel backup verranno aggiunti o aggiornati. I record presenti nel database ma assenti dal backup NON verranno cancellati.')) return;

    setSaving(true);
    setError('');
    try {
      const backup = JSON.parse(await restoreFile.text());
      if (!backup || !Array.isArray(backup.orders) || !Array.isArray(backup.invoices) || !Array.isArray(backup.credits) || !backup.goal || typeof backup.goal !== 'object' || Array.isArray(backup.goal)) {
        throw new Error('Il file non ha la struttura di un backup SELL IN valido.');
      }

      const rows = [...backup.orders, ...backup.invoices, ...backup.credits];
      if (rows.some(row => !row || typeof row !== 'object' || !row.id)) {
        throw new Error('Il backup non contiene gli identificativi dei record. Usa un backup JSON scaricato da questa versione del portale.');
      }

      const backupOrderIds = new Set(backup.orders.map(row => row.id));
      const knownOrderIds = new Set([...orders.map(row => row.id), ...backupOrderIds]);
      if ([...backup.invoices, ...backup.credits].some(row => !row.order_id || !knownOrderIds.has(row.order_id))) {
        throw new Error('Nel backup sono presenti fatture o note credito collegate a ordini non trovati. Nessun ripristino è stato avviato.');
      }

      const goalFields = ['parts_year', 'parts_quarter', 'oil_year', 'oil_quarter'];
      for (const field of goalFields) {
        const value = Number(backup.goal[field] ?? 0);
        if (!Number.isFinite(value) || value < 0) throw new Error('Il backup contiene un obiettivo non valido.');
      }

      if (backup.orders.length) {
        const result = await supabase.from('sell_in_orders').upsert(backup.orders, { onConflict: 'id' });
        if (result.error) throw result.error;
      }
      if (backup.invoices.length) {
        const result = await supabase.from('sell_in_order_invoices').upsert(backup.invoices, { onConflict: 'id' });
        if (result.error) throw result.error;
      }
      if (backup.credits.length) {
        const result = await supabase.from('sell_in_credit_notes').upsert(backup.credits, { onConflict: 'id' });
        if (result.error) throw result.error;
      }

      const restoredGoal = Object.fromEntries(goalFields.map(field => [field, Number(backup.goal[field] ?? 0)]));
      restoredGoal.updated_at = backup.goal.updated_at || new Date().toISOString();
      if (backup.goal.id) {
        const result = await supabase.from('sell_in_goal_settings').upsert({ ...restoredGoal, id: backup.goal.id }, { onConflict: 'id' });
        if (result.error) throw result.error;
      } else if (goal.id) {
        const result = await supabase.from('sell_in_goal_settings').update(restoredGoal).eq('id', goal.id);
        if (result.error) throw result.error;
      } else {
        const result = await supabase.from('sell_in_goal_settings').insert(restoredGoal);
        if (result.error) throw result.error;
      }

      setRestoreFile(null);
      await load();
      window.alert(`Ripristino completato. Elaborati: ${backup.orders.length} ordini, ${backup.invoices.length} fatture e ${backup.credits.length} note credito. I dati non presenti nel backup sono stati mantenuti.`);
    } catch (e) {
      setError('Ripristino non completato: ' + (e.message || 'errore imprevisto') + '. Se alcuni dati sono stati già aggiornati prima dell’errore, non sono stati cancellati record esistenti: verifica l’archivio e riprova dopo aver corretto il problema.');
    } finally {
      setSaving(false);
    }
  }
  const exportCsv = () => { const rows = [['Numero ordine','Data','Categoria','Tipologia','Stato','Importo ordine','Annullato','Fatturato','Residuo'], ...orders.map(o => [o.order_number,o.order_date,CATEGORIES[o.category],TYPES[o.order_type],statusLabel(o),o.order_amount,o.cancelled_amount,invoiced(o),Math.max(0,effective(o)-invoiced(o))])]; const csv = rows.map(r => r.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(';')).join('\r\n'); const a=document.createElement('a'); const u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})); a.href=u; a.download=`SELL_IN_ordini_${today()}.csv`; a.click(); URL.revokeObjectURL(u); };
  const exportExcel = () => {
    const orderRows = orders.map(o => ({
      'Numero ordine': o.order_number,
      'Data ordine': o.order_date,
      'Categoria': CATEGORIES[o.category] || o.category || '',
      'Tipologia': TYPES[o.order_type] || o.order_type || '',
      'Stato': statusLabel(o),
      'Importo ordine (€)': Number(o.order_amount || 0),
      'Importo annullato (€)': Number(o.cancelled_amount || 0),
      'Totale fatturato (€)': invoiced(o),
      'Residuo (€)': Math.max(0, effective(o) - invoiced(o)),
      'Note': o.notes || ''
    }));
    const invoiceRows = invoices.map(i => ({
      'Numero ordine': orderName(i.order_id),
      'Data fattura': i.invoice_date,
      'Importo fattura (€)': Number(i.amount || 0)
    }));
    const creditRows = credits.map(c => ({
      'Numero ordine': orderName(c.order_id),
      'Numero nota credito': c.credit_note_number || '',
      'Data nota credito': c.credit_note_date,
      'Importo (€)': Number(c.amount || 0),
      'Ordine acquisto di riferimento': c.reference_purchase_order || '',
      'Note': c.notes || ''
    }));
    const goalRows = [{
      'Ricambi · obiettivo annuale (€)': Number(goal.parts_year || 0),
      'Ricambi · obiettivo trimestrale (€)': Number(goal.parts_quarter || 0),
      'Olio · obiettivo annuale (€)': Number(goal.oil_year || 0),
      'Olio · obiettivo trimestrale (€)': Number(goal.oil_quarter || 0)
    }];
    const wb = XLSX.utils.book_new();
    const addSheet = (name, rows, headers) => {
      const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
      ws['!cols'] = headers.map(h => ({ wch: Math.max(16, h.length + 3) }));
      XLSX.utils.book_append_sheet(wb, ws, name);
    };
    addSheet('Ordini', orderRows, ['Numero ordine','Data ordine','Categoria','Tipologia','Stato','Importo ordine (€)','Importo annullato (€)','Totale fatturato (€)','Residuo (€)','Note']);
    addSheet('Fatture', invoiceRows, ['Numero ordine','Data fattura','Importo fattura (€)']);
    addSheet('Note credito', creditRows, ['Numero ordine','Numero nota credito','Data nota credito','Importo (€)','Ordine acquisto di riferimento','Note']);
    addSheet('Obiettivi', goalRows, ['Ricambi · obiettivo annuale (€)','Ricambi · obiettivo trimestrale (€)','Olio · obiettivo annuale (€)','Olio · obiettivo trimestrale (€)']);
    XLSX.writeFile(wb, `SELL_IN_esportazione_${today()}.xlsx`);
  };


  const exportFullPDF = () => {
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
    const orderRows = orders.map(o => [o.order_number, o.order_date, CATEGORIES[o.category] || o.category || '', TYPES[o.order_type] || o.order_type || '', statusLabel(o), euro(o.order_amount), euro(o.cancelled_amount), euro(invoiced(o)), euro(Math.max(0,effective(o)-invoiced(o))), o.notes || '']);
    const invoiceRows = invoices.map(i => [orderName(i.order_id), i.invoice_date, euro(i.amount)]);
    const creditRows = credits.map(c => [orderName(c.order_id), c.credit_note_number || '', c.credit_note_date, euro(c.amount), c.reference_purchase_order || '', c.notes || '']);
    const goalRows = [['Ricambi', euro(goal.parts_year), euro(goal.parts_quarter)], ['Olio', euro(goal.oil_year), euro(goal.oil_quarter)]];
    const table = (heads, rows) => `<table><thead><tr>${heads.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}">Nessun dato registrato</td></tr>`}</tbody></table>`;
    const w = window.open('', '_blank');
    if (!w) { setError('Il browser ha bloccato la finestra PDF. Consenti i popup per questo sito e riprova.'); return; }
    w.document.open();
    w.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>SELL IN - Archivio completo</title><style>
      @page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#17283e;font-size:9px}header{border-bottom:4px solid #2457d6;padding-bottom:10px;margin-bottom:18px}h1{font-size:23px;margin:5px 0}h2{font-size:15px;margin:24px 0 8px;page-break-after:avoid}p{color:#607085}table{width:100%;border-collapse:collapse;margin:6px 0 18px;font-size:8px;page-break-inside:auto}tr{page-break-inside:avoid}th{background:#2457d6;color:white;text-align:left}th,td{border:1px solid #dfe6ef;padding:5px 6px;vertical-align:top}tbody tr:nth-child(even){background:#f4f7fb}.footer{margin-top:20px;border-top:1px solid #dfe6ef;padding-top:8px;color:#7a8798}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head><body><header><small>GESTIONE ORDINI AL FORNITORE · SELL IN</small><h1>Archivio completo</h1><p>Esportazione generata il ${esc(new Date().toLocaleDateString('it-IT'))}</p><p>${orders.length} ordini · ${invoices.length} fatture · ${credits.length} note credito</p></header>
      <h2>Ordini</h2>${table(['Numero ordine','Data','Categoria','Tipologia','Stato','Importo ordine','Annullato','Fatturato','Residuo','Note'],orderRows)}
      <h2>Fatture</h2>${table(['Numero ordine','Data fattura','Importo'],invoiceRows)}
      <h2>Note di credito</h2>${table(['Numero ordine','Numero nota credito','Data','Importo','Ordine acquisto di riferimento','Note'],creditRows)}
      <h2>Obiettivi</h2>${table(['Categoria','Obiettivo annuale','Obiettivo trimestrale'],goalRows)}
      <div class="footer">Documento generato dal portale gestionale · SELL IN</div><script>window.onload=()=>setTimeout(()=>{window.focus();window.print();},300);</script></body></html>`);
    w.document.close();
  };

  const exportFullWord = () => {
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
    const orderRows = orders.map(o => ({ 'Numero ordine':o.order_number, 'Data':o.order_date, 'Categoria':CATEGORIES[o.category] || o.category || '', 'Tipologia':TYPES[o.order_type] || o.order_type || '', 'Stato':statusLabel(o), 'Importo ordine':euro(o.order_amount), 'Importo annullato':euro(o.cancelled_amount), 'Fatturato':euro(invoiced(o)), 'Residuo':euro(Math.max(0,effective(o)-invoiced(o))), 'Note':o.notes || '' }));
    const invoiceRows = invoices.map(i => ({ 'Numero ordine':orderName(i.order_id), 'Data fattura':i.invoice_date, 'Importo':euro(i.amount) }));
    const creditRows = credits.map(c => ({ 'Numero ordine':orderName(c.order_id), 'Numero nota credito':c.credit_note_number || '', 'Data':c.credit_note_date, 'Importo':euro(c.amount), 'Ordine acquisto di riferimento':c.reference_purchase_order || '', 'Note':c.notes || '' }));
    const goalRows = [{ 'Categoria':'Ricambi', 'Obiettivo annuale':euro(goal.parts_year), 'Obiettivo trimestrale':euro(goal.parts_quarter) }, { 'Categoria':'Olio', 'Obiettivo annuale':euro(goal.oil_year), 'Obiettivo trimestrale':euro(goal.oil_quarter) }];
    const table = (title, rows) => { const headers = rows.length ? Object.keys(rows[0]) : ['Informazione']; return `<h2>${esc(title)}</h2><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(row=>`<tr>${headers.map(h=>`<td>${esc(row[h])}</td>`).join('')}</tr>`).join('') : `<tr><td>Nessun dato registrato</td></tr>`}</tbody></table>`; };
    const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;color:#17283e}h1{color:#2457d6}h2{margin-top:26px}table{border-collapse:collapse;width:100%;font-size:9pt;margin-bottom:22px}th,td{border:1px solid #cfd8e3;padding:6px;text-align:left}th{background:#e8eef8}tr{page-break-inside:avoid}</style></head><body><h1>SELL IN - Archivio completo</h1><p>Esportazione generata il ${esc(new Date().toLocaleDateString('it-IT'))}</p><p>${orders.length} ordini · ${invoices.length} fatture · ${credits.length} note credito</p>${table('Ordini',orderRows)}${table('Fatture',invoiceRows)}${table('Note di credito',creditRows)}${table('Obiettivi',goalRows)}</body></html>`;
    const blob = new Blob(['\ufeff', html], { type:'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `SELL_IN_archivio_completo_${today()}.doc`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1500);
  };


  const reportDate = new Date(`${reportMonth}-01T12:00:00`);
  const previousDate = new Date(reportDate.getFullYear(), reportDate.getMonth() - 1, 1, 12);
  const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`;
  const reportYear = reportMonth.slice(0, 4);
  const reportQuarter = Math.floor(reportDate.getMonth() / 3);
  const quarterStart = `${reportYear}-${String(reportQuarter * 3 + 1).padStart(2, '0')}-01`;
  const monthEnd = new Date(reportDate.getFullYear(), reportDate.getMonth() + 1, 0, 12);
  const quarterEnd = `${reportYear}-${String(monthEnd.getMonth() + 1).padStart(2, '0')}-${String(monthEnd.getDate()).padStart(2, '0')}`;
  const orderForId = id => orders.find(o => o.id === id);
  const reportOrders = orders.filter(o => o.order_date?.slice(0, 7) === reportMonth);
  const previousOrders = orders.filter(o => o.order_date?.slice(0, 7) === previousMonth);
  const reportInvoices = invoices.filter(i => i.invoice_date?.slice(0, 7) === reportMonth);
  const previousInvoices = invoices.filter(i => i.invoice_date?.slice(0, 7) === previousMonth);
  const reportCredits = credits.filter(c => c.credit_note_date?.slice(0, 7) === reportMonth);
  const previousCredits = credits.filter(c => c.credit_note_date?.slice(0, 7) === previousMonth);
  const sumAmounts = rows => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const sumOrderAmounts = rows => rows.reduce((sum, o) => sum + effective(o), 0);
  const reportOrderTotal = sumOrderAmounts(reportOrders);
  const previousOrderTotal = sumOrderAmounts(previousOrders);
  const reportInvoiceTotal = sumAmounts(reportInvoices);
  const previousInvoiceTotal = sumAmounts(previousInvoices);
  const reportCreditTotal = sumAmounts(reportCredits);
  const previousCreditTotal = sumAmounts(previousCredits);
  const reportNetInvoiced = reportInvoiceTotal - reportCreditTotal;
  const previousNetInvoiced = previousInvoiceTotal - previousCreditTotal;
  const yearInvoices = invoices.filter(i => i.invoice_date?.slice(0, 4) === reportYear);
  const yearCredits = credits.filter(c => c.credit_note_date?.slice(0, 4) === reportYear);
  const quarterInvoices = yearInvoices.filter(i => i.invoice_date >= quarterStart && i.invoice_date <= quarterEnd);
  const quarterCredits = yearCredits.filter(c => c.credit_note_date >= quarterStart && c.credit_note_date <= quarterEnd);
  const categoryReport = Object.entries(CATEGORIES).map(([key, label]) => {
    const categoryOrders = reportOrders.filter(o => o.category === key);
    const categoryInvoices = reportInvoices.filter(i => orderForId(i.order_id)?.category === key);
    const categoryCredits = reportCredits.filter(c => orderForId(c.order_id)?.category === key);
    return { label, orders: sumOrderAmounts(categoryOrders), invoiced: sumAmounts(categoryInvoices), credits: sumAmounts(categoryCredits), net: sumAmounts(categoryInvoices) - sumAmounts(categoryCredits), count: categoryOrders.length };
  });
  const typeReport = Object.entries(TYPES).map(([key, label]) => {
    const typeOrders = reportOrders.filter(o => o.order_type === key);
    const typeInvoices = reportInvoices.filter(i => orderForId(i.order_id)?.order_type === key);
    const typeCredits = reportCredits.filter(c => orderForId(c.order_id)?.order_type === key);
    return { label, orders: sumOrderAmounts(typeOrders), invoiced: sumAmounts(typeInvoices), credits: sumAmounts(typeCredits), net: sumAmounts(typeInvoices) - sumAmounts(typeCredits), count: typeOrders.length };
  });
  const goalProgress = [
    { label: 'Ricambi', annualTarget: Number(goal.parts_year || 0), quarterTarget: Number(goal.parts_quarter || 0),
      annualActual: sumAmounts(yearInvoices.filter(i => orderForId(i.order_id)?.category === 'ricambi')) - sumAmounts(yearCredits.filter(c => orderForId(c.order_id)?.category === 'ricambi')),
      quarterActual: sumAmounts(quarterInvoices.filter(i => orderForId(i.order_id)?.category === 'ricambi')) - sumAmounts(quarterCredits.filter(c => orderForId(c.order_id)?.category === 'ricambi')) },
    { label: 'Olio', annualTarget: Number(goal.oil_year || 0), quarterTarget: Number(goal.oil_quarter || 0),
      annualActual: sumAmounts(yearInvoices.filter(i => orderForId(i.order_id)?.category === 'olio')) - sumAmounts(yearCredits.filter(c => orderForId(c.order_id)?.category === 'olio')),
      quarterActual: sumAmounts(quarterInvoices.filter(i => orderForId(i.order_id)?.category === 'olio')) - sumAmounts(quarterCredits.filter(c => orderForId(c.order_id)?.category === 'olio')) }
  ];
  const percent = (actual, target) => target > 0 ? `${(actual / target * 100).toFixed(1)}%` : 'Non impostato';
  const reportMonthLabel = reportDate.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

  const exportReportPDF = () => {
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const tableHtml = (headers, rows) => `<table><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const comparisonRows = [
      ['Ordinato', euro(reportOrderTotal), euro(previousOrderTotal), euro(reportOrderTotal-previousOrderTotal)],
      ['Fatturato lordo', euro(reportInvoiceTotal), euro(previousInvoiceTotal), euro(reportInvoiceTotal-previousInvoiceTotal)],
      ['Note credito', euro(reportCreditTotal), euro(previousCreditTotal), euro(reportCreditTotal-previousCreditTotal)],
      ['Fatturato netto', euro(reportNetInvoiced), euro(previousNetInvoiced), euro(reportNetInvoiced-previousNetInvoiced)]
    ];
    const categoryRows = categoryReport.map(x => [x.label, x.count, euro(x.orders), euro(x.invoiced), euro(x.credits), euro(x.net)]);
    const typeRows = typeReport.map(x => [x.label, x.count, euro(x.orders), euro(x.invoiced), euro(x.credits), euro(x.net)]);
    const goalRows = goalProgress.map(x => [x.label, euro(x.annualActual), euro(x.annualTarget), percent(x.annualActual,x.annualTarget), euro(x.quarterActual), euro(x.quarterTarget), percent(x.quarterActual,x.quarterTarget)]);
    const printWindow = window.open('', '_blank');
    if (!printWindow) { setError('Il browser ha bloccato la finestra del PDF. Consenti i popup per questo sito e riprova.'); return; }
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>SELL IN - Report ${escapeHtml(reportMonthLabel)}</title><style>
      @page{size:A4 landscape;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#17283e;margin:0;font-size:10px}header{border-bottom:4px solid #2457d6;padding-bottom:12px;margin-bottom:18px}header small{letter-spacing:2px;color:#607085;font-weight:bold}h1{font-size:24px;margin:6px 0;text-transform:capitalize}h2{font-size:14px;margin:20px 0 8px;color:#17283e}p{color:#607085}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0 20px}.kpi{border:1px solid #dfe6ef;border-radius:8px;padding:12px}.kpi span{display:block;color:#607085;font-size:9px;font-weight:bold;margin-bottom:7px}.kpi strong{font-size:17px}table{width:100%;border-collapse:collapse;margin:7px 0 16px;font-size:9px}th{background:#2457d6;color:white;text-align:left}th,td{border:1px solid #dfe6ef;padding:7px 8px}tbody tr:nth-child(even){background:#f4f7fb}.footer{margin-top:22px;border-top:1px solid #dfe6ef;padding-top:8px;color:#7a8798;font-size:8px}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
      </style></head><body><header><small>GESTIONE ORDINI AL FORNITORE · SELL IN</small><h1>Report mensile · ${escapeHtml(reportMonthLabel)}</h1><p>Riepilogo commerciale generato il ${new Date().toLocaleDateString('it-IT')}</p></header>
      <div class="kpis"><div class="kpi"><span>ORDINATO NEL MESE</span><strong>${escapeHtml(euro(reportOrderTotal))}</strong><p>${reportOrders.length} ordini</p></div><div class="kpi"><span>FATTURATO</span><strong>${escapeHtml(euro(reportInvoiceTotal))}</strong><p>${reportInvoices.length} fatture</p></div><div class="kpi"><span>NOTE CREDITO</span><strong>${escapeHtml(euro(reportCreditTotal))}</strong><p>${reportCredits.length} note</p></div><div class="kpi"><span>FATTURATO NETTO</span><strong>${escapeHtml(euro(reportNetInvoiced))}</strong></div></div>
      <h2>Confronto con il mese precedente</h2>${tableHtml(['Indicatore','Mese selezionato','Mese precedente','Differenza'],comparisonRows)}
      <h2>Risultati per categoria</h2>${tableHtml(['Categoria','N. ordini','Ordinato','Fatturato','Note credito','Fatturato netto'],categoryRows)}
      <h2>Risultati per tipologia</h2>${tableHtml(['Tipologia','N. ordini','Ordinato','Fatturato','Note credito','Fatturato netto'],typeRows)}
      <h2>Avanzamento obiettivi ${escapeHtml(reportYear)}</h2><p>Consuntivo calcolato sul fatturato netto (fatture meno note credito) dall'inizio dell'anno e del trimestre del mese selezionato.</p>${tableHtml(['Categoria','Consuntivo annuale','Obiettivo annuale','Avanzamento','Consuntivo trimestre','Obiettivo trimestrale','Avanzamento'],goalRows)}
      <div class="footer">Documento generato dal portale gestionale · SELL IN</div><script>window.onload=()=>setTimeout(()=>{window.focus();window.print();},300);</script></body></html>`);
    printWindow.document.close();
  };

  return <div className="sellin-app">
    <div className="si-heading"><div><small>GESTIONE ORDINI AL FORNITORE</small><h1>SELL IN</h1><p>Archivio condiviso aziendale · dati aggiornati da Supabase</p></div><div className="si-actions"><button onClick={load} className="si-btn secondary">↻ Aggiorna</button>{canEdit && <button className="si-btn" onClick={() => setEditing({})}>＋ Nuovo ordine</button>}</div></div>
    <nav className="si-tabs">{[['dashboard','Panoramica'],['orders','Ordini'],['credits','Note credito'],['goals','Obiettivi'],['reports','Report mensili'],['backup','Esportazioni']].map(([k,v])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{v}</button>)}</nav>
    {error && <div className="si-error">{error}<button onClick={()=>setError('')}>×</button></div>}
    {loading ? <div className="si-panel">Caricamento dati SELL IN…</div> : <>
{tab==='dashboard' && <>
  <div className="si-kpis">
    <div>
      <small>ORDINI ARCHIVIATI</small>
      <b>{orders.length}</b>
    </div>

    <div>
      <small>ORDINATO NEL MESE</small>
      <b>{euro(orderSum)}</b>
    </div>

    <div>
      <small>MEDIA GIORNALIERA ORDINI</small>
      <b>{euro(averageDailyOrder)}</b>
      <small>{activeOrderDays} giorni con ordini</small>
    </div>

    <div>
      <small>FATTURATO NETTO MESE</small>
      <b>{euro(monthInvoices)}</b>
    </div>

<div>
  <small>ORDINI APERTI</small>
  <b>
    {orders.filter(o =>
      ['open', 'partially_cancelled', 'partially_invoiced'].includes(statusOf(o))
    ).length}
  </b>
  <div style={{
    display: 'block',
    marginTop: 8,
    fontSize: 14,
    fontWeight: 600,
    color: '#475569'
  }}>
    IMPORTO: {euro(
      orders
        .filter(o =>
          ['open', 'partially_cancelled', 'partially_invoiced'].includes(statusOf(o))
        )
        .reduce((sum, o) => {
          if (statusOf(o) === 'partially_invoiced') {
            return sum + Math.max(0, effective(o) - invoiced(o));
          }
          return sum + effective(o);
        }, 0)
    )}
  </div>
</div>
</div>

  <div className="si-panel">
    <h3>Ordini recenti</h3>
    <OrdersTable
      rows={orders.slice(0,8)}
      invoicesFor={invoicesFor}
      creditsFor={creditsFor}
      invoiced={invoiced}
      effective={effective}
      statusLabel={statusLabel}
      onOpen={setEditing}
      onDelete={removeOrder}
      canEdit={canEdit}
      canDelete={canDelete}
    />
  </div>
</>}      {tab==='orders' && <div className="si-panel"><div className="si-toolbar"><input placeholder="Cerca numero ordine…" value={search} onChange={e=>setSearch(e.target.value)}/><select value={filterYear} onChange={e=>setFilterYear(e.target.value)}><option value="">Tutti gli anni</option>{[...new Set(orders.map(o=>o.order_date?.slice(0,4)).filter(Boolean))].sort().reverse().map(y=><option key={y}>{y}</option>)}</select><select value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}><option value="">Tutti gli stati</option>{Object.entries(STATUSES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></div><OrdersTable rows={visibleOrders} invoicesFor={invoicesFor} creditsFor={creditsFor} invoiced={invoiced} effective={effective} statusLabel={statusLabel} onOpen={setEditing} onDelete={removeOrder} canEdit={canEdit} canDelete={canDelete}/></div>}
      {tab==='credits' && <div className="si-panel"><div className="si-toolbar"><h3>Note di credito</h3>{canEdit&&<button className="si-btn" onClick={()=>setCreditEditing({})}>＋ Nuova nota credito</button>}</div><div className="si-table-wrap"><table><thead><tr><th>Data</th><th>N. nota</th><th>Ordine acquisto</th><th>Importo</th><th>Riferimento</th><th></th></tr></thead><tbody>{credits.map(c=><tr key={c.id}><td>{c.credit_note_date}</td><td>{c.credit_note_number||'—'}</td><td>{orderName(c.order_id)}</td><td>{euro(c.amount)}</td><td>{c.reference_purchase_order||'—'}</td><td>{canEdit&&<button className="si-link" onClick={()=>setCreditEditing(c)}>Apri</button>}</td></tr>)}</tbody></table>{!credits.length&&<p className="si-empty">Nessuna nota credito presente.</p>}</div></div>}
      {tab==='goals' && <div className="si-panel"><h3>Obiettivi commerciali</h3><form className="si-form" onSubmit={saveGoals}><label>Ricambi · obiettivo annuale (€)<input type="number" step="0.01" min="0" value={goalForm.parts_year} disabled={!canEdit} onChange={e=>setGoalForm({...goalForm,parts_year:e.target.value})}/></label><label>Ricambi · obiettivo trimestrale (€)<input type="number" step="0.01" min="0" value={goalForm.parts_quarter} disabled={!canEdit} onChange={e=>setGoalForm({...goalForm,parts_quarter:e.target.value})}/></label><label>Olio · obiettivo annuale (€)<input type="number" step="0.01" min="0" value={goalForm.oil_year} disabled={!canEdit} onChange={e=>setGoalForm({...goalForm,oil_year:e.target.value})}/></label><label>Olio · obiettivo trimestrale (€)<input type="number" step="0.01" min="0" value={goalForm.oil_quarter} disabled={!canEdit} onChange={e=>setGoalForm({...goalForm,oil_quarter:e.target.value})}/></label>{canEdit&&<button className="si-btn" disabled={saving}>Salva obiettivi</button>}</form></div>}
      {tab==='reports' && <div className="si-panel">
        <div className="si-toolbar"><div><h3>Report mensile</h3><p>Riepilogo degli ordini, delle fatture e delle note credito per il mese selezionato.</p></div><label>Mese di riferimento<input type="month" value={reportMonth} onChange={e=>setReportMonth(e.target.value)}/></label><button className="si-btn" onClick={exportReportPDF}>Esporta report in PDF</button></div>
        <h3 style={{textTransform:'capitalize'}}>{reportMonthLabel}</h3>
        <div className="si-kpis">
          <div><small>ORDINATO NEL MESE</small><b>{euro(reportOrderTotal)}</b><small>{reportOrders.length} ordini</small></div>
          <div><small>FATTURATO</small><b>{euro(reportInvoiceTotal)}</b><small>{reportInvoices.length} fatture</small></div>
          <div><small>NOTE CREDITO</small><b>{euro(reportCreditTotal)}</b><small>{reportCredits.length} note</small></div>
          <div><small>FATTURATO NETTO</small><b>{euro(reportNetInvoiced)}</b></div>
        </div>
        <h3>Confronto con il mese precedente</h3>
        <div className="si-table-wrap"><table><thead><tr><th>Indicatore</th><th>Mese selezionato</th><th>Mese precedente</th><th>Differenza</th></tr></thead><tbody>
          <tr><td>Ordinato</td><td>{euro(reportOrderTotal)}</td><td>{euro(previousOrderTotal)}</td><td>{euro(reportOrderTotal-previousOrderTotal)}</td></tr>
          <tr><td>Fatturato lordo</td><td>{euro(reportInvoiceTotal)}</td><td>{euro(previousInvoiceTotal)}</td><td>{euro(reportInvoiceTotal-previousInvoiceTotal)}</td></tr>
          <tr><td>Note credito</td><td>{euro(reportCreditTotal)}</td><td>{euro(previousCreditTotal)}</td><td>{euro(reportCreditTotal-previousCreditTotal)}</td></tr>
          <tr><td>Fatturato netto</td><td>{euro(reportNetInvoiced)}</td><td>{euro(previousNetInvoiced)}</td><td>{euro(reportNetInvoiced-previousNetInvoiced)}</td></tr>
        </tbody></table></div>
        <h3>Risultati per categoria</h3>
        <div className="si-table-wrap"><table><thead><tr><th>Categoria</th><th>N. ordini</th><th>Ordinato</th><th>Fatturato</th><th>Note credito</th><th>Fatturato netto</th></tr></thead><tbody>
          {categoryReport.map(x=><tr key={x.label}><td>{x.label}</td><td>{x.count}</td><td>{euro(x.orders)}</td><td>{euro(x.invoiced)}</td><td>{euro(x.credits)}</td><td>{euro(x.net)}</td></tr>)}
        </tbody></table></div>
        <h3>Risultati per tipologia</h3>
        <div className="si-table-wrap"><table><thead><tr><th>Tipologia</th><th>N. ordini</th><th>Ordinato</th><th>Fatturato</th><th>Note credito</th><th>Fatturato netto</th></tr></thead><tbody>
          {typeReport.map(x=><tr key={x.label}><td>{x.label}</td><td>{x.count}</td><td>{euro(x.orders)}</td><td>{euro(x.invoiced)}</td><td>{euro(x.credits)}</td><td>{euro(x.net)}</td></tr>)}
        </tbody></table></div>
        <h3>Avanzamento obiettivi {reportYear}</h3>
        <p>Il consuntivo è calcolato sul fatturato netto (fatture meno note credito) dall'inizio dell'anno e del trimestre del mese selezionato.</p>
        <div className="si-table-wrap"><table><thead><tr><th>Categoria</th><th>Consuntivo annuale</th><th>Obiettivo annuale</th><th>Avanzamento</th><th>Consuntivo trimestre</th><th>Obiettivo trimestrale</th><th>Avanzamento</th></tr></thead><tbody>
          {goalProgress.map(x=><tr key={x.label}><td>{x.label}</td><td>{euro(x.annualActual)}</td><td>{euro(x.annualTarget)}</td><td>{percent(x.annualActual,x.annualTarget)}</td><td>{euro(x.quarterActual)}</td><td>{euro(x.quarterTarget)}</td><td>{percent(x.quarterActual,x.quarterTarget)}</td></tr>)}
        </tbody></table></div>
        {!reportOrders.length&&!reportInvoices.length&&!reportCredits.length&&<p className="si-empty">Nessun movimento registrato nel mese selezionato.</p>}
      </div>}
      {tab==='backup' && <div className="si-panel"><h3>Esportazione e ripristino dati</h3><p>Il backup contiene ordini, fatture, note credito e obiettivi attualmente presenti nel database.</p><div className="si-toolbar"><button className="si-btn" onClick={downloadBackup}>Scarica backup JSON</button><button className="si-btn" onClick={exportExcel}>Esporta Excel (.xlsx)</button><button className="si-btn secondary" onClick={exportCsv}>Esporta elenco ordini CSV</button><button className="si-btn" onClick={exportFullPDF}>Esporta tutto in PDF</button><button className="si-btn" onClick={exportFullWord}>Esporta tutto in Word (.doc)</button></div><hr/><h3>Ripristina da backup JSON</h3><p>Seleziona un backup JSON scaricato da questa applicazione. Il ripristino aggiunge o aggiorna i record presenti nel file, senza cancellare quelli già presenti nel database ma assenti dal backup.</p><div className="si-toolbar"><input type="file" accept=".json,application/json" disabled={!canEdit || saving} onChange={e=>setRestoreFile(e.target.files?.[0] || null)}/><button className="si-btn" onClick={restoreBackup} disabled={!canEdit || !restoreFile || saving}>{saving?'Ripristino in corso…':'Ripristina backup JSON'}</button></div>{!canEdit&&<p className="si-warning">Per ripristinare i dati è necessario il permesso di modifica SELL IN.</p>}{restoreFile&&<p className="si-empty">File selezionato: {restoreFile.name}</p>}<p className="si-warning">Il ripristino non elimina record. Prima di procedere, è consigliabile scaricare un backup aggiornato del database.</p></div>}
    </>}
    {editing && <OrderModal order={editing} invoices={editing.id?invoicesFor(editing.id):[]} canDelete={canDelete} saving={saving} onClose={()=>setEditing(null)} onSave={saveOrder}/>}
    {creditEditing && <CreditModal credit={creditEditing} orders={orders} saving={saving} onClose={()=>setCreditEditing(null)} onSave={saveCredit}/>}
  </div>;
}

function OrdersTable({rows,invoicesFor,creditsFor,invoiced,effective,statusLabel,onOpen,onDelete,canEdit,canDelete}) {
  const sortedRows = [...rows].sort((a, b) => String(b.order_number || '').localeCompare(String(a.order_number || ''), 'it', { numeric: true, sensitivity: 'base' }));
  return <div className="si-table-wrap"><table><thead><tr><th>N. ordine</th><th>Data</th><th>Categoria</th><th>Tipologia</th><th>Importo</th><th>Fatturato</th><th>Residuo</th><th>Stato</th><th>Note credito</th><th></th></tr></thead><tbody>{sortedRows.map(o=>{const cr=creditsFor(o.id);return <tr
  key={o.id}
  style={{
    backgroundColor:
      o.status === 'open' ? '#fff8e1' :
      o.status === 'invoiced' ? '#e8f5e9' :
      o.status === 'partially_invoiced' ? '#e3f2fd' :
      o.status === 'cancelled' ? '#ffebee' :
      o.status === 'partially_cancelled' ? '#fff3e0' :
      '#ffffff'
  }}
><td><b>{o.order_number}</b></td><td>{o.order_date}</td><td>{CATEGORIES[o.category]}</td><td>{TYPES[o.order_type]}</td><td>{euro(effective(o))}</td><td>{euro(invoiced(o))}</td><td>{euro(Math.max(0,effective(o)-invoiced(o)))}</td><td><span className="si-status">{statusLabel(o)}</span></td><td>{cr.length?cr.map(c=><div key={c.id}>{c.credit_note_number||'NC'} · {euro(c.amount)}</div>):'—'}</td><td>{canEdit&&<button className="si-link" onClick={()=>onOpen(o)}>Apri</button>} {canDelete&&<button className="si-link danger" onClick={()=>onDelete(o)}>Elimina</button>}</td></tr>})}</tbody></table>{!rows.length&&<p className="si-empty">Nessun ordine trovato.</p>}</div>;
}
function OrderModal({order,invoices,canDelete,saving,onClose,onSave}) {
  const [rows,setRows]=useState(invoices.length?invoices.map(i=>({invoice_date:i.invoice_date,invoice_amount:i.amount})): [{invoice_date:'',invoice_amount:''}]);
  const [status,setStatus]=useState(order.status||'open');
  const [orderAmount,setOrderAmount]=useState(Number(order.order_amount || 0));
  const handleStatusChange = value => {
    setStatus(value);
    if (value !== 'invoiced') return;
    const target = money(orderAmount);
    const alreadyInvoiced = rows.reduce((sum, row) => sum + money(row.invoice_amount), 0);
    const remaining = money(target - alreadyInvoiced);
    if (remaining <= 0) return;
    setRows(current => {
      const next = [...current];
      const emptyIndex = next.findIndex(row => !Number(row.invoice_amount || 0));
      if (emptyIndex >= 0) {
        next[emptyIndex] = { ...next[emptyIndex], invoice_date: next[emptyIndex].invoice_date || today(), invoice_amount: remaining };
      } else {
        next.push({ invoice_date: today(), invoice_amount: remaining });
      }
      return next;
    });
  };
  return <div className="si-overlay"><form className="si-modal" onSubmit={onSave}><div className="si-modal-head"><h2>{order.id?'Modifica ordine':'Nuovo ordine MAN'}</h2><button type="button" onClick={onClose}>×</button></div><div className="si-form"><label>Numero ordine *<input name="order_number" required defaultValue={order.order_number||''}/></label><label>Data ordine *<input name="order_date" type="date" required defaultValue={order.order_date||today()}/></label><label>Importo ordine (€) *<input name="order_amount" type="number" min="0.01" step="0.01" required value={orderAmount || ''} onChange={e=>setOrderAmount(money(e.target.value))}/></label><label>Tipologia<select name="order_type" defaultValue={order.order_type||'stock'}>{Object.entries(TYPES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><label>Categoria<select name="category" defaultValue={order.category||'ricambi'}>{Object.entries(CATEGORIES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><label>Stato<select name="status" value={status} onChange={e=>handleStatusChange(e.target.value)}>{Object.entries(STATUSES).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>{status==='partially_cancelled'&&<label>Importo annullato parzialmente (€)<input name="cancelled_amount" type="number" min="0.01" step="0.01" defaultValue={order.cancelled_amount||''}/></label>}<div className="si-wide"><b>Fatture associate</b>{rows.map((r,i)=><div className="si-invoice-row" key={i}><input aria-label="Data fattura" name="invoice_date" type="date" value={r.invoice_date||''} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,invoice_date:e.target.value}:x))}/><input aria-label="Importo fattura" name="invoice_amount" type="number" min="0.01" step="0.01" placeholder="Importo €" value={r.invoice_amount||''} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,invoice_amount:e.target.value}:x))}/><button type="button" className="si-link danger" onClick={()=>setRows(rows.filter((_,j)=>j!==i))}>Rimuovi</button></div>)}<button type="button" className="si-btn secondary" onClick={()=>setRows([...rows,{invoice_date:'',invoice_amount:''}])}>＋ Aggiungi fattura</button></div><label className="si-wide">Note<textarea name="notes" defaultValue={order.notes||''}/></label></div><div className="si-modal-actions"><button type="button" className="si-btn secondary" onClick={onClose}>Annulla</button><button className="si-btn" disabled={saving}>{saving?'Salvataggio…':'Salva ordine'}</button></div></form></div>;
}
function CreditModal({credit,orders,saving,onClose,onSave}) { return <div className="si-overlay"><form className="si-modal" onSubmit={onSave}><div className="si-modal-head"><h2>{credit.id?'Modifica nota credito':'Nuova nota credito'}</h2><button type="button" onClick={onClose}>×</button></div><div className="si-form"><label>Ordine collegato *<select name="order_id" required defaultValue={credit.order_id||''}><option value="">Seleziona ordine</option>{orders.map(o=><option value={o.id} key={o.id}>{o.order_number}</option>)}</select></label><label>Numero nota credito<input name="credit_note_number" defaultValue={credit.credit_note_number||''}/></label><label>Data *<input name="credit_note_date" type="date" required defaultValue={credit.credit_note_date||today()}/></label><label>Importo (€) *<input name="amount" type="number" min="0.01" step="0.01" required defaultValue={credit.amount||''}/></label><label>Ordine acquisto di riferimento<input name="reference_purchase_order" defaultValue={credit.reference_purchase_order||''}/></label><label className="si-wide">Note<textarea name="notes" defaultValue={credit.notes||''}/></label></div><div className="si-modal-actions"><button type="button" className="si-btn secondary" onClick={onClose}>Annulla</button><button className="si-btn" disabled={saving}>{saving?'Salvataggio…':'Salva nota credito'}</button></div></form></div>; }
