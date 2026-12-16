import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';

const monthNames = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile',
  'Maggio', 'Giugno', 'Luglio', 'Agosto',
  'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

const weekdays = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export default function Visite({ permission = 'none' }) {
  const [visits, setVisits] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sites, setSites] = useState([]);
  const [newVisit, setNewVisit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);
const [editingVisit, setEditingVisit] = useState(null);
const [historyCustomer, setHistoryCustomer] = useState(null);
const [selectedCustomer, setSelectedCustomer] = useState(null);
const [activePage, setActivePage] = useState('calendar');
const [filterCustomer, setFilterCustomer] = useState('');
const [filterOutcome, setFilterOutcome] = useState('');
const [filterFrom, setFilterFrom] = useState('');
const [filterTo, setFilterTo] = useState('');
const [reportYear, setReportYear] = useState(new Date().getFullYear());
const [reportMonth, setReportMonth] = useState('');
const [reportEmailDate, setReportEmailDate] = useState(
  new Date().toISOString().slice(0, 10)
); 
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError('');

    const [visitsResult, customersResult, sitesResult] = await Promise.all([
  supabase
    .from('customer_visits')
    .select('*')
    .order('scheduled_start', { ascending: true }),

  supabase
    .from('customers')
    .select('*')
    .order('company_name', { ascending: true }),

  supabase
    .from('customer_sites')
    .select('*')
    .order('site_name', { ascending: true })
]);

    if (visitsResult.error) {
      setError(visitsResult.error.message);
      setLoading(false);
      return;
    }

    if (customersResult.error) {
      setError(customersResult.error.message);
      setLoading(false);
      return;
    }

    setVisits(visitsResult.data || []);
    setCustomers(customersResult.data || []);
    setSites(sitesResult.data || []);
    setLoading(false);
  }

  function getCustomerName(customerId) {
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.company_name : 'Cliente non trovato';
  }
  function openCustomerCard(customerId) {
  const customer = customers.find(c => c.id === customerId);

  if (!customer) {
    alert('Cliente non trovato.');
    return;
  }

  setSelectedCustomer(customer);
}

  function getDayVisits(day) {
  return visits.filter(visit => {
    const date = new Date(visit.scheduled_start);

    const sameCalendarDay =
      date.getFullYear() === currentDate.getFullYear() &&
      date.getMonth() === currentDate.getMonth() &&
      date.getDate() === day;

    const matchesCustomer =
      !filterCustomer || visit.customer_id === filterCustomer;

    const matchesOutcome =
      !filterOutcome || visit.outcome === filterOutcome;

    const visitDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );

    const matchesFrom =
      !filterFrom ||
      visitDate >= new Date(filterFrom + 'T00:00:00');

    const matchesTo =
      !filterTo ||
      visitDate <= new Date(filterTo + 'T00:00:00');

    return (
      sameCalendarDay &&
      matchesCustomer &&
      matchesOutcome &&
      matchesFrom &&
      matchesTo
    );
  });
}

  function changeMonth(direction) {
    setCurrentDate(new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() + direction,
      1
    ));
    setSelectedDay(null);
  }

  const firstDay = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  ).getDay();

  const offset = (firstDay + 6) % 7;

  const daysInMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  ).getDate();

  const calendarDays = [
    ...Array(offset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ];

async function saveVisit() {
  if (!editingVisit) return;

  const { id, customer_id, ...changes } = editingVisit;

  const { error } = await supabase
    .from('customer_visits')
    .update(changes)
    .eq('id', id);

  if (error) {
    alert('Errore durante il salvataggio: ' + error.message);
    return;
  }

  setEditingVisit(null);
  await loadData();
  alert('Visita aggiornata correttamente.');
}

async function createVisit() {
  if (!newVisit?.customer_id) {
    alert('Seleziona un cliente.');
    return;
  }

  if (!newVisit?.scheduled_start) {
    alert('Inserisci la data e l’ora della visita.');
    return;
  }

  const { error } = await supabase
    .from('customer_visits')
    .insert([{
      customer_id: newVisit.customer_id,
      site_id: newVisit.site_id || null,
      scheduled_start: new Date(newVisit.scheduled_start).toISOString(),
      visit_reason: newVisit.visit_reason || '',
      status: newVisit.status || 'scheduled',
      outcome: newVisit.outcome || 'not_applicable',
      report: newVisit.report || '',
      next_action: newVisit.next_action || '',
next_contact_at: newVisit.next_contact_at
  ? new Date(newVisit.next_contact_at).toISOString()
  : null,
offer_number: newVisit.offer_number || null,
sale: newVisit.sale || 'no',
sale_amount: newVisit.sale === 'si' && newVisit.sale_amount !== ''
  ? Number(newVisit.sale_amount)
  : null
    }]);

  if (error) {
    alert('Errore durante la creazione: ' + error.message);
    return;
  }

  setNewVisit(null);
  await loadData();
  alert('Nuova visita creata correttamente.');
}
async function deleteVisit(visit) {
  const confirmed = window.confirm(
    `Vuoi eliminare definitivamente la visita di ${getCustomerName(visit.customer_id)}?`
  );

  if (!confirmed) return;

  const { error } = await supabase
    .from('customer_visits')
    .delete()
    .eq('id', visit.id);

  if (error) {
    alert('Errore durante l’eliminazione: ' + error.message);
    return;
  }

  setSelectedDay(null);
  await loadData();

  alert('Visita eliminata correttamente.');
}
const reportVisits = visits.filter(visit => {
  const date = new Date(visit.scheduled_start);

  return (
    date.getFullYear() === Number(reportYear) &&
    (
      !reportMonth ||
      date.getMonth() + 1 === Number(reportMonth)
    )
  );
});

const reportCompleted = reportVisits.filter(
  visit => visit.status === 'completed'
).length;

const reportScheduled = reportVisits.filter(
  visit => visit.status === 'scheduled'
).length;

const reportPositive = reportVisits.filter(
  visit => visit.outcome === 'positive'
).length;

const reportNegative = reportVisits.filter(
  visit => visit.outcome === 'negative'
).length;

const reportSales = reportVisits.filter(
  visit => visit.sale === 'si'
);

const reportSalesTotal = reportSales.reduce(
  (total, visit) => total + Number(visit.sale_amount || 0),
  0
);

const reportOffers = reportVisits.filter(
  visit => visit.offer_number
).length;
const reportByCustomer = customers.map(customer => {
  const customerVisits = reportVisits.filter(
    visit => visit.customer_id === customer.id
  );

  const customerSales = customerVisits.filter(
    visit => visit.sale === 'si'
  );

  return {
    id: customer.id,
    name: customer.company_name,
    visits: customerVisits.length,
    completed: customerVisits.filter(
      visit => visit.status === 'completed'
    ).length,
    sales: customerSales.length,
    amount: customerSales.reduce(
      (total, visit) => total + Number(visit.sale_amount || 0),
      0
    )
  };
})
.filter(customer => customer.visits > 0)
.sort((a, b) => b.visits - a.visits);
const alertCustomers = customers.map(customer => {
  const customerVisits = visits.filter(
    visit =>
      visit.customer_id === customer.id &&
      (visit.status === 'completed' || visit.status === 'scheduled')
  );

  if (customerVisits.length === 0) return null;

  const completedVisits = customerVisits
    .filter(visit => visit.status === 'completed')
    .sort((a, b) =>
      new Date(b.scheduled_start) - new Date(a.scheduled_start)
    );

  const now = new Date();

  const today = new Date();
today.setHours(0, 0, 0, 0);

const futureScheduled = customerVisits.some(visit => {
  if (visit.status !== 'scheduled') return false;

  const visitDate = new Date(visit.scheduled_start);
  return visitDate > now;
});

  if (completedVisits.length === 0 || futureScheduled) return null;

  const lastVisitDate = new Date(completedVisits[0].scheduled_start);
  const daysSinceLastVisit = Math.floor(
    (today - new Date(
      lastVisitDate.getFullYear(),
      lastVisitDate.getMonth(),
      lastVisitDate.getDate()
    )) / 86400000
  );

  if (daysSinceLastVisit <= 60) return null;

  return {
    id: customer.id,
    name: customer.company_name,
    lastVisit: lastVisitDate,
    days: daysSinceLastVisit
  };
})
.filter(Boolean)
.sort((a, b) => b.days - a.days);
function exportReportExcel() {
  const rows = [
  ['REPORT COMMERCIALE'],
  ['Anno', reportYear],
  ['Mese', reportMonth ? monthNames[Number(reportMonth) - 1] : 'Tutti'],
  [],
  ['CLIENTE', 'VISITE', 'EFFETTUATE', 'VENDITE', 'IMPORTO VENDITE'],
    ...reportByCustomer.map(customer => [
      customer.name,
      customer.visits,
      customer.completed,
      customer.sales,
      customer.amount.toFixed(2).replace('.', ',')
    ]),
    [],
    ['TOTALE VISITE', reportVisits.length],
    ['VISITE EFFETTUATE', reportCompleted],
    ['VISITE PROGRAMMATE', reportScheduled],
    ['ESITI POSITIVI', reportPositive],
    ['ESITI NEGATIVI', reportNegative],
    ['VENDITE CONCLUSE', reportSales.length],
    ['IMPORTO VENDITE', reportSalesTotal.toFixed(2).replace('.', ',')],
    ['OFFERTE COLLEGATE', reportOffers]
  ];

  const csv = '\uFEFF' + rows.map(row =>
    row.map(value =>
      `"${String(value ?? '').replace(/"/g, '""')}"`
    ).join(';')
  ).join('\r\n');

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `Report_Commerciale_${reportYear}_${reportMonth || 'Anno'}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
function exportReportPDF() {
  const printWindow = window.open('', '_blank');

  if (!printWindow) {
    alert('Consenti l’apertura delle finestre popup per esportare il PDF.');
    return;
  }

  const customerRows = reportByCustomer.map(customer => `
    <tr>
      <td>${customer.name}</td>
      <td>${customer.visits}</td>
      <td>${customer.completed}</td>
      <td>${customer.sales}</td>
      <td>${customer.amount.toLocaleString('it-IT', {
        style: 'currency',
        currency: 'EUR'
      })}</td>
    </tr>
  `).join('');

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Report Commerciale</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 30px;
          color: #1e293b;
        }
        h1 {
          color: #1e3a5f;
          border-bottom: 3px solid #1e3a5f;
          padding-bottom: 12px;
        }
        h2 {
          margin-top: 30px;
          color: #1e3a5f;
        }
        .summary {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
        .card {
          padding: 12px;
          background: #f1f5f9;
          border-radius: 6px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 15px;
        }
        th {
          background: #1e3a5f;
          color: white;
          padding: 10px;
          text-align: left;
        }
        td {
          padding: 9px;
          border-bottom: 1px solid #ddd;
        }
        @media print {
          body { padding: 10px; }
        }
      </style>
    </head>
    <body>
      <h1>REPORT COMMERCIALE</h1>
      <p><strong>Anno:</strong> ${reportYear}</p>
      <p><strong>Periodo:</strong> ${
        reportMonth
          ? monthNames[Number(reportMonth) - 1]
          : 'Intero anno'
      }</p>

      <h2>RIEPILOGO GENERALE</h2>

      <div class="summary">
        <div class="card"><strong>Visite totali:</strong> ${reportVisits.length}</div>
        <div class="card"><strong>Visite effettuate:</strong> ${reportCompleted}</div>
        <div class="card"><strong>Visite programmate:</strong> ${reportScheduled}</div>
        <div class="card"><strong>Esiti positivi:</strong> ${reportPositive}</div>
        <div class="card"><strong>Esiti negativi:</strong> ${reportNegative}</div>
        <div class="card"><strong>Vendite concluse:</strong> ${reportSales.length}</div>
        <div class="card"><strong>Importo vendite:</strong> ${reportSalesTotal.toLocaleString('it-IT', {
          style: 'currency',
          currency: 'EUR'
        })}</div>
        <div class="card"><strong>Offerte collegate:</strong> ${reportOffers}</div>
      </div>

      <h2>DETTAGLIO COMMERCIALE PER CLIENTE</h2>

      <table>
        <thead>
          <tr>
            <th>Cliente</th>
            <th>Visite</th>
            <th>Effettuate</th>
            <th>Vendite</th>
            <th>Importo vendite</th>
          </tr>
        </thead>
        <tbody>
          ${customerRows}
        </tbody>
      </table>
    </body>
    </html>
  `);

  printWindow.document.close();
  printWindow.focus();

  setTimeout(() => {
    printWindow.print();
  }, 500);
}
const reportEmailVisits = visits
  .filter(visit => {
    const visitDate = new Date(visit.scheduled_start);

    const localDate = [
      visitDate.getFullYear(),
      String(visitDate.getMonth() + 1).padStart(2, '0'),
      String(visitDate.getDate()).padStart(2, '0')
    ].join('-');

    return localDate === reportEmailDate && visit.status === 'completed';
  })
  .sort((a, b) =>
    new Date(a.scheduled_start) - new Date(b.scheduled_start)
  );
  async function prepareDailyVisitEmail() {
    
  if (reportEmailVisits.length === 0) {
    alert('Non ci sono visite effettuate nella data selezionata.');
    return;
  }

  const formattedDate = new Date(
    reportEmailDate + 'T12:00:00'
  ).toLocaleDateString('it-IT');

  const emailSubject = `Report visite commerciali del ${formattedDate}`;

  const emailBody = reportEmailVisits.map((visit, index) => {
    const visitDate = new Date(visit.scheduled_start);

    const site = sites.find(item => item.id === visit.site_id);

    return [
      `VISITA ${index + 1}`,
      `Cliente: ${getCustomerName(visit.customer_id)}`,
      `Sede: ${site?.site_name || 'Non specificata'}`,
      `Data: ${visitDate.toLocaleString('it-IT')}`,
      `Motivo: ${visit.visit_reason || 'Non specificato'}`,
      `Esito commerciale: ${
        visit.outcome === 'positive' ? 'Positivo' :
        visit.outcome === 'negative' ? 'Negativo' :
        visit.outcome === 'pending' ? 'In attesa' :
        visit.outcome === 'follow_up' ? 'Da ricontattare' :
        'Non applicabile'
      }`,
      `Relazione: ${visit.report || 'Non inserita'}`,
      `Offerta collegata: ${visit.offer_number || 'Nessuna'}`,
      `Vendita conclusa: ${visit.sale === 'si' ? 'Sì' : 'No'}`,
      `Importo vendita: ${
        visit.sale === 'si'
          ? Number(visit.sale_amount || 0).toLocaleString('it-IT', {
              style: 'currency',
              currency: 'EUR'
            })
          : 'Non indicato'
      }`,
      `Prossima azione: ${visit.next_action || 'Nessuna'}`,
      `Prossimo contatto: ${
        visit.next_contact_at
          ? new Date(visit.next_contact_at).toLocaleString('it-IT')
          : 'Non programmato'
      }`,
      ''
    ].join('\n');
  }).join('\n------------------------------\n\n');

  const emailBodyComplete =
    `REPORT COMMERCIALE - ${formattedDate}\n\n` +
    `Numero visite effettuate: ${reportEmailVisits.length}\n\n` +
    emailBody;

 try {
  const response = await fetch('http://127.0.0.1:4179/send-report', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      subject: emailSubject,
      report: emailBodyComplete
    })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || 'Errore nella preparazione del report.');
  }

  alert('Report PDF creato. Outlook è stato aperto con il documento allegato.');

} catch (error) {
  console.error('Errore preparazione email:', error);
  alert('Errore: ' + error.message);
}
}
  if (loading) {
    return <div style={{ padding: 24 }}>Caricamento calendario...</div>;
  }

  if (error) {
    return <div style={{ padding: 24, color: '#dc2626' }}>Errore: {error}</div>;
  }

return (
    <div style={{ padding: 24, color: '#1e293b' }}>

      <h1 style={{ marginBottom: 8 }}>VISITE CLIENTI</h1>
      <p style={{ color: '#64748b', marginTop: 0 }}>
        Calendario e gestione delle visite commerciali
      </p>
            <div style={{
        display: 'flex',
        gap: 12,
        marginTop: 20,
        marginBottom: 25
      }}>
        <button
          onClick={() => setActivePage('calendar')}
          style={{
            padding: '12px 22px',
            background: activePage === 'calendar' ? '#1e3a5f' : '#e2e8f0',
            color: activePage === 'calendar' ? '#ffffff' : '#334155',
            border: 'none',
            borderRadius: 8,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          CALENDARIO
        </button>

        <button
          onClick={() => setActivePage('alerts')}
          style={{
            padding: '12px 22px',
            background: activePage === 'alerts' ? '#dc2626' : '#e2e8f0',
            color: activePage === 'alerts' ? '#ffffff' : '#334155',
            border: 'none',
            borderRadius: 8,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          ALLERT VISITE CLIENTI
        </button>
      </div>
      {activePage === 'calendar' && (
  <>
  <div style={{
  marginTop: 20,
  marginBottom: 20,
  padding: 18,
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 10
}}>
  <h3 style={{ marginTop: 0 }}>FILTRA VISITE</h3>

  <div style={{
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap'
  }}>
    <div style={{ flex: '1 1 200px' }}>
      <label>Cliente</label>
      <select
        value={filterCustomer}
        onChange={e => setFilterCustomer(e.target.value)}
        style={{ width: '100%', padding: 9, marginTop: 5 }}
      >
        <option value="">Tutti i clienti</option>
        {customers.map(customer => (
          <option key={customer.id} value={customer.id}>
            {customer.company_name}
          </option>
        ))}
      </select>
    </div>

    <div style={{ flex: '1 1 180px' }}>
      <label>Esito commerciale</label>
      <select
        value={filterOutcome}
        onChange={e => setFilterOutcome(e.target.value)}
        style={{ width: '100%', padding: 9, marginTop: 5 }}
      >
        <option value="">Tutti gli esiti</option>
        <option value="positive">Positivo</option>
        <option value="negative">Negativo</option>
        <option value="pending">In attesa</option>
        <option value="follow_up">Da ricontattare</option>
        <option value="not_applicable">Non applicabile</option>
      </select>
    </div>

    <div style={{ flex: '1 1 150px' }}>
      <label>Dal giorno</label>
      <input
        type="date"
        value={filterFrom}
        onChange={e => setFilterFrom(e.target.value)}
        style={{ width: '100%', padding: 9, marginTop: 5 }}
      />
    </div>

    <div style={{ flex: '1 1 150px' }}>
      <label>Al giorno</label>
      <input
        type="date"
        value={filterTo}
        onChange={e => setFilterTo(e.target.value)}
        style={{ width: '100%', padding: 9, marginTop: 5 }}
      />
    </div>
  </div>

  <button
    onClick={() => {
      setFilterCustomer('');
      setFilterOutcome('');
      setFilterFrom('');
      setFilterTo('');
    }}
    style={{
      marginTop: 14,
      padding: '8px 15px',
      background: '#475569',
      color: '#ffffff',
      border: 'none',
      borderRadius: 6,
      cursor: 'pointer'
    }}
  >
    AZZERA FILTRI
  </button>
</div>
<div style={{ marginTop: 20, marginBottom: 20 }}>
  <button
    onClick={() => setNewVisit({
  customer_id: '',
  site_id: '',
  scheduled_start: '',
  visit_reason: '',
  status: 'scheduled',
  outcome: '',
  report: '',
  next_action: '',
next_contact_at: '',
offer_number: '',
sale: 'no',
sale_amount: ''
})}
    style={{
      padding: '11px 20px',
      background: '#2563eb',
      color: '#ffffff',
      border: 'none',
      borderRadius: 8,
      fontWeight: 600,
      cursor: 'pointer'
    }}
  >
    + NUOVA VISITA
  </button>
</div>
      <div style={{
  marginTop: 25,
  marginBottom: 25,
  padding: 20,
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 12
}}>
    <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 28,
        marginBottom: 20
      }}>
        <button onClick={() => changeMonth(-1)}>
          ← Mese precedente
        </button>

        <h2 style={{ margin: 0 }}>
          {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
        </h2>

        <button onClick={() => changeMonth(1)}>
          Mese successivo →
        </button>
      </div>

      <div style={{
        display: 'flex',
        gap: 20,
        marginBottom: 18,
        flexWrap: 'wrap'
      }}>
        <span>
          <span style={{
            display: 'inline-block',
            width: 12,
            height: 12,
            background: '#16a34a',
            borderRadius: 3,
            marginRight: 7
          }} />
          Visite effettuate
        </span>

        <span>
          <span style={{
            display: 'inline-block',
            width: 12,
            height: 12,
            background: '#f59e0b',
            borderRadius: 3,
            marginRight: 7
          }} />
          Visite programmate
        </span>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
        gap: 6
      }}>
        {weekdays.map(day => (
          <div key={day} style={{
            textAlign: 'center',
            fontWeight: 700,
            padding: 10,
            background: '#f1f5f9',
            borderRadius: 6
          }}>
            {day}
          </div>
        ))}

        {calendarDays.map((day, index) => {
          if (!day) {
            return <div key={`empty-${index}`} />;
          }

          const dayVisits = getDayVisits(day);
          const hasCompleted = dayVisits.some(v => v.status === 'completed');
          const hasScheduled = dayVisits.some(v => v.status === 'scheduled');

          let background = '#ffffff';

          if (hasCompleted && hasScheduled) {
            background = '#dcfce7';
          } else if (hasCompleted) {
            background = '#bbf7d0';
          } else if (hasScheduled) {
            background = '#fef3c7';
          }

          return (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              style={{
                minHeight: 95,
                padding: 10,
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                background,
                cursor: 'pointer',
                textAlign: 'left',
                color: '#1e293b'
              }}
            >
              <strong>{day}</strong>

              {dayVisits.length > 0 && (
                <div style={{
                  fontSize: 12,
                  marginTop: 8,
                  fontWeight: 600
                }}>
                  {dayVisits.length} {dayVisits.length === 1 ? 'visita' : 'visite'}
                </div>
              )}
            </button>
          );
        })}
      </div>

            {selectedDay !== null && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.55)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
          zIndex: 1000
        }}>
          <div style={{
            background: '#ffffff',
            width: '100%',
            maxWidth: 650,
            maxHeight: '85vh',
            overflowY: 'auto',
            borderRadius: 12,
            padding: 24
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2>
                {selectedDay} {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h2>

              <button onClick={() => setSelectedDay(null)}>
                Chiudi
              </button>
            </div>

            {getDayVisits(selectedDay).length === 0 ? (
              <p>Nessuna visita registrata in questa giornata.</p>
            ) : (
              getDayVisits(selectedDay).map(visit => (
                <div key={visit.id} style={{
                  padding: 16,
                  marginTop: 12,
                  border: '1px solid #e2e8f0',
                  borderRadius: 8
                }}>
                  <strong>{getCustomerName(visit.customer_id)}</strong>

{(() => {
  const site = sites.find(s => s.id === visit.site_id);

  if (!site) {
    return (
      <p style={{ color: '#64748b', fontSize: 13 }}>
        Sede non specificata
      </p>
    );
  }

  return (
    <div style={{
      marginTop: 8,
      marginBottom: 12,
      padding: 12,
      background: '#f8fafc',
      borderRadius: 8,
      fontSize: 13,
      color: '#475569'
    }}>
      <strong style={{ display: 'block', marginBottom: 5 }}>
        {site.site_name}
      </strong>

      {site.address && <div>{site.address}</div>}

      {(site.postal_code || site.city || site.province) && (
        <div>
          {[site.postal_code, site.city, site.province]
            .filter(Boolean)
            .join(' - ')}
        </div>
      )}

      {site.phone && <div>Telefono: {site.phone}</div>}
      {site.email && <div>Email: {site.email}</div>}
    </div>
  );
})()}

                  <p>
                    {new Date(visit.scheduled_start).toLocaleTimeString(
                      'it-IT',
                      { hour: '2-digit', minute: '2-digit' }
                    )}
                  </p>

                  <p>{visit.visit_reason || 'Motivo non indicato'}</p>
<p>
  <strong>Esito commerciale:</strong>{' '}
  {visit.outcome === 'positive' ? 'Positivo' :
   visit.outcome === 'negative' ? 'Negativo' :
   visit.outcome === 'pending' ? 'In attesa' :
   visit.outcome === 'follow_up' ? 'Da ricontattare' :
   'Non applicabile'}
</p>
                  <p>{visit.report || ''}</p>
                  {visit.next_action && (
  <p>
    <strong>Prossima azione:</strong> {visit.next_action}
  </p>
)}

{visit.next_contact_at && (
  <p>
    <strong>Prossimo contatto:</strong>{' '}
    {new Date(visit.next_contact_at).toLocaleString('it-IT', {
      dateStyle: 'short',
      timeStyle: 'short'
    })}
  </p>
)}
{visit.offer_number && (
  <p>
    <strong>Offerta collegata:</strong> {visit.offer_number}
  </p>
)}
{visit.sale === 'si' && (
  <p>
    <strong>Vendita conclusa:</strong>{' '}
    € {Number(visit.sale_amount || 0).toLocaleString('it-IT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}
  </p>
)}

                  <span style={{
                    display: 'inline-block',
                    padding: '5px 10px',
                    borderRadius: 5,
                    background: visit.status === 'completed' ? '#dcfce7' : '#fef3c7',
                    color: visit.status === 'completed' ? '#166534' : '#92400e',
                    fontSize: 12,
                    fontWeight: 700
                  }}>
                    {visit.status === 'completed' ? 'EFFETTUATA' : 'PROGRAMMATA'}
                  </span>

                  <div style={{
                    display: 'flex',
                    gap: 10,
                    marginTop: 15
                  }}>
                    <button
                      onClick={() => setEditingVisit({ ...visit })}
                      style={{
                        padding: '8px 16px',
                        background: '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 6,
                        cursor: 'pointer'
                      }}
                    >
                      MODIFICA
                    </button>

                    <button
                      onClick={() => deleteVisit(visit)}
                      style={{
                        padding: '8px 16px',
                        background: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 6,
                        cursor: 'pointer'
                      }}
                    >
                      ELIMINA
                    </button>
                    <button
  onClick={() => setHistoryCustomer(visit.customer_id)}
  style={{
    padding: '8px 16px',
    background: '#0f766e',
    color: '#ffffff',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer'
  }}
>
  STORICO CLIENTE
</button>
                  </div>
                </div>
              ))
            )}
                                    </div>
               </div>
      )}
  <h2 style={{ marginTop: 0 }}>REPORT COMMERCIALE</h2>
<div style={{
  marginBottom: 20,
  padding: 15,
  background: '#f1f5f9',
  borderRadius: 8
}}>
  <h3 style={{ marginTop: 0 }}>INVIO REPORT GIORNALIERO</h3>

  <label>Seleziona la data delle visite</label>

  <input
    type="date"
    value={reportEmailDate}
    onChange={e => setReportEmailDate(e.target.value)}
    style={{
      display: 'block',
      padding: 10,
      marginTop: 6,
      marginBottom: 12
    }}
  />

  <button
   onClick={prepareDailyVisitEmail}
    style={{
      padding: '11px 20px',
      background: '#0f766e',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      cursor: 'pointer',
      fontWeight: 'bold'
    }}
  >
    PREPARA E-MAIL REPORT VISITE ({reportEmailVisits.length})
  </button>

  <p style={{ marginBottom: 0, color: '#64748b', fontSize: 13 }}>
    Verranno incluse tutte le visite effettuate nella data selezionata.
    Potrai modificare destinatari e contenuto prima dell'invio.
  </p>
</div>
  <div style={{
    display: 'flex',
    gap: 15,
    flexWrap: 'wrap',
    marginBottom: 20
  }}>
    <div>
      <label>Anno</label>
      <select
        value={reportYear}
        onChange={e => setReportYear(e.target.value)}
        style={{ display: 'block', padding: 9, marginTop: 5 }}
      >
        {[...new Set([
          new Date().getFullYear(),
          ...visits.map(v => new Date(v.scheduled_start).getFullYear())
        ])].sort((a, b) => b - a).map(year => (
          <option key={year} value={year}>{year}</option>
        ))}
      </select>
    </div>

    <div>
      <label>Mese</label>
      <select
        value={reportMonth}
        onChange={e => setReportMonth(e.target.value)}
        style={{ display: 'block', padding: 9, marginTop: 5 }}
      >
        <option value="">Tutto l'anno</option>
        {[
          'Gennaio', 'Febbraio', 'Marzo', 'Aprile',
          'Maggio', 'Giugno', 'Luglio', 'Agosto',
          'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
        ].map((month, index) => (
          <option key={index} value={index + 1}>
            {month}
          </option>
        ))}
      </select>
    </div>
  </div>

  <div style={{
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: 12
  }}>
    {[
      { title: 'VISITE TOTALI', value: reportVisits.length, color: '#2563eb' },
      { title: 'VISITE EFFETTUATE', value: reportCompleted, color: '#16a34a' },
      { title: 'VISITE PROGRAMMATE', value: reportScheduled, color: '#d97706' },
      { title: 'ESITI POSITIVI', value: reportPositive, color: '#0f766e' },
      { title: 'ESITI NEGATIVI', value: reportNegative, color: '#dc2626' },
      { title: 'VENDITE CONCLUSE', value: reportSales.length, color: '#7c3aed' },
      {
        title: 'IMPORTO VENDITE',
        value: `€ ${reportSalesTotal.toLocaleString('it-IT', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        })}`,
        color: '#15803d'
      },
      { title: 'OFFERTE COLLEGATE', value: reportOffers, color: '#475569' }
    ].map((item, index) => (
      <div key={index} style={{
        padding: 16,
        background: '#f8fafc',
        borderRadius: 9,
        borderLeft: `4px solid ${item.color}`
      }}>
        <div style={{
          fontSize: 11,
          fontWeight: 700,
          color: '#64748b'
        }}>
          {item.title}
        </div>
        <div style={{
          fontSize: 23,
          fontWeight: 700,
          color: item.color,
          marginTop: 8
        }}>
          {item.value}
        </div>
      </div>
     ))}
  </div>
<div style={{
  marginTop: 20,
  marginBottom: 20,
  display: 'flex',
  justifyContent: 'flex-end'
}}>
  <button
    onClick={exportReportExcel}
    style={{
      padding: '12px 22px',
      background: '#15803d',
      color: '#ffffff',
      border: 'none',
      borderRadius: 8,
      fontWeight: 700,
      cursor: 'pointer'
    }}
  >
    ESPORTA EXCEL
  </button>
  <button
  onClick={exportReportPDF}
  style={{
    padding: '12px 22px',
    background: '#1e3a5f',
    color: '#ffffff',
    border: 'none',
    borderRadius: 8,
    fontWeight: 700,
    cursor: 'pointer',
    marginLeft: 10
  }}
>
  ESPORTA PDF
</button>
</div>

  <h3 style={{ marginTop: 30, marginBottom: 15 }}>
    DETTAGLIO COMMERCIALE PER CLIENTE
  </h3>

  {reportByCustomer.length === 0 ? (
    <p style={{ color: '#64748b' }}>
      Nessuna visita presente nel periodo selezionato.
    </p>
  ) : (
    <div style={{ overflowX: 'auto' }}>
      <table style={{
        width: '100%',
        borderCollapse: 'collapse',
        background: '#ffffff'
      }}>
        <thead>
          <tr style={{
            background: '#1e3a5f',
            color: '#ffffff'
          }}>
            {['CLIENTE', 'VISITE', 'EFFETTUATE', 'VENDITE', 'IMPORTO VENDITE'].map(title => (
              <th key={title} style={{
                padding: 12,
                textAlign: 'left',
                fontSize: 12
              }}>
                {title}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {reportByCustomer.map(customer => (
            <tr key={customer.id} style={{
              borderBottom: '1px solid #e2e8f0'
            }}>
              <td style={{ padding: 12, fontWeight: 600 }}>
                {customer.name}
              </td>

              <td style={{ padding: 12 }}>
                {customer.visits}
              </td>

              <td style={{ padding: 12 }}>
                {customer.completed}
              </td>

              <td style={{ padding: 12 }}>
                {customer.sales}
              </td>

              <td style={{
                padding: 12,
                fontWeight: 700,
                color: '#15803d'
              }}>
                {customer.amount.toLocaleString('it-IT', {
                  style: 'currency',
                  currency: 'EUR'
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</div>
      <div style={{
  marginTop: 25,
  marginBottom: 25,
  padding: 20,
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 12
}}>
  <h2 style={{ marginTop: 0 }}>PROMEMORIA E PROSSIMI CONTATTI</h2>
  <div style={{
    display: 'flex',
    gap: 15,
    flexWrap: 'wrap',
    marginBottom: 20
  }}>
    {[
      {
        title: 'CONTATTI SCADUTI',
        count: visits.filter(v =>
          v.next_contact_at &&
          new Date(v.next_contact_at) < new Date(new Date().setHours(0, 0, 0, 0))
        ).length,
        color: '#dc2626'
      },
      {
        title: 'DA CONTATTARE OGGI',
        count: visits.filter(v =>
          v.next_contact_at &&
          new Date(v.next_contact_at).toDateString() === new Date().toDateString()
        ).length,
        color: '#d97706'
      },
      {
        title: 'PROSSIMI CONTATTI',
        count: visits.filter(v =>
          v.next_contact_at &&
          new Date(v.next_contact_at).toDateString() > new Date().toDateString()
        ).length,
        color: '#16a34a'
      }
    ].map((item, index) => (
      <div
        key={index}
        style={{
          flex: '1 1 180px',
          padding: 18,
          background: '#f8fafc',
          borderRadius: 10,
          borderLeft: `5px solid ${item.color}`
        }}
      >
        <div style={{
          fontSize: 12,
          fontWeight: 700,
          color: '#64748b'
        }}>
          {item.title}
        </div>

        <div style={{
          fontSize: 28,
          fontWeight: 700,
          color: item.color,
          marginTop: 8
        }}>
          {item.count}
        </div>
      </div>
    ))}
  </div>
  {visits
    .filter(visit => visit.next_contact_at)
    .sort((a, b) =>
      new Date(a.next_contact_at) - new Date(b.next_contact_at)
    )
    .map(visit => {
      const contactDate = new Date(visit.next_contact_at);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const contactDay = new Date(contactDate);
      contactDay.setHours(0, 0, 0, 0);

      const overdue = contactDate < today;
      const isToday = contactDay.getTime() === today.getTime();

      const site = sites.find(s => s.id === visit.site_id);

      return (
        <div
          key={visit.id}
          onClick={() => setEditingVisit({ ...visit })}
          style={{
            padding: 14,
            marginBottom: 10,
            borderRadius: 8,
            borderLeft: `5px solid ${
              overdue ? '#dc2626' :
              isToday ? '#f59e0b' : '#16a34a'
            }`,
            background: '#f8fafc',
            cursor: 'pointer'
          }}
        >
          <strong>{getCustomerName(visit.customer_id)}</strong>

          {site && (
            <span> — {site.site_name}</span>
          )}

          <div style={{ marginTop: 6 }}>
            <strong>
              {overdue ? 'CONTATTO SCADUTO' :
               isToday ? 'CONTATTO PREVISTO OGGI' :
               'PROSSIMO CONTATTO'}
            </strong>
          </div>

          <div>
            {contactDate.toLocaleString('it-IT', {
              dateStyle: 'short',
              timeStyle: 'short'
            })}
          </div>

          {visit.next_action && (
            <div style={{ marginTop: 5 }}>
              <strong>Azione:</strong> {visit.next_action}
            </div>
          )}

          <div style={{
            marginTop: 6,
            color: '#2563eb',
            fontSize: 13
          }}>
            Clicca per aprire e modificare la visita
          </div>
        </div>
      );
    })}

  {visits.filter(visit => visit.next_contact_at).length === 0 && (
    <p style={{ color: '#64748b' }}>
      Nessun prossimo contatto programmato.
    </p>
  )}
</div>


   
      </>
      )}

      {selectedCustomer && (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: 'rgba(15,23,42,0.65)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 1300
  }}>
    <div style={{
      background: '#ffffff',
      padding: 25,
      borderRadius: 12,
      width: '100%',
      maxWidth: 750,
      maxHeight: '90vh',
      overflowY: 'auto'
    }}>
      <h2>SCHEDA ANAGRAFICA CLIENTE</h2>

      <h3>{selectedCustomer.company_name}</h3>

      <p><strong>Codice cliente:</strong> {selectedCustomer.customer_code || 'Non disponibile'}</p>
      <p><strong>Partita IVA:</strong> {selectedCustomer.vat_number || 'Non disponibile'}</p>
      <p><strong>Codice fiscale:</strong> {selectedCustomer.tax_code || 'Non disponibile'}</p>
      <p><strong>Telefono:</strong> {selectedCustomer.main_phone || 'Non disponibile'}</p>
      <p><strong>E-mail:</strong> {selectedCustomer.main_email || 'Non disponibile'}</p>
      <p><strong>Stato:</strong> {selectedCustomer.status || 'Non specificato'}</p>
      <p><strong>Numero veicoli:</strong> {selectedCustomer.vehicle_count ?? 'Non disponibile'}</p>
      <p><strong>Note:</strong> {selectedCustomer.notes || 'Nessuna nota'}</p>

      <h3>SEDI DEL CLIENTE</h3>

      {sites
        .filter(site => site.customer_id === selectedCustomer.id)
        .map(site => (
          <div key={site.id} style={{
            padding: 12,
            marginBottom: 10,
            background: '#f1f5f9',
            borderRadius: 8
          }}>
            <strong>{site.site_name}</strong>
            <p>{site.address || ''}</p>
            <p>
              {[site.postal_code, site.city, site.province]
                .filter(Boolean)
                .join(' ')}
            </p>
            <p>{site.phone || ''}</p>
            <p>{site.email || ''}</p>
          </div>
        ))}

      <button
        onClick={() => {
          setNewVisit({
            customer_id: selectedCustomer.id,
            site_id: '',
            scheduled_start: '',
            visit_reason: '',
            status: 'scheduled',
            outcome: 'not_applicable',
            report: '',
            next_action: '',
            next_contact_at: '',
            offer_number: '',
            sale: 'no',
            sale_amount: ''
          });
          setSelectedCustomer(null);
        }}
        style={{
          padding: '12px 20px',
          background: '#15803d',
          color: '#ffffff',
          border: 'none',
          borderRadius: 8,
          fontWeight: 700,
          cursor: 'pointer',
          marginRight: 10
        }}
      >
        NUOVA VISITA
      </button>

      <button
        onClick={() => setSelectedCustomer(null)}
        style={{
          padding: '12px 20px',
          background: '#64748b',
          color: '#ffffff',
          border: 'none',
          borderRadius: 8,
          cursor: 'pointer'
        }}
      >
        CHIUDI
      </button>
    </div>
  </div>
)}
 
 {activePage === 'alerts' && (
  <div style={{
    marginTop: 25,
    padding: 25,
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: 12
  }}>
    <h2 style={{ marginTop: 0, color: '#dc2626' }}>
      ALLERT VISITE CLIENTI
    </h2>

    <p style={{ color: '#64748b' }}>
      Clienti che richiedono un nuovo contatto commerciale.
    </p>

    <div style={{
      padding: 20,
      background: '#fef2f2',
      borderRadius: 8,
      marginBottom: 20
    }}>
      <strong>CLIENTI DA RICONTATTARE: {alertCustomers.length}</strong>
    </div>

    {alertCustomers.length === 0 ? (
      <p>Non ci sono clienti da ricontattare.</p>
    ) : (
      alertCustomers.map(customer => (
        <div
          key={customer.id}
          style={{
            padding: 18,
            marginBottom: 12,
            border: '1px solid #fecaca',
            borderRadius: 8,
            background: '#fffafa'
          }}
        >
          <h3 style={{ marginTop: 0 }}>
            {customer.name}
          </h3>

          <p>
            Ultima visita:{' '}
            {customer.lastVisit.toLocaleDateString('it-IT')}
          </p>

          <p style={{
            color: '#dc2626',
            fontWeight: 700
          }}>
            Giorni dall'ultima visita: {customer.days}
          </p>
          <button
  onClick={() => setNewVisit({
    customer_id: customer.id,
    site_id: '',
    scheduled_start: '',
    visit_reason: '',
    status: 'scheduled',
    outcome: '',
    report: '',
    next_action: '',
    next_contact_at: '',
    offer_number: '',
    sale: 'no',
    sale_amount: ''
  })}
  style={{
    marginTop: 10,
    padding: '10px 18px',
    background: '#2563eb',
    color: '#ffffff',
    border: 'none',
    borderRadius: 7,
    fontWeight: 600,
    cursor: 'pointer'
  }}
>
  + NUOVA VISITA
</button>
<button
  onClick={() => setHistoryCustomer(customer.id)}
  style={{
    marginTop: 10,
    marginLeft: 10,
    padding: '10px 18px',
    background: '#475569',
    color: '#ffffff',
    border: 'none',
    borderRadius: 7,
    fontWeight: 600,
    cursor: 'pointer'
  }}
>
  VISUALIZZA STORICO
</button>
        </div>
      ))
    )}
  </div>
)}
    {historyCustomer && (
          <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(15, 23, 42, 0.65)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
      zIndex: 1200
    }}>
    <div style={{
      background: '#ffffff',
      padding: 25,
      borderRadius: 12,
      width: '100%',
      maxWidth: 800,
      maxHeight: '90vh',
      overflowY: 'auto'
    }}>
      <h2>STORICO COMMERCIALE CLIENTE</h2>

      <h3>{getCustomerName(historyCustomer)}</h3>

      {visits
        .filter(visit => visit.customer_id === historyCustomer)
        .sort((a, b) =>
          new Date(b.scheduled_start) - new Date(a.scheduled_start)
        )
        .map(visit => (
          <div
            key={visit.id}
            style={{
              padding: 15,
              marginBottom: 12,
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              background: '#f8fafc'
            }}
          >
            <strong>
              {new Date(visit.scheduled_start).toLocaleString('it-IT')}
            </strong>

            <p>
              <strong>Motivo:</strong> {visit.visit_reason || 'Non specificato'}
            </p>

            <p>
              <strong>Esito:</strong>{' '}
              {visit.outcome === 'positive' ? 'Positivo' :
               visit.outcome === 'negative' ? 'Negativo' :
               visit.outcome === 'pending' ? 'In attesa' :
               visit.outcome === 'follow_up' ? 'Da ricontattare' :
               'Non applicabile'}
            </p>

            {visit.report && (
              <p><strong>Relazione:</strong> {visit.report}</p>
            )}

            {visit.offer_number && (
              <p><strong>Offerta collegata:</strong> {visit.offer_number}</p>
            )}

            {visit.sale === 'si' && (
              <p>
                <strong>Vendita conclusa:</strong>{' '}
                € {Number(visit.sale_amount || 0).toLocaleString('it-IT', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </p>
            )}

            {visit.next_action && (
              <p><strong>Prossima azione:</strong> {visit.next_action}</p>
            )}

            {visit.next_contact_at && (
              <p>
                <strong>Prossimo contatto:</strong>{' '}
                {new Date(visit.next_contact_at).toLocaleString('it-IT')}
              </p>
            )}
          </div>
        ))}

      <button
        onClick={() => setHistoryCustomer(null)}
        style={{
          padding: '10px 20px',
          background: '#475569',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6,
          cursor: 'pointer',
          marginTop: 10
        }}
      >
        CHIUDI
      </button>
    </div>
  </div>
)}
 {newVisit && (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.65)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 1200
  }}>
    <div style={{
      background: '#ffffff',
      padding: 25,
      borderRadius: 12,
      width: '100%',
      maxWidth: 600,
      maxHeight: '90vh',
      overflowY: 'auto'
    }}>
      <h2>Nuova visita</h2>

      <label>Cliente</label>
      <select
        value={newVisit.customer_id}
        onChange={e => setNewVisit({
          ...newVisit,
          customer_id: e.target.value,
          site_id: ''
        })}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      >
        <option value="">Seleziona cliente</option>
        {customers.map(customer => (
          <option key={customer.id} value={customer.id}>
            {customer.company_name}
          </option>
        ))}
      </select>

      <label>Sede</label>
      <select
        value={newVisit.site_id}
        onChange={e => setNewVisit({
          ...newVisit,
          site_id: e.target.value
        })}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      >
        <option value="">Sede non specificata</option>
        {sites
          .filter(site => site.customer_id === newVisit.customer_id)
          .map(site => (
            <option key={site.id} value={site.id}>
              {site.site_name}
              {site.city ? ` - ${site.city}` : ''}
            </option>
          ))}
      </select>

      <label>Data e ora</label>
      <input
        type="datetime-local"
        value={newVisit.scheduled_start}
        onChange={e => setNewVisit({
          ...newVisit,
          scheduled_start: e.target.value
        })}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      />

      <label>Motivo della visita</label>
      <input
        type="text"
        value={newVisit.visit_reason}
        onChange={e => setNewVisit({
          ...newVisit,
          visit_reason: e.target.value
        })}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      />

      <label>Stato</label>
      <select
        value={newVisit.status}
        onChange={e => setNewVisit({
          ...newVisit,
          status: e.target.value
        })}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      >
        <option value="scheduled">Programm​ata</option>
        <option value="completed">Effettuata</option>
      </select>

  <label>Esito</label>
<select
  value={newVisit.outcome}
  onChange={e => setNewVisit({
    ...newVisit,
    outcome: e.target.value
  })}
  style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
>
  <option value="not_applicable">Non applicabile</option>
  <option value="pending">In attesa</option>
  <option value="positive">Positivo</option>
  <option value="negative">Negativo</option>
  <option value="follow_up">Da ricontattare</option>
</select>

      <label>Relazione e note</label>
      <textarea
        value={newVisit.report}
        onChange={e => setNewVisit({
          ...newVisit,
          report: e.target.value
        })}
        rows={4}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      />

      <label>Prossima azione</label>
      <textarea
        value={newVisit.next_action}
        onChange={e => setNewVisit({
          ...newVisit,
          next_action: e.target.value
        })}
        rows={2}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      />
<label>Data del prossimo contatto</label>
<input
  type="datetime-local"
  value={newVisit.next_contact_at}
  onChange={e => setNewVisit({
    ...newVisit,
    next_contact_at: e.target.value
  })}
  style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
/>
      <label>Numero offerta collegata</label>
      <input
        type="text"
        value={newVisit.offer_number}
        onChange={e => setNewVisit({
          ...newVisit,
          offer_number: e.target.value
        })}
        placeholder="Es. OFF-2026-001"
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      />
            <label>Vendita conclusa?</label>
      <select
        value={newVisit.sale}
        onChange={e => setNewVisit({
          ...newVisit,
          sale: e.target.value,
          sale_amount: e.target.value === 'si' ? newVisit.sale_amount : ''
        })}
        style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
      >
        <option value="no">No</option>
        <option value="si">Sì</option>
      </select>

      {newVisit.sale === 'si' && (
        <>
          <label>Importo della vendita (€)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={newVisit.sale_amount}
            onChange={e => setNewVisit({
              ...newVisit,
              sale_amount: e.target.value
            })}
            style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
          />
        </>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button
          onClick={() => setNewVisit(null)}
          style={{
            padding: '10px 16px',
            border: '1px solid #cbd5e1',
            borderRadius: 6,
            cursor: 'pointer'
          }}
        >
          ANNULLA
        </button>

        <button
          onClick={createVisit}
          style={{
            padding: '10px 16px',
            background: '#2563eb',
            color: '#ffffff',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer'
          }}
        >
          SALVA VISITA
        </button>
      </div>
    </div>
  </div>
)}
      {editingVisit && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
          zIndex: 1100
        }}>
          <div style={{
            background: '#ffffff',
            width: '100%',
            maxWidth: 600,
            maxHeight: '90vh',
            overflowY: 'auto',
            borderRadius: 12,
            padding: 24
          }}>
            <h2>Modifica visita</h2>

            <label>Data e ora</label>
            <input
              type="datetime-local"
              value={editingVisit.scheduled_start
                ? new Date(new Date(editingVisit.scheduled_start).getTime() - new Date(editingVisit.scheduled_start).getTimezoneOffset() * 60000).toISOString().slice(0, 16)
                : ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                scheduled_start: new Date(e.target.value).toISOString()
              })}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            />

            <label>Motivo della visita</label>
            <input
              type="text"
              value={editingVisit.visit_reason || ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                visit_reason: e.target.value
              })}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            />

            <label>Stato</label>
            <select
              value={editingVisit.status || 'scheduled'}
              onChange={e => setEditingVisit({
                ...editingVisit,
                status: e.target.value
              })}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            >
              <option value="scheduled">PROGRAMMATA</option>
              <option value="completed">EFFETTUATA</option>
            </select>

            <label>Esito</label>
            <input
              type="text"
              value={editingVisit.outcome || ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                outcome: e.target.value
              })}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            />

            <label>Relazione della visita</label>
            <textarea
              value={editingVisit.report || ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                report: e.target.value
              })}
              rows={5}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            />

            <label>Prossima azione</label>
            <textarea
              value={editingVisit.next_action || ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                next_action: e.target.value
              })}
              rows={3}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
                       />

            <label>Data del prossimo contatto</label>
            <input
              type="datetime-local"
              value={editingVisit.next_contact_at
                ? new Date(new Date(editingVisit.next_contact_at).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
                : ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                next_contact_at: e.target.value
                  ? new Date(e.target.value).toISOString()
                  : null
              })}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            />
            <label>Numero offerta collegata</label>
            <input
              type="text"
              value={editingVisit.offer_number || ''}
              onChange={e => setEditingVisit({
                ...editingVisit,
                offer_number: e.target.value
              })}
              placeholder="Es. OFF-2026-001"
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            />
                        <label>Vendita conclusa?</label>
            <select
              value={editingVisit.sale || 'no'}
              onChange={e => setEditingVisit({
                ...editingVisit,
                sale: e.target.value,
                sale_amount: e.target.value === 'si'
                  ? editingVisit.sale_amount
                  : null
              })}
              style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
            >
              <option value="no">No</option>
              <option value="si">Sì</option>
            </select>

            {editingVisit.sale === 'si' && (
              <>
                <label>Importo della vendita (€)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingVisit.sale_amount ?? ''}
                  onChange={e => setEditingVisit({
                    ...editingVisit,
                    sale_amount: e.target.value
                  })}
                  style={{ width: '100%', padding: 10, margin: '6px 0 16px' }}
                />
              </>
            )}
            <div style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
              marginTop: 20
            }}>
              <button onClick={() => setEditingVisit(null)}>
                Annulla
              </button>

              <button
                onClick={saveVisit}
                style={{
                  padding: '9px 18px',
                  background: '#16a34a',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 6,
                  cursor: 'pointer'
                }}
              >
                SALVA MODIFICHE
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}