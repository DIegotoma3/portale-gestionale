import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { supabase } from './supabase';

export default function Fatturazione({ permission = 'view' }) {
  const [invoices, setInvoices] = useState([]);
  const [historicalInvoices, setHistoricalInvoices] = useState([]);
  const [creditNotes, setCreditNotes] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [section, setSection] = useState('dashboard');
const currentYear = new Date().getFullYear();

const availableYears = [
  ...new Set([
    currentYear,
    ...invoices
      .filter(invoice => invoice.invoice_date)
      .map(invoice =>
        new Date(invoice.invoice_date + 'T00:00:00').getFullYear()
      ),
    ...historicalInvoices
      .filter(invoice => invoice.invoice_date)
      .map(invoice =>
        new Date(invoice.invoice_date + 'T00:00:00').getFullYear()
      )
  ])
].sort((a, b) => b - a);

const [selectedYear, setSelectedYear] = useState(currentYear);
const [customerSearch, setCustomerSearch] = useState('');
const [showCustomerForm, setShowCustomerForm] = useState(false);
const [savingCustomer, setSavingCustomer] = useState(false);
const [customerFormError, setCustomerFormError] = useState('');

const [customerForm, setCustomerForm] = useState({
  company_name: '',
  customer_code: '',
  vat_number: '',
  tax_code: '',
  main_email: '',
  main_phone: '',
  notes: '',
  status: 'active'
});
const [showInvoiceForm, setShowInvoiceForm] = useState(false);
const [editingInvoiceId, setEditingInvoiceId] = useState(null);
const [selectedInvoiceMonth, setSelectedInvoiceMonth] = useState('all');
const [savingInvoice, setSavingInvoice] = useState(false);
const [showCreditNoteForm, setShowCreditNoteForm] = useState(false);
const [savingCreditNote, setSavingCreditNote] = useState(false);
const [editingCreditNoteId, setEditingCreditNoteId] = useState(null);
const [selectedCreditNote, setSelectedCreditNote] = useState(null);

const [creditNoteForm, setCreditNoteForm] = useState({
  customer_id: '',
  invoice_id: '',
  credit_note_number: '',
  credit_note_date: '',
  man_amount: '',
  other_amount: '',
  oil_amount: '',
  oil_liters: '',
  total_amount: '',
  notes: ''
});

const [invoiceForm, setInvoiceForm] = useState({
  customer_id: '',
  invoice_number: '',
  invoice_date: '',
  dossier_number: '',
  total_amount: '',
  man_amount: '',
  other_amount: '',
  oil_amount: '',
  oil_liters: '',
  status: 'issued'
});
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
  setLoading(true);
  setError('');

  const { data: invoiceData, error: invoiceError } = await supabase
    .from('customer_invoices')
    .select(`
      id,
      customer_id,
      invoice_number,
      invoice_date,
      due_date,
      dossier_number,
      total_amount,
      man_amount,
      other_amount,
      oil_amount,
      oil_liters,
      status
    `)
    .order('invoice_date', { ascending: false });

  if (invoiceError) {
    setError(invoiceError.message);
    setLoading(false);
    return;
  }

  const { data: customerData, error: customerError } = await supabase
    .from('customers')
    .select('id, company_name, customer_code, vat_number')
    .order('company_name');

  if (customerError) {
    setError(customerError.message);
    setLoading(false);
    return;
  }

  const { data: creditNoteData, error: creditNoteError } = await supabase
    .from('customer_credit_notes')
    .select('*')
    .order('credit_note_date', { ascending: false });

  if (creditNoteError) {
    setError(creditNoteError.message);
    setLoading(false);
    return;
  }

const { data: historicalData, error: historicalError } = await supabase
  .from('historical_customer_invoices')
  .select('*')
  .order('invoice_date', { ascending: false });

  if (historicalError) {
    setError(historicalError.message);
    setLoading(false);
    return;
  }

  setInvoices(invoiceData || []);
  setCustomers(customerData || []);
  setCreditNotes(creditNoteData || []);
  setHistoricalInvoices(historicalData || []);

  setLoading(false);
}
async function saveCustomer(e) {
  e.preventDefault();
  setCustomerFormError('');

  if (!customerForm.company_name.trim()) {
    setCustomerFormError('Inserisci la ragione sociale.');
    return;
  }

  setSavingCustomer(true);

  const newCustomer = {
    company_name: customerForm.company_name.trim(),
    customer_code: customerForm.customer_code.trim() || null,
    vat_number: customerForm.vat_number.trim() || null,
    tax_code: customerForm.tax_code.trim() || null,
    main_email: customerForm.main_email.trim() || null,
    main_phone: customerForm.main_phone.trim() || null,
    notes: customerForm.notes.trim() || null,
    status: customerForm.status
  };

  const { error: saveError } = await supabase
    .from('customers')
    .insert([newCustomer]);

  if (saveError) {
    setCustomerFormError(
      saveError.code === '23505'
        ? 'Il codice cliente inserito esiste già.'
        : 'Errore durante il salvataggio: ' + saveError.message
    );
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
    notes: '',
    status: 'active'
  });

  setShowCustomerForm(false);

  await loadData();

  setSavingCustomer(false);
}
async function saveInvoice(e) {
  e.preventDefault();
  setError('');

  if (
    !invoiceForm.customer_id ||
    !invoiceForm.invoice_number.trim() ||
    !invoiceForm.invoice_date ||
    invoiceForm.total_amount === ''
  ) {
    setError('Compila tutti i campi obbligatori della fattura.');
    return;
  }

  setSavingInvoice(true);

  let duplicateQuery = supabase
    .from('customer_invoices')
    .select('id')
    .eq('customer_id', invoiceForm.customer_id)
    .eq('invoice_number', invoiceForm.invoice_number.trim());

  if (editingInvoiceId) {
    duplicateQuery = duplicateQuery.neq('id', editingInvoiceId);
  }

  const { data: existingInvoice, error: duplicateError } =
    await duplicateQuery;

  if (duplicateError) {
    setError(duplicateError.message);
    setSavingInvoice(false);
    return;
  }

  if (existingInvoice && existingInvoice.length > 0) {
    setError('Esiste già una fattura con questo numero per il cliente selezionato.');
    setSavingInvoice(false);
    return;
  }

  const newInvoice = {
    customer_id: invoiceForm.customer_id,
    invoice_number: invoiceForm.invoice_number.trim(),
    invoice_date: invoiceForm.invoice_date,
    dossier_number: invoiceForm.dossier_number || null,
    total_amount: Number(String(invoiceForm.total_amount).replace(',', '.')),
    man_amount: Number(String(invoiceForm.man_amount || 0).replace(',', '.')),
    other_amount: Number(String(invoiceForm.other_amount || 0).replace(',', '.')),
    oil_amount: Number(String(invoiceForm.oil_amount || 0).replace(',', '.')),
    oil_liters: Number(String(invoiceForm.oil_liters || 0).replace(',', '.')),
    status: 'issued'
  };

  const { error: saveError } = editingInvoiceId
    ? await supabase
        .from('customer_invoices')
        .update(newInvoice)
        .eq('id', editingInvoiceId)
    : await supabase
        .from('customer_invoices')
        .insert([newInvoice]);

  if (saveError) {
    setError(saveError.message);
    setSavingInvoice(false);
    return;
  }

  setInvoiceForm({
    customer_id: '',
    invoice_number: '',
    invoice_date: '',
    dossier_number: '',
    total_amount: '',
    man_amount: '',
    other_amount: '',
    oil_amount: '',
    oil_liters: '',
    status: 'issued'
  });

  setShowInvoiceForm(false);
  setEditingInvoiceId(null);

  await loadData();

  setSavingInvoice(false);
}
async function editInvoice(invoice) {
  setEditingInvoiceId(invoice.id);

  setInvoiceForm({
    customer_id: invoice.customer_id || '',
    invoice_number: invoice.invoice_number || '',
    invoice_date: invoice.invoice_date || '',
    dossier_number: invoice.dossier_number || '',
    total_amount: invoice.total_amount ?? '',
    man_amount: invoice.man_amount ?? '',
    other_amount: invoice.other_amount ?? '',
    oil_amount: invoice.oil_amount ?? '',
    oil_liters: invoice.oil_liters ?? '',
    status: invoice.status || 'issued'
  });

   setShowInvoiceForm(true);
}

async function deleteInvoice(invoice) {
  const confirmed = window.confirm(
    `Vuoi eliminare definitivamente la fattura ${invoice.invoice_number}?`
  );

  if (!confirmed) return;

  setError('');

  const { error: deleteError } = await supabase
    .from('customer_invoices')
    .delete()
    .eq('id', invoice.id);

  if (deleteError) {
    setError('Errore durante l’eliminazione: ' + deleteError.message);
    return;
  }

  if (editingInvoiceId === invoice.id) {
    setEditingInvoiceId(null);
    setShowInvoiceForm(false);
  }

  await loadData();
}
async function saveCreditNote(e) {
  e.preventDefault();
  setError('');

  const linkedInvoice = creditNoteForm.invoice_id
    ? invoices.find(inv => inv.id === creditNoteForm.invoice_id)
    : null;

  const customerId = linkedInvoice?.customer_id ||
    creditNoteForm.customer_id;

  if (
    !customerId ||
    !creditNoteForm.credit_note_number.trim() ||
    !creditNoteForm.credit_note_date ||
    creditNoteForm.total_amount === ''
  ) {
    setError('Compila i campi obbligatori della nota di credito.');
    return;
  }

  setSavingCreditNote(true);

  let duplicateQuery = supabase
    .from('customer_credit_notes')
    .select('id')
    .eq('credit_note_number', creditNoteForm.credit_note_number.trim());

  if (editingCreditNoteId) {
    duplicateQuery = duplicateQuery.neq('id', editingCreditNoteId);
  }

  const { data: existingNote, error: duplicateError } =
    await duplicateQuery;

  if (duplicateError) {
    setError(duplicateError.message);
    setSavingCreditNote(false);
    return;
  }

  if (existingNote && existingNote.length > 0) {
    setError('Esiste già una nota di credito con questo numero.');
    setSavingCreditNote(false);
    return;
  }

  const newCreditNote = {
    customer_id: customerId,
    invoice_id: creditNoteForm.invoice_id || null,
    credit_note_number: creditNoteForm.credit_note_number.trim(),
    credit_note_date: creditNoteForm.credit_note_date,
    man_amount: Number(String(creditNoteForm.man_amount || 0).replace(',', '.')),
    other_amount: Number(String(creditNoteForm.other_amount || 0).replace(',', '.')),
    oil_amount: Number(String(creditNoteForm.oil_amount || 0).replace(',', '.')),
    oil_liters: Number(String(creditNoteForm.oil_liters || 0).replace(',', '.')),
    total_amount: Number(String(creditNoteForm.total_amount).replace(',', '.')),
    notes: creditNoteForm.notes.trim() || null
  };

  const { error: saveError } = editingCreditNoteId
    ? await supabase
        .from('customer_credit_notes')
        .update(newCreditNote)
        .eq('id', editingCreditNoteId)
    : await supabase
        .from('customer_credit_notes')
        .insert([newCreditNote]);

  if (saveError) {
    setError(saveError.message);
    setSavingCreditNote(false);
    return;
  }

  setCreditNoteForm({
    customer_id: '',
    invoice_id: '',
    credit_note_number: '',
    credit_note_date: '',
    man_amount: '',
    other_amount: '',
    oil_amount: '',
    oil_liters: '',
    total_amount: '',
    notes: ''
  });

  setEditingCreditNoteId(null);
  setShowCreditNoteForm(false);
  setSavingCreditNote(false);

  await loadData();
}
async function deleteCreditNote(id) {
  const confirmed = window.confirm(
    'Vuoi eliminare definitivamente questa nota di credito?'
  );

  if (!confirmed) return;

  const { error: deleteError } = await supabase
    .from('customer_credit_notes')
    .delete()
    .eq('id', id);

  if (deleteError) {
    setError(deleteError.message);
    return;
  }

  setSelectedCreditNote(null);

  await loadData();
}

function exportReportExcel() {
  const yearPrefix = String(selectedYear);

  // RIEPILOGO ANNUALE
  const yearMonths = monthlyDetailedTotals.filter(item =>
    item.month.startsWith(yearPrefix)
  );

  const categoryTotals = yearMonths.reduce((totals, item) => ({
    man: totals.man + Number(item.man || 0),
    other: totals.other + Number(item.other || 0),
    oil: totals.oil + Number(item.oil || 0),
    liters: totals.liters + Number(item.liters || 0),
    total: totals.total + Number(item.total || 0)
  }), {
    man: 0,
    other: 0,
    oil: 0,
    liters: 0,
    total: 0
  });

  const historicalTotal = selectedYear === 2025
    ? historicalInvoices.reduce(
        (sum, invoice) => sum + Number(invoice.amount || 0), 0
      )
    : 0;

  const summaryData = [
    ['REPORT FATTURAZIONE CLIENTI', selectedYear],
    [],
    ['INDICATORE', 'VALORE'],
    ['MAN', categoryTotals.man],
    ['ALTRO', categoryTotals.other],
    ['OLIO', categoryTotals.oil],
    ['LITRI OLIO', categoryTotals.liters],
    ['FATTURATO NETTO', categoryTotals.total + historicalTotal]
  ];

  // DETTAGLIO MENSILE
  const monthlyData = [
    ['MESE', 'FATTURE', 'NOTE DI CREDITO', 'MAN', 'ALTRO', 'OLIO', 'LITRI OLIO', 'FATTURATO NETTO']
  ];

  yearMonths.forEach(item => {
    monthlyData.push([
      item.month,
      item.count,
      item.creditNoteCount,
      item.man,
      item.other,
      item.oil,
      item.liters,
      item.total
    ]);
  });

  // CONFRONTO ANNUALE
  const comparisonData = [
    ['MESE', String(selectedYear), String(selectedYear - 1), 'DIFFERENZA', 'VARIAZIONE %']
  ];

  yearlyComparison.forEach(item => {
    comparisonData.push([
      item.month,
      item.currentTotal,
      item.previousTotal,
      item.difference,
      item.variation
    ]);
  });

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(summaryData),
    'Riepilogo annuale'
  );

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(monthlyData),
    'Dettaglio mensile'
  );

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(comparisonData),
    'Confronto annuale'
  );

  XLSX.writeFile(
    workbook,
    `Report_Fatturazione_${selectedYear}.xlsx`
  );
}
const availableInvoiceMonths = [...new Set(
  invoices
    .map(invoice => String(invoice.invoice_date || '').slice(0, 7))
    .filter(Boolean)
)].sort((a, b) => a.localeCompare(b));

const visibleInvoices = invoices
  .filter(invoice =>
    selectedInvoiceMonth === 'all' ||
    String(invoice.invoice_date || '').slice(0, 7) === selectedInvoiceMonth
  )
  .sort((a, b) => {
    const dateComparison = String(a.invoice_date || '').localeCompare(
      String(b.invoice_date || '')
    );

    if (dateComparison !== 0) return dateComparison;

    return String(a.invoice_number || '').localeCompare(
      String(b.invoice_number || ''),
      'it',
      { numeric: true }
    );
  });
 const monthlyTotalsMap = {};

invoices.forEach(invoice => {
  const month = String(invoice.invoice_date || '').slice(0, 7);
  if (!month) return;

  if (!monthlyTotalsMap[month]) {
    monthlyTotalsMap[month] = {
      month,
      total: 0,
      count: 0,
      creditNoteCount: 0
    };
  }

  monthlyTotalsMap[month].total += Number(invoice.total_amount || 0);
  monthlyTotalsMap[month].count += 1;
});

creditNotes.forEach(note => {
  const month = String(note.credit_note_date || '').slice(0, 7);
  if (!month) return;

  if (!monthlyTotalsMap[month]) {
    monthlyTotalsMap[month] = {
      month,
      total: 0,
      count: 0,
      creditNoteCount: 0
    };
  }

  monthlyTotalsMap[month].total -= Number(note.total_amount || 0);
  monthlyTotalsMap[month].creditNoteCount += 1;
});

const monthlyTotals = Object.values(monthlyTotalsMap)
  .sort((a, b) => a.month.localeCompare(b.month));


const monthlyDetailedTotalsMap = {};

invoices.forEach(invoice => {
  const month = String(invoice.invoice_date || '').slice(0, 7);
  if (!month) return;

  if (!monthlyDetailedTotalsMap[month]) {
    monthlyDetailedTotalsMap[month] = {
      month,
      count: 0,
      creditNoteCount: 0,
      man: 0,
      other: 0,
      oil: 0,
      liters: 0,
      total: 0
    };
  }

  const item = monthlyDetailedTotalsMap[month];

  item.count += 1;
  item.man += Number(invoice.man_amount || 0);
  item.other += Number(invoice.other_amount || 0);
  item.oil += Number(invoice.oil_amount || 0);
  item.liters += Number(invoice.oil_liters || 0);
  item.total += Number(invoice.total_amount || 0);
});

creditNotes.forEach(note => {
  const month = String(note.credit_note_date || '').slice(0, 7);
  if (!month) return;

  if (!monthlyDetailedTotalsMap[month]) {
    monthlyDetailedTotalsMap[month] = {
      month,
      count: 0,
      creditNoteCount: 0,
      man: 0,
      other: 0,
      oil: 0,
      liters: 0,
      total: 0
    };
  }

  const item = monthlyDetailedTotalsMap[month];

  item.creditNoteCount += 1;
  item.man -= Number(note.man_amount || 0);
  item.other -= Number(note.other_amount || 0);
  item.oil -= Number(note.oil_amount || 0);
  item.liters -= Number(note.oil_liters || 0);
  item.total -= Number(note.total_amount || 0);
});
historicalInvoices.forEach(invoice => {
  const month = String(invoice.invoice_date || '').slice(0, 7);
  if (!month) return;

  if (!monthlyDetailedTotalsMap[month]) {
    monthlyDetailedTotalsMap[month] = {
      month,
      count: 0,
      creditNoteCount: 0,
      man: 0,
      other: 0,
      oil: 0,
      liters: 0,
      total: 0
    };
  }

  const item = monthlyDetailedTotalsMap[month];

  item.count += 1;
  item.total += Number(invoice.amount || 0);
});

const monthlyDetailedTotals = Object.values(monthlyDetailedTotalsMap)
  .sort((a, b) => a.month.localeCompare(b.month));
const maxMonthlyTotal = Math.max(
  ...monthlyTotals.map(item => item.total),
  1
);
const monthlyComparisons = monthlyTotals.map((item, index) => {
  const previous = monthlyTotals[index - 1];

  if (!previous || previous.total === 0) {
    return {
      ...item,
      variation: null
    };
  }

  return {
    ...item,
    variation: ((item.total - previous.total) / previous.total) * 100
  };
});
 const total = invoices.reduce(
  (sum, invoice) => sum + Number(invoice.total_amount || 0),
  0
) - creditNotes.reduce(
  (sum, note) => sum + Number(note.total_amount || 0),
  0
);
const historicalTotal2025 = historicalInvoices.reduce(
  (sum, invoice) => sum + Number(invoice.amount || 0),
  0
);

const yearlyComparison = Array.from({ length: 12 }, (_, index) => {
  const month = index + 1;

  const currentInvoices = invoices
    .filter(invoice => {
      const date = new Date(invoice.invoice_date + 'T00:00:00');
      return date.getFullYear() === selectedYear &&
        date.getMonth() + 1 === month;
    });

  const currentCreditNotes = creditNotes
    .filter(note => {
      const date = new Date(note.credit_note_date + 'T00:00:00');
      return date.getFullYear() === selectedYear &&
        date.getMonth() + 1 === month;
    });

  const currentTotal =
    currentInvoices.reduce(
      (sum, invoice) => sum + Number(invoice.total_amount || 0), 0
    ) -
    currentCreditNotes.reduce(
      (sum, note) => sum + Number(note.total_amount || 0), 0
    );

  const previousInvoices = invoices
    .filter(invoice => {
      const date = new Date(invoice.invoice_date + 'T00:00:00');
      return date.getFullYear() === selectedYear - 1 &&
        date.getMonth() + 1 === month;
    });

  const previousCreditNotes = creditNotes
    .filter(note => {
      const date = new Date(note.credit_note_date + 'T00:00:00');
      return date.getFullYear() === selectedYear - 1 &&
        date.getMonth() + 1 === month;
    });

  const previousTotal =
    previousInvoices.reduce(
      (sum, invoice) => sum + Number(invoice.total_amount || 0), 0
    ) -
    previousCreditNotes.reduce(
      (sum, note) => sum + Number(note.total_amount || 0), 0
    ) +
    (selectedYear - 1 === 2025
      ? historicalInvoices
          .filter(invoice => {
            const date = new Date(invoice.invoice_date + 'T00:00:00');
            return date.getMonth() + 1 === month;
          })
          .reduce(
            (sum, invoice) => sum + Number(invoice.amount || 0), 0
          )
      : 0);

  return {
    month,
    currentTotal,
    previousTotal,
    difference: currentTotal - previousTotal,
    variation: previousTotal > 0
      ? ((currentTotal - previousTotal) / previousTotal) * 100
      : null
  };
});
const quarterlyComparison = Array.from({ length: 4 }, (_, index) => {
  const quarter = index + 1;
  const months = [quarter * 3 - 2, quarter * 3 - 1, quarter * 3];

  const currentTotal =
    invoices
      .filter(invoice => {
        const date = new Date(`${invoice.invoice_date}T00:00:00`);
        return date.getFullYear() === selectedYear &&
          months.includes(date.getMonth() + 1);
      })
      .reduce((sum, invoice) => sum + Number(invoice.total_amount || 0), 0)
    -
    creditNotes
      .filter(note => {
        const date = new Date(`${note.credit_note_date}T00:00:00`);
        return date.getFullYear() === selectedYear &&
          months.includes(date.getMonth() + 1);
      })
      .reduce((sum, note) => sum + Number(note.total_amount || 0), 0);

  const previousTotal =
    invoices
      .filter(invoice => {
        const date = new Date(`${invoice.invoice_date}T00:00:00`);
        return date.getFullYear() === selectedYear - 1 &&
          months.includes(date.getMonth() + 1);
      })
      .reduce((sum, invoice) => sum + Number(invoice.total_amount || 0), 0)
    -
    creditNotes
      .filter(note => {
        const date = new Date(`${note.credit_note_date}T00:00:00`);
        return date.getFullYear() === selectedYear - 1 &&
          months.includes(date.getMonth() + 1);
      })
      .reduce((sum, note) => sum + Number(note.total_amount || 0), 0)
    +
    (selectedYear - 1 === 2025
      ? historicalInvoices
          .filter(invoice => {
            const date = new Date(`${invoice.invoice_date}T00:00:00`);
            return date.getFullYear() === 2025 &&
              months.includes(date.getMonth() + 1);
          })
          .reduce(
            (sum, invoice) => sum + Number(invoice.amount || 0), 0
          )
      : 0);

  return {
    quarter,
    currentTotal,
    previousTotal,
    difference: currentTotal - previousTotal,
    variation: previousTotal > 0
      ? ((currentTotal - previousTotal) / previousTotal) * 100
      : null
  };
});
const today = new Date();
const cutoffMonth = today.getMonth();
const cutoffDay = today.getDate();

const progressiveComparison = [selectedYear, selectedYear - 1].map(year => {
  const startDate = `${year}-01-01`;
  const endDate = `${year}-${String(cutoffMonth + 1).padStart(2, '0')}-${String(cutoffDay).padStart(2, '0')}`;

  const invoiceTotal = invoices
    .filter(invoice => {
      return invoice.invoice_date >= startDate &&
        invoice.invoice_date <= endDate;
    })
    .reduce((sum, invoice) => sum + Number(invoice.total_amount || 0), 0);

  const creditNoteTotal = creditNotes
    .filter(note => {
      return note.credit_note_date >= startDate &&
        note.credit_note_date <= endDate;
    })
    .reduce((sum, note) => sum + Number(note.total_amount || 0), 0);

  const historicalTotal = year === 2025
    ? historicalInvoices
        .filter(invoice =>
          invoice.invoice_date &&
          invoice.invoice_date >= startDate &&
          invoice.invoice_date <= endDate
        )
        .reduce((sum, invoice) => sum + Number(invoice.amount || 0), 0)
    : 0;

  const total = invoiceTotal - creditNoteTotal + historicalTotal;

  return { year, total };
});
const progressiveDifference =
  progressiveComparison[0].total - progressiveComparison[1].total;

const progressiveVariation =
  progressiveComparison[1].total > 0
    ? (progressiveDifference / progressiveComparison[1].total) * 100
    : null;
const money = value =>
    new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR'
    }).format(value);

  if (loading) {
    return <section className="card">Caricamento fatturazione...</section>;
  }

const normalizeCustomerName = name =>
  (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const customerMap = new Map();

customers.forEach(customer => {
  const key = normalizeCustomerName(customer.company_name);

  if (key) {
    customerMap.set(key, customer);
  }
});

const historicalAliasesByCustomer = {
  busmobilitasrl: ['BUS MOBILITA'],
  dalfonsoautotrasportisrl: ["D'ALFONSO"],
  rvisasdigattoclaudioc: ['RVI'],
  grazianocostruzionisrl: ['GRAZIANO'],
  empresasrl: ['IMPRESA'],
  mediterraneabetonsrl: ['MEDITERRANEA']
};

const historicalAliasToCustomerKey = {};

Object.entries(historicalAliasesByCustomer).forEach(
  ([customerKey, aliases]) => {
    aliases.forEach(alias => {
      historicalAliasToCustomerKey[
        normalizeCustomerName(alias)
      ] = customerKey;
    });
  }
);

// Collega i codici cliente alle ragioni sociali
const customerKeyByCode = {};

customers.forEach(customer => {
  const companyKey = normalizeCustomerName(customer.company_name);
  const codeKey = normalizeCustomerName(customer.customer_code);

  if (codeKey && companyKey) {
    customerKeyByCode[codeKey] = companyKey;
  }
});

// Determina a quale cliente appartiene ogni nominativo storico
const historicalCustomerKeyByName = {};

historicalInvoices.forEach(invoice => {
  const historicalKey = normalizeCustomerName(invoice.customer_name);

  if (!historicalKey) return;

  const mappedAlias =
    historicalAliasToCustomerKey[historicalKey];

  const mappedCode =
    customerKeyByCode[historicalKey];

  const customerKey =
    mappedAlias ||
    mappedCode ||
    historicalKey;

  historicalCustomerKeyByName[historicalKey] = customerKey;

  // Crea una scheda storica soltanto se non esiste già
  // una scheda cliente corrispondente
  if (!customerMap.has(customerKey)) {
    customerMap.set(customerKey, {
      id: `historical-${historicalKey}`,
      company_name: invoice.customer_name,
      customer_code: ''
    });
  }
});

// Calcolo fatturato per cliente
const customerComparisonYears = [
  ...new Set([
    ...historicalInvoices.map(invoice =>
      Number(String(invoice.invoice_date || invoice.year || '').slice(0, 4))
    ),
    ...invoices.map(invoice =>
      Number(String(invoice.invoice_date || '').slice(0, 4))
    ),
    ...creditNotes.map(note =>
      Number(String(note.credit_note_date || '').slice(0, 4))
    ),
    Number(selectedYear)
  ])
].filter(year => year > 0).sort((a, b) => a - b);

const customerAnnualTotals = Array.from(customerMap.entries()).map(
  ([customerKey, customer]) => {

    const annualRevenues = {};

    const annualInvoiceCounts = {};

    customerComparisonYears.forEach(year => {

      const historicalTotal = historicalInvoices
        .filter(invoice => {
          const historicalKey = normalizeCustomerName(invoice.customer_name);

          const invoiceYear = Number(
            String(invoice.invoice_date || invoice.year || '').slice(0, 4)
          );

          return historicalCustomerKeyByName[historicalKey] === customerKey &&
            invoiceYear === year;
        })
        .reduce(
          (sum, invoice) => sum + Number(invoice.amount || 0),
          0
        );

      const operationalInvoices = invoices.filter(invoice =>
        invoice.customer_id === customer.id &&
        Number(String(invoice.invoice_date || '').slice(0, 4)) === year
      );

      const operationalCredits = creditNotes.filter(note =>
        note.customer_id === customer.id &&
        Number(String(note.credit_note_date || '').slice(0, 4)) === year
      );

      const operationalTotal = operationalInvoices.reduce(
        (sum, invoice) => sum + Number(invoice.total_amount || 0),
        0
      ) - operationalCredits.reduce(
        (sum, note) => sum + Number(note.total_amount || 0),
        0
      );

      annualRevenues[year] = historicalTotal + operationalTotal;

      annualInvoiceCounts[year] =
        (year === 2025 ? historicalInvoices.filter(invoice => {
          const historicalKey = normalizeCustomerName(invoice.customer_name);

          return historicalCustomerKeyByName[historicalKey] === customerKey &&
            Number(String(invoice.invoice_date || invoice.year || '').slice(0, 4)) === year;
        }).length : 0) +
        operationalInvoices.length;
    });

    const currentYear = Number(selectedYear);
    const previousYear = currentYear - 1;

    const revenueCurrent = annualRevenues[currentYear] || 0;
    const revenuePrevious = annualRevenues[previousYear] || 0;

    const difference = revenueCurrent - revenuePrevious;

    const variation = revenuePrevious > 0
      ? (difference / revenuePrevious) * 100
      : null;

    return {
      ...customer,
      annualRevenue: revenueCurrent,
      invoiceCount: annualInvoiceCounts[currentYear] || 0,
      annualRevenues,
      annualInvoiceCounts,
      revenue2025: annualRevenues[2025] || 0,
      revenue2026: annualRevenues[2026] || 0,
      difference,
      variation,
      revenueCurrent,
      revenuePrevious,
      currentYear,
      previousYear
    };
  }
).sort((a, b) => b.revenueCurrent - a.revenueCurrent);

const annualActiveCustomerCount = customerAnnualTotals.filter(
  customer => customer.invoiceCount > 0
).length;
  return (
    <section
  className="card"
  style={{
    fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif",
    color: '#1e293b',
    lineHeight: 1.6
  }}
>
      <h1>FATTURAZIONE CLIENTI</h1>
      <p>Gestione dello storico e delle nuove fatture.</p>

      {error && <p className="error">{error}</p>}

      <div style={{
        display: 'flex',
        gap: '10px',
        flexWrap: 'wrap',
        margin: '20px 0'
      }}>
        <button onClick={() => setSection('dashboard')}>
          Dashboard
        </button>

        <button onClick={() => setSection('invoices')}>
          Elenco fatture
        </button>

        <button onClick={() => setSection('customers')}>
  Clienti
</button>
<button onClick={() => setSection('report')}>
  Report
</button>

<button onClick={() => setSection('credit-notes')}>
  Note di credito
</button>
      </div>

     {section === 'dashboard' && ( 
        <div>
          <h2>Riepilogo generale</h2>
<div style={{ margin: '15px 0' }}>
  <label htmlFor="comparison-year">
    <b>Seleziona anno da confrontare: </b>
  </label>

  <select
    id="comparison-year"
    value={selectedYear}
    onChange={e => setSelectedYear(Number(e.target.value))}
  >
    {availableYears.map(year => (
      <option key={year} value={year}>
        {year}
      </option>
    ))}
  </select>

  <p>
    Confronto tra {selectedYear} e {selectedYear - 1}
  </p>
</div>
          <h3>Fatturato complessivo: {money(total)}</h3>
          <h3>Numero fatture: {invoices.length}</h3>
          <h3>Clienti registrati: {customers.length}</h3>
          <h3>Confronto progressivo annuale</h3>

<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '15px',
  margin: '20px 0'
}}>
  <div style={{
    padding: '20px',
    background: '#eff6ff',
    borderRadius: '12px'
  }}>
    <div>Fatturato progressivo {selectedYear}</div>
    <h2>{money(progressiveComparison[0].total)}</h2>
  </div>

  <div style={{
    padding: '20px',
    background: '#f8fafc',
    borderRadius: '12px'
  }}>
    <div>Fatturato stesso periodo {selectedYear - 1}</div>
    <h2>{money(progressiveComparison[1].total)}</h2>
  </div>

  <div style={{
    padding: '20px',
    background: '#f0fdf4',
    borderRadius: '12px'
  }}>
    <div>Differenza</div>
    <h2 style={{
      color: progressiveDifference >= 0 ? '#15803d' : '#dc2626'
    }}>
      {money(progressiveDifference)}
    </h2>
    <b>
      {progressiveVariation === null
        ? 'Confronto non disponibile'
        : `${progressiveVariation >= 0 ? '▲' : '▼'} ${Math.abs(progressiveVariation).toFixed(1)}%`}
    </b>
  </div>
</div>
          <h3>Confronto fatturato {selectedYear} / {selectedYear - 1}</h3>

<div style={{ overflowX: 'auto', margin: '20px 0' }}>
  <table
  style={{
    width: '100%',
    borderCollapse: 'separate',
    borderSpacing: 0,
    fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif",
    fontSize: '14px'
  }}
>
    <thead>
      <tr>
        <th>Mese</th>
        <th>Fatturato {selectedYear}</th>
        <th>Fatturato {selectedYear - 1}</th>
        <th>Differenza</th>
        <th>Variazione %</th>
      </tr>
    </thead>

    <tbody>
      {yearlyComparison.map(item => (
        <tr key={item.month}>
          <td>
            {new Intl.DateTimeFormat('it-IT', {
              month: 'long'
            }).format(new Date(2026, item.month - 1, 1))}
          </td>

          <td>{money(item.currentTotal)}</td>
          <td>{money(item.previousTotal)}</td>

          <td style={{
            color: item.difference >= 0 ? '#15803d' : '#dc2626',
            fontWeight: 'bold'
          }}>
            {money(item.difference)}
          </td>

          <td style={{
            color: item.variation === null
              ? '#64748b'
              : item.variation >= 0
                ? '#15803d'
                : '#dc2626',
            fontWeight: 'bold'
          }}>
            {item.variation === null
              ? 'N/D'
              : `${item.variation >= 0 ? '▲' : '▼'} ${Math.abs(item.variation).toFixed(1)}%`}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
</div>
          <h3>Confronto trimestrale {selectedYear} / {selectedYear - 1}</h3>

<div style={{ overflowX: 'auto', margin: '20px 0' }}>
  <table>
    <thead>
      <tr>
        <th>Trimestre</th>
        <th>Fatturato {selectedYear}</th>
        <th>Fatturato {selectedYear - 1}</th>
        <th>Differenza</th>
        <th>Variazione %</th>
      </tr>
    </thead>

    <tbody>
      {quarterlyComparison.map(item => (
        <tr key={item.quarter}>
          <td>{item.quarter}° trimestre</td>
          <td>{money(item.currentTotal)}</td>
          <td>{money(item.previousTotal)}</td>

          <td style={{
            color: item.difference >= 0 ? '#15803d' : '#dc2626',
            fontWeight: 'bold'
          }}>
            {money(item.difference)}
          </td>

          <td style={{
            color: item.variation === null
              ? '#64748b'
              : item.variation >= 0
                ? '#15803d'
                : '#dc2626',
            fontWeight: 'bold'
          }}>
            {item.variation === null
              ? 'N/D'
              : `${item.variation >= 0 ? '▲' : '▼'} ${Math.abs(item.variation).toFixed(1)}%`}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
</div>
<h3>Andamento mensile</h3>

<div style={{ display: 'grid', gap: '12px', marginTop: '16px' }}>
  {monthlyComparisons.map(item => (
    <div key={item.month}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap'
      }}>
        <b>
          {new Intl.DateTimeFormat('it-IT', {
            month: 'long',
            year: 'numeric'
          }).format(new Date(`${item.month}-01T00:00:00`))}
        </b>

        <span>
          {money(item.total)} · {item.count} fatture

          {item.variation !== null && (
            <span style={{
              marginLeft: '10px',
              fontWeight: 'bold',
              color: item.variation >= 0 ? '#15803d' : '#dc2626'
            }}>
              {item.variation >= 0 ? '▲' : '▼'}
              {' '}
              {Math.abs(item.variation).toFixed(1)}%
              {' '}rispetto al mese precedente
            </span>
          )}
        </span>
      </div>

      <div style={{
        height: '12px',
        background: '#e5e7eb',
        borderRadius: '8px',
        overflow: 'hidden',
        marginTop: '5px'
      }}>
        <div style={{
          width: `${(item.total / maxMonthlyTotal) * 100}%`,
          height: '100%',
          background: '#2563eb',
          borderRadius: '8px'
        }} />
      </div>
        </div>
  ))}
</div>
<div style={{
  marginTop: 25,
  padding: 20,
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 12
}}>
  <h3>FATTURATO NETTO PER CATEGORIA</h3>

  <p style={{ color: '#64748b', fontSize: 13 }}>
    Anno selezionato: {selectedYear}
  </p>

  <table style={{
    width: '100%',
    borderCollapse: 'collapse',
    marginTop: 15
  }}>
    <thead>
      <tr style={{ background: '#0f172a', color: '#ffffff' }}>
        <th style={{ padding: 12, textAlign: 'left' }}>Categoria</th>
        <th style={{ padding: 12, textAlign: 'right' }}>Totale netto</th>
      </tr>
    </thead>

    <tbody>
      {[
        ['MAN', 'man'],
        ['ALTRO', 'other'],
        ['OLIO', 'oil'],
        ['LITRI OLIO', 'liters'],
        ['FATTURATO COMPLESSIVO', 'total']
      ].map(([label, field]) => {
        const value = monthlyDetailedTotals
          .filter(item => item.month.startsWith(String(selectedYear)))
          .reduce((sum, item) => sum + Number(item[field] || 0), 0);

        return (
          <tr key={field}>
            <td style={{ padding: 12, fontWeight: 600 }}>
              {label}
            </td>
            <td style={{ padding: 12, textAlign: 'right' }}>
              {field === 'liters'
                ? value.toLocaleString('it-IT')
                : money(value)}
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
</div>
</div>
)}
{selectedCreditNote && (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.55)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    padding: 20
  }}>
    <div style={{
      background: '#ffffff',
      padding: 25,
      borderRadius: 12,
      width: '100%',
      maxWidth: 650,
      maxHeight: '90vh',
      overflowY: 'auto'
    }}>
      <h2>DETTAGLIO NOTA DI CREDITO</h2>

      <p><strong>Numero:</strong> {selectedCreditNote.credit_note_number}</p>

      <p>
        <strong>Data:</strong>{' '}
        {new Date(`${selectedCreditNote.credit_note_date}T00:00:00`).toLocaleDateString('it-IT')}
      </p>

      <p>
        <strong>Cliente:</strong>{' '}
        {customers.find(c => c.id === selectedCreditNote.customer_id)?.company_name || 'Cliente non trovato'}
      </p>

      <p>
        <strong>Fattura collegata:</strong>{' '}
        {(() => {
          const invoice = invoices.find(inv => inv.id === selectedCreditNote.invoice_id);
          return invoice
            ? `${invoice.invoice_number} - ${new Date(`${invoice.invoice_date}T00:00:00`).toLocaleDateString('it-IT')}`
            : 'Nessuna fattura collegata';
        })()}
      </p>

      <hr />

      <p><strong>MAN:</strong> {money(selectedCreditNote.man_amount)}</p>
      <p><strong>ALTRO:</strong> {money(selectedCreditNote.other_amount)}</p>
      <p><strong>OLIO:</strong> {money(selectedCreditNote.oil_amount)}</p>
      <p><strong>LITRI OLIO:</strong> {Number(selectedCreditNote.oil_liters || 0).toLocaleString('it-IT')}</p>
      <p><strong>TOTALE:</strong> {money(selectedCreditNote.total_amount)}</p>

      <p><strong>Note:</strong> {selectedCreditNote.notes || '-'}</p>

      <div style={{ display: 'flex', gap: 10, marginTop: 25 }}>
        <button
          type="button"
          onClick={() => {
            setEditingCreditNoteId(selectedCreditNote.id);
            setCreditNoteForm({
              customer_id: selectedCreditNote.customer_id || '',
              invoice_id: selectedCreditNote.invoice_id || '',
              credit_note_number: selectedCreditNote.credit_note_number || '',
              credit_note_date: selectedCreditNote.credit_note_date || '',
              man_amount: selectedCreditNote.man_amount ?? '',
              other_amount: selectedCreditNote.other_amount ?? '',
              oil_amount: selectedCreditNote.oil_amount ?? '',
              oil_liters: selectedCreditNote.oil_liters ?? '',
              total_amount: selectedCreditNote.total_amount ?? '',
              notes: selectedCreditNote.notes || ''
            });
            setShowCreditNoteForm(true);
            setSelectedCreditNote(null);
          }}
        >
          MODIFICA
        </button>
<button
  type="button"
  onClick={() => deleteCreditNote(selectedCreditNote.id)}
  style={{
    background: '#dc2626',
    color: '#ffffff',
    padding: '9px 16px',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer'
  }}
>
  ELIMINA
</button>
        <button
          type="button"
          onClick={() => setSelectedCreditNote(null)}
        >
          CHIUDI
        </button>
      </div>
    </div>
  </div>
)}
{section === 'credit-notes' && (
  <div>
    <h2>NOTE DI CREDITO</h2>

    <button
      onClick={() => {
        setEditingCreditNoteId(null);
        setCreditNoteForm({
          customer_id: '',
          invoice_id: '',
          credit_note_number: '',
          credit_note_date: '',
          man_amount: '',
          other_amount: '',
          oil_amount: '',
          oil_liters: '',
          total_amount: '',
          notes: ''
        });
        setShowCreditNoteForm(true);
      }}
      style={{
        padding: '10px 18px',
        background: '#2563eb',
        color: '#ffffff',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer',
        marginBottom: 20
      }}
    >
      + NUOVA NOTA DI CREDITO
    </button>

    {showCreditNoteForm && (
  <form
    onSubmit={saveCreditNote}
    style={{
      padding: 20,
      marginBottom: 25,
      background: '#f8fafc',
      border: '1px solid #cbd5e1',
      borderRadius: 10
    }}
  >
    <h3>Nuova nota di credito</h3>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 15 }}>

      <label>
        Numero nota di credito *
        <input
          required
          value={creditNoteForm.credit_note_number}
          onChange={e => setCreditNoteForm({ ...creditNoteForm, credit_note_number: e.target.value })}
        />
      </label>

      <label>
        Data *
        <input
          type="date"
          required
          value={creditNoteForm.credit_note_date}
          onChange={e => setCreditNoteForm({ ...creditNoteForm, credit_note_date: e.target.value })}
        />
      </label>

      <label>
        Fattura collegata (facoltativa)
        <select
          value={creditNoteForm.invoice_id}
          onChange={e => {
            const invoiceId = e.target.value;
            const invoice = invoices.find(inv => inv.id === invoiceId);

            setCreditNoteForm({
              ...creditNoteForm,
              invoice_id: invoiceId,
              customer_id: invoice ? invoice.customer_id : creditNoteForm.customer_id
            });
          }}
        >
          <option value="">Nessuna fattura collegata</option>
          {invoices.map(inv => (
            <option key={inv.id} value={inv.id}>
              {inv.invoice_number} - {inv.invoice_date}
            </option>
          ))}
        </select>
      </label>

      <label>
        Cliente *
        <select
          required
          value={creditNoteForm.customer_id}
          onChange={e => setCreditNoteForm({ ...creditNoteForm, customer_id: e.target.value })}
        >
          <option value="">Seleziona cliente</option>
          {customers.map(customer => (
            <option key={customer.id} value={customer.id}>
              {customer.company_name}
            </option>
          ))}
        </select>
      </label>

      {[
        ['MAN', 'man_amount'],
        ['ALTRO', 'other_amount'],
        ['OLIO', 'oil_amount'],
        ['LITRI OLIO', 'oil_liters'],
        ['IMPORTO TOTALE', 'total_amount']
      ].map(([label, field]) => (
        <label key={field}>
          {label} *
          <input
            type="number"
            step="0.01"
            min="0"
            required={field === 'total_amount'}
            value={creditNoteForm[field]}
            onChange={e => setCreditNoteForm({ ...creditNoteForm, [field]: e.target.value })}
          />
        </label>
      ))}

      <label style={{ gridColumn: '1 / -1' }}>
        Note
        <textarea
          value={creditNoteForm.notes}
          onChange={e => setCreditNoteForm({ ...creditNoteForm, notes: e.target.value })}
        />
      </label>
    </div>

    <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
      <button type="submit" disabled={savingCreditNote}>
        {savingCreditNote ? 'SALVATAGGIO...' : 'SALVA NOTA DI CREDITO'}
      </button>

      <button
        type="button"
        onClick={() => setShowCreditNoteForm(false)}
      >
        ANNULLA
      </button>
    </div>
  </form>
)}

<h3>ELENCO NOTE DI CREDITO</h3>
<div style={{ overflowX: 'auto', marginTop: 15 }}>
  <table style={{
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: 13
  }}>
    <thead style={{ background: '#0f172a', color: '#ffffff' }}>
      <tr>
        {['Numero', 'Data', 'Cliente', 'Fattura collegata', 'MAN', 'ALTRO', 'OLIO', 'Litri', 'Totale', 'Dettagli'].map(label => (
          <th key={label} style={{ padding: 12, textAlign: 'left' }}>
            {label}
          </th>
        ))}
      </tr>
    </thead>

    <tbody>
      {creditNotes.map(note => {
        const customer = customers.find(c => c.id === note.customer_id);
        const linkedInvoice = invoices.find(inv => inv.id === note.invoice_id);

        return (
          <tr key={note.id}>
            <td style={{ padding: 12 }}>{note.credit_note_number}</td>

            <td style={{ padding: 12 }}>
              {new Date(`${note.credit_note_date}T00:00:00`).toLocaleDateString('it-IT')}
            </td>

            <td style={{ padding: 12 }}>
              {customer?.company_name || 'Cliente non trovato'}
            </td>

            <td style={{ padding: 12 }}>
              {linkedInvoice
                ? `${linkedInvoice.invoice_number} - ${new Date(`${linkedInvoice.invoice_date}T00:00:00`).toLocaleDateString('it-IT')}`
                : 'Non collegata'}
            </td>

            <td style={{ padding: 12, textAlign: 'right' }}>{money(note.man_amount)}</td>
            <td style={{ padding: 12, textAlign: 'right' }}>{money(note.other_amount)}</td>
            <td style={{ padding: 12, textAlign: 'right' }}>{money(note.oil_amount)}</td>

            <td style={{ padding: 12, textAlign: 'right' }}>
              {Number(note.oil_liters || 0).toLocaleString('it-IT')}
            </td>

            <td style={{ padding: 12, textAlign: 'right', fontWeight: 700 }}>
              {money(note.total_amount)}
            </td>

            <td style={{ padding: 12 }}>
              <button
                type="button"
                onClick={() => setSelectedCreditNote(note)}
              >
                APRI
              </button>
            </td>
          </tr>
        );
      })}

      {creditNotes.length === 0 && (
        <tr>
          <td colSpan="10" style={{ padding: 20, textAlign: 'center' }}>
            Nessuna nota di credito registrata.
          </td>
        </tr>
      )}
    </tbody>
  </table>
</div>

<p>Totale note di credito registrate: {creditNotes.length}</p>
  </div>
)}
{section === 'report' && (
  <div className="report-print-area">
    <style>{`
  .report-print-header {
    display: none;
  }

  @media print {
    .report-print-header {
      display: block !important;
    }

    .report-print-area > h2 {
      display: none !important;
    }

    @page {
      size: A4 portrait;
      margin: 12mm;
    }

    body * {
      visibility: hidden !important;
    }

    .report-print-area,
    .report-print-area * {
      visibility: visible !important;
    }

    .report-print-area {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      padding: 15px !important;
      background: white !important;
      box-sizing: border-box !important;
    }

    .report-no-print {
      display: none !important;
    }

    .report-print-area table {
      width: 100% !important;
      border-collapse: collapse !important;
    }

    .report-print-area tr {
      break-inside: avoid;
    }
  }
`}</style>
    <h2>REPORT FATTURAZIONE CLIENTI</h2>
    <div className="report-print-header">
  <div style={{
    borderBottom: '2px solid #1e293b',
    paddingBottom: 12,
    marginBottom: 22
  }}>
    <div style={{
      fontSize: 12,
      fontWeight: 700,
      color: '#64748b',
      letterSpacing: 2
    }}>
      REPORT AZIENDALE
    </div>

    <h1 style={{
      fontSize: 24,
      color: '#1e293b',
      margin: '8px 0'
    }}>
      FATTURAZIONE CLIENTI
    </h1>

    <div style={{ fontSize: 14, color: '#475569' }}>
      Anno di riferimento: <strong>{selectedYear}</strong>
    </div>

    <div style={{ fontSize: 11, color: '#64748b', marginTop: 5 }}>
      Documento generato il {new Date().toLocaleDateString('it-IT')}
    </div>
  </div>
</div>

<div className="report-no-print" style={{
   display: 'flex',
  justifyContent: 'flex-end',
  gap: 12,
  marginBottom: 20,
  flexWrap: 'wrap'
}}>
  <button
    type="button"
    onClick={exportReportExcel}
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
    ↓ ESPORTA EXCEL
  </button>

  <button
    type="button"
    onClick={() => window.print()}
    style={{
      padding: '12px 20px',
      background: '#b91c1c',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      fontWeight: 700,
      cursor: 'pointer'
    }}
  >
    ↓ ESPORTA PDF
  </button>
</div>
    <div className="report-no-print" style={{
      margin: '15px 0 25px',
      padding: 15,
      background: '#f8fafc',
      border: '1px solid #cbd5e1',
      borderRadius: 10
    }}>
      <label style={{ fontWeight: 700 }}>
        ANNO DI RIFERIMENTO
      </label>

      <select
        value={selectedYear}
        onChange={e => setSelectedYear(Number(e.target.value))}
        style={{
          display: 'block',
          marginTop: 8,
          padding: 10,
          borderRadius: 6,
          border: '1px solid #cbd5e1'
        }}
      >
        {availableYears.map(year => (
          <option key={year} value={year}>{year}</option>
        ))}
      </select>
    </div>

    {(() => {
      const yearPrefix = String(selectedYear);

      const yearMonths = monthlyDetailedTotals.filter(item =>
        item.month.startsWith(yearPrefix)
      );

      const categoryTotals = yearMonths.reduce((totals, item) => ({
        man: totals.man + Number(item.man || 0),
        other: totals.other + Number(item.other || 0),
        oil: totals.oil + Number(item.oil || 0),
        liters: totals.liters + Number(item.liters || 0),
        total: totals.total + Number(item.total || 0)
      }), {
        man: 0,
        other: 0,
        oil: 0,
        liters: 0,
        total: 0
      });

      const historicalTotal = selectedYear === 2025
        ? historicalInvoices.reduce(
            (sum, invoice) => sum + Number(invoice.amount || 0), 0
          )
        : 0;

      return (
        <>
          <h3>RIEPILOGO ANNUALE NETTO</h3>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            marginBottom: 25
          }}>
            {[
              ['MAN', categoryTotals.man],
              ['ALTRO', categoryTotals.other],
              ['OLIO', categoryTotals.oil],
              ['LITRI OLIO', categoryTotals.liters],
              ['FATTURATO NETTO', categoryTotals.total + historicalTotal]
            ].map(([label, value]) => (
              <div key={label} style={{
                padding: 16,
                background: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: 9
              }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>
                  {label}
                </div>
                <div style={{
                  fontSize: 20,
                  fontWeight: 700,
                  marginTop: 8
                }}>
                  {label === 'LITRI OLIO'
                    ? Number(value).toLocaleString('it-IT')
                    : money(value)}
                </div>
              </div>
            ))}
          </div>

          <h3>DETTAGLIO MENSILE NETTO</h3>

          <div style={{ overflowX: 'auto', marginBottom: 30 }}>
            <table>
              <thead>
                <tr>
                  <th>Mese</th>
                  <th>Fatture</th>
                  <th>Note credito</th>
                  <th>MAN</th>
                  <th>ALTRO</th>
                  <th>OLIO</th>
                  <th>Litri</th>
                  <th>Totale netto</th>
                </tr>
              </thead>
              <tbody>
                {yearMonths.map(item => (
                  <tr key={item.month}>
                    <td>
                      {new Date(`${item.month}-01T00:00:00`)
                        .toLocaleDateString('it-IT', { month: 'long' })}
                    </td>
                    <td>{item.count}</td>
                    <td>{item.creditNoteCount}</td>
                    <td>{money(item.man)}</td>
                    <td>{money(item.other)}</td>
                    <td>{money(item.oil)}</td>
                    <td>{Number(item.liters || 0).toLocaleString('it-IT')}</td>
                    <td><b>{money(item.total)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

         <div style={{
  marginTop: 30,
  padding: 20,
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: 12,
  boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
}}>
  <h3 style={{
    marginTop: 0,
    marginBottom: 8,
    color: '#1e293b',
    fontSize: 19
  }}>
    CONFRONTO MENSILE {selectedYear} / {selectedYear - 1}
  </h3>

  <p style={{
    marginTop: 0,
    marginBottom: 20,
    color: '#64748b',
    fontSize: 13
  }}>
    Confronto del fatturato netto mensile e variazione rispetto all'anno precedente.
  </p>

  {(() => {
    const currentAnnual = yearlyComparison.reduce(
      (sum, item) => sum + item.currentTotal, 0
    );

    const previousAnnual = yearlyComparison.reduce(
      (sum, item) => sum + item.previousTotal, 0
    );

    const annualDifference = currentAnnual - previousAnnual;

    const annualVariation = previousAnnual > 0
      ? (annualDifference / previousAnnual) * 100
      : null;

    return (
      <div style={{ overflowX: 'auto' }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: 13,
          minWidth: 700
        }}>
          <thead>
            <tr style={{
              background: '#1e293b',
              color: '#ffffff'
            }}>
              {[
                'MESE',
                String(selectedYear),
                String(selectedYear - 1),
                'DIFFERENZA',
                'VARIAZIONE'
              ].map(title => (
                <th key={title} style={{
                  padding: '14px 12px',
                  textAlign: title === 'MESE' ? 'left' : 'right',
                  whiteSpace: 'nowrap'
                }}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {yearlyComparison.map((item, index) => {
              const positive = item.difference >= 0;

              return (
                <tr key={item.month} style={{
                  background: index % 2 === 0 ? '#f8fafc' : '#ffffff',
                  borderBottom: '1px solid #e2e8f0'
                }}>
                  <td style={{
                    padding: '12px',
                    fontWeight: 600,
                    textTransform: 'capitalize',
                    color: '#334155'
                  }}>
                    {new Date(2000, item.month - 1, 1)
                      .toLocaleDateString('it-IT', { month: 'long' })}
                  </td>

                  <td style={{
                    padding: '12px',
                    textAlign: 'right',
                    whiteSpace: 'nowrap'
                  }}>
                    {money(item.currentTotal)}
                  </td>

                  <td style={{
                    padding: '12px',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    color: '#64748b'
                  }}>
                    {money(item.previousTotal)}
                  </td>

                  <td style={{
                    padding: '12px',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    fontWeight: 700,
                    color: positive ? '#15803d' : '#dc2626'
                  }}>
                    {positive ? '+' : ''}{money(item.difference)}
                  </td>

                  <td style={{
                    padding: '12px',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    fontWeight: 700,
                    color: item.variation === null
                      ? '#64748b'
                      : item.variation >= 0
                        ? '#15803d'
                        : '#dc2626'
                  }}>
                    {item.variation === null
                      ? 'NUOVO FATTURATO'
                      : `${item.variation > 0 ? '+' : ''}${item.variation.toFixed(1)}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr style={{
              background: '#e2e8f0',
              fontWeight: 800,
              borderTop: '2px solid #94a3b8'
            }}>
              <td style={{ padding: 14 }}>TOTALE ANNUALE</td>
              <td style={{
                padding: 14,
                textAlign: 'right',
                whiteSpace: 'nowrap'
              }}>
                {money(currentAnnual)}
              </td>
              <td style={{
                padding: 14,
                textAlign: 'right',
                whiteSpace: 'nowrap'
              }}>
                {money(previousAnnual)}
              </td>
              <td style={{
                padding: 14,
                textAlign: 'right',
                whiteSpace: 'nowrap',
                color: annualDifference >= 0 ? '#15803d' : '#dc2626'
              }}>
                {annualDifference > 0 ? '+' : ''}{money(annualDifference)}
              </td>
              <td style={{
                padding: 14,
                textAlign: 'right',
                whiteSpace: 'nowrap',
                color: annualVariation === null
                  ? '#64748b'
                  : annualVariation >= 0
                    ? '#15803d'
                    : '#dc2626'
              }}>
                {annualVariation === null
                  ? 'NUOVO FATTURATO'
                  : `${annualVariation > 0 ? '+' : ''}${annualVariation.toFixed(1)}%`}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  })()}
</div>
        </>
      );
    })()}
  </div>
)}
      {section === 'invoices' && (
        <div>
          
          <h2>Elenco fatture</h2>
          <div style={{
  marginBottom: '16px',
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  flexWrap: 'wrap'
}}>
  <label
    htmlFor="invoice-month-filter"
    style={{ fontWeight: 600, color: '#334155' }}
  >
    Visualizza mese:
  </label>

  <select
    id="invoice-month-filter"
    value={selectedInvoiceMonth}
    onChange={event => setSelectedInvoiceMonth(event.target.value)}
    style={{
      padding: '9px 12px',
      border: '1px solid #cbd5e1',
      borderRadius: '8px',
      background: '#ffffff',
      fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif"
    }}
  >
    <option value="all">Tutti i mesi</option>

    {availableInvoiceMonths.map(month => {
      const [year, monthNumber] = month.split('-');

      const monthName = new Date(
        Number(year),
        Number(monthNumber) - 1,
        1
      ).toLocaleDateString('it-IT', {
        month: 'long',
        year: 'numeric'
      });

      return (
        <option key={month} value={month}>
          {monthName}
        </option>
      );
    })}
  </select>
</div>
          {permission !== 'view' && permission !== 'none' && (
  <div style={{ margin: '20px 0' }}>
    <button
      type="button"
      onClick={() => setShowInvoiceForm(!showInvoiceForm)}
    >
      {showInvoiceForm ? 'CHIUDI' : '+ NUOVA FATTURA'}
    </button>

    {showInvoiceForm && (
      <form
        onSubmit={saveInvoice}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '15px',
          padding: '20px',
          marginTop: '15px',
          background: '#f8fafc',
          borderRadius: '12px'
        }}
      >
        <label>
          Cliente *
          <select
            name="customer_id"
            value={invoiceForm.customer_id}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              customer_id: e.target.value
            })}
            required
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
          Numero fattura *
          <input
            name="invoice_number"
            value={invoiceForm.invoice_number}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              invoice_number: e.target.value
            })}
            required
          />
        </label>

        <label>
          Data fattura *
          <input
            type="date"
            name="invoice_date"
            value={invoiceForm.invoice_date}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              invoice_date: e.target.value
            })}
            required
          />
        </label>

        <label>
          Numero dossier
          <input
            name="dossier_number"
            value={invoiceForm.dossier_number}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              dossier_number: e.target.value
            })}
          />
        </label>

        <label>
          Importo totale (€) *
          <input
            type="number"
            name="total_amount"
            min="0"
            step="0.01"
            value={invoiceForm.total_amount}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              total_amount: e.target.value
            })}
            required
          />
        </label>

        <label>
          Importo MAN (€)
          <input
            type="number"
            name="man_amount"
            min="0"
            step="0.01"
            value={invoiceForm.man_amount}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              man_amount: e.target.value
            })}
          />
        </label>

        <label>
          Importo altri prodotti (€)
          <input
            type="number"
            name="other_amount"
            min="0"
            step="0.01"
            value={invoiceForm.other_amount}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              other_amount: e.target.value
            })}
          />
        </label>

        <label>
          Importo olio (€)
          <input
            type="number"
            name="oil_amount"
            min="0"
            step="0.01"
            value={invoiceForm.oil_amount}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              oil_amount: e.target.value
            })}
          />
        </label>

        <label>
          Litri olio
          <input
            type="number"
            name="oil_liters"
            min="0"
            step="0.01"
            value={invoiceForm.oil_liters}
            onChange={e => setInvoiceForm({
              ...invoiceForm,
              oil_liters: e.target.value
            })}
          />
        </label>

        <div style={{ gridColumn: '1 / -1' }}>
          <button type="submit" disabled={savingInvoice}>
            {savingInvoice ? 'SALVATAGGIO...' : 'SALVA FATTURA'}
          </button>
        </div>
      </form>
    )}
  </div>
)}

          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead style={{ background: '#0f172a', color: '#ffffff' }}>
  <tr>
    <th style={{ padding: '14px', textAlign: 'left' }}>Numero</th>
    <th style={{ padding: '14px', textAlign: 'left' }}>Data</th>
    <th style={{ padding: '14px', textAlign: 'left' }}>Cliente</th>
    <th style={{ padding: '14px', textAlign: 'right' }}>Importo</th>
    <th style={{ padding: '14px', textAlign: 'center' }}>Azioni</th>
  </tr>
</thead>
                
              <tbody>
                {visibleInvoices.map((invoice, index) => {
                  const customer = customers.find(
                    c => c.id === invoice.customer_id
                  );

                  return (
                    <tr
  key={invoice.id}
  style={{
    background: index % 2 === 0 ? '#ffffff' : '#f8fafc'
  }}
>
                     <td style={{ padding: '13px 14px', borderBottom: '1px solid #e2e8f0', fontWeight: 600 }}>
  {invoice.invoice_number}
</td><td style={{ padding: '13px 14px', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>
  {new Date(`${invoice.invoice_date}T00:00:00`).toLocaleDateString('it-IT')}
</td>
                      <td style={{
  padding: '13px 14px',
  borderBottom: '1px solid #e2e8f0',
  color: '#334155',
  fontWeight: 500
}}>
  {customer?.company_name || 'Cliente non trovato'}
</td>
                      
                      <td style={{
  padding: '13px 14px',
  borderBottom: '1px solid #e2e8f0',
  textAlign: 'right',
  fontWeight: 700,
  color: '#0f172a',
  whiteSpace: 'nowrap'
}}>
  {money(Number(invoice.total_amount || 0))}
</td>

       <td style={{
  padding: '10px',
  textAlign: 'center',
  borderBottom: '1px solid #e2e8f0',
  whiteSpace: 'nowrap'
}}>
  {permission !== 'view' && permission !== 'none' && (
    <>
      <button
        type="button"
        onClick={() => editInvoice(invoice)}
        style={{
          padding: '7px 12px',
          background: '#2563eb',
          color: '#ffffff',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          marginRight: '6px'
        }}
      >
        MODIFICA
      </button>

      <button
        type="button"
        onClick={() => deleteInvoice(invoice)}
        style={{
          padding: '7px 12px',
          background: '#dc2626',
          color: '#ffffff',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer'
        }}
      >
        ELIMINA
      </button>
    </>
  )}
</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'customers' && (
        <div>
          <div style={{
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 12,
  marginBottom: 20
}}>
  <h2 style={{ margin: 0 }}>Anagrafica clienti</h2>

  {permission !== 'view' && permission !== 'none' && (
    <button
      type="button"
      onClick={() => {
        setCustomerFormError('');
        setShowCustomerForm(true);
      }}
      style={{
        padding: '11px 18px',
        background: '#15803d',
        color: '#ffffff',
        border: 'none',
        borderRadius: 7,
        fontWeight: 700,
        cursor: 'pointer'
      }}
    >
      + NUOVO CLIENTE
    </button>
  )}
</div>
{showCustomerForm && (
  <form
    onSubmit={saveCustomer}
    style={{
      background: '#f8fafc',
      border: '1px solid #cbd5e1',
      borderRadius: 10,
      padding: 22,
      marginBottom: 25
    }}
  >
    <h3 style={{ marginTop: 0 }}>NUOVO CLIENTE</h3>

    {customerFormError && (
      <div style={{
        color: '#b91c1c',
        background: '#fee2e2',
        padding: 10,
        borderRadius: 6,
        marginBottom: 15
      }}>
        {customerFormError}
      </div>
    )}

    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: 15
    }}>
      {[
        { key: 'company_name', label: 'RAGIONE SOCIALE *' },
        { key: 'customer_code', label: 'CODICE CLIENTE' },
        { key: 'vat_number', label: 'PARTITA IVA' },
        { key: 'tax_code', label: 'CODICE FISCALE' },
        { key: 'main_email', label: 'EMAIL' },
        { key: 'main_phone', label: 'TELEFONO' }
      ].map(field => (
        <label key={field.key} style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          fontWeight: 600,
          fontSize: 13
        }}>
          {field.label}
          <input
            type="text"
            value={customerForm[field.key]}
            onChange={e => setCustomerForm(prev => ({
              ...prev,
              [field.key]: e.target.value
            }))}
            required={field.key === 'company_name'}
            style={{
              padding: 10,
              border: '1px solid #cbd5e1',
              borderRadius: 6
            }}
          />
        </label>
      ))}
    </div>

    <label style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      marginTop: 15,
      fontWeight: 600,
      fontSize: 13
    }}>
      NOTE
      <textarea
        value={customerForm.notes}
        onChange={e => setCustomerForm(prev => ({
          ...prev,
          notes: e.target.value
        }))}
        rows={3}
        style={{
          padding: 10,
          border: '1px solid #cbd5e1',
          borderRadius: 6
        }}
      />
    </label>

    <label style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      marginTop: 15,
      fontWeight: 600,
      fontSize: 13
    }}>
      STATO
      <select
        value={customerForm.status}
        onChange={e => setCustomerForm(prev => ({
          ...prev,
          status: e.target.value
        }))}
        style={{
          padding: 10,
          border: '1px solid #cbd5e1',
          borderRadius: 6
        }}
      >
        <option value="active">ATTIVO</option>
        <option value="inactive">INATTIVO</option>
      </select>
    </label>

    <div style={{
      display: 'flex',
      gap: 10,
      marginTop: 20
    }}>
      <button
        type="submit"
        disabled={savingCustomer}
        style={{
          padding: '11px 20px',
          background: '#15803d',
          color: '#ffffff',
          border: 'none',
          borderRadius: 6,
          fontWeight: 700,
          cursor: 'pointer'
        }}
      >
        {savingCustomer ? 'SALVATAGGIO...' : 'SALVA CLIENTE'}
      </button>

      <button
        type="button"
        onClick={() => {
          setShowCustomerForm(false);
          setCustomerFormError('');
        }}
        style={{
          padding: '11px 20px',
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
          <div style={{
  margin: '18px 0',
  padding: '15px',
  background: '#f8fafc',
  border: '1px solid #cbd5e1',
  borderRadius: '10px'
}}>
  <label style={{
    display: 'block',
    fontWeight: 700,
    marginBottom: 8
  }}>
    CERCA CLIENTE
  </label>

  <input
    type="text"
    value={customerSearch}
    onChange={e => setCustomerSearch(e.target.value)}
    placeholder="Cerca per ragione sociale, codice cliente o partita IVA..."
    style={{
      width: '100%',
      padding: '12px',
      border: '1px solid #cbd5e1',
      borderRadius: '7px',
      boxSizing: 'border-box',
      fontSize: '15px'
    }}
  />
</div>
          <div style={{ margin: '15px 0' }}>
  <label htmlFor="customers-year">
    <b>Seleziona anno: </b>
  </label>

  <select
    id="customers-year"
    value={selectedYear}
    onChange={e => setSelectedYear(Number(e.target.value))}
    style={{
      padding: '8px 12px',
      border: '1px solid #cbd5e1',
      borderRadius: '6px',
      marginLeft: '8px'
    }}
  >
    {availableYears.map(year => (
      <option key={year} value={year}>
        {year}
      </option>
    ))}
  </select>
</div>
<div style={{
  margin: '18px 0',
  padding: '18px',
  background: '#eff6ff',
  borderRadius: '10px',
  border: '1px solid #bfdbfe'
}}>
  <div style={{ fontSize: '13px', color: '#475569' }}>
    CLIENTI CON FATTURATO NEL {selectedYear}
  </div>

  <div style={{
    fontSize: '30px',
    fontWeight: 700,
    color: '#1d4ed8'
  }}>
    {annualActiveCustomerCount}
  </div>

  <div style={{ fontSize: '13px', color: '#64748b' }}>
    Clienti che hanno ricevuto almeno una fattura nell'anno selezionato
  </div>
</div>
         <div style={{ overflowX: 'auto', marginTop: '20px' }}>
  <table style={{
    width: '100%',
    borderCollapse: 'collapse',
    fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif",
    fontSize: '14px'
  }}>
   <thead style={{ background: '#0f172a', color: '#ffffff' }}>
  <tr>
    <th style={{ padding: '13px', textAlign: 'center' }}>Pos.</th>
    <th style={{ padding: '13px', textAlign: 'left' }}>Cliente</th>
    <th style={{ padding: '13px', textAlign: 'center' }}>N. fatture</th>

    {customerComparisonYears.map(year => (
      <th
        key={year}
        style={{ padding: '13px', textAlign: 'right' }}
      >
        Fatturato {year}
      </th>
    ))}

    <th style={{ padding: '13px', textAlign: 'right' }}>
      Differenza {selectedYear}/{Number(selectedYear) - 1}
    </th>

    <th style={{ padding: '13px', textAlign: 'right' }}>
      Variazione %
    </th>
  </tr>
</thead>

    <tbody>
      {customerAnnualTotals
  .filter(customer =>
customer.company_name?.toLowerCase().includes(customerSearch.toLowerCase()) ||
customer.customer_code?.toLowerCase().includes(customerSearch.toLowerCase()) ||
customer.vat_number?.toLowerCase().includes(customerSearch.toLowerCase())
  )
  .map((customer, index) => (
        <tr
          key={customer.id}
          style={{
            background: index % 2 === 0 ? '#ffffff' : '#f8fafc'
          }}
        >
          <td style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e2e8f0' }}>
            {index + 1}
          </td>

          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', fontWeight: 600 }}>
            {customer.company_name}
            {customer.customer_code ? ` — ${customer.customer_code}` : ''}
          </td>

          <td style={{ padding: '12px', textAlign: 'center', borderBottom: '1px solid #e2e8f0' }}>
            {customer.invoiceCount}
          </td>

         {customerComparisonYears.map(year => (
  <td
    key={year}
    style={{
      padding: '12px',
      textAlign: 'right',
      borderBottom: '1px solid #e2e8f0',
      fontWeight: year === Number(selectedYear) ? 700 : 400
    }}
  >
    {money(customer.annualRevenues[year] || 0)}
  </td>
))}

<td style={{
  padding: '12px',
  textAlign: 'right',
  borderBottom: '1px solid #e2e8f0',
  fontWeight: 700,
  color: customer.difference >= 0 ? '#15803d' : '#dc2626'
}}>
  {customer.difference > 0 ? '+' : ''}
  {money(customer.difference)}
</td>

<td style={{
  padding: '12px',
  textAlign: 'right',
  borderBottom: '1px solid #e2e8f0',
  fontWeight: 700,
  color: customer.variation === null
    ? '#64748b'
    : customer.variation >= 0 ? '#15803d' : '#dc2626'
}}>
  {customer.variation === null
    ? customer.revenueCurrent > 0
      ? 'NUOVO FATTURATO'
      : '—'
    : `${customer.variation > 0 ? '+' : ''}${customer.variation.toFixed(1)}%`}
</td>
        </tr>
      ))}
    </tbody>
  </table>
</div>
        </div>
      )}
    </section>
  );
}