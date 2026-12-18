import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';

export default function Riprezzamenti({ permission = 'view' }) {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [repricings, setRepricings] = useState([]);
  const [archivedRepricings, setArchivedRepricings] = useState([]);
  const [handlerFilter, setHandlerFilter] = useState('TUTTI');
  const [yearFilter, setYearFilter] = useState('');
const [monthFilter, setMonthFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedRepricing, setSelectedRepricing] = useState(null);
const [saving, setSaving] = useState(false);
const [formError, setFormError] = useState('');

const [form, setForm] = useState({
  customer_id: '',
  sell_in_order_id: '',
  order_number: '',
  order_date: '',
  initial_price: '',
  final_price: '',
  repricing_date: new Date().toLocaleDateString('en-CA'),
  handler: 'VIGORITO',
  offer_number: '',
  dossier_number: '',
  ddt_invoice_number: '',
  recognized_amount: '',
  notes: ''
});

  const canEdit = ['edit', 'full'].includes(permission);

  async function loadData() {
    setLoading(true);
    setError('');

    const [
  customersResult,
  ordersResult,
  repricingsResult,
  archiveResult
] = await Promise.all([
  supabase
    .from('customers')
    .select('id, company_name, customer_code')
    .eq('status', 'active')
    .order('company_name'),

  supabase
    .from('sell_in_orders')
    .select('id, order_number, order_date, order_amount')
    .order('order_date', { ascending: false }),

  supabase
    .from('repricings')
    .select('*')
    .order('repricing_date', { ascending: false }),

  supabase
    .from('repricings_archive')
    .select('*')
    .order('repricing_date', { ascending: false })
]);

    if (customersResult.error) {
      setError(customersResult.error.message);
    } else if (ordersResult.error) {
      setError(ordersResult.error.message);
    } else if (repricingsResult.error) {
  setError(repricingsResult.error.message);
} else if (archiveResult.error) {
  setError(archiveResult.error.message);
} else {
      setCustomers(customersResult.data || []);
      setOrders(ordersResult.data || []);
      setRepricings(repricingsResult.data || []);
      setArchivedRepricings(archiveResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);
  function handleOrderChange(orderId) {
  const selectedOrder = orders.find(
    order => order.id === orderId
  );

  setForm(prev => ({
    ...prev,
    sell_in_order_id: orderId,
    order_number: selectedOrder?.order_number || '',
    order_date: selectedOrder?.order_date || '',
    initial_price: selectedOrder?.order_amount ?? '',
    final_price: ''
  }));
}
function handleEditRepricing(item) {
  setEditingId(item.id);

  setForm({
    customer_id: item.customer_id || '',
    sell_in_order_id: item.sell_in_order_id || '',
    order_number: item.order_number || '',
    order_date: item.order_date || '',
    initial_price: item.initial_price ?? '',
    final_price: item.final_price ?? '',
    repricing_date: item.repricing_date || '',
    handler: item.handler || 'VIGORITO',
    offer_number: item.offer_number || '',
    dossier_number: item.dossier_number || '',
    ddt_invoice_number: item.ddt_invoice_number || '',
    recognized_amount: item.recognized_amount ?? '',
    notes: item.notes || ''
  });

  setFormError('');
  setShowForm(true);
}
async function deleteRepricing(id) {
  const confirmed = window.confirm(
    'Vuoi davvero eliminare questo riprezzamento? L’operazione non può essere annullata.'
  );

  if (!confirmed) return;

  const { error: deleteError } = await supabase
    .from('repricings')
    .delete()
    .eq('id', id);

  if (deleteError) {
    alert('Errore durante l’eliminazione: ' + deleteError.message);
    return;
  }

  await loadData();
}
async function saveRepricing(e) {
  e.preventDefault();
  setFormError('');

  if (!form.customer_id) {
    setFormError('Seleziona il cliente.');
    return;
  }

  if (!form.sell_in_order_id) {
    setFormError('Seleziona un ordine SELL IN.');
    return;
  }

  if (form.final_price === '' || Number(form.final_price) < 0) {
    setFormError('Inserisci un prezzo finale valido.');
    return;
  }

  if (!form.repricing_date) {
    setFormError('Inserisci la data del riprezzamento.');
    return;
  }

  const repricingAmount =
    Number(form.initial_price) - Number(form.final_price);

  if (repricingAmount < 0) {
    setFormError('Il prezzo finale non può superare quello iniziale.');
    return;
  }

  setSaving(true);

    const repricingData = {
    customer_id: form.customer_id,
    sell_in_order_id: form.sell_in_order_id,
    order_number: form.order_number,
    order_date: form.order_date || null,
    initial_price: Number(form.initial_price),
    final_price: Number(form.final_price),
    repricing_date: form.repricing_date,
    repricing_amount: repricingAmount,
    handler: form.handler,
    offer_number: form.offer_number.trim() || null,
    dossier_number: form.dossier_number.trim() || null,
    ddt_invoice_number: form.ddt_invoice_number.trim() || null,
    recognized_amount: Number(form.recognized_amount || 0),
    notes: form.notes.trim() || null
  };

  let saveQuery = supabase
    .from('repricings');

  if (editingId) {
    saveQuery = saveQuery
      .update(repricingData)
      .eq('id', editingId);
  } else {
    saveQuery = saveQuery
      .insert([repricingData]);
  }

  const { error: saveError } = await saveQuery;

  if (saveError) {
    setFormError('Errore durante il salvataggio: ' + saveError.message);
    setSaving(false);
    return;
  }

  setShowForm(false);
  await loadData();
  setSaving(false);
}
const matchesDateFilters = item => {
  const date = String(item.repricing_date || '');

  const itemYear = date.substring(0, 4);
  const itemMonth = date.substring(5, 7);

  const matchesYear =
    !yearFilter || itemYear === yearFilter;

  const matchesMonth =
    !monthFilter || itemMonth === monthFilter;

  return matchesYear && matchesMonth;
};
const filteredRepricings = repricings.filter(item => {
  const matchesHandler =
    handlerFilter === 'TUTTI' || item.handler === handlerFilter;

  const search = searchTerm.trim().toLowerCase();

  const matchesSearch = !search || [
    customers.find(c => c.id === item.customer_id)?.company_name,
    item.order_number,
    item.offer_number,
    item.dossier_number,
    item.ddt_invoice_number,
    item.handler
  ].some(value =>
    String(value || '').toLowerCase().includes(search)
  );

 return matchesHandler && matchesSearch && matchesDateFilters(item);
});

const filteredArchivedRepricings = archivedRepricings.filter(item => {
  const matchesHandler =
    handlerFilter === 'TUTTI' ||
    item.handler?.toUpperCase() === handlerFilter;

  const search = searchTerm.trim().toLowerCase();

  const matchesSearch = !search || [
    item.customer,
    item.order_number,
    item.offer_number,
    item.dossier_number,
    item.ddt_invoice_number,
    item.handler
  ].some(value =>
    String(value || '').toLowerCase().includes(search)
  );

  return matchesHandler && matchesSearch && matchesDateFilters(item);
});

  const allRepricingsForTotals = [
    ...repricings,
    ...archivedRepricings
  ];

  const filteredAllRepricings = allRepricingsForTotals.filter(item =>
  (handlerFilter === 'TUTTI' ||
    item.handler?.toUpperCase() === handlerFilter) &&
  matchesDateFilters(item)
);

  const totalRepricing = filteredAllRepricings.reduce(
    (sum, item) => sum + Number(item.repricing_amount || 0), 0
  );

  const totalRecognized = filteredAllRepricings.reduce(
    (sum, item) => sum + Number(item.recognized_amount || 0), 0
  );

  const totalMargin = totalRepricing - totalRecognized;

  const handlerTotals = ['VIGORITO', 'CERRA'].map(handler => {
   const items = allRepricingsForTotals.filter(
  item =>
    item.handler?.toUpperCase() === handler &&
    matchesDateFilters(item)
);

    const repricing = items.reduce(
      (sum, item) => sum + Number(item.repricing_amount || 0), 0
    );

    const recognized = items.reduce(
      (sum, item) => sum + Number(item.recognized_amount || 0), 0
    );

    return {
      handler,
      count: items.length,
      repricing,
      recognized,
      margin: repricing - recognized
    };
  });
  const unifiedRepricings = [
    ...filteredRepricings.map(item => ({
      ...item,
      isArchived: false,
      displayCustomer:
        customers.find(c => c.id === item.customer_id)?.company_name || '-'
    })),

    ...filteredArchivedRepricings.map(item => ({
      ...item,
      isArchived: true,
      displayCustomer: item.customer || '-'
    }))
  ].sort((a, b) =>
    new Date(b.repricing_date) - new Date(a.repricing_date)
  );
    const availableYears = [...new Set(
    [...repricings, ...archivedRepricings]
      .map(item =>
        String(item.repricing_date || '').substring(0, 4)
      )
      .filter(year => /^\d{4}$/.test(year))
  )].sort((a, b) => b.localeCompare(a));
    const customerTotals = Object.values(
    unifiedRepricings.reduce((acc, item) => {
      const customer = item.displayCustomer || '-';

      if (!acc[customer]) {
        acc[customer] = {
          customer,
          total: 0,
          count: 0
        };
      }

      acc[customer].total += Number(item.repricing_amount || 0);
      acc[customer].count += 1;

      return acc;
    }, {})
  ).sort((a, b) => b.total - a.total);
  return (
    <div style={{
      background: '#ffffff',
      padding: 25,
      borderRadius: 10,
      border: '1px solid #e2e8f0'
    }}>
      <h1>RIPREZZAMENTI</h1>

      {error && (
        <div style={{
          padding: 12,
          background: '#fee2e2',
          color: '#b91c1c',
          borderRadius: 7,
          marginBottom: 15
        }}>
          {error}
        </div>
      )}

      {loading ? (
        <p>Caricamento dati...</p>
      ) : (
        <>
        <div style={{
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  marginBottom: 20,
  flexWrap: 'wrap'
}}>
  <strong>FILTRA PER RESPONSABILE:</strong>

  <select
    value={handlerFilter}
    onChange={e => setHandlerFilter(e.target.value)}
    style={{
      padding: 10,
      border: '1px solid #cbd5e1',
      borderRadius: 6,
      minWidth: 180
    }}
  >
    <option value="TUTTI">TUTTI</option>
    <option value="VIGORITO">VIGORITO</option>
    <option value="CERRA">CERRA</option>
  </select>

  <strong>FILTRA PER ANNO:</strong>

  <select
    value={yearFilter}
    onChange={e => setYearFilter(e.target.value)}
    style={{
      padding: 10,
      border: '1px solid #cbd5e1',
      borderRadius: 6,
      minWidth: 150
    }}
  >
    <option value="">TUTTI GLI ANNI</option>
    {availableYears.map(year => (
      <option key={year} value={year}>{year}</option>
    ))}
  </select>

  <strong>FILTRA PER MESE:</strong>

  <select
    value={monthFilter}
    onChange={e => setMonthFilter(e.target.value)}
    style={{
      padding: 10,
      border: '1px solid #cbd5e1',
      borderRadius: 6,
      minWidth: 160
    }}
  >
    <option value="">TUTTI I MESI</option>
    <option value="01">GENNAIO</option>
    <option value="02">FEBBRAIO</option>
    <option value="03">MARZO</option>
    <option value="04">APRILE</option>
    <option value="05">MAGGIO</option>
    <option value="06">GIUGNO</option>
    <option value="07">LUGLIO</option>
    <option value="08">AGOSTO</option>
    <option value="09">SETTEMBRE</option>
    <option value="10">OTTOBRE</option>
    <option value="11">NOVEMBRE</option>
    <option value="12">DICEMBRE</option>
  </select>

</div>
<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 15,
  marginBottom: 25
}}>
  {[
    {
      title: 'RIPREZZAMENTO TOTALE',
      value: totalRepricing,
      color: '#2563eb'
    },
    {
      title: 'RICONOSCIUTO AI CLIENTI',
      value: totalRecognized,
      color: '#d97706'
    },
    {
      title: 'MARGINE NETTO',
      value: totalMargin,
      color: '#15803d'
    }
  ].map(card => (
    <div key={card.title} style={{
      padding: 20,
      background: '#ffffff',
      border: '1px solid #e2e8f0',
      borderLeft: `5px solid ${card.color}`,
      borderRadius: 10
    }}>
      <small style={{ fontWeight: 700 }}>{card.title}</small>
      <h2 style={{ marginBottom: 0, color: card.color }}>
        {Number(card.value).toLocaleString('it-IT', {
          style: 'currency',
          currency: 'EUR'
        })}
      </h2>
    </div>
  ))}
</div>
<div style={{
  marginTop: 20,
  marginBottom: 20
}}>
  <input
    type="text"
    placeholder="Cerca cliente, ordine, offerta, dossier, DDT/fattura o responsabile..."
    value={searchTerm}
    onChange={e => setSearchTerm(e.target.value)}
    style={{
      width: '100%',
      maxWidth: 600,
      padding: '12px 15px',
      border: '1px solid #cbd5e1',
      borderRadius: 8,
      fontSize: 14
    }}
  />
</div>
<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
  gap: 15,
  marginBottom: 25
}}>
  {handlerTotals.map(item => (
    <div key={item.handler} style={{
      padding: 20,
      background: '#f8fafc',
      border: '1px solid #cbd5e1',
      borderRadius: 10
    }}>
      <h3 style={{ marginTop: 0 }}>{item.handler}</h3>

      <p>Riprezzamenti registrati: <strong>{item.count}</strong></p>

      <p>Riprezzamento totale: <strong>
        {item.repricing.toLocaleString('it-IT', {
          style: 'currency',
          currency: 'EUR'
        })}
      </strong></p>

      <p>Riconosciuto ai clienti: <strong>
        {item.recognized.toLocaleString('it-IT', {
          style: 'currency',
          currency: 'EUR'
        })}
      </strong></p>

      <p style={{
        fontWeight: 700,
        color: item.margin >= 0 ? '#15803d' : '#dc2626'
      }}>
        Margine: {item.margin.toLocaleString('it-IT', {
          style: 'currency',
          currency: 'EUR'
        })}
      </p>
    </div>
  ))}
</div>

<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 15
          }}>
            <div style={{ padding: 18, background: '#f1f5f9', borderRadius: 8 }}>
              <small>RIPREZZAMENTI REGISTRATI</small>
              <h2>{repricings.length + archivedRepricings.length}</h2>
            </div>

            <div style={{ padding: 18, background: '#f1f5f9', borderRadius: 8 }}>
              <small>CLIENTI DISPONIBILI</small>
              <h2>{customers.length}</h2>
            </div>

            <div style={{ padding: 18, background: '#f1f5f9', borderRadius: 8 }}>
              <small>ORDINI SELL IN DISPONIBILI</small>
              <h2>{orders.length}</h2>
            </div>
          </div>

          <div style={{
  display: 'flex',
  justifyContent: 'flex-end',
  marginTop: 25,
  marginBottom: 20
}}>
  {canEdit && (
    <button
      type="button"
      onClick={() => {
  setForm({
    customer_id: '',
    sell_in_order_id: '',
    order_number: '',
    order_date: '',
    initial_price: '',
    final_price: '',
    repricing_date: new Date().toLocaleDateString('en-CA'),
    handler: 'VIGORITO',
    offer_number: '',
    dossier_number: '',
    ddt_invoice_number: '',
    recognized_amount: '',
    notes: ''
  });
  setEditingId(null);
  setFormError('');
  setShowForm(true);
}}
      style={{
        padding: '12px 20px',
        background: '#15803d',
        color: '#ffffff',
        border: 'none',
        borderRadius: 7,
        fontWeight: 700,
        cursor: 'pointer'
      }}
    >
      + NUOVO RIPREZZAMENTO
    </button>
  )}
</div>

{showForm && (
  <form
    onSubmit={saveRepricing}
    style={{
      padding: 22,
      background: '#f8fafc',
      border: '1px solid #cbd5e1',
      borderRadius: 10,
      marginTop: 20
    }}
  >
    <h2>NUOVO RIPREZZAMENTO</h2>

    {formError && (
      <div style={{
        padding: 12,
        background: '#fee2e2',
        color: '#b91c1c',
        borderRadius: 6,
        marginBottom: 15
      }}>
        {formError}
      </div>
    )}

    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
      gap: 16
    }}>

      <label>
        CLIENTE *
        <select
          value={form.customer_id}
          onChange={e => setForm(prev => ({
            ...prev,
            customer_id: e.target.value
          }))}
          required
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        >
          <option value="">Seleziona cliente</option>
          {customers.map(customer => (
            <option key={customer.id} value={customer.id}>
              {customer.company_name}
            </option>
          ))}
        </select>
      </label>

      <label>
        ORDINE SELL IN *
        <select
  value={form.sell_in_order_id}
  onChange={e => handleOrderChange(e.target.value)}
  required
  disabled={!!editingId}
  style={{
    width: '100%',
    padding: 10,
    marginTop: 6,
    background: editingId ? '#f1f5f9' : '#ffffff',
    cursor: editingId ? 'not-allowed' : 'pointer'
  }}
>
          <option value="">Seleziona ordine</option>
          {orders.map(order => (
            <option key={order.id} value={order.id}>
              Ordine {order.order_number} - {order.order_date}
            </option>
          ))}
        </select>
      </label>

      <label>
        DATA ORDINE
        <input
          type="date"
          value={form.order_date}
          readOnly
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        PREZZO INIZIALE (€)
        <input
          type="number"
          step="0.01"
          value={form.initial_price}
          readOnly
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        PREZZO FINALE (€) *
        <input
          type="number"
          min="0"
          step="0.01"
          value={form.final_price}
          onChange={e => setForm(prev => ({
            ...prev,
            final_price: e.target.value
          }))}
          required
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        DATA RIPREZZAMENTO *
        <input
          type="date"
          value={form.repricing_date}
          onChange={e => setForm(prev => ({
            ...prev,
            repricing_date: e.target.value
          }))}
          required
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        RESPONSABILE *
        <select
          value={form.handler}
          onChange={e => setForm(prev => ({
            ...prev,
            handler: e.target.value
          }))}
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        >
          <option value="VIGORITO">VIGORITO</option>
          <option value="CERRA">CERRA</option>
        </select>
      </label>

      <label>
        NUMERO OFFERTA
        <input
          type="text"
          value={form.offer_number}
          onChange={e => setForm(prev => ({
            ...prev,
            offer_number: e.target.value
          }))}
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        NUMERO DOSSIER
        <input
          type="text"
          value={form.dossier_number}
          onChange={e => setForm(prev => ({
            ...prev,
            dossier_number: e.target.value
          }))}
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        DDT / FATTURA
        <input
          type="text"
          value={form.ddt_invoice_number}
          onChange={e => setForm(prev => ({
            ...prev,
            ddt_invoice_number: e.target.value
          }))}
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>

      <label>
        IMPORTO RICONOSCIUTO AL CLIENTE (€)
        <input
          type="number"
          min="0"
          step="0.01"
          value={form.recognized_amount}
          onChange={e => setForm(prev => ({
            ...prev,
            recognized_amount: e.target.value
          }))}
          style={{ width: '100%', padding: 10, marginTop: 6 }}
        />
      </label>
    </div>

    <label style={{
      display: 'block',
      marginTop: 18
    }}>
      NOTE
      <textarea
        value={form.notes}
        onChange={e => setForm(prev => ({
          ...prev,
          notes: e.target.value
        }))}
        rows={3}
        style={{
          width: '100%',
          padding: 10,
          marginTop: 6,
          boxSizing: 'border-box'
        }}
      />
    </label>

    <div style={{
      display: 'flex',
      gap: 10,
      marginTop: 20
    }}>
      <button
        type="submit"
        disabled={saving}
        style={{
          padding: '12px 20px',
          background: '#15803d',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6,
          fontWeight: 700,
          cursor: 'pointer'
        }}
      >
        {saving ? 'SALVATAGGIO...' : 'SALVA RIPREZZAMENTO'}
      </button>

      <button
        type="button"
        onClick={() => {
          setShowForm(false);
          setFormError('');
        }}
        style={{
          padding: '12px 20px',
          background: '#64748b',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer'
        }}
      >
        ANNULLA
      </button>
    </div>
  </form>
)}
<div style={{ marginTop: 35 }}>
  <h2>ELENCO COMPLETO RIPREZZAMENTI</h2>

  {unifiedRepricings.length === 0 ? (
    <p>Nessun riprezzamento registrato.</p>
  ) : (
    <div style={{ overflowX: 'auto' }}>
      <table style={{
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: 13
      }}>
        <thead>
          <tr style={{ background: '#dbeafe' }}>
            {[
              'DATA',
              'CLIENTE',
              'ORDINE SELL IN',
              'RESPONSABILE',
              'PREZZO INIZIALE',
              'PREZZO FINALE',
              'RIPREZZAMENTO',
              'RICONOSCIUTO',
              'MARGINE',
              'OFFERTA',
              'DOSSIER',
              'DDT/FATTURA',
              'NOTE',
              'AZIONI'
            ].map(title => (
              <th key={title} style={{
                padding: 10,
                border: '1px solid #cbd5e1',
                textAlign: 'left',
                whiteSpace: 'nowrap'
              }}>
                {title}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {unifiedRepricings.map(item => {
            const margin =
              Number(item.repricing_amount || 0) -
              Number(item.recognized_amount || 0);

            const money = value =>
              Number(value || 0).toLocaleString('it-IT', {
                style: 'currency',
                currency: 'EUR'
              });

            return (
              <tr
                key={`${item.isArchived ? 'archive' : 'new'}-${item.id}`}
                onClick={() => setSelectedRepricing(item)}
                style={{
                  cursor: 'pointer',
                  background: item.isArchived ? '#f8fafc' : '#ffffff',
                  transition: 'background 0.15s'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = '#eff6ff';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background =
                    item.isArchived ? '#f8fafc' : '#ffffff';
                }}
              >
                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.repricing_date || '-'}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.displayCustomer}
                </td>

                <td style={{
                  padding: 10,
                  border: '1px solid #e2e8f0',
                  fontWeight: 700
                }}>
                  {item.order_number || '-'}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.handler || '-'}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {money(item.initial_price)}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {money(item.final_price)}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {money(item.repricing_amount)}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {money(item.recognized_amount)}
                </td>

                <td style={{
                  padding: 10,
                  border: '1px solid #e2e8f0',
                  fontWeight: 700,
                  color: margin >= 0 ? '#15803d' : '#dc2626'
                }}>
                  {money(margin)}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.offer_number || '-'}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.dossier_number || '-'}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.ddt_invoice_number || '-'}
                </td>

                <td style={{ padding: 10, border: '1px solid #e2e8f0' }}>
                  {item.notes || '-'}
                </td>

                <td style={{
                  padding: 10,
                  border: '1px solid #e2e8f0',
                  whiteSpace: 'nowrap'
                }}>
                  {item.isArchived ? (
                    <span style={{
                      color: '#64748b',
                      fontWeight: 700
                    }}>
                      STORICO
                    </span>
                  ) : (
                    <>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setSelectedRepricing(null);
                            handleEditRepricing(item);
                          }}
                          style={{
                            padding: '7px 10px',
                            background: '#2563eb',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: 5,
                            cursor: 'pointer',
                            marginRight: 6
                          }}
                        >
                          MODIFICA
                        </button>
                      )}

                      {permission === 'full' && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            deleteRepricing(item.id);
                          }}
                          style={{
                            padding: '7px 10px',
                            background: '#dc2626',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: 5,
                            cursor: 'pointer'
                          }}
                        >
                          ELIMINA
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  )}
</div>
<div style={{
  marginTop: 30,
  marginBottom: 25,
  padding: 20,
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 10
}}>
  <h2 style={{ marginTop: 0 }}>
    CLASSIFICA RIPREZZAMENTI PER CLIENTE
  </h2>

  <div style={{ overflowX: 'auto' }}>
    <table style={{
      width: '100%',
      borderCollapse: 'collapse',
      textAlign: 'left'
    }}>
      <thead>
        <tr style={{ background: '#f1f5f9' }}>
          <th style={{ padding: 12 }}>POSIZIONE</th>
          <th style={{ padding: 12 }}>CLIENTE</th>
          <th style={{ padding: 12 }}>RIPREZZAMENTI</th>
          <th style={{ padding: 12 }}>TOTALE EURO</th>
        </tr>
      </thead>

      <tbody>
        {customerTotals.map((item, index) => (
          <tr key={item.customer} style={{
            borderBottom: '1px solid #e2e8f0'
          }}>
            <td style={{ padding: 12 }}>{index + 1}</td>
            <td style={{ padding: 12, fontWeight: 600 }}>
              {item.customer}
            </td>
            <td style={{ padding: 12 }}>{item.count}</td>
            <td style={{ padding: 12, fontWeight: 700 }}>
              {item.total.toLocaleString('it-IT', {
                style: 'currency',
                currency: 'EUR'
              })}
            </td>
          </tr>
        ))}

        {customerTotals.length === 0 && (
          <tr>
            <td colSpan="4" style={{
              padding: 15,
              textAlign: 'center'
            }}>
              Nessun riprezzamento presente nel periodo selezionato.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
</div>
QUESTO?
{selectedRepricing && (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
    padding: 20
  }}>
    <div style={{
      background: '#ffffff',
      borderRadius: 12,
      padding: 25,
      width: '100%',
      maxWidth: 650,
      maxHeight: '85vh',
      overflowY: 'auto'
    }}>
      <h2>DETTAGLIO RIPREZZAMENTO</h2>

      <p><strong>Cliente:</strong> {
        customers.find(c => c.id === selectedRepricing.customer_id)?.company_name || '-'
      }</p>

      <p><strong>Data:</strong> {selectedRepricing.repricing_date}</p>
      <p><strong>Ordine SELL IN:</strong> {selectedRepricing.order_number || '-'}</p>
      <p><strong>Responsabile:</strong> {selectedRepricing.handler || '-'}</p>
      <p><strong>Prezzo iniziale:</strong> {selectedRepricing.initial_price} €</p>
      <p><strong>Prezzo finale:</strong> {selectedRepricing.final_price} €</p>
      <p><strong>Riprezzamento:</strong> {selectedRepricing.repricing_amount} €</p>
      <p><strong>Riconosciuto:</strong> {selectedRepricing.recognized_amount} €</p>
      <p><strong>Offerta:</strong> {selectedRepricing.offer_number || '-'}</p>
      <p><strong>Dossier:</strong> {selectedRepricing.dossier_number || '-'}</p>
      <p><strong>DDT/Fattura:</strong> {selectedRepricing.ddt_invoice_number || '-'}</p>
      <p><strong>Note:</strong> {selectedRepricing.notes || '-'}</p>

      <div style={{
        display: 'flex',
        justifyContent: 'flex-end',
        gap: 10,
        marginTop: 25
      }}>
        {canEdit && (
          <button onClick={() => {
            const item = selectedRepricing;
            setSelectedRepricing(null);
            handleEditRepricing(item);
          }}>
            MODIFICA
          </button>
        )}

        {permission === 'full' && (
          <button onClick={() => {
            const id = selectedRepricing.id;
            setSelectedRepricing(null);
            deleteRepricing(id);
          }}>
            ELIMINA
          </button>
        )}

        <button onClick={() => setSelectedRepricing(null)}>
          CHIUDI
        </button>
      </div>
    </div>
  </div>
)}

</>
      )}
    </div>
  );
}