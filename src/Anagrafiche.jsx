import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';

export default function Anagrafiche({ permission = 'none' }) {
  const [activeTab, setActiveTab] = useState('clienti');
  const [customers, setCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [sites, setSites] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState(null);
const [savingCustomer, setSavingCustomer] = useState(false);
const [customerFormError, setCustomerFormError] = useState('');

const [customerForm, setCustomerForm] = useState({
  company_name: '',
  customer_code: '',
  vat_number: '',
  tax_code: '',
  main_email: '',
  main_phone: '',
  notes: ''
});

  const canEdit = ['edit', 'full'].includes(permission);

  async function loadData() {
    setLoading(true);
    setError('');

    const results = await Promise.all([
      supabase.from('customers').select('*').order('company_name'),
      supabase.from('customer_sites').select('*').order('site_name'),
      supabase.from('customer_contacts').select('*').order('full_name'),
      supabase.from('products').select('*').order('description')
    ]);

    const errorResult = results.find(result => result.error);

    if (errorResult) {
      setError(errorResult.error.message);
      setLoading(false);
      return;
    }

    setCustomers(results[0].data || []);
    setSites(results[1].data || []);
    setContacts(results[2].data || []);
    setProducts(results[3].data || []);

    setLoading(false);
  }
  function editCustomer(customer) {
  setEditingCustomerId(customer.id);

  setCustomerForm({
    company_name: customer.company_name || '',
    customer_code: customer.customer_code || '',
    vat_number: customer.vat_number || '',
    tax_code: customer.tax_code || '',
    main_email: customer.main_email || '',
    main_phone: customer.main_phone || '',
    notes: customer.notes || ''
  });

  setCustomerFormError('');
  setShowCustomerForm(true);
}

async function saveCustomer(e) {
  e.preventDefault();

  setCustomerFormError('');

  if (!customerForm.company_name.trim()) {
    setCustomerFormError('Inserisci la ragione sociale.');
    return;
  }

  setSavingCustomer(true);

  const customerData = {
    company_name: customerForm.company_name.trim(),
    customer_code: customerForm.customer_code.trim() || null,
    vat_number: customerForm.vat_number.trim() || null,
    tax_code: customerForm.tax_code.trim() || null,
    main_email: customerForm.main_email.trim() || null,
    main_phone: customerForm.main_phone.trim() || null,
    notes: customerForm.notes.trim() || null
  };

  const result = editingCustomerId
    ? await supabase
        .from('customers')
        .update(customerData)
        .eq('id', editingCustomerId)
    : await supabase
        .from('customers')
        .insert(customerData);

  if (result.error) {
    setCustomerFormError(result.error.message);
    setSavingCustomer(false);
    return;
  }

  setCustomerForm({
    company_name: '',
    customer_code: '',
    vat_number: '',
    tax_code: '',
    main_email: '',
    main_phone: '',
    notes: ''
  });

  setEditingCustomerId(null);
  setShowCustomerForm(false);

  await loadData();

  setSavingCustomer(false);
}
async function deleteCustomer(customer) {
  const confirmed = window.confirm(
    `ATTENZIONE!\n\nVuoi eliminare definitivamente il cliente "${customer.company_name}"?\n\nL'operazione è consentita soltanto se non esistono dati collegati.\n\nConfermi?`
  );

  if (!confirmed) return;

  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('id', customer.id);

  if (error) {
    if (error.code === '23503') {
      alert(
        `Impossibile eliminare "${customer.company_name}".\n\nIl cliente ha ancora dati collegati (fatture, visite, ordini, sedi, referenti o altri documenti).\n\nNessun dato è stato eliminato.`
      );
    } else {
      alert('Errore durante l’eliminazione: ' + error.message);
    }

    return;
  }

  alert('Cliente eliminato correttamente.');

  await loadData();
}
  useEffect(() => {
    loadData();
  }, []);

  const tabs = [
    ['clienti', 'CLIENTI', customers.length],
    ['sedi', 'SEDI', sites.length],
    ['referenti', 'REFERENTI', contacts.length],
    ['prodotti', 'PRODOTTI', products.length]
  ];

  return (
    <div style={{ padding: 20 }}>
      <h1>ANAGRAFICHE</h1>
      <p>Archivio centrale aziendale</p>

      <div style={{
        display: 'flex',
        gap: 10,
        flexWrap: 'wrap',
        marginBottom: 25
      }}>
        {tabs.map(([key, label, count]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            style={{
              padding: '12px 20px',
              border: 'none',
              borderRadius: 8,
              background: activeTab === key ? '#2563eb' : '#e2e8f0',
              color: activeTab === key ? '#ffffff' : '#1e293b',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      {loading ? (
        <p>Caricamento anagrafiche...</p>
      ) : error ? (
        <p style={{ color: 'red' }}>Errore: {error}</p>
      ) : (
        <>
        {activeTab === 'clienti' && (
  <>
    <div style={{
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 15,
  flexWrap: 'wrap',
  marginBottom: 15
}}>
  <input
    type="text"
    placeholder="Cerca cliente per ragione sociale o codice..."
    value={customerSearch}
    onChange={e => setCustomerSearch(e.target.value)}
    style={{
      padding: 11,
      width: 350,
      maxWidth: '100%',
      border: '1px solid #cbd5e1',
      borderRadius: 7,
      boxSizing: 'border-box'
    }}
  />
      <button
     onClick={() => {
  setEditingCustomerId(null);
  setCustomerForm({
    company_name: '',
    customer_code: '',
    vat_number: '',
    tax_code: '',
    main_email: '',
    main_phone: '',
    notes: ''
  });
  setCustomerFormError('');
  setShowCustomerForm(true);
}}
        style={{
          padding: '10px 18px',
          background: '#2563eb',
          color: '#ffffff',
          border: 'none',
          borderRadius: 7,
          fontWeight: 700,
          cursor: 'pointer'
        }}
      >
        + NUOVO CLIENTE
      </button>
    </div>
{showCustomerForm && (
  <div
    onClick={() => setShowCustomerForm(false)}
    style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(15, 23, 42, 0.65)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 9999,
      padding: 20
    }}
  >
    <form
      onSubmit={saveCustomer}
      onClick={e => e.stopPropagation()}
      style={{
        width: '100%',
        maxWidth: 750,
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: 25,
        background: '#ffffff',
        borderRadius: 12,
        boxShadow: '0 20px 50px rgba(0,0,0,0.25)'
      }}
    >
      <h3 style={{ marginTop: 0 }}>
        {editingCustomerId ? 'MODIFICA CLIENTE' : 'NUOVO CLIENTE'}
      </h3>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 15
      }}>
        {[
          ['company_name', 'Ragione sociale *'],
          ['customer_code', 'Codice cliente'],
          ['vat_number', 'Partita IVA'],
          ['tax_code', 'Codice fiscale'],
          ['main_email', 'Email'],
          ['main_phone', 'Telefono']
        ].map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              type={field === 'main_email' ? 'email' : 'text'}
              value={customerForm[field]}
              required={field === 'company_name'}
              onChange={e =>
                setCustomerForm({
                  ...customerForm,
                  [field]: e.target.value
                })
              }
              style={{
                display: 'block',
                width: '100%',
                padding: 10,
                marginTop: 5,
                boxSizing: 'border-box'
              }}
            />
          </label>
        ))}
      </div>

      <label style={{ display: 'block', marginTop: 15 }}>
        Note
        <textarea
          value={customerForm.notes}
          onChange={e =>
            setCustomerForm({
              ...customerForm,
              notes: e.target.value
            })
          }
          style={{
            display: 'block',
            width: '100%',
            padding: 10,
            marginTop: 5,
            boxSizing: 'border-box',
            minHeight: 90
          }}
        />
      </label>

      {customerFormError && (
        <p style={{ color: 'red' }}>{customerFormError}</p>
      )}

      <div style={{
        display: 'flex',
        gap: 10,
        marginTop: 20,
        justifyContent: 'flex-end'
      }}>
        <button type="submit" disabled={savingCustomer}>
          {savingCustomer
            ? 'SALVATAGGIO...'
            : editingCustomerId
              ? 'SALVA MODIFICHE'
              : 'SALVA CLIENTE'}
        </button>

        <button
          type="button"
          onClick={() => setShowCustomerForm(false)}
        >
          ANNULLA
        </button>
      </div>
    </form>
  </div>
)}
    <table width="100%" cellPadding="10">
    <thead>
      <tr>
        <th>CODICE</th>
        <th>RAGIONE SOCIALE</th>
        <th>PARTITA IVA</th>
        <th>EMAIL</th>
        <th>TELEFONO</th>
        <th>AZIONI</th>
      </tr>
    </thead>
    <tbody>
      {customers
  .filter(customer => {
    const search = customerSearch.trim().toLowerCase();

    return (
      customer.company_name?.toLowerCase().includes(search) ||
      customer.customer_code?.toLowerCase().includes(search)
    );
  })
  .map(customer => (
        <tr key={customer.id}>
          <td>{customer.customer_code || '-'}</td>
          <td>{customer.company_name}</td>
          <td>{customer.vat_number || '-'}</td>
          <td>{customer.main_email || '-'}</td>
          <td>{customer.main_phone || '-'}</td>
<td>
  <div style={{
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap'
  }}>
    {canEdit && (
      <button
        onClick={() => editCustomer(customer)}
        style={{
          padding: '6px 12px',
          background: '#2563eb',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer'
        }}
      >
        MODIFICA
      </button>
    )}

    {permission === 'full' && (
      <button
        onClick={() => deleteCustomer(customer)}
        style={{
          padding: '6px 12px',
          background: '#dc2626',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer'
        }}
      >
        ELIMINA
      </button>
    )}
  </div>
</td>
        </tr>
      ))}
    </tbody>
  </table>
  </>
)}
          {activeTab === 'sedi' && (
            <table width="100%" cellPadding="10">
              <thead>
                <tr>
                  <th>CLIENTE</th>
                  <th>SEDE</th>
                  <th>INDIRIZZO</th>
                  <th>CITTÀ</th>
                  <th>EMAIL</th>
                </tr>
              </thead>
              <tbody>
                {sites.map(site => (
                  <tr key={site.id}>
                    <td>
                      {customers.find(c => c.id === site.customer_id)?.company_name || '-'}
                    </td>
                    <td>{site.site_name}</td>
                    <td>{site.address || '-'}</td>
                    <td>{site.city || '-'}</td>
                    <td>{site.email || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'referenti' && (
            <table width="100%" cellPadding="10">
              <thead>
                <tr>
                  <th>CLIENTE</th>
                  <th>REFERENTE</th>
                  <th>RUOLO</th>
                  <th>EMAIL</th>
                  <th>TELEFONO</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map(contact => (
                  <tr key={contact.id}>
                    <td>
                      {customers.find(c => c.id === contact.customer_id)?.company_name || '-'}
                    </td>
                    <td>{contact.full_name}</td>
                    <td>{contact.job_title || '-'}</td>
                    <td>{contact.email || '-'}</td>
                    <td>{contact.phone || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'prodotti' && (
            <table width="100%" cellPadding="10">
              <thead>
                <tr>
                  <th>CODICE</th>
                  <th>DESCRIZIONE</th>
                  <th>CATEGORIA</th>
                  <th>MARCA</th>
                  <th>UNITÀ DI MISURA</th>
                </tr>
              </thead>
              <tbody>
                {products.map(product => (
                  <tr key={product.id}>
                    <td>{product.product_code}</td>
                    <td>{product.description}</td>
                    <td>{product.category_id || '-'}</td>
                    <td>{product.brand || '-'}</td>
                    <td>{product.unit_of_measure || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {canEdit && (
        <p style={{ marginTop: 20, color: '#64748b' }}>
          La gestione e la modifica delle schede saranno attivate nel prossimo passaggio.
        </p>
      )}
    </div>
  );
}