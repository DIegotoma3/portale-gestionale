import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';

const today = new Date().toLocaleDateString('en-CA');

const emptyForm = {
  shipment_type: 'USCITA',
  customer_name: '',
  carrier_id: '',
  shipment_date: today,
  shipment_number: '',
  ddt: '',
  shipping_cost: '',
  customer_charge: '',
  transport_reason: '',
  transport_payment: 'PORTO FRANCO',
  notes: ''
};

const paymentTypes = [
  'PORTO FRANCO',
  'PORTO FRANCO C/ADD. IN FATTURA',
  'PORTO ASSEGNATO'
];

const euro = value =>
  Number(value || 0).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR'
  });

export default function Trasporto({ permission = 'view' }) {
  const canEdit = ['edit', 'full'].includes(permission);
  const canDelete = permission === 'full';

  const [shipments, setShipments] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [form, setForm] = useState(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [showCarrierForm, setShowCarrierForm] = useState(false);
  const [newCarrierName, setNewCarrierName] = useState('');

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('TUTTE');

  async function loadData() {
    setLoading(true);
    setError('');

    const [shipmentsResult, carriersResult] = await Promise.all([
      supabase
        .from('shipments')
        .select('*')
        .order('shipment_date', { ascending: false }),

      supabase
        .from('carriers')
        .select('id, carrier_name, is_active')
        .eq('is_active', true)
        .order('carrier_name')
    ]);

    if (shipmentsResult.error) {
      setError(shipmentsResult.error.message);
    } else if (carriersResult.error) {
      setError(carriersResult.error.message);
    } else {
      setShipments(shipmentsResult.data || []);
      setCarriers(carriersResult.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateForm(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function openNewForm() {
    setEditingId(null);
    setForm({ ...emptyForm });
    setFormError('');
    setShowForm(true);
  }

  function openEditForm(shipment) {
    setEditingId(shipment.id);

    setForm({
      shipment_type: shipment.shipment_type || 'USCITA',
      customer_name: shipment.customer_name || '',
      carrier_id: shipment.carrier_id || '',
      shipment_date: shipment.shipment_date || today,
      shipment_number: shipment.shipment_number || '',
      ddt: shipment.ddt || '',
      shipping_cost: shipment.shipping_cost ?? '',
      customer_charge: shipment.customer_charge ?? '',
      transport_reason: shipment.transport_reason || '',
      transport_payment: shipment.transport_payment || 'PORTO FRANCO',
      notes: shipment.notes || ''
    });

    setFormError('');
    setShowForm(true);
  }

  async function saveShipment(event) {
    event.preventDefault();
    setFormError('');

    if (!form.customer_name.trim()) {
      setFormError('Inserisci il nome del cliente.');
      return;
    }

    if (!form.carrier_id) {
      setFormError('Seleziona un corriere.');
      return;
    }

    if (!form.shipment_date) {
      setFormError('Inserisci la data della spedizione.');
      return;
    }

    if (
      form.transport_payment !== 'PORTO ASSEGNATO' &&
      (
        form.shipping_cost === '' ||
        form.customer_charge === ''
      )
    ) {
      setFormError('Inserisci entrambi i costi della spedizione.');
      return;
    }

    const data = {
      shipment_type: form.shipment_type,
      customer_name: form.customer_name.trim(),
      carrier_id: form.carrier_id,
      shipment_date: form.shipment_date,
      shipment_number: form.shipment_number.trim() || null,
      ddt: form.ddt.trim() || null,
      shipping_cost:
        form.transport_payment === 'PORTO ASSEGNATO'
          ? null
          : Number(form.shipping_cost || 0),
      customer_charge:
        form.transport_payment === 'PORTO ASSEGNATO'
          ? null
          : Number(form.customer_charge || 0),
      transport_reason: form.transport_reason.trim() || null,
      transport_payment: form.transport_payment,
      notes: form.notes.trim() || null,
      status: 'delivered'
    };

    setSaving(true);

    const result = editingId
      ? await supabase
          .from('shipments')
          .update(data)
          .eq('id', editingId)
      : await supabase
          .from('shipments')
          .insert([data]);

    setSaving(false);

    if (result.error) {
      setFormError(result.error.message);
      return;
    }

    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyForm });
    await loadData();
  }

  async function saveCarrier(event) {
    event.preventDefault();

    const name = newCarrierName.trim();

    if (!name) {
      return;
    }

    const existing = carriers.some(
      carrier =>
        carrier.carrier_name.toLowerCase() === name.toLowerCase()
    );

    if (existing) {
      setFormError('Questo corriere è già presente.');
      return;
    }

    const { data, error } = await supabase
      .from('carriers')
      .insert([{ carrier_name: name, is_active: true }])
      .select()
      .single();

    if (error) {
      setFormError(error.message);
      return;
    }

    setCarriers(prev =>
      [...prev, data].sort((a, b) =>
        a.carrier_name.localeCompare(b.carrier_name)
      )
    );

    setForm(prev => ({ ...prev, carrier_id: data.id }));
    setNewCarrierName('');
    setShowCarrierForm(false);
    setFormError('');
  }

  async function deleteShipment(id) {
    if (!window.confirm('Vuoi eliminare questa spedizione?')) {
      return;
    }

    const { error } = await supabase
      .from('shipments')
      .delete()
      .eq('id', id);

    if (error) {
      setError(error.message);
      return;
    }

    await loadData();
  }

  const years = useMemo(() => {
    return [...new Set(
      shipments
        .map(item => item.shipment_date?.slice(0, 4))
        .filter(Boolean)
    )].sort((a, b) => b.localeCompare(a));
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    return shipments.filter(item => {
      const date = item.shipment_date || '';

      if (yearFilter && !date.startsWith(yearFilter)) {
        return false;
      }

      if (monthFilter && date.slice(5, 7) !== monthFilter) {
        return false;
      }

      if (
        typeFilter !== 'TUTTE' &&
        item.shipment_type !== typeFilter
      ) {
        return false;
      }

      const carrier = carriers.find(
        c => c.id === item.carrier_id
      )?.carrier_name || '';

      const text = [
        item.customer_name,
        carrier,
        item.shipment_number,
        item.ddt,
        item.transport_reason,
        item.transport_payment,
        item.notes,
        item.shipment_type
      ].join(' ').toLowerCase();

      return text.includes(search.toLowerCase());
    });
  }, [shipments, carriers, yearFilter, monthFilter, typeFilter, search]);

  const totals = useMemo(() => {
    const incoming = filteredShipments.filter(
      x => x.shipment_type === 'INGRESSO'
    );

    const outgoing = filteredShipments.filter(
      x => x.shipment_type === 'USCITA'
    );

    const shippingCost = filteredShipments.reduce(
      (sum, x) => sum + Number(x.shipping_cost || 0), 0
    );

    const customerCharge = filteredShipments.reduce(
      (sum, x) => sum + Number(x.customer_charge || 0), 0
    );

    return {
      count: filteredShipments.length,
      incoming: incoming.length,
      outgoing: outgoing.length,
      shippingCost,
      customerCharge,
      difference: customerCharge - shippingCost
    };
  }, [filteredShipments]);

  const courierTotals = useMemo(() => {
    return carriers.map(carrier => {
      const list = filteredShipments.filter(
        x => x.carrier_id === carrier.id
      );

      return {
        ...carrier,
        count: list.length,
        incoming: list.filter(x => x.shipment_type === 'INGRESSO').length,
        outgoing: list.filter(x => x.shipment_type === 'USCITA').length,
        cost: list.reduce(
          (sum, x) => sum + Number(x.shipping_cost || 0), 0
        ),
        charge: list.reduce(
          (sum, x) => sum + Number(x.customer_charge || 0), 0
        )
      };
    }).filter(x => x.count > 0);
  }, [carriers, filteredShipments]);

  if (loading) {
    return <div className="card">Caricamento trasporti...</div>;
  }

  return (
    <div>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 22
      }}>
        <h1 style={{ margin: 0 }}>GESTIONE TRASPORTI</h1>

        {canEdit && (
          <button onClick={openNewForm}>
            + CARICA SPEDIZIONE
          </button>
        )}
      </div>

      {error && (
        <div style={{ color: '#b91c1c', marginBottom: 15 }}>
          {error}
        </div>
      )}

      <section className="card" style={{ marginBottom: 20 }}>
        <h2>FILTRI E RICERCA SPEDIZIONI</h2>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 12
        }}>
          <input
            placeholder="Cerca cliente, corriere, DDT..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            value={yearFilter}
            onChange={e => setYearFilter(e.target.value)}
          >
            <option value="">TUTTI GLI ANNI</option>
            {years.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={e => setMonthFilter(e.target.value)}
          >
            <option value="">TUTTI I MESI</option>
            {[
              '01','02','03','04','05','06',
              '07','08','09','10','11','12'
            ].map((month, index) => (
              <option key={month} value={month}>
                {[
                  'GENNAIO','FEBBRAIO','MARZO','APRILE',
                  'MAGGIO','GIUGNO','LUGLIO','AGOSTO',
                  'SETTEMBRE','OTTOBRE','NOVEMBRE','DICEMBRE'
                ][index]}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          >
            <option value="TUTTE">INGRESSO E USCITA</option>
            <option value="INGRESSO">SOLO INGRESSO</option>
            <option value="USCITA">SOLO USCITA</option>
          </select>
        </div>
      </section>

      <section className="card" style={{ marginBottom: 20 }}>
        <h2>RIEPILOGO TRASPORTI</h2>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: 12
        }}>
          {[
            ['SPEDIZIONI TOTALI', totals.count],
            ['INGRESSI', totals.incoming],
            ['USCITE', totals.outgoing],
            ['COSTO SPEDIZIONI', euro(totals.shippingCost)],
            ['ADDEBITATO AI CLIENTI', euro(totals.customerCharge)],
            ['DIFFERENZA', euro(totals.difference)]
          ].map(([label, value]) => (
            <div key={label} style={{
              background: '#f8fafc',
              padding: 16,
              borderRadius: 9,
              border: '1px solid #e2e8f0'
            }}>
              <div style={{
                fontSize: 12,
                color: '#64748b',
                marginBottom: 8
              }}>
                {label}
              </div>
              <strong style={{ fontSize: 19 }}>{value}</strong>
            </div>
          ))}
        </div>
      </section>

     <section className="card" style={{
  marginBottom: 25,
  padding: 22,
  border: '1px solid #dbe3ee',
  borderRadius: 12
}}>
  <h2 style={{
    marginTop: 0,
    marginBottom: 20,
    fontSize: 20,
    fontWeight: 800,
    color: '#1e293b'
  }}>
    TOTALE PER CORRIERE
  </h2>

  <div style={{
    overflowX: 'auto',
    border: '1px solid #cbd5e1',
    borderRadius: 9
  }}>
    <table style={{
      width: '100%',
      minWidth: 850,
      borderCollapse: 'separate',
      borderSpacing: 0,
      fontSize: 13
    }}>
      <thead>
        <tr>
          {[
            'CORRIERE',
            'SPEDIZIONI',
            'INGRESSI',
            'USCITE',
            'COSTO',
            'ADDEBITATO'
          ].map(label => (
            <th key={label} style={{
              background: '#1e3a5f',
              color: '#ffffff',
              padding: '13px 12px',
              textAlign: 'left',
              borderRight: '1px solid #365477',
              whiteSpace: 'nowrap'
            }}>
              {label}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {courierTotals.length === 0 ? (
          <tr>
            <td colSpan="6" style={{
              padding: 18,
              textAlign: 'center',
              color: '#64748b'
            }}>
              Nessun dato disponibile.
            </td>
          </tr>
        ) : courierTotals.map((item, index) => (
          <tr key={item.id} style={{
            background: index % 2 === 0 ? '#ffffff' : '#f1f5f9'
          }}>
            <td style={{
              padding: '12px',
              fontWeight: 700,
              borderBottom: '1px solid #e2e8f0'
            }}>
              {item.carrier_name}
            </td>

            {[item.count, item.incoming, item.outgoing].map((value, i) => (
              <td key={i} style={{
                padding: '12px',
                textAlign: 'center',
                borderBottom: '1px solid #e2e8f0'
              }}>
                {value}
              </td>
            ))}

            {[item.cost, item.charge].map((value, i) => (
              <td key={i} style={{
                padding: '12px',
                textAlign: 'right',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                borderBottom: '1px solid #e2e8f0'
              }}>
                {euro(value)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</section>

            <section className="card" style={{
        marginBottom: 25,
        padding: 22,
        border: '1px solid #dbe3ee',
        borderRadius: 12
      }}>
        <h2 style={{
          marginTop: 0,
          marginBottom: 20,
          fontSize: 20,
          fontWeight: 800,
          color: '#1e293b'
        }}>
          ELENCO SPEDIZIONI
        </h2>

        <div style={{
          overflowX: 'auto',
          maxHeight: 600,
          border: '1px solid #cbd5e1',
          borderRadius: 9
        }}>
          <table style={{
            width: '100%',
            minWidth: 1150,
            borderCollapse: 'separate',
            borderSpacing: 0,
            fontSize: 13
          }}>
            <thead>
              <tr>
                {[
                  'DATA',
                  'TIPO',
                  'CLIENTE',
                  'CORRIERE',
                  'N° SPEDIZIONE',
                  'DDT',
                  'TRASPORTO A CARICO',
                  'COSTO',
                  'ADDEBITO',
                  ...(canEdit ? ['AZIONI'] : [])
                ].map(label => (
                  <th key={label} style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 2,
                    background: '#1e3a5f',
                    color: '#ffffff',
                    padding: '15px 12px',
                    textAlign: ['COSTO', 'ADDEBITO'].includes(label)
                      ? 'right'
                      : 'left',
                    whiteSpace: 'nowrap',
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '0.4px',
                    borderBottom: '2px solid #0f2744'
                  }}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredShipments.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 10 : 9}
                    style={{
                      padding: 30,
                      textAlign: 'center',
                      color: '#64748b',
                      background: '#f8fafc'
                    }}
                  >
                    Nessuna spedizione trovata.
                  </td>
                </tr>
              ) : filteredShipments.map((item, index) => (
                <tr key={item.id}>
                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    whiteSpace: 'nowrap',
                    fontWeight: 600
                  }}>
                    {item.shipment_date
                      ? new Date(item.shipment_date + 'T12:00:00').toLocaleDateString('it-IT')
                      : '-'}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0'
                  }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '5px 9px',
                      borderRadius: 5,
                      fontSize: 11,
                      fontWeight: 800,
                      background: item.shipment_type === 'INGRESSO'
                        ? '#dcfce7'
                        : '#dbeafe',
                      color: item.shipment_type === 'INGRESSO'
                        ? '#166534'
                        : '#1d4ed8'
                    }}>
                      {item.shipment_type || '-'}
                    </span>
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    fontWeight: 600
                  }}>
                    {item.customer_name || '-'}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    fontWeight: 600
                  }}>
                    {carriers.find(c => c.id === item.carrier_id)?.carrier_name || '-'}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    whiteSpace: 'nowrap'
                  }}>
                    {item.shipment_number || '-'}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0'
                  }}>
                    {item.ddt || '-'}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    whiteSpace: 'nowrap',
                    fontSize: 11
                  }}>
                    {item.transport_payment || '-'}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    fontWeight: 600
                  }}>
                    {euro(item.shipping_cost)}
                  </td>

                  <td style={{
                    padding: '13px 12px',
                    background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                    borderBottom: '1px solid #e2e8f0',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    fontWeight: 700,
                    color: '#166534'
                  }}>
                    {euro(item.customer_charge)}
                  </td>

                  {canEdit && (
                    <td style={{
                      padding: '10px 12px',
                      background: index % 2 === 0 ? '#ffffff' : '#f1f5f9',
                      borderBottom: '1px solid #e2e8f0',
                      whiteSpace: 'nowrap'
                    }}>
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        style={{
                          padding: '7px 10px',
                          background: '#2563eb',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: 5,
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        MODIFICA
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteShipment(item.id)}
                          style={{
                            marginLeft: 6,
                            padding: '7px 10px',
                            background: '#dc2626',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: 5,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          ELIMINA
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{
          marginTop: 12,
          color: '#64748b',
          fontSize: 12
        }}>
          Spedizioni visualizzate: <strong>{filteredShipments.length}</strong>
        </div>
      </section>
      {showForm && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15,23,42,0.55)',
          zIndex: 1000,
          overflowY: 'auto',
          padding: 20
        }}>
          <div className="card" style={{
            maxWidth: 850,
            margin: '30px auto',
            padding: 25
          }}>
            <h2>
              {editingId ? 'MODIFICA SPEDIZIONE' : 'CARICA SPEDIZIONE'}
            </h2>

            <form onSubmit={saveShipment}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 15
              }}>
                <label>
                  TIPO DI SPEDIZIONE *
                  <select
                    value={form.shipment_type}
                    onChange={e => updateForm('shipment_type', e.target.value)}
                  >
                    <option value="INGRESSO">INGRESSO</option>
                    <option value="USCITA">USCITA</option>
                  </select>
                </label>

                <label>
                  NOME CLIENTE *
                  <input
                    value={form.customer_name}
                    onChange={e => updateForm('customer_name', e.target.value)}
                    required
                  />
                </label>

                <label>
                  NOME CORRIERE *
                  <div style={{ display: 'flex', gap: 8 }}>
                    <select
                      value={form.carrier_id}
                      onChange={e => updateForm('carrier_id', e.target.value)}
                      required
                      style={{ flex: 1 }}
                    >
                      <option value="">SELEZIONA CORRIERE</option>
                      {carriers.map(carrier => (
                        <option key={carrier.id} value={carrier.id}>
                          {carrier.carrier_name}
                        </option>
                      ))}
                    </select>

                 {canEdit && (
  <button
    type="button"
    onClick={() => {
      setNewCarrierName('');
      setFormError('');
      setShowCarrierForm(true);
    }}
  >
    NUOVO CORRIERE
  </button>
)}
                  </div>
                </label>

                <label>
                  DATA SPEDIZIONE *
                  <input
                    type="date"
                    value={form.shipment_date}
                    onChange={e => updateForm('shipment_date', e.target.value)}
                    required
                  />
                </label>

                <label>
                  N° SPEDIZIONE
                  <input
                    value={form.shipment_number}
                    onChange={e => updateForm('shipment_number', e.target.value)}
                  />
                </label>

                <label>
                  DDT
                  <input
                    value={form.ddt}
                    onChange={e => updateForm('ddt', e.target.value)}
                  />
                </label>

                <label>
                  MOTIVO DEL TRASPORTO
                  <input
                    value={form.transport_reason}
                    onChange={e => updateForm('transport_reason', e.target.value)}
                  />
                </label>

                <label>
                  TRASPORTO A CARICO
                  <select
                    value={form.transport_payment}
                    onChange={e => updateForm('transport_payment', e.target.value)}
                  >
                    {paymentTypes.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </label>

                {form.transport_payment !== 'PORTO ASSEGNATO' && (
                  <>
                    <label>
                      COSTO SPEDIZIONE (€) *
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.shipping_cost}
                        onChange={e => updateForm('shipping_cost', e.target.value)}
                        required
                      />
                    </label>

                    <label>
                      COSTO AL CLIENTE (€) *
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.customer_charge}
                        onChange={e => updateForm('customer_charge', e.target.value)}
                        required
                      />
                    </label>
                  </>
                )}
              </div>

              <label style={{ display: 'block', marginTop: 15 }}>
                NOTE
                <textarea
                  rows="3"
                  value={form.notes}
                  onChange={e => updateForm('notes', e.target.value)}
                  style={{ width: '100%' }}
                />
              </label>

              {formError && (
                <p style={{ color: '#b91c1c' }}>{formError}</p>
              )}

              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 20
              }}>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                >
                  ANNULLA
                </button>

                <button type="submit" disabled={saving}>
                  {saving ? 'SALVATAGGIO...' : 'SALVA SPEDIZIONE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCarrierForm && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15,23,42,0.55)',
          zIndex: 1100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20
        }}>
          <div className="card" style={{
            width: '100%',
            maxWidth: 420,
            padding: 25
          }}>
            <h2>NUOVO CORRIERE</h2>

            <form onSubmit={saveCarrier}>
              <label>
                NOME CORRIERE *
                <input
                  autoFocus
                  value={newCarrierName}
                  onChange={e => setNewCarrierName(e.target.value)}
                  required
                />
              </label>

              {formError && (
                <p style={{ color: '#b91c1c' }}>{formError}</p>
              )}

              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 20
              }}>
                <button
                  type="button"
                  onClick={() => setShowCarrierForm(false)}
                >
                  ANNULLA
                </button>

                <button type="submit">
                  SALVA CORRIERE
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}