import React, { useEffect, useState } from 'react';
import { configured, supabase } from './supabase';

const RETURN_TYPES = [
  'ECOLINE',
  'TRIMESTRALE',
  'ANOMALIA',
  'P@P',
  'ANNUO',
  'GARANZIA'
];

const PRICE_TYPES = ['TRIMESTRALE', 'ANOMALIA', 'P@P', 'ANNUO'];

const initialForm = {
  return_type: '',
  customer_id: '',
  site_id: '',
  mechanic: '',
  product_code: '',
  description: '',
  quantity: '1',
  weight: '',
  deposit_code: '',
  is_warranty: false,
  return_price: '',
  purchase_price: '',
  customer_delivery_at: '',
  customer_return_at: '',
  received_at: '',
  warehouse: '',
  notes: ''
};

const styles = {
  page: { padding: '4px 0 30px' },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24
  },
  title: { margin: 0, fontSize: 26, fontWeight: 800, color: '#17365c' },
  subtitle: { margin: '5px 0 0', color: '#64748b', fontSize: 14 },
  primaryButton: {
    background: '#174a7e',
    color: '#fff',
    border: 0,
    borderRadius: 9,
    padding: '13px 22px',
    fontWeight: 700,
    cursor: 'pointer',
    fontSize: 14
  },
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
    gap: 14,
    marginBottom: 24
  },
  card: {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: 12,
    padding: '18px 16px',
    boxShadow: '0 2px 8px rgba(15,23,42,0.04)'
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: 800,
    color: '#64748b',
    letterSpacing: '.4px'
  },
  cardValue: {
    fontSize: 28,
    fontWeight: 800,
    color: '#17365c',
    marginTop: 9
  },
  panel: {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: 12,
    padding: 20,
    boxShadow: '0 2px 8px rgba(15,23,42,0.04)'
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: 800,
    color: '#17365c',
    margin: '0 0 18px'
  },
  tableWrap: { width: '100%', overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', minWidth: 700 },
  th: {
    textAlign: 'left',
    padding: '12px 10px',
    background: '#edf3f9',
    color: '#36516e',
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: 'nowrap'
  },
  td: {
    padding: '13px 10px',
    borderBottom: '1px solid #edf0f4',
    fontSize: 13,
    color: '#334155'
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15,23,42,.62)',
    zIndex: 9999,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  modal: {
    background: '#f8fafc',
    width: 'min(100%, 1050px)',
    maxHeight: '94vh',
    overflowY: 'auto',
    borderRadius: 16,
    boxShadow: '0 20px 60px rgba(0,0,0,.25)'
  },
  modalHeader: {
    background: '#17365c',
    color: '#fff',
    padding: '20px 26px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'sticky',
    top: 0,
    zIndex: 2
  },
  section: {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: 11,
    padding: 20,
    marginBottom: 16
  },
  sectionTitle: {
    margin: '0 0 18px',
    color: '#174a7e',
    fontSize: 13,
    fontWeight: 800,
    letterSpacing: '.5px',
    borderBottom: '1px solid #e8edf3',
    paddingBottom: 11
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: 16
  },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: 7,
    color: '#475569',
    fontSize: 11,
    fontWeight: 800
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 42,
    border: '1px solid #cbd5e1',
    borderRadius: 7,
    padding: '9px 11px',
    background: '#fff',
    color: '#1e293b',
    fontSize: 14,
    outlineColor: '#3978b8'
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 10,
    padding: '16px 24px',
    background: '#fff',
    borderTop: '1px solid #e2e8f0',
    position: 'sticky',
    bottom: 0
  },
  secondaryButton: {
    background: '#e8edf3',
    color: '#334155',
    border: 0,
    borderRadius: 8,
    padding: '12px 20px',
    fontWeight: 700,
    cursor: 'pointer'
  }
};

function Field({ label, children }) {
  return (
    <label style={styles.label}>
      {label}
      {children}
    </label>
  );
}

function Input({ value, onChange, type = 'text', ...props }) {
  return (
    <input
      style={styles.input}
      type={type}
      value={value}
      onChange={onChange}
      {...props}
    />
  );
}

export default function Resi({ permission = 'none' }) {
  const [customers, setCustomers] = useState([]);
  const [sites, setSites] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [savedNumber, setSavedNumber] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [selectedReturn, setSelectedReturn] = useState(null);
const [selectedLine, setSelectedLine] = useState(null);
const [detailOpen, setDetailOpen] = useState(false);
const [editMode, setEditMode] = useState(false);
const [returnLines, setReturnLines] = useState([]);
const [activeFilter, setActiveFilter] = useState('');
const [activeTypeFilter, setActiveTypeFilter] = useState('');
const [ecolineCounter, setEcolineCounter] = useState({
  id: null,
  counter_date: new Date().toISOString().slice(0, 10),
  open_count: 0,
  in_progress_count: 0,
  closed_count: 0,
  total_count: 0
});

const [counterSaving, setCounterSaving] = useState(false);

  const canView = ['view', 'edit', 'full'].includes(permission);
  const canEdit = ['edit', 'full'].includes(permission);

  useEffect(() => {
    if (canView) loadData();
  }, [canView]);

  async function loadData() {
    if (!configured || !supabase) {
      setError('Connessione a Supabase non configurata.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

const [
  customersResult,
  sitesResult,
  returnsResult,
  linesResult,
  counterResult
] = await Promise.all([
    supabase
      .from('customers')
      .select('id, customer_code, company_name')
      .order('company_name'),

    supabase
      .from('customer_sites')
      .select('id, customer_id, site_name')
      .order('site_name'),

    supabase
   .from('returns')
.select(`
  id,
  return_number,
  return_type,
  customer_id,
  customer_name,
  site_id,
  mechanic,
  opened_at,
  customer_delivery_at,
  customer_return_at,
  received_at,
  warehouse,
  unloaded_at,
  shipped_at,
  ddt_number,
  invoice_credit_number,
  invoice_credit_date,
  administrative_closed_at,
  notes,
  status
`)
      .order('created_at', { ascending: false }),

   supabase
  .from('return_lines')
  .select(`
    id,
    return_id,
    description,
    quantity,
    product_code,
    weight,
    deposit_code,
    return_price,
    purchase_price,
    is_warranty
  `),

supabase
  .from('return_ecoline_counters')
  .select('id, counter_date, open_count, in_progress_count, closed_count, total_count')
  .order('counter_date', { ascending: false })
  .limit(1)
  .maybeSingle()
]);

if (customersResult.error) throw customersResult.error;
if (sitesResult.error) throw sitesResult.error;
if (returnsResult.error) throw returnsResult.error;
if (linesResult.error) throw linesResult.error;
if (counterResult.error) throw counterResult.error;

setCustomers(customersResult.data || []);
setSites(sitesResult.data || []);
setReturns(returnsResult.data || []);
setReturnLines(linesResult.data || []);
if (counterResult.data) {
  const counter = counterResult.data;

  setEcolineCounter({
    ...counter,
    total_count:
      (Number(counter.open_count) || 0) +
      (Number(counter.in_progress_count) || 0) +
      (Number(counter.closed_count) || 0)
  });
}
    } catch (err) {
      console.error(err);
      setError(err.message || 'Errore durante il caricamento dei dati.');
    } finally {
      setLoading(false);
    }
  }
function updateCounterField(field, value) {
  setEcolineCounter(previous => {
    const updated = {
      ...previous,
      [field]: value
    };

    updated.total_count =
      (Number(updated.open_count) || 0) +
      (Number(updated.in_progress_count) || 0) +
      (Number(updated.closed_count) || 0);

    return updated;
  });
}

async function saveEcolineCounter() {
  if (!canEdit) return;

  try {
    setCounterSaving(true);
    setError('');
    setSuccess('');

    const payload = {
      counter_date: ecolineCounter.counter_date,
      open_count: Number(ecolineCounter.open_count) || 0,
      in_progress_count: Number(ecolineCounter.in_progress_count) || 0,
      closed_count: Number(ecolineCounter.closed_count) || 0,
      total_count:
  (Number(ecolineCounter.open_count) || 0) +
  (Number(ecolineCounter.in_progress_count) || 0) +
  (Number(ecolineCounter.closed_count) || 0),
      updated_at: new Date().toISOString()
    };

    let result;

    if (ecolineCounter.id) {
      result = await supabase
        .from('return_ecoline_counters')
        .update(payload)
        .eq('id', ecolineCounter.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from('return_ecoline_counters')
        .insert(payload)
        .select()
        .single();
    }

    if (result.error) throw result.error;

    setEcolineCounter(result.data);
    setSuccess('Contatore ECOLINE salvato correttamente.');
  } catch (err) {
    setError(err.message || 'Errore durante il salvataggio del contatore.');
  } finally {
    setCounterSaving(false);
  }
}
  function updateField(field, value) {
    setForm(previous => ({ ...previous, [field]: value }));
    setError('');
  }

  function openModal() {
    setForm(initialForm);
    setError('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setError('');
  }

  const customerSites = sites.filter(
    site => site.customer_id === form.customer_id
  );

  const showPrices = PRICE_TYPES.includes(form.return_type);
  const showDeposit = form.return_type === 'ECOLINE';

  const counts = {
    toReceive: returns.filter(r => !r.received_at).length,
    warehouseAbove: returns.filter(
      r => r.received_at && !r.unloaded_at && r.warehouse === 'SOPRA'
    ).length,
    warehouseOutside: returns.filter(
      r => r.received_at && !r.unloaded_at && r.warehouse === 'FUORI'
    ).length,
    toShip: returns.filter(r => r.unloaded_at && !r.shipped_at).length,
    shipped: returns.filter(r => !!r.shipped_at).length,
    toClose: returns.filter(
      r => r.shipped_at &&
      !r.administrative_closed_at &&
      PRICE_TYPES.includes(r.return_type)
    ).length
  };
  const filteredReturns = returns.filter(r => {
    if (activeTypeFilter && r.return_type !== activeTypeFilter) {
  return false;
}
    switch (activeFilter) {
      case 'toReceive':
        return !r.received_at;

      case 'warehouseAbove':
        return r.received_at && !r.unloaded_at && r.warehouse === 'SOPRA';

      case 'warehouseOutside':
        return r.received_at && !r.unloaded_at && r.warehouse === 'FUORI';

      case 'toShip':
        return r.unloaded_at && !r.shipped_at;

      case 'shipped':
        return !!r.shipped_at;

      case 'toClose':
        return r.shipped_at &&
          !r.administrative_closed_at &&
          PRICE_TYPES.includes(r.return_type);
          case 'closed':
  return !!r.shipped_at &&
    (!PRICE_TYPES.includes(r.return_type) || !!r.administrative_closed_at);

      default:
        return true;
    }
  });

 const openReturnDetail = returnItem => {
  const line = returnLines.find(
    item => item.return_id === returnItem.id
  );

  setSelectedReturn(returnItem);
  setSelectedLine(line || null);

  setForm({
    ...initialForm,
    return_type: returnItem.return_type || '',
    customer_id: returnItem.customer_id || '',
    site_id: returnItem.site_id || '',
    mechanic: returnItem.mechanic || '',
    product_code: line?.product_code || '',
    description: line?.description || '',
    quantity: line?.quantity ?? 1,
    weight: line?.weight ?? '',
    deposit_code: line?.deposit_code || '',
    is_warranty: line?.is_warranty || false,
    return_price: line?.return_price ?? '',
    purchase_price: line?.purchase_price ?? '',
    customer_delivery_at: returnItem.customer_delivery_at || '',
    customer_return_at: returnItem.customer_return_at || '',
    received_at: returnItem.received_at || '',
    warehouse: returnItem.warehouse || '',
    notes: returnItem.notes || ''
  });

  setDetailOpen(true);
  setEditMode(false);
  setError('');
};
async function saveReturnChanges() {
  if (!canEdit || !selectedReturn) return;

  setError('');

  if (!form.return_type || !form.customer_id) {
    setError('Seleziona la tipologia di reso e il cliente.');
    return;
  }

  if (!form.product_code.trim() || !form.description.trim()) {
    setError('Inserisci codice ricambio e descrizione.');
    return;
  }

  if (!form.quantity || Number(form.quantity) <= 0) {
    setError('La quantità deve essere maggiore di zero.');
    return;
  }

  if (form.received_at && !form.warehouse) {
    setError('Seleziona il magazzino di destinazione.');
    return;
  }

  if (!form.received_at && form.warehouse) {
    setError('Non puoi selezionare un magazzino senza la data di ricezione.');
    return;
  }

  if (
    PRICE_TYPES.includes(form.return_type) &&
    (form.return_price === '' || form.purchase_price === '')
  ) {
    setError('Inserisci entrambi i prezzi.');
    return;
  }

  try {
    setSaving(true);

    const returnData = {
      customer_id: form.customer_id,
      site_id: form.site_id,
      opened_at: selectedReturn.opened_at,
      return_type: form.return_type,
      mechanic: form.mechanic,
      customer_delivery_at: form.customer_delivery_at,
      customer_return_at: form.customer_return_at,
      received_at: form.received_at,
      warehouse: form.warehouse,
      unloaded_at: selectedReturn.unloaded_at,
      shipped_at: selectedReturn.shipped_at,
      ddt_number: selectedReturn.ddt_number,
      invoice_credit_number: selectedReturn.invoice_credit_number,
      invoice_credit_date: selectedReturn.invoice_credit_date,
      administrative_closed_at: selectedReturn.administrative_closed_at,
      notes: form.notes
    };

    const lineData = {
      product_code: form.product_code.trim(),
      description: form.description.trim(),
      quantity: form.quantity,
      weight: form.weight,
      deposit_code: form.deposit_code,
      return_price: PRICE_TYPES.includes(form.return_type)
        ? form.return_price
        : '',
      purchase_price: PRICE_TYPES.includes(form.return_type)
        ? form.purchase_price
        : '',
      is_warranty:
        form.return_type === 'GARANZIA' ||
        (form.return_type === 'ECOLINE' && form.is_warranty)
    };

    const { error: updateError } = await supabase.rpc(
      'update_return_with_line',
      {
        p_return_id: selectedReturn.id,
        p_line_id: selectedLine?.id || null,
        p_return: returnData,
        p_line: lineData
      }
    );

    if (updateError) throw updateError;

    setSuccess(`Reso ${selectedReturn.return_number} aggiornato correttamente.`);
    setDetailOpen(false);
    setEditMode(false);

    await loadData();

  } catch (err) {
    console.error('Errore aggiornamento reso:', err);
    setError(err.message || 'Errore durante l’aggiornamento del reso.');
  } finally {
    setSaving(false);
  }
}
  async function saveReturn(event) {
    event.preventDefault();

    if (!canEdit) return;

    setError('');

    if (!form.return_type) {
      setError('Seleziona la tipologia di reso.');
      return;
    }

    if (!form.customer_id) {
      setError('Seleziona il cliente.');
      return;
    }

    if (!form.product_code.trim() || !form.description.trim()) {
      setError('Inserisci codice ricambio e descrizione.');
      return;
    }

    if (!form.quantity || Number(form.quantity) <= 0) {
      setError('La quantità deve essere maggiore di zero.');
      return;
    }

    if (form.received_at && !form.warehouse) {
      setError('Seleziona il magazzino di destinazione.');
      return;
    }

    if (showPrices &&
        (form.return_price === '' || form.purchase_price === '')) {
      setError('Inserisci entrambi i prezzi.');
      return;
    }

    try {
      setSaving(true);

      const returnData = {
        customer_id: form.customer_id,
        site_id: form.site_id || '',
        opened_at: new Date().toISOString().slice(0, 10),
        return_type: form.return_type,
        mechanic: form.mechanic,
        customer_delivery_at: form.customer_delivery_at,
        customer_return_at: form.customer_return_at,
        received_at: form.received_at,
        warehouse: form.warehouse,
        notes: form.notes
      };

      const lineData = {
        product_code: form.product_code.trim(),
        description: form.description.trim(),
        quantity: form.quantity,
        weight: form.weight,
        deposit_code: form.deposit_code,
        return_price: showPrices ? form.return_price : '',
        purchase_price: showPrices ? form.purchase_price : '',
        is_warranty:
          form.return_type === 'GARANZIA' ||
          (form.return_type === 'ECOLINE' && form.is_warranty)
      };

      const { data, error: saveError } = await supabase.rpc(
        'create_return_with_line',
        {
          p_return: returnData,
          p_line: lineData
        }
      );

      if (saveError) throw saveError;

      setSavedNumber(data.return_number);
      setSuccess(`Reso ${data.return_number} salvato correttamente.`);
      setModalOpen(false);
      setForm(initialForm);

      await loadData();

    } catch (err) {
      console.error('Errore salvataggio reso:', err);
      setError(err.message || 'Errore durante il salvataggio del reso.');
    } finally {
      setSaving(false);
    }
  }

  if (!canView) {
    return <div className="sellin-card">Non hai i permessi per visualizzare RESI.</div>;
  }

  if (loading) {
    return <div className="sellin-card">Caricamento RESI...</div>;
  }
const RETURN_TYPE_LABELS = [
  'ECOLINE',
  'TRIMESTRALE',
  'ANOMALIA',
  'P@P',
  'ANNUO',
  'GARANZIA'
];

const getReturnStage = (r) => {
  if (!r.received_at) return 'toReceive';

  if (r.received_at && !r.unloaded_at) {
    return r.warehouse === 'SOPRA' ? 'warehouseAbove' : 'warehouseOutside';
  }

  if (r.unloaded_at && !r.shipped_at) return 'toShip';

  if (r.shipped_at) {
    if (PRICE_TYPES.includes(r.return_type) && !r.administrative_closed_at) {
      return 'shipped';
    }
    return 'closed';
  }

  return null;
};

const typeSummary = RETURN_TYPE_LABELS.map(type => {
  const typeReturns = returns.filter(r => r.return_type === type);

  return {
    type,
    toReceive: typeReturns.filter(r => getReturnStage(r) === 'toReceive').length,
    warehouseAbove: typeReturns.filter(r => getReturnStage(r) === 'warehouseAbove').length,
    warehouseOutside: typeReturns.filter(r => getReturnStage(r) === 'warehouseOutside').length,
    toShip: typeReturns.filter(r => getReturnStage(r) === 'toShip').length,
    shipped: typeReturns.filter(r => getReturnStage(r) === 'shipped').length,
    closed: typeReturns.filter(r => getReturnStage(r) === 'closed').length,
    total: typeReturns.length
  };
});

const typeSummaryTotals = typeSummary.reduce((totals, row) => {
  Object.keys(totals).forEach(key => {
    totals[key] += row[key] || 0;
  });
  return totals;
}, {
  toReceive: 0,
  warehouseAbove: 0,
  warehouseOutside: 0,
  toShip: 0,
  shipped: 0,
  closed: 0,
  total: 0
});
  const summaryCards = [
  ['toReceive', 'RESI DA RICEVERE', counts.toReceive],
  ['warehouseAbove', 'MAGAZZINO SOPRA', counts.warehouseAbove],
  ['warehouseOutside', 'MAGAZZINO FUORI', counts.warehouseOutside],
  ['toShip', 'RESI DA SPEDIRE', counts.toShip],
  ['shipped', 'RESI INVIATI', counts.shipped],
  ['toClose', 'DA CHIUDERE', counts.toClose]
];

  return (
    <div style={styles.page}>

      <style>{`
        .resi-action:hover { filter: brightness(1.08); }
        .resi-row:hover { background: #f8fafc; }
        .resi-close:hover { background: rgba(255,255,255,.15); }
        @media(max-width:600px) {
          .resi-modal-content { padding: 14px !important; }
        }
      `}</style>

      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>RESI</h1>
          <p style={styles.subtitle}>Gestione resi, magazzino e spedizioni</p>
        </div>

        {canEdit && (
          <button
            className="resi-action"
            style={styles.primaryButton}
            onClick={openModal}
          >
            + NUOVO RESO
          </button>
        )}
      </div>

      {error && !modalOpen && !detailOpen && (
        <div style={{
          padding: 13,
          marginBottom: 16,
          borderRadius: 8,
          background: '#fee2e2',
          color: '#991b1b'
        }}>
          {error}
          <button onClick={loadData} style={{ marginLeft: 12 }}>
            RIPROVA
          </button>
        </div>
      )}

      {success && (
        <div style={{
          padding: 14,
          marginBottom: 18,
          borderRadius: 9,
          background: '#dcfce7',
          color: '#166534',
          fontWeight: 700
        }}>
          {success}
        </div>
      )}

      <div style={styles.cards}>
  {summaryCards.map(([filter, label, value]) => (
    <div
      key={filter}
      onClick={() => setActiveFilter(
        activeFilter === filter ? '' : filter
      )}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActiveFilter(activeFilter === filter ? '' : filter);
        }
      }}
      title={`Clicca per filtrare: ${label}`}
      style={{
        ...styles.card,
        cursor: 'pointer',
        border: activeFilter === filter
          ? '2px solid #174a7e'
          : '1px solid #e2e8f0',
        background: activeFilter === filter ? '#edf3f9' : '#fff'
      }}
    >
      <div style={styles.cardLabel}>{label}</div>
      <div style={styles.cardValue}>{value}</div>
    </div>
  ))}
</div>
<div style={{
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: 12,
  padding: 22,
  marginBottom: 24
}}>
  <h2 style={{
    margin: '0 0 18px',
    color: '#17365c',
    fontSize: 18,
    fontWeight: 800
  }}>
    CONTATORE ECOLINE
  </h2>

  <div style={{ marginBottom: 18 }}>
    <label style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>
      DATA CONTATORE
    </label>

    <input
      type="date"
      value={ecolineCounter.counter_date || ''}
      disabled={!canEdit}
      onChange={e => updateCounterField('counter_date', e.target.value)}
      style={{ padding: 10, border: '1px solid #cbd5e1', borderRadius: 7 }}
    />
  </div>

  <div style={{
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: 14
  }}>
    {[
      ['open_count', 'RESI APERTI'],
      ['in_progress_count', 'RESI IN ELABORAZIONE'],
      ['closed_count', 'RESI CHIUSI'],
      ['total_count', 'RESI TOTALI']
    ].map(([field, label]) => {
      const value = Number(ecolineCounter[field]) || 0;
      const total = Number(ecolineCounter.total_count) || 0;
      const percentage = total > 0
        ? (value / total * 100).toFixed(1)
        : '0.0';

      return (
        <div key={field} style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 9,
          padding: 15
        }}>
          <label style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 800,
            color: '#475569',
            marginBottom: 10
          }}>
            {label}
          </label>

          <input
            type="number"
            min="0"
            value={ecolineCounter[field]}
           readOnly={field === 'total_count' || !canEdit}
onChange={e => {
  if (field !== 'total_count') {
    updateCounterField(field, e.target.value);
  }
}}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 12,
              border: '1px solid #cbd5e1',
              borderRadius: 7,
              fontSize: 22,
              fontWeight: 800
            }}
          />

          <div style={{
            marginTop: 9,
            color: '#174a7e',
            fontWeight: 700,
            fontSize: 14
          }}>
            {percentage}%
          </div>
        </div>
      );
    })}
  </div>

  {canEdit && (
    <button
      onClick={saveEcolineCounter}
      disabled={counterSaving}
      style={{
        ...styles.primaryButton,
        marginTop: 18,
        opacity: counterSaving ? 0.6 : 1
      }}
    >
      {counterSaving ? 'SALVATAGGIO...' : 'SALVA CONTATORE'}
    </button>
  )}
</div>
<div style={styles.panel}>
  <h2 style={styles.panelTitle}>RIEPILOGO RESI PER TIPOLOGIA</h2>

  <div style={{ overflowX: 'auto' }}>
    <table style={styles.table}>
      <thead>
        <tr>
          {[
            'TIPOLOGIA',
            'DA RICEVERE',
            'MAGAZZINO SOPRA',
            'MAGAZZINO FUORI',
            'DA SPEDIRE',
            'INVIATI',
            'CHIUSI',
            'TOTALE'
          ].map(label => (
            <th key={label} style={styles.th}>{label}</th>
          ))}
        </tr>
      </thead>

      <tbody>
        {typeSummary.map(row => (
          <tr key={row.type}>
            <td style={styles.td}><strong>{row.type}</strong></td>

            {[
              ['toReceive', row.toReceive],
              ['warehouseAbove', row.warehouseAbove],
              ['warehouseOutside', row.warehouseOutside],
              ['toShip', row.toShip],
              ['shipped', row.shipped],
              ['closed', row.closed]
            ].map(([stage, value]) => (
              <td key={stage} style={styles.td}>
                <button
                  onClick={() => {
                    setActiveTypeFilter(row.type);
                    setActiveFilter(stage);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#174a7e',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                >
                  {value}
                </button>
              </td>
            ))}

            <td style={styles.td}>
              <button
                onClick={() => {
                  setActiveTypeFilter(row.type);
                  setActiveFilter('');
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#174a7e',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline'
                }}
              >
                {row.total}
              </button>
            </td>
          </tr>
        ))}

        <tr style={{ background: '#edf3f9', fontWeight: 700 }}>
          <td style={styles.td}>TOTALE</td>

          {[
            'toReceive',
            'warehouseAbove',
            'warehouseOutside',
            'toShip',
            'shipped',
            'closed',
            'total'
          ].map(stage => (
            <td key={stage} style={styles.td}>
              <button
                onClick={() => {
                  setActiveTypeFilter('');
                  setActiveFilter(stage === 'total' ? '' : stage);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#174a7e',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline'
                }}
              >
                {typeSummaryTotals[stage]}
              </button>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  </div>

  {(activeTypeFilter || activeFilter) && (
    <button
      onClick={() => {
        setActiveTypeFilter('');
        setActiveFilter('');
      }}
      style={{ ...styles.secondaryButton, marginTop: 15 }}
    >
      AZZERA FILTRI RIEPILOGO
    </button>
  )}
</div>

<div style={styles.panel}>
  <h2 style={styles.panelTitle}>ULTIMI RESI REGISTRATI</h2>
        {activeFilter && (
  <button
    onClick={() => setActiveFilter('')}
    style={{
      ...styles.secondaryButton,
      marginBottom: 15
    }}
  >
    MOSTRA TUTTI I RESI
  </button>
)}

        {returns.length === 0 ? (
          <div style={{
            padding: '35px 10px',
            textAlign: 'center',
            color: '#64748b'
          }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>📦</div>
            <strong>NESSUN RESO REGISTRATO</strong>
            <p style={{ fontSize: 13 }}>
              Premi NUOVO RESO per inserire la prima pratica.
            </p>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {['NUMERO', 'TIPOLOGIA', 'CLIENTE', 'DATA CARICO', 'STATO'].map(h => (
                    <th key={h} style={styles.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredReturns.slice(0, 15).map(r => {
                  let status = 'DA RICEVERE';

                  if (r.shipped_at) {
                    status = r.administrative_closed_at ||
                      !PRICE_TYPES.includes(r.return_type)
                      ? 'CHIUSO'
                      : 'DA CHIUDERE';
                  } else if (r.unloaded_at) {
                    status = 'DA SPEDIRE';
                  } else if (r.received_at) {
                    status = `IN MAGAZZINO ${r.warehouse || ''}`;
                  }

                  return (
                    <tr
  className="resi-row"
  key={r.id}
  onClick={() => openReturnDetail(r)}
  style={{ cursor: 'pointer' }}
  title="Apri la scheda completa del reso"
>
                      <td style={{ ...styles.td, fontWeight: 800, color: '#174a7e' }}>
                        {r.return_number}
                      </td>
                      <td style={styles.td}>{r.return_type}</td>
                      <td style={styles.td}>{r.customer_name || '—'}</td>
                      <td style={styles.td}>
                        {r.opened_at
                          ? new Date(`${r.opened_at}T00:00:00`).toLocaleDateString('it-IT')
                          : '—'}
                      </td>
                      <td style={styles.td}>
                        <span style={{
                          display: 'inline-block',
                          padding: '5px 9px',
                          borderRadius: 20,
                          background: '#edf3f9',
                          color: '#315578',
                          fontSize: 11,
                          fontWeight: 800,
                          whiteSpace: 'nowrap'
                        }}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div style={styles.overlay} onMouseDown={e => {
          if (e.target === e.currentTarget) closeModal();
        }}>
          <div style={styles.modal}>

            <div style={styles.modalHeader}>
              <div>
                <div style={{ fontSize: 19, fontWeight: 800 }}>
                  NUOVO RESO
                </div>
                <div style={{ fontSize: 12, opacity: .8, marginTop: 4 }}>
                  Inserimento nuova pratica
                </div>
              </div>

              <button
                className="resi-close"
                onClick={closeModal}
                disabled={saving}
                style={{
                  color: '#fff',
                  background: 'transparent',
                  border: 0,
                  fontSize: 27,
                  cursor: 'pointer',
                  padding: '0 5px'
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={saveReturn}>
              <div className="resi-modal-content" style={{ padding: 24 }}>

                {error && (
                  <div style={{
                    background: '#fee2e2',
                    color: '#991b1b',
                    padding: 12,
                    borderRadius: 8,
                    marginBottom: 16,
                    fontSize: 13
                  }}>
                    {error}
                  </div>
                )}

                <div style={styles.section}>
                  <h3 style={styles.sectionTitle}>01 — DATI DEL RESO</h3>

                  <div style={styles.grid}>
                    <Field label="TIPOLOGIA DI RESO *">
                      <select
                        style={styles.input}
                        value={form.return_type}
                        onChange={e => updateField('return_type', e.target.value)}
                        required
                      >
                        <option value="">Seleziona tipologia</option>
                        {RETURN_TYPES.map(type => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </Field>

                    <Field label="NOME CLIENTE *">
                      <select
                        style={styles.input}
                        value={form.customer_id}
                        onChange={e => {
                          setForm(p => ({
                            ...p,
                            customer_id: e.target.value,
                            site_id: ''
                          }));
                        }}
                        required
                      >
                        <option value="">Seleziona cliente</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.company_name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="SEDE CLIENTE">
                      <select
                        style={styles.input}
                        value={form.site_id}
                        onChange={e => updateField('site_id', e.target.value)}
                        disabled={!form.customer_id}
                      >
                        <option value="">Nessuna sede selezionata</option>
                        {customerSites.map(s => (
                          <option key={s.id} value={s.id}>{s.site_name}</option>
                        ))}
                      </select>
                    </Field>

                    <Field label="MECCANICO">
                      <Input
                        value={form.mechanic}
                        onChange={e => updateField('mechanic', e.target.value)}
                      />
                    </Field>
                  </div>
                </div>

                <div style={styles.section}>
                  <h3 style={styles.sectionTitle}>02 — DATI DEL RICAMBIO</h3>

                  <div style={styles.grid}>
                    <Field label="CODICE RICAMBIO *">
                      <Input
                        value={form.product_code}
                        onChange={e => updateField('product_code', e.target.value)}
                        required
                      />
                    </Field>

                    <Field label="DESCRIZIONE *">
                      <Input
                        value={form.description}
                        onChange={e => updateField('description', e.target.value)}
                        required
                      />
                    </Field>

                    <Field label="QUANTITÀ *">
                      <Input
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={form.quantity}
                        onChange={e => updateField('quantity', e.target.value)}
                        required
                      />
                    </Field>

                    <Field label="PESO">
                      <Input
                        type="number"
                        min="0"
                        step="0.001"
                        value={form.weight}
                        onChange={e => updateField('weight', e.target.value)}
                      />
                    </Field>

                    {showDeposit && (
                      <Field label="CODICE CAUZIONE">
                        <Input
                          value={form.deposit_code}
                          onChange={e => updateField('deposit_code', e.target.value)}
                        />
                      </Field>
                    )}
                  </div>

                  {form.return_type === 'ECOLINE' && (
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      marginTop: 18,
                      color: '#475569',
                      fontSize: 13,
                      fontWeight: 700
                    }}>
                      <input
                        type="checkbox"
                        checked={form.is_warranty}
                        onChange={e => updateField('is_warranty', e.target.checked)}
                      />
                      RESO ANCHE IN GARANZIA
                    </label>
                  )}
                </div>

                <div style={styles.section}>
                  <h3 style={styles.sectionTitle}>03 — DATE E MAGAZZINO</h3>

                  <div style={styles.grid}>
                    <Field label="DATA CONSEGNA AL CLIENTE">
                      <Input
                        type="date"
                        value={form.customer_delivery_at}
                        onChange={e => updateField('customer_delivery_at', e.target.value)}
                      />
                    </Field>

                    <Field label="DATA RESTITUZIONE DAL CLIENTE">
                      <Input
                        type="date"
                        value={form.customer_return_at}
                        onChange={e => updateField('customer_return_at', e.target.value)}
                      />
                    </Field>

                    <Field label="DATA DI RICEZIONE IN MAGAZZINO">
                      <Input
                        type="date"
                        value={form.received_at}
                        onChange={e => setForm(p => ({
                          ...p,
                          received_at: e.target.value,
                          warehouse: e.target.value ? p.warehouse : ''
                        }))}
                      />
                    </Field>

                    {form.received_at && (
                      <Field label="MAGAZZINO DI DESTINAZIONE *">
                        <select
                          style={styles.input}
                          value={form.warehouse}
                          onChange={e => updateField('warehouse', e.target.value)}
                          required
                        >
                          <option value="">Seleziona magazzino</option>
                          <option value="SOPRA">SOPRA</option>
                          <option value="FUORI">FUORI</option>
                        </select>
                      </Field>
                    )}
                  </div>
                </div>

                {showPrices && (
                  <div style={styles.section}>
                    <h3 style={styles.sectionTitle}>04 — DATI ECONOMICI</h3>

                    <div style={styles.grid}>
                      <Field label="PREZZO DI RESO (€) *">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.return_price}
                          onChange={e => updateField('return_price', e.target.value)}
                          required
                        />
                      </Field>

                      <Field label="PREZZO DI ACQUISTO (€) *">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.purchase_price}
                          onChange={e => updateField('purchase_price', e.target.value)}
                          required
                        />
                      </Field>
                    </div>

                    {form.return_price !== '' && form.purchase_price !== '' && (
                      <div style={{
                        marginTop: 16,
                        padding: 13,
                        background: '#edf3f9',
                        borderRadius: 8,
                        color: '#174a7e',
                        fontWeight: 800
                      }}>
                        DIFFERENZA PREZZO:{' '}
                        {(Number(form.return_price) - Number(form.purchase_price))
                          .toLocaleString('it-IT', {
                            style: 'currency',
                            currency: 'EUR'
                          })}
                      </div>
                    )}
                  </div>
                )}

                <div style={styles.section}>
                  <h3 style={styles.sectionTitle}>05 — NOTE</h3>
                  <textarea
                    value={form.notes}
                    onChange={e => updateField('notes', e.target.value)}
                    rows={3}
                    style={{
                      ...styles.input,
                      minHeight: 90,
                      resize: 'vertical'
                    }}
                  />
                </div>

              </div>

              <div style={styles.footer}>
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={closeModal}
                  disabled={saving}
                >
                  ANNULLA
                </button>

                <button
                  type="submit"
                  className="resi-action"
                  style={styles.primaryButton}
                  disabled={saving}
                >
                  {saving ? 'SALVATAGGIO...' : 'SALVA RESO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
            {detailOpen && selectedReturn && (
        <div
          style={styles.overlay}
          onMouseDown={e => {
            if (e.target === e.currentTarget) {
              setDetailOpen(false);
              setEditMode(false);
            }
          }}
        >
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <div style={{ fontSize: 19, fontWeight: 800 }}>
                  SCHEDA RESO {selectedReturn.return_number}
                </div>
                <div style={{ fontSize: 12, opacity: .8, marginTop: 4 }}>
                  {selectedReturn.return_type}
                </div>
              </div>

              <button
                onClick={() => {
                  setDetailOpen(false);
                  setEditMode(false);
                }}
                style={{
                  color: '#fff',
                  background: 'transparent',
                  border: 0,
                  fontSize: 27,
                  cursor: 'pointer'
                }}
              >
                ×
              </button>
            </div>
<div style={{ padding: 24 }}>
            <div style={styles.section}>
  <h3 style={styles.sectionTitle}>DATI DEL RESO</h3>

  <div style={styles.grid}>
    <Field label="TIPOLOGIA DI RESO">
      <select
        style={styles.input}
        value={form.return_type}
        disabled={!editMode}
        onChange={e => updateField('return_type', e.target.value)}
      >
        {RETURN_TYPES.map(type => (
          <option key={type} value={type}>{type}</option>
        ))}
      </select>
    </Field>

    <Field label="CLIENTE">
      <select
        style={styles.input}
        value={form.customer_id}
        disabled={!editMode}
        onChange={e => setForm(p => ({
          ...p,
          customer_id: e.target.value,
          site_id: ''
        }))}
      >
        <option value="">Seleziona cliente</option>
        {customers.map(c => (
          <option key={c.id} value={c.id}>{c.company_name}</option>
        ))}
      </select>
    </Field>

    <Field label="SEDE CLIENTE">
      <select
        style={styles.input}
        value={form.site_id}
        disabled={!editMode || !form.customer_id}
        onChange={e => updateField('site_id', e.target.value)}
      >
        <option value="">Nessuna sede selezionata</option>
        {customerSites.map(s => (
          <option key={s.id} value={s.id}>{s.site_name}</option>
        ))}
      </select>
    </Field>

    <Field label="MECCANICO">
      <Input
        value={form.mechanic}
        disabled={!editMode}
        onChange={e => updateField('mechanic', e.target.value)}
      />
    </Field>

    <Field label="DATA CONSEGNA AL CLIENTE">
      <Input
        type="date"
        value={form.customer_delivery_at}
        disabled={!editMode}
        onChange={e => updateField('customer_delivery_at', e.target.value)}
      />
    </Field>

    <Field label="DATA RESTITUZIONE DAL CLIENTE">
      <Input
        type="date"
        value={form.customer_return_at}
        disabled={!editMode}
        onChange={e => updateField('customer_return_at', e.target.value)}
      />
    </Field>

    <Field label="DATA DI RICEZIONE IN MAGAZZINO">
      <Input
        type="date"
        value={form.received_at}
        disabled={!editMode}
        onChange={e => setForm(p => ({
          ...p,
          received_at: e.target.value,
          warehouse: e.target.value ? p.warehouse : ''
        }))}
      />
    </Field>

    {form.received_at && (
      <Field label="MAGAZZINO">
        <select
          style={styles.input}
          value={form.warehouse}
          disabled={!editMode}
          onChange={e => updateField('warehouse', e.target.value)}
        >
          <option value="">Seleziona magazzino</option>
          <option value="SOPRA">SOPRA</option>
          <option value="FUORI">FUORI</option>
        </select>
      </Field>
    )}
  </div>

  <p style={{ fontSize: 12, color: '#64748b', marginTop: 14 }}>
    Data di carico: {selectedReturn.opened_at || '—'}
  </p>
</div>

<div style={styles.section}>
  <h3 style={styles.sectionTitle}>DATI DEL RICAMBIO</h3>

  <div style={styles.grid}>
    <Field label="CODICE RICAMBIO">
      <Input
        value={form.product_code}
        disabled={!editMode}
        onChange={e => updateField('product_code', e.target.value)}
      />
    </Field>

    <Field label="DESCRIZIONE">
      <Input
        value={form.description}
        disabled={!editMode}
        onChange={e => updateField('description', e.target.value)}
      />
    </Field>

    <Field label="QUANTITÀ">
      <Input
        type="number"
        min="0.001"
        step="0.001"
        value={form.quantity}
        disabled={!editMode}
        onChange={e => updateField('quantity', e.target.value)}
      />
    </Field>

    <Field label="PESO">
      <Input
        type="number"
        min="0"
        step="0.001"
        value={form.weight}
        disabled={!editMode}
        onChange={e => updateField('weight', e.target.value)}
      />
    </Field>

    {showDeposit && (
      <Field label="CODICE CAUZIONE">
        <Input
          value={form.deposit_code}
          disabled={!editMode}
          onChange={e => updateField('deposit_code', e.target.value)}
        />
      </Field>
    )}

    {showPrices && (
      <>
        <Field label="PREZZO DI RESO (€)">
          <Input
            type="number"
            min="0"
            step="0.01"
            value={form.return_price}
            disabled={!editMode}
            onChange={e => updateField('return_price', e.target.value)}
          />
        </Field>

        <Field label="PREZZO DI ACQUISTO (€)">
          <Input
            type="number"
            min="0"
            step="0.01"
            value={form.purchase_price}
            disabled={!editMode}
            onChange={e => updateField('purchase_price', e.target.value)}
          />
        </Field>
      </>
    )}
  </div>

  {form.return_type === 'ECOLINE' && (
    <label style={{
      display: 'flex',
      alignItems: 'center',
      gap: 9,
      marginTop: 18,
      color: '#475569',
      fontSize: 13,
      fontWeight: 700
    }}>
      <input
        type="checkbox"
        checked={form.is_warranty}
        disabled={!editMode}
        onChange={e => updateField('is_warranty', e.target.checked)}
      />
      RESO ANCHE IN GARANZIA
    </label>
  )}

  {showPrices && form.return_price !== '' && form.purchase_price !== '' && (
    <div style={{
      marginTop: 16,
      padding: 13,
      background: '#edf3f9',
      borderRadius: 8,
      color: '#174a7e',
      fontWeight: 800
    }}>
      DIFFERENZA PREZZO:{' '}
      {(Number(form.return_price) - Number(form.purchase_price))
        .toLocaleString('it-IT', {
          style: 'currency',
          currency: 'EUR'
        })}
    </div>
  )}
</div>
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>DATI AMMINISTRATIVI E SPEDIZIONE</h3>

                <div style={styles.grid}>
                  <Field label="NUMERO DDT">
                    <Input
                      value={selectedReturn.ddt_number || ''}
                      disabled={!editMode}
                      onChange={e => setSelectedReturn(p => ({
                        ...p,
                        ddt_number: e.target.value
                      }))}
                    />
                  </Field>

                  <Field label="DATA DI SCARICO">
                    <Input
                      type="date"
                      value={selectedReturn.unloaded_at || ''}
                      disabled={!editMode}
                      onChange={e => setSelectedReturn(p => ({
                        ...p,
                        unloaded_at: e.target.value
                      }))}
                    />
                  </Field>

                  <Field label="DATA DI SPEDIZIONE">
                    <Input
                      type="date"
                      value={selectedReturn.shipped_at || ''}
                      disabled={!editMode}
                      onChange={e => setSelectedReturn(p => ({
                        ...p,
                        shipped_at: e.target.value
                      }))}
                    />
                  </Field>

                  <Field label="NUMERO FATTURA / NOTA CREDITO">
                    <Input
                      value={selectedReturn.invoice_credit_number || ''}
                      disabled={!editMode}
                      onChange={e => setSelectedReturn(p => ({
                        ...p,
                        invoice_credit_number: e.target.value
                      }))}
                    />
                  </Field>

                  <Field label="DATA FATTURA / NOTA CREDITO">
                    <Input
                      type="date"
                      value={selectedReturn.invoice_credit_date || ''}
                      disabled={!editMode}
                      onChange={e => setSelectedReturn(p => ({
                        ...p,
                        invoice_credit_date: e.target.value
                      }))}
                    />
                  </Field>

                  <Field label="DATA CHIUSURA AMMINISTRATIVA">
                    <Input
                      type="date"
                      value={selectedReturn.administrative_closed_at || ''}
                      disabled={!editMode}
                      onChange={e => setSelectedReturn(p => ({
                        ...p,
                        administrative_closed_at: e.target.value
                      }))}
                    />
                  </Field>
                </div>
              </div>
              <div style={styles.footer}>
                <button
                  style={styles.secondaryButton}
                  onClick={() => {
                    setDetailOpen(false);
                    setEditMode(false);
                  }}
                >
                  ANNULLA
                </button>

                {permission === 'full' && (
                  <button
                    style={{
                      ...styles.secondaryButton,
                      background: '#fee2e2',
                      color: '#991b1b'
                    }}
                    onClick={async () => {
  const confirmed = window.confirm(
    'Vuoi eliminare questo reso? Verrà prima archiviato in RESI RIFIUTATI.'
  );

  if (!confirmed) return;

  const reason = window.prompt(
    'Inserisci il motivo dell\'eliminazione (facoltativo):'
  );

  if (reason === null) return;

  try {
    setSaving(true);
    setError('');

    const { error: deleteError } = await supabase.rpc(
      'reject_return',
      {
        p_return_id: selectedReturn.id,
        p_reason: reason.trim() || null
      }
    );

    if (deleteError) throw deleteError;

    setSuccess('Reso eliminato e archiviato correttamente.');
    setDetailOpen(false);
    setSelectedReturn(null);
    setSelectedLine(null);
    setEditMode(false);

    await loadData();

  } catch (err) {
    setError(err.message || 'Errore durante l\'eliminazione del reso.');
  } finally {
    setSaving(false);
  }
}}
                  >
                    ELIMINA
                  </button>
                )}

               {canEdit && !editMode && (
  <button
    style={styles.primaryButton}
    onClick={() => {
      setEditMode(true);
      setError('');
    }}
  >
    MODIFICA
  </button>
)}

{editMode && canEdit && (
  <button
    style={styles.primaryButton}
    onClick={saveReturnChanges}
    disabled={saving}
  >
    {saving ? 'SALVATAGGIO...' : 'SALVA MODIFICHE'}
  </button>
)}
              </div>

              {error && (
                <div style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 8,
                  background: '#fee2e2',
                  color: '#991b1b',
                  fontSize: 13
                }}>
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}