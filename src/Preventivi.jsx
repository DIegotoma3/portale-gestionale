

import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';
import * as XLSX from 'xlsx';

export default function Preventivi({ permission }) {
  const [quotes, setQuotes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReport, setSelectedReport] = useState('total');
  const [activeView, setActiveView] = useState('list');
  const [selectedYear, setSelectedYear] = useState('all');
const [selectedMonth, setSelectedMonth] = useState('all');
  const [customers, setCustomers] = useState([]);
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
const [savingCustomer, setSavingCustomer] = useState(false);

const [newCustomer, setNewCustomer] = useState({
  company_name: '',
  customer_code: '',
  vat_number: '',
  tax_code: '',
  main_email: '',
  main_phone: '',
  notes: ''
});
  const [sites, setSites] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [quoteAttachments, setQuoteAttachments] = useState([]);
const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [expiringQuotes, setExpiringQuotes] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(
  () => localStorage.getItem('preventivi_sound_enabled') === 'true'
);
  function playAlertSound() {
  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    const audioContext = new AudioContextClass();

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.frequency.value = 880;
    oscillator.type = 'sine';

    gain.gain.setValueAtTime(0.3, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + 0.8
    );

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.8);

    oscillator.onended = () => audioContext.close();
  } catch (error) {
    console.error('Errore avviso sonoro:', error);
  }
}
useEffect(() => {
  if (!soundEnabled || expiringQuotes.length === 0) {
    return;
  }

  const now = new Date();

  const today =
    now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');

  const lastAlertDate = localStorage.getItem(
    'preventivi_last_sound_date'
  );

  if (lastAlertDate === today) {
    return;
  }

  localStorage.setItem('preventivi_last_sound_date', today);

  playAlertSound();

}, [soundEnabled, expiringQuotes]);

  const [form, setForm] = useState({
    quote_number: '',
    quote_date: new Date().toISOString().slice(0, 10),
    department: '',
    status: 'draft',
    customer_id: '',
    site_id: '',
    contact_id: '',
    description: '',
    commercial_conditions: '',
    total_amount: ''
  });
  const [acceptedAmount, setAcceptedAmount] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError('');

    const [
      quotesResult,
      customersResult,
      sitesResult,
      contactsResult
    ] = await Promise.all([
      supabase.from('quotes').select('*')
  .order('quote_date', { ascending: false }),

      supabase.from('customers')
  .select('id, company_name, customer_code, vat_number, tax_code, main_email, main_phone, notes')
  .order('company_name', { ascending: true }),

      supabase.from('customer_sites').select('*')
        .order('site_name', { ascending: true }),

      supabase.from('customer_contacts').select('*')
        .order('full_name', { ascending: true })
    ]);

    const results = [
      quotesResult,
      customersResult,
      sitesResult,
      contactsResult
    ];

    const failed = results.find(result => result.error);

    if (failed) {
      setError(failed.error.message);
      setLoading(false);
      return;
    }

   const loadedQuotes = quotesResult.data || [];

setQuotes(loadedQuotes);
setCustomers(customersResult.data || []);
setSites(sitesResult.data || []);
setContacts(contactsResult.data || []);

const today = new Date();
today.setHours(0, 0, 0, 0);

const expiring = loadedQuotes.filter(quote => {
  if (quote.status !== 'sent' || !quote.sent_date) {
    return false;
  }

  const quoteDate = new Date(quote.sent_date + 'T00:00:00');
  const daysPassed = Math.floor(
    (today - quoteDate) / (1000 * 60 * 60 * 24)
  );

  return daysPassed >= 45 && daysPassed < 60;
});

setExpiringQuotes(expiring);

    setLoading(false);
  }
async function loadQuoteAttachments(quoteId) {
  const { data, error } = await supabase
    .from('attachments')
    .select('*')
    .eq('app_key', 'preventivi')
    .eq('entity_type', 'quote')
    .eq('entity_id', quoteId)
    .order('uploaded_at', { ascending: false });

  if (error) {
    setError(error.message);
    return;
  }

  setQuoteAttachments(data || []);
}
async function sendQuoteEmail() {
  try {
   setFormError('');
    if (!editingQuote) {
      throw new Error('Salva prima il preventivo.');
    }

    if (quoteAttachments.length === 0) {
      throw new Error('Non ci sono PDF allegati al preventivo.');
    }

    const customer = customers.find(
      c => c.id === form.customer_id
    );

    const contact = contacts.find(
      c => c.id === form.contact_id
    );

    const recipient = contact?.email || customer?.main_email || '';

    if (!recipient) {
      throw new Error('Il cliente e il referente non hanno un indirizzo email.');
    }

    const attachments = [];

    for (const attachment of quoteAttachments) {
      const { data, error } = await supabase.storage
        .from('gestionale-documenti')
        .createSignedUrl(attachment.storage_path, 60);

      if (error) {
        throw new Error(
          `Errore nel recupero del PDF ${attachment.file_name}: ${error.message}`
        );
      }

      attachments.push({
        url: data.signedUrl,
        fileName: attachment.file_name
      });
    }

      const response = await fetch('http://127.0.0.1:4179/send-quote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          to: recipient,
          subject: `Preventivo ${form.quote_number} - ${customer?.company_name || ''}`,
          body:
            `Gentile Cliente,\n\n` +
            `con la presente siamo lieti di trasmetterVi il preventivo ` +
            `${form.quote_number}.\n\n` +
            `Restiamo a disposizione per qualsiasi chiarimento o ulteriore informazione.\n\n` +
            `Cordiali saluti`,
          attachments
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Errore durante l’apertura di Outlook.');
      }

      alert('Email preparata correttamente in Outlook!');

    } catch (error) {
    setFormError(error.message);
  }
  }
  async function openQuoteAttachment(attachment) {
    const { data, error } = await supabase.storage
      .from('gestionale-documenti')
      .createSignedUrl(attachment.storage_path, 60);

    if (error) {
      setError(error.message);
      return;
    }

    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function deleteQuoteAttachment(attachment) {
    const confirmed = window.confirm(
      `Vuoi eliminare il PDF "${attachment.file_name}"?`
    );

    if (!confirmed) return;

    setError('');

    const { error: storageError } = await supabase.storage
      .from('gestionale-documenti')
      .remove([attachment.storage_path]);

    if (storageError) {
      setError(storageError.message);
      return;
    }

    const { error: deleteError } = await supabase
      .from('attachments')
      .delete()
      .eq('id', attachment.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

  await loadQuoteAttachments(attachment.entity_id);

  alert('PDF eliminato correttamente!');
}
async function deleteQuote() {
  if (!editingQuote) return;

  if (permission !== 'full' && permission !== 'edit') {
    alert('Non hai i permessi per eliminare preventivi.');
    return;
  }

  const confirmed = window.confirm(
    `ATTENZIONE!\n\nVuoi eliminare definitivamente il preventivo ${editingQuote.quote_number}?\n\nVerranno eliminati anche tutti i PDF allegati.\n\nL'operazione non può essere annullata.`
  );

  if (!confirmed) return;

  setError('');

  // Recupera tutti gli allegati del preventivo
  const { data: attachments, error: attachmentsError } = await supabase
    .from('attachments')
    .select('id, storage_path')
    .eq('app_key', 'preventivi')
    .eq('entity_type', 'quote')
    .eq('entity_id', editingQuote.id);

  if (attachmentsError) {
    setError(attachmentsError.message);
    return;
  }

  // Elimina i PDF dallo spazio di archiviazione
  if (attachments && attachments.length > 0) {
    const paths = attachments.map(item => item.storage_path);

    const { error: storageError } = await supabase.storage
      .from('gestionale-documenti')
      .remove(paths);

    if (storageError) {
      setError(storageError.message);
      return;
    }

    // Elimina i riferimenti agli allegati
    const { error: deleteAttachmentsError } = await supabase
      .from('attachments')
      .delete()
      .eq('app_key', 'preventivi')
      .eq('entity_type', 'quote')
      .eq('entity_id', editingQuote.id);

    if (deleteAttachmentsError) {
      setError(deleteAttachmentsError.message);
      return;
    }
  }

  // Elimina il preventivo
  const { error: deleteError } = await supabase
    .from('quotes')
    .delete()
    .eq('id', editingQuote.id);

  if (deleteError) {
    setError(deleteError.message);
    return;
  }

  await loadData();
  resetForm();
  setEditingQuote(null);
  setQuoteAttachments([]);

  alert('Preventivo e relativi allegati eliminati correttamente!');
}
async function uploadQuoteAttachment(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!editingQuote) {
    alert('Prima salva il preventivo.');
    event.target.value = '';
    return;
  }

  if (permission !== 'full' && permission !== 'edit') {
    alert('Non hai i permessi per caricare allegati.');
    event.target.value = '';
    return;
  }

  if (file.type !== 'application/pdf') {
    alert('Puoi caricare soltanto file PDF.');
    event.target.value = '';
    return;
  }

  setUploadingAttachment(true);
  setError('');

  const { data: { user } } = await supabase.auth.getUser();

  const safeFileName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );

  const storagePath =
    `preventivi/quote/${editingQuote.id}/${Date.now()}-${safeFileName}`;

  const { error: uploadError } = await supabase.storage
    .from('gestionale-documenti')
    .upload(storagePath, file, {
      contentType: 'application/pdf',
      upsert: false
    });

  if (uploadError) {
    setError(uploadError.message);
    setUploadingAttachment(false);
    event.target.value = '';
    return;
  }

  const { error: insertError } = await supabase
    .from('attachments')
    .insert([{
      app_key: 'preventivi',
      entity_type: 'quote',
      entity_id: editingQuote.id,
      file_name: file.name,
      storage_path: storagePath,
      mime_type: file.type,
      file_size_bytes: file.size,
      uploaded_by: user?.id || null
    }]);

  if (insertError) {
    await supabase.storage
      .from('gestionale-documenti')
      .remove([storagePath]);

    setError(insertError.message);
    setUploadingAttachment(false);
    event.target.value = '';
    return;
  }

  await loadQuoteAttachments(editingQuote.id);

  setUploadingAttachment(false);
  event.target.value = '';

  alert('PDF allegato correttamente!');
}
  function updateForm(field, value) {
    setForm(previous => ({
      ...previous,
      [field]: value
    }));
  }
async function saveNewCustomer(e) {
  e.preventDefault();
  setError('');

  if (!newCustomer.company_name.trim()) {
    setError('Inserisci la ragione sociale del cliente.');
    return;
  }

  setSavingCustomer(true);

  const { data, error: customerError } = await supabase
    .from('customers')
    .insert({
      company_name: newCustomer.company_name.trim(),
      customer_code: newCustomer.customer_code.trim() || null,
      vat_number: newCustomer.vat_number.trim() || null,
      tax_code: newCustomer.tax_code.trim() || null,
      main_email: newCustomer.main_email.trim() || null,
      main_phone: newCustomer.main_phone.trim() || null,
      notes: newCustomer.notes.trim() || null
    })
    .select('id, company_name, customer_code, vat_number, tax_code, main_email, main_phone, notes')
    .single();

  if (customerError) {
    setError(
      customerError.code === '23505'
        ? 'Codice cliente già esistente. Controlla il codice inserito.'
        : customerError.message
    );
    setSavingCustomer(false);
    return;
  }

  setCustomers(previous =>
    [...previous, data].sort((a, b) =>
      a.company_name.localeCompare(b.company_name, 'it')
    )
  );

  setForm(previous => ({
    ...previous,
    customer_id: data.id,
    site_id: '',
    contact_id: ''
  }));

  setNewCustomer({
    company_name: '',
    customer_code: '',
    vat_number: '',
    tax_code: '',
    main_email: '',
    main_phone: '',
    notes: ''
  });

  setShowNewCustomerForm(false);
  setSavingCustomer(false);
}
  const availableSites = sites.filter(
    site => site.customer_id === form.customer_id
  );

  const availableContacts = contacts.filter(
    contact =>
      contact.customer_id === form.customer_id &&
      (!contact.site_id || !form.site_id || contact.site_id === form.site_id)
  );
async function saveQuote() {
  setFormError('');

  if (
    !form.quote_number.trim() ||
    !form.quote_date ||
    !form.customer_id ||
    form.total_amount === ''
  ) {
    setFormError('Compila tutti i campi obbligatori.');
    return;
  }

  const amount = Number(form.total_amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    setFormError('Inserisci un importo totale valido.');
    return;
  }

  let duplicateQuery = supabase
    .from('quotes')
    .select('id')
    .eq('quote_number', form.quote_number.trim());

  if (editingQuote) {
    duplicateQuery = duplicateQuery.neq('id', editingQuote.id);
  }

  const { data: duplicate, error: duplicateError } =
    await duplicateQuery.maybeSingle();

  if (duplicateError) {
    setFormError(duplicateError.message);
    return;
  }

  if (duplicate) {
    setFormError('Esiste già un preventivo con questo numero.');
    return;
  }

  let acceptedAmountToSave = 0;

  if (form.status === 'accepted') {
    acceptedAmountToSave = amount;
  }

  if (form.status === 'partially_accepted') {
    const input = window.prompt(
      'Inserisci l’importo accettato dal cliente (€):',
      editingQuote?.accepted_amount ?? ''
    );

    if (input === null) return;

    acceptedAmountToSave = Number(input.replace(',', '.'));

    if (
      !Number.isFinite(acceptedAmountToSave) ||
      acceptedAmountToSave <= 0 ||
      acceptedAmountToSave >= amount
    ) {
      setFormError('L’importo accettato deve essere maggiore di zero e inferiore al totale del preventivo.');
      return;
    }
  }

  const quoteData = {
    quote_number: form.quote_number.trim(),
    quote_date: form.quote_date,
    department: form.department,
    status: form.status,
    accepted_amount: acceptedAmountToSave,
    sent_date: form.status === 'sent'
      ? (editingQuote?.sent_date || new Date().toISOString().slice(0, 10))
      : (editingQuote?.sent_date || null),
    customer_id: form.customer_id,
    site_id: form.site_id || null,
    contact_id: form.contact_id || null,
    description: form.description.trim() || null,
    commercial_conditions: form.commercial_conditions.trim() || null,
    total_amount: amount
  };

  let saveError;

  if (editingQuote) {
    const result = await supabase
      .from('quotes')
      .update(quoteData)
      .eq('id', editingQuote.id);

    saveError = result.error;
  } else {
    const result = await supabase
      .from('quotes')
      .insert([quoteData]);

    saveError = result.error;
  }

  if (saveError) {
    setFormError(saveError.message);
    return;
  }

  await loadData();
  resetForm();
  setEditingQuote(null);

  alert(
    editingQuote
      ? 'Preventivo modificato correttamente!'
      : 'Preventivo salvato correttamente!'
  );
}
async function markQuoteAsSent() {
  if (!editingQuote) return;

  const confirmed = window.confirm(
    'Confermi che il preventivo è stato inviato al cliente?'
  );

  if (!confirmed) return;

  const { error: updateError } = await supabase
    .from('quotes')
    .update({
      status: 'sent',
      sent_date: new Date().toISOString().slice(0, 10)
    })
    .eq('id', editingQuote.id)
    .eq('status', 'draft');

  if (updateError) {
    setError(updateError.message);
    return;
  }

  await loadData();
  resetForm();
  setEditingQuote(null);

  alert('Preventivo contrassegnato come INVIATO!');
}
async function updateQuoteOutcome(status) {
  if (!editingQuote) return;

  let accepted = 0;

  if (status === 'accepted') {
    accepted = Number(editingQuote.total_amount || 0);
  }

  if (status === 'partially_accepted') {
    const input = window.prompt(
      'Inserisci l’importo accettato dal cliente (€):'
    );

    if (input === null) return;

    accepted = Number(input.replace(',', '.'));

    const total = Number(editingQuote.total_amount || 0);

    if (!Number.isFinite(accepted) || accepted <= 0 || accepted >= total) {
      alert('L’importo deve essere maggiore di zero e inferiore al totale del preventivo.');
      return;
    }
  }

  const labels = {
    accepted: 'ACCETTATO',
    partially_accepted: 'ACCETTATO PARZIALMENTE',
    rejected: 'RIFIUTATO'
  };

  const confirmed = window.confirm(
    `Confermi di impostare il preventivo come ${labels[status]}?`
  );

  if (!confirmed) return;

  const { error: updateError } = await supabase
    .from('quotes')
    .update({
      status,
      accepted_amount: accepted
    })
    .eq('id', editingQuote.id);

  if (updateError) {
    setError(updateError.message);
    return;
  }

  await loadData();
  resetForm();
  setEditingQuote(null);
  setAcceptedAmount('');

  alert(`Preventivo aggiornato: ${labels[status]}!`);
}
  function openEditQuote(quote) {
  setEditingQuote(quote);
  setAcceptedAmount(quote.accepted_amount ?? '');

  setForm({
    quote_number: quote.quote_number || '',
    quote_date: quote.quote_date || '',
    department: quote.department || '',
    status: quote.status || 'draft',
    customer_id: quote.customer_id || '',
    site_id: quote.site_id || '',
    contact_id: quote.contact_id || '',
    description: quote.description || '',
    commercial_conditions: quote.commercial_conditions || '',
    total_amount: quote.total_amount ?? ''
  });

  setQuoteAttachments([]);
  loadQuoteAttachments(quote.id);

  setShowForm(true);
}
  function resetForm() {
    setForm({
      quote_number: '',
      quote_date: new Date().toISOString().slice(0, 10),
      department: '',
      status: 'draft',
      customer_id: '',
      site_id: '',
      contact_id: '',
      description: '',
      commercial_conditions: '',
      total_amount: ''
    });

    setShowForm(false);
  }


      const canEdit = permission === 'full' || permission === 'edit';
      const filteredQuotes = quotes.filter(quote => {
  const customer = customers.find(
    c => c.id === quote.customer_id
  );

  const search = searchTerm.toLowerCase().trim();

  return (
    (quote.quote_number || '').toLowerCase().includes(search) ||
    (customer?.company_name || quote.customer_name || '').toLowerCase().includes(search) ||
    (quote.description || '').toLowerCase().includes(search)
  );
});
const periodQuotes = quotes.filter(quote => {
  const quoteDate = quote.quote_date || '';

  if (
    selectedYear !== 'all' &&
    !quoteDate.startsWith(selectedYear)
  ) {
    return false;
  }

  if (
    selectedMonth !== 'all' &&
    quoteDate.substring(5, 7) !== selectedMonth
  ) {
    return false;
  }

  return true;
});
const formatCurrency = amount =>
  Number(amount || 0).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR'
  });

const totalQuoteAmount = periodQuotes.reduce(
  (sum, quote) => sum + Number(quote.total_amount || 0),
  0
);

const acceptedQuotes = periodQuotes.filter(quote =>
  ['accepted', 'partially_accepted'].includes(quote.status)
);

const acceptedQuoteAmount = acceptedQuotes.reduce(
  (sum, quote) =>
    sum + (
      quote.status === 'partially_accepted'
        ? Number(quote.accepted_amount || 0)
        : Number(quote.total_amount || 0)
    ),
  0
);

const rejectedQuotes = periodQuotes.filter(quote =>
  ['rejected', 'expired', 'partially_accepted'].includes(quote.status)
);

const rejectedQuoteAmount = rejectedQuotes.reduce(
  (sum, quote) =>
    sum + Math.max(
      0,
      Number(quote.total_amount || 0) -
      Number(quote.accepted_amount || 0)
    ),
  0
);

const waitingQuotes = periodQuotes.filter(quote =>
  ['draft', 'sent'].includes(quote.status)
);

const waitingQuoteAmount = waitingQuotes.reduce(
  (sum, quote) => sum + Number(quote.total_amount || 0),
  0
);
const acceptanceRate = totalQuoteAmount > 0
  ? (acceptedQuoteAmount / totalQuoteAmount) * 100
  : 0;

const rejectionRate = totalQuoteAmount > 0
  ? (rejectedQuoteAmount / totalQuoteAmount) * 100
  : 0;

const waitingRate = totalQuoteAmount > 0
  ? (waitingQuoteAmount / totalQuoteAmount) * 100
  : 0;

const conversionRate = periodQuotes.length > 0
  ? (acceptedQuotes.length / periodQuotes.length) * 100
  : 0;
const departmentQuotes = {
  BANCO: periodQuotes.filter(q => q.department === 'BANCO'),
  OFFICINA: periodQuotes.filter(q => q.department === 'OFFICINA')
};

const calculateDepartmentStats = (departmentQuotes) => {
  const accepted = departmentQuotes.filter(q => q.status === 'accepted');

  const partial = departmentQuotes.filter(
    q => q.status === 'partially_accepted'
  );

  const rejected = departmentQuotes.filter(
    q => ['rejected', 'expired'].includes(q.status)
  );

  const waiting = departmentQuotes.filter(
    q => ['draft', 'sent'].includes(q.status)
  );

  return {
    total: departmentQuotes.reduce(
      (sum, q) => sum + Number(q.total_amount || 0), 0
    ),

    acceptedCount: accepted.length,
    acceptedAmount: accepted.reduce(
      (sum, q) => sum + Number(q.total_amount || 0), 0
    ),

    partialCount: partial.length,
    partialAmount: partial.reduce(
      (sum, q) => sum + Number(q.accepted_amount || 0), 0
    ),

    rejectedCount: rejected.length,
    rejectedAmount:
      rejected.reduce(
        (sum, q) => sum + Number(q.total_amount || 0), 0
      ) +
      partial.reduce(
        (sum, q) => sum + Math.max(
          0,
          Number(q.total_amount || 0) -
          Number(q.accepted_amount || 0)
        ), 0
      ),

    waitingCount: waiting.length,
    waitingAmount: waiting.reduce(
      (sum, q) => sum + Number(q.total_amount || 0), 0
    )
  };
};

const departmentStats = {
  BANCO: calculateDepartmentStats(departmentQuotes.BANCO),
  OFFICINA: calculateDepartmentStats(departmentQuotes.OFFICINA)
};

const departmentTotals = {
  BANCO: departmentStats.BANCO.total,
  OFFICINA: departmentStats.OFFICINA.total
};
const exportQuotesExcel = () => {
  const workbook = XLSX.utils.book_new();

  const generalData = [
    ['REPORT PREVENTIVI / OFFERTE'],
    ['Periodo', `${selectedMonth === 'all' ? 'Tutti i mesi' : selectedMonth} - ${selectedYear === 'all' ? 'Tutti gli anni' : selectedYear}`],
    [],
    ['INDICATORE', 'VALORE'],
    ['Numero preventivi', periodQuotes.length],
    ['Valore totale', totalQuoteAmount],
    ['Importo accettato', acceptedQuoteAmount],
    ['Importo non acquisito', rejectedQuoteAmount],
    ['Importo in attesa', waitingQuoteAmount],
    [],
    ['PERCENTUALI', 'VALORE'],
    ['Tasso di accettazione', `${acceptanceRate.toFixed(1)}%`],
    ['Tasso di non acquisizione', `${rejectionRate.toFixed(1)}%`],
    ['Tasso in attesa', `${waitingRate.toFixed(1)}%`],
    ['Tasso di conversione', `${conversionRate.toFixed(1)}%`]
  ];

  const generalSheet = XLSX.utils.aoa_to_sheet(generalData);

  generalSheet['!cols'] = [
    { wch: 32 },
    { wch: 22 }
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    generalSheet,
    'RIEPILOGO GENERALE'
  );

  ['BANCO', 'OFFICINA'].forEach(department => {
    const stats = departmentStats[department];

    const departmentData = [
      [`REPORT ${department}`],
      [],
      ['INDICATORE', 'NUMERO', 'IMPORTO'],
      ['Preventivi totali', departmentQuotes[department].length, stats.total],
      ['Accettati', stats.acceptedCount, stats.acceptedAmount],
      ['Accettati parzialmente', stats.partialCount, stats.partialAmount],
      ['Non acquisiti', stats.rejectedCount, stats.rejectedAmount],
      ['In attesa', stats.waitingCount, stats.waitingAmount]
    ];

    const sheet = XLSX.utils.aoa_to_sheet(departmentData);

    sheet['!cols'] = [
      { wch: 30 },
      { wch: 15 },
      { wch: 22 }
    ];

    XLSX.utils.book_append_sheet(
      workbook,
      sheet,
      department
    );
  });

  const filename = `Report_Preventivi_${selectedYear}_${selectedMonth}.xlsx`;

  XLSX.writeFile(workbook, filename);
};
const exportQuotesPDF = () => {
  const formatEuro = value =>
    new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR'
    }).format(Number(value || 0));

  const formatPercent = value =>
    `${Number(value || 0).toLocaleString('it-IT', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })}%`;

  const periodLabel =
    `${selectedMonth === 'all' ? 'Tutti i mesi' : selectedMonth} - ${
      selectedYear === 'all' ? 'Tutti gli anni' : selectedYear
    }`;

  const departmentsHTML = ['BANCO', 'OFFICINA'].map(department => {
    const stats = departmentStats[department];

    return `
      <section>
        <h2>${department}</h2>
        <table>
          <tr><th>INDICATORE</th><th>NUMERO</th><th>IMPORTO</th></tr>
          <tr><td>Preventivi totali</td><td>${departmentQuotes[department].length}</td><td>${formatEuro(stats.total)}</td></tr>
          <tr><td>Accettati</td><td>${stats.acceptedCount}</td><td>${formatEuro(stats.acceptedAmount)}</td></tr>
          <tr><td>Accettati parzialmente</td><td>${stats.partialCount}</td><td>${formatEuro(stats.partialAmount)}</td></tr>
          <tr><td>Non acquisiti</td><td>${stats.rejectedCount}</td><td>${formatEuro(stats.rejectedAmount)}</td></tr>
          <tr><td>In attesa</td><td>${stats.waitingCount}</td><td>${formatEuro(stats.waitingAmount)}</td></tr>
        </table>
      </section>
    `;
  }).join('');

  const printWindow = window.open('', '_blank');

  if (!printWindow) {
    alert('Consenti l’apertura delle finestre popup per esportare il PDF.');
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Report Preventivi</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          color: #1e293b;
          padding: 35px;
          font-size: 13px;
        }

        h1 {
          color: #1e3a8a;
          font-size: 25px;
          margin-bottom: 5px;
        }

        h2 {
          color: #1e40af;
          border-bottom: 2px solid #2563eb;
          padding-bottom: 8px;
          margin-top: 30px;
        }

        .period {
          color: #64748b;
          margin-bottom: 25px;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 12px;
        }

        th {
          background: #1e3a8a;
          color: white;
          text-align: left;
        }

        th, td {
          padding: 11px;
          border: 1px solid #cbd5e1;
        }

        tr:nth-child(even) {
          background: #f1f5f9;
        }

        .highlight {
          font-weight: bold;
        }

        .footer {
          margin-top: 35px;
          font-size: 10px;
          color: #64748b;
          text-align: center;
        }

        @media print {
          body { padding: 15px; }
          section { page-break-inside: avoid; }
        }
      </style>
    </head>

    <body>
      <h1>REPORT PREVENTIVI / OFFERTE</h1>
      <div class="period">Periodo analizzato: ${periodLabel}</div>

      <h2>RIEPILOGO GENERALE</h2>

      <table>
        <tr><th>INDICATORE</th><th>VALORE</th></tr>
        <tr><td>Numero preventivi</td><td>${periodQuotes.length}</td></tr>
        <tr><td>Valore totale</td><td>${formatEuro(totalQuoteAmount)}</td></tr>
        <tr><td>Importo accettato</td><td>${formatEuro(acceptedQuoteAmount)}</td></tr>
        <tr><td>Importo non acquisito</td><td>${formatEuro(rejectedQuoteAmount)}</td></tr>
        <tr><td>Importo in attesa</td><td>${formatEuro(waitingQuoteAmount)}</td></tr>
      </table>

      <h2>INDICATORI COMMERCIALI</h2>

      <table>
        <tr><th>INDICATORE</th><th>PERCENTUALE</th></tr>
        <tr><td>Tasso di accettazione</td><td>${formatPercent(acceptanceRate)}</td></tr>
        <tr><td>Tasso di non acquisizione</td><td>${formatPercent(rejectionRate)}</td></tr>
        <tr><td>Tasso in attesa</td><td>${formatPercent(waitingRate)}</td></tr>
        <tr><td>Tasso di conversione</td><td>${formatPercent(conversionRate)}</td></tr>
      </table>

      ${departmentsHTML}

      <div class="footer">
        Report gestionale aziendale - Preventivi / Offerte
      </div>
    </body>
    </html>
  `);

  printWindow.document.close();

  printWindow.onload = () => {
    printWindow.print();
  };
};
const availableYears = [
  ...new Set(
    quotes
      .map(quote => quote.quote_date?.substring(0, 4))
      .filter(Boolean)
  )
].sort((a, b) => b.localeCompare(a));
const reportFilteredQuotes = filteredQuotes.filter(quote => {
      const quoteDate = quote.quote_date || '';

  if (
    selectedYear !== 'all' &&
    !quoteDate.startsWith(selectedYear)
  ) {
    return false;
  }

  if (
    selectedMonth !== 'all' &&
    quoteDate.substring(5, 7) !== selectedMonth
  ) {
    return false;
  }
  if (selectedReport === 'accepted') {
    return ['accepted', 'partially_accepted'].includes(quote.status);
  }

  if (selectedReport === 'rejected') {
    return ['rejected', 'expired', 'partially_accepted'].includes(quote.status);
  }

  if (selectedReport === 'waiting') {
  return ['draft', 'sent'].includes(quote.status);
}

if (selectedReport === 'department_banco') {
  return quote.department === 'BANCO';
}

if (selectedReport === 'department_officina') {
  return quote.department === 'OFFICINA';
}

  return true;
}).sort((a, b) => {
  const dateComparison = String(b.quote_date || '').localeCompare(
    String(a.quote_date || '')
  );

  if (dateComparison !== 0) {
    return dateComparison;
  }

  return String(b.quote_number || '').localeCompare(
    String(a.quote_number || ''),
    'it',
    { numeric: true, sensitivity: 'base' }
  );
});
      console.log('PERMESSO PREVENTIVI:', permission);
console.log('CAN EDIT:', canEdit);

  const inputStyle = {
    width: '100%',
    padding: 11,
    border: '1px solid #cbd5e1',
    borderRadius: 7,
    boxSizing: 'border-box',
    fontSize: 14
  };

  const labelStyle = {
    display: 'block',
    marginBottom: 7,
    fontWeight: 600,
    fontSize: 13,
    color: '#334155'
  };

  return (
    <div style={{
      padding: 25,
      background: '#f8fafc',
      borderRadius: 12
    }}>

      {!soundEnabled && (
        <div style={{
          padding: 15,
          marginBottom: 15,
          background: '#eff6ff',
          border: '1px solid #93c5fd',
          borderRadius: 8
        }}>
          <strong>ATTIVA AVVISI SONORI</strong>

          <p>
            Attiva il suono per ricevere gli avvisi sui preventivi in scadenza.
          </p>

          <button
            onClick={() => {
              localStorage.setItem('preventivi_sound_enabled', 'true');
              setSoundEnabled(true);
              playAlertSound();
            }}
            style={{
              padding: '10px 18px',
              background: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: 6,
              cursor: 'pointer'
            }}
          >
            ATTIVA SUONO
          </button>
        </div>
      )}

      {expiringQuotes.length > 0 && (
        <div style={{
          padding: 20,
          marginBottom: 25,
          background: '#fff7ed',
          border: '2px solid #f59e0b',
          borderRadius: 10
        }}>
          <h2 style={{ color: '#c2410c', marginTop: 0 }}>
            ⚠️ ATTENZIONE: PREVENTIVI IN SCADENZA
          </h2>

          <p>
            Hai {expiringQuotes.length} preventivi che richiedono attenzione.
          </p>

          {expiringQuotes.map(quote => {
            const customer = customers.find(
              c => c.id === quote.customer_id
            );

            return (
              <div key={quote.id} style={{
                padding: 10,
                marginTop: 8,
                background: '#ffffff',
                borderRadius: 6
              }}>
                <strong>Preventivo n. {quote.quote_number}</strong>
                {' — '}
                {customer?.company_name || 'Cliente non disponibile'}
                {' — '}
                Inviato il: {quote.sent_date}
              </div>
            );
          })}
        </div>
      )}

      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 15
      }}>
        <div>
          <h1>PREVENTIVI / OFFERTE</h1>
          <p>Gestione delle offerte commerciali aziendali.</p>
          <p>Permesso utente: {permission}</p>
        </div>

        {canEdit && (
          <button
            onClick={() => {
  resetForm();
  setEditingQuote(null);
  setShowForm(true);
}}
            style={{
              padding: '13px 22px',
              background: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 700
            }}
          >
            + NUOVO PREVENTIVO
          </button>
        )}
      </div>

      {loading && <p>Caricamento dati...</p>}

      {error && (
        <p style={{ color: '#dc2626' }}>Errore: {error}</p>
      )}

      {!loading && !error && (
        <div style={{
          display: 'flex',
          gap: 20,
          flexWrap: 'wrap',
          marginTop: 25
        }}>
          {[
            { title: 'PREVENTIVI TOTALI', value: quotes.length },
            { title: 'CLIENTI', value: customers.length },
            { title: 'SEDI', value: sites.length },
            { title: 'REFERENTI', value: contacts.length }
          ].map((item, index) => (
            <div key={index} style={{
              padding: 20,
              background: '#ffffff',
              borderRadius: 10,
              minWidth: 180,
              border: '1px solid #e2e8f0'
            }}>
              <div>{item.title}</div>
              <h2>{item.value}</h2>
            </div>
          ))}
        </div>
      )}
{!loading && !error && (
  <div style={{
    marginTop: 35,
    padding: 20,
    background: '#ffffff',
    borderRadius: 12,
    border: '1px solid #e2e8f0'
  }}>
    <div style={{
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 15,
  flexWrap: 'wrap',
  marginBottom: 20
}}>
  <div style={{
  display: 'flex',
  gap: 10,
  alignItems: 'center',
  flexWrap: 'wrap'
}}>
  <button
    type="button"
    onClick={() => setActiveView('list')}
    style={{
      padding: '10px 18px',
      background: activeView === 'list' ? '#1e40af' : '#ffffff',
      color: activeView === 'list' ? '#ffffff' : '#1e40af',
      border: '1px solid #1e40af',
      borderRadius: 7,
      cursor: 'pointer',
      fontWeight: 700
    }}
  >
    ELENCO PREVENTIVI
  </button>

  <button
    type="button"
    onClick={() => setActiveView('report')}
    style={{
      padding: '10px 18px',
      background: activeView === 'report' ? '#1e40af' : '#ffffff',
      color: activeView === 'report' ? '#ffffff' : '#1e40af',
      border: '1px solid #1e40af',
      borderRadius: 7,
      cursor: 'pointer',
      fontWeight: 700
    }}
  >
    REPORT
  </button>
</div>

{activeView === 'list' && (
  <>
    <div style={{
    display: 'flex',
    gap: 8,
    alignItems: 'center'
  }}>
    <input
      type="text"
      value={searchTerm}
      onChange={e => setSearchTerm(e.target.value)}
      placeholder="Cerca numero, cliente o descrizione..."
      style={{
        padding: 10,
        border: '1px solid #cbd5e1',
        borderRadius: 7,
        width: 280,
        maxWidth: '100%'
      }}
    />

    <button
      type="button"
      onClick={() => setSearchTerm('')}
      style={{
        padding: '10px 14px',
        background: '#64748b',
        color: '#ffffff',
        border: 'none',
        borderRadius: 7,
        cursor: 'pointer'
      }}
    >
      AZZERA
    </button>
      </div>
  </>
)}
</div>

{activeView === 'report' && (
  <div style={{
    background: '#ffffff',
    padding: 25,
    borderRadius: 10,
    border: '1px solid #e2e8f0',
    marginTop: 20
  }}>
    <div style={{
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 15,
  marginBottom: 20
}}>
  <h2 style={{ margin: 0 }}>
    REPORT PREVENTIVI / OFFERTE
  </h2>

<div style={{
  display: 'flex',
  gap: 10,
  flexWrap: 'wrap'
}}>
  <button
    type="button"
    onClick={exportQuotesExcel}
    style={{
      padding: '11px 20px',
      background: '#15803d',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      fontWeight: 700,
      cursor: 'pointer'
    }}
  >
    📊 ESPORTA EXCEL
  </button>

  <button
    type="button"
    onClick={exportQuotesPDF}
    style={{
      padding: '11px 20px',
      background: '#dc2626',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      fontWeight: 700,
      cursor: 'pointer'
    }}
  >
    📄 ESPORTA PDF
  </button>
</div>
</div>
    <div style={{
  display: 'flex',
  gap: 15,
  flexWrap: 'wrap',
  alignItems: 'center',
  marginTop: 20,
  marginBottom: 25,
  padding: 15,
  background: '#f8fafc',
  borderRadius: 9
}}>
  <div>
    <label style={{ fontWeight: 700, marginRight: 8 }}>
      ANNO:
    </label>

    <select
      value={selectedYear}
      onChange={e => setSelectedYear(e.target.value)}
      style={{
        padding: 10,
        borderRadius: 7,
        border: '1px solid #cbd5e1'
      }}
    >
      <option value="all">TUTTI GLI ANNI</option>
      {availableYears.map(year => (
        <option key={year} value={year}>
          {year}
        </option>
      ))}
    </select>
  </div>

  <div>
    <label style={{ fontWeight: 700, marginRight: 8 }}>
      MESE:
    </label>

    <select
      value={selectedMonth}
      onChange={e => setSelectedMonth(e.target.value)}
      style={{
        padding: 10,
        borderRadius: 7,
        border: '1px solid #cbd5e1'
      }}
    >
      <option value="all">TUTTI I MESI</option>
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

  <button
    type="button"
    onClick={() => {
      setSelectedYear('all');
      setSelectedMonth('all');
    }}
    style={{
      padding: '10px 16px',
      background: '#64748b',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      cursor: 'pointer'
    }}
  >
    AZZERA PERIODO
  </button>
</div>

    <div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: 15,
  marginTop: 25
}}>
  {[
    {
      title: 'PREVENTIVI TOTALI',
      value: periodQuotes.length,
      color: '#334155'
    },
    {
      title: 'VALORE TOTALE',
      value: formatCurrency(totalQuoteAmount),
      color: '#2563eb'
    },
    {
      title: 'IMPORTO ACCETTATO',
      value: formatCurrency(acceptedQuoteAmount),
      color: '#16a34a'
    },
    {
      title: 'IMPORTO NON ACQUISITO',
      value: formatCurrency(rejectedQuoteAmount),
      color: '#dc2626'
    },
    {
      title: 'IMPORTO IN ATTESA',
      value: formatCurrency(waitingQuoteAmount),
      color: '#d97706'
    }
  ].map((item, index) => (
    <div key={index} style={{
      padding: 18,
      background: '#f8fafc',
      borderRadius: 9,
      borderLeft: `5px solid ${item.color}`
    }}>
      <div style={{
        fontSize: 12,
        fontWeight: 700,
        color: '#64748b',
        marginBottom: 10
      }}>
        {item.title}
      </div>

      <div style={{
        fontSize: 21,
        fontWeight: 800,
        color: item.color
      }}>
        {item.value}
      </div>
    </div>
  ))}
</div>
<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
  gap: 20,
  marginTop: 25
}}>
  {[
    {
      name: 'BANCO',
      stats: departmentStats.BANCO,
      color: '#2563eb'
    },
    {
      name: 'OFFICINA',
      stats: departmentStats.OFFICINA,
      color: '#7c3aed'
    }
  ].map(item => (
    <div key={item.name} style={{
      padding: 20,
      background: '#f8fafc',
      border: `2px solid ${item.color}`,
      borderRadius: 10
    }}>
      <h3 style={{
        marginTop: 0,
        color: item.color,
        fontSize: 20
      }}>
        {item.name}
      </h3>

      <div style={{
        fontSize: 13,
        color: '#64748b',
        fontWeight: 700
      }}>
        NUMERO PREVENTIVI
      </div>

      <div style={{
        fontSize: 25,
        fontWeight: 800,
        marginBottom: 15
      }}>
        {departmentQuotes[item.name].length}
      </div>

      {[
        ['VALORE TOTALE', item.stats.total],
        ['ACCETTATI', item.stats.acceptedAmount],
        ['ACCETTATI PARZIALMENTE', item.stats.partialAmount],
        ['NON ACQUISITO', item.stats.rejectedAmount],
        ['IN ATTESA', item.stats.waitingAmount]
      ].map(([label, amount]) => (
        <div key={label} style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 10,
          padding: '9px 0',
          borderTop: '1px solid #e2e8f0',
          fontSize: 13
        }}>
          <strong>{label}</strong>
          <strong>{formatCurrency(amount)}</strong>
        </div>
      ))}
       </div>
  ))}
</div>

<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
  gap: 15,
  marginTop: 25
}}>
  {[
    {
      title: 'TASSO DI ACCETTAZIONE',
      value: acceptanceRate,
      color: '#16a34a'
    },
    {
      title: 'TASSO DI NON ACQUISIZIONE',
      value: rejectionRate,
      color: '#dc2626'
    },
    {
      title: 'TASSO IN ATTESA',
      value: waitingRate,
      color: '#d97706'
    },
    {
      title: 'TASSO DI CONVERSIONE',
      value: conversionRate,
      color: '#2563eb'
    }
  ].map(item => (
    <div key={item.title} style={{
      padding: 18,
      background: '#ffffff',
      border: '1px solid #e2e8f0',
      borderLeft: `5px solid ${item.color}`,
      borderRadius: 9
    }}>
      <div style={{
        fontSize: 12,
        fontWeight: 700,
        color: '#64748b',
        marginBottom: 10
      }}>
        {item.title}
      </div>

      <div style={{
        fontSize: 27,
        fontWeight: 800,
        color: item.color
      }}>
        {item.value.toLocaleString('it-IT', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1
        })}%
      </div>
    </div>
  ))}
</div>
  </div>
)}
{activeView === 'list' && (
  <>

<div style={{
  display: 'flex',
  gap: 15,
  flexWrap: 'wrap',
  alignItems: 'center',
  marginTop: 20,
  marginBottom: 10
}}>
  <div>
    <label style={{ fontWeight: 700, marginRight: 8 }}>
      ANNO:
    </label>

    <select
      value={selectedYear}
      onChange={e => setSelectedYear(e.target.value)}
      style={{
        padding: 10,
        borderRadius: 7,
        border: '1px solid #cbd5e1',
        minWidth: 130
      }}
    >
      <option value="all">TUTTI GLI ANNI</option>
      {availableYears.map(year => (
        <option key={year} value={year}>
          {year}
        </option>
      ))}
    </select>
  </div>

  <div>
    <label style={{ fontWeight: 700, marginRight: 8 }}>
      MESE:
    </label>

    <select
      value={selectedMonth}
      onChange={e => setSelectedMonth(e.target.value)}
      style={{
        padding: 10,
        borderRadius: 7,
        border: '1px solid #cbd5e1',
        minWidth: 150
      }}
    >
      <option value="all">TUTTI I MESI</option>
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

  <button
    type="button"
    onClick={() => {
      setSelectedYear('all');
      setSelectedMonth('all');
    }}
    style={{
      padding: '10px 16px',
      background: '#64748b',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      cursor: 'pointer'
    }}
  >
    AZZERA PERIODO
  </button>
</div>
<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 15,
  marginTop: 20,
  marginBottom: 25
}}>
  {[
    {
      key: 'total',
      title: 'TOTALE PREVENTIVI',
      count: periodQuotes.length,
      amount: totalQuoteAmount,
      color: '#334155'
    },
    {
      key: 'accepted',
      title: 'PREVENTIVI ACCETTATI',
      count: acceptedQuotes.length,
      amount: acceptedQuoteAmount,
      color: '#16a34a'
    },
    {
      key: 'rejected',
      title: 'PREVENTIVI RIFIUTATI',
      count: rejectedQuotes.length,
      amount: rejectedQuoteAmount,
      color: '#dc2626'
    },
    {
      key: 'waiting',
      title: 'PREVENTIVI IN ATTESA',
      count: waitingQuotes.length,
      amount: waitingQuoteAmount,
      color: '#d97706'
    }
  ].map(item => (
    <button
      key={item.key}
      type="button"
      onClick={() => setSelectedReport(item.key)}
      style={{
        padding: 20,
        background: selectedReport === item.key
          ? item.color
          : '#ffffff',
        color: selectedReport === item.key
          ? '#ffffff'
          : item.color,
        border: `2px solid ${item.color}`,
        borderRadius: 10,
        cursor: 'pointer',
        textAlign: 'left'
      }}
    >
      <div style={{
        fontSize: 13,
        fontWeight: 'bold',
        marginBottom: 12
      }}>
        {item.title}
      </div>

      <div style={{
        fontSize: 25,
        fontWeight: 'bold',
        marginBottom: 6
      }}>
        {item.count}
      </div>

      <div style={{ fontSize: 17, fontWeight: 600 }}>
        {formatCurrency(item.amount)}
      </div>
    </button>
  ))}
</div>
<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 15,
  marginTop: 18,
  marginBottom: 25
}}>
  {[
    {
      key: 'department_banco',
      title: 'PREVENTIVI BANCO',
      count: departmentQuotes.BANCO.length,
amount: departmentTotals.BANCO,
stats: departmentStats.BANCO,
color: '#2563eb'
    },
    {
      key: 'department_officina',
      title: 'PREVENTIVI OFFICINA',
      count: departmentQuotes.OFFICINA.length,
amount: departmentTotals.OFFICINA,
stats: departmentStats.OFFICINA,
color: '#7c3aed'
    }
  ].map(item => (
    <button
      key={item.key}
      type="button"
      onClick={() => setSelectedReport(item.key)}
      style={{
        padding: 20,
        background: selectedReport === item.key
          ? item.color
          : '#ffffff',
        color: selectedReport === item.key
          ? '#ffffff'
          : item.color,
        border: `2px solid ${item.color}`,
        borderRadius: 10,
        cursor: 'pointer',
        textAlign: 'left'
      }}
    >
      <div style={{
        fontSize: 13,
        fontWeight: 'bold',
        marginBottom: 12
      }}>
        {item.title}
      </div>

      <div style={{
        fontSize: 25,
        fontWeight: 'bold',
        marginBottom: 6
      }}>
        {item.count}
      </div>

      <div style={{ fontSize: 17, fontWeight: 600 }}>
        {formatCurrency(item.amount)}
      </div>
      <div style={{
  borderTop: '1px solid #cbd5e1',
  marginTop: 14,
  paddingTop: 12,
  fontSize: 12
}}>
  {[
    ['ACCETTATI', item.stats.acceptedCount, item.stats.acceptedAmount],
    ['ACCETTATI PARZIALMENTE', item.stats.partialCount, item.stats.partialAmount],
    ['RIFIUTATI', item.stats.rejectedCount, item.stats.rejectedAmount],
    ['IN ATTESA', item.stats.waitingCount, item.stats.waitingAmount]
  ].map(([label, count, amount]) => (
    <div key={label} style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
      marginTop: 9
    }}>
      <span style={{ fontWeight: 600 }}>{label}</span>
      <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
        {count} - {formatCurrency(amount)}
      </span>
    </div>
  ))}
</div>
    </button>
  ))}
</div>
    {quotes.length === 0 ? (
      <p>Nessun preventivo presente.</p>
    ) : (
      <div style={{ overflowX: 'auto' }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: 14
        }}>
          <thead>
            <tr style={{ background: '#f1f5f9' }}>
              {[
               'NUMERO',
'DATA',
'CLIENTE',
'IMPORTO',
'IMPORTO ACCETTATO',
'IMPORTO NON ACCETTATO',
'STATO',
'AZIONI'
              ].map(title => (
                <th key={title} style={{
                  padding: 12,
                  textAlign: 'left',
                  borderBottom: '1px solid #cbd5e1'
                }}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {reportFilteredQuotes.map(quote => {
              const customer = customers.find(
                c => c.id === quote.customer_id
              );

              const statuses = {
                draft: 'BOZZA',
                sent: 'INVIATO',
                accepted: 'ACCETTATO',
                partially_accepted: 'ACCETTATO PARZIALMENTE',
                rejected: 'RIFIUTATO',
                expired: 'SCADUTO',
              };

              return (
                <tr key={quote.id}>
                  <td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
                    {quote.quote_number}
                  </td>

                  <td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
                    {quote.quote_date}
                  </td>

                  <td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
                    {customer?.company_name || quote.customer_name || '-'}
                  </td>

                  <td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
                    {Number(quote.total_amount || 0).toLocaleString('it-IT', {
                      style: 'currency',
                      currency: 'EUR'
                    })}
                  </td>
                  <td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
  {Number(quote.accepted_amount || 0).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR'
  })}
</td>

<td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
  {Math.max(
    0,
    Number(quote.total_amount || 0) - Number(quote.accepted_amount || 0)
  ).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR'
  })}
</td>

                  <td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
  {statuses[quote.status] || quote.status}
</td>

<td style={{ padding: 12, borderBottom: '1px solid #e2e8f0' }}>
  <button
    onClick={() => openEditQuote(quote)}
    style={{
      padding: '7px 14px',
      background: '#2563eb',
      color: '#ffffff',
      border: 'none',
      borderRadius: 6,
      cursor: 'pointer'
    }}
  >
    MODIFICA
  </button>
</td>
                </tr>
              );
            })}
          </tbody>
        </table>
            </div>
    )}
  </>
)}
  </div>
)}

     {showForm && (
  <div style={{
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.65)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 10000
  }}>
    <div style={{
      width: '100%',
      maxWidth: 1100,
      maxHeight: '90vh',
      overflowY: 'auto',
      padding: 25,
      background: '#ffffff',
      border: '1px solid #cbd5e1',
      borderRadius: 12,
      boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
    }}>
         <div style={{
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 20
}}>
  <h2 style={{ margin: 0 }}>
    {editingQuote ? 'MODIFICA PREVENTIVO' : 'NUOVO PREVENTIVO'}
  </h2>

  <button
    type="button"
    onClick={resetForm}
    style={{
      width: 36,
      height: 36,
      background: '#dc2626',
      color: '#ffffff',
      border: 'none',
      borderRadius: 8,
      fontSize: 22,
      fontWeight: 'bold',
      cursor: 'pointer'
    }}
    title="Chiudi"
  >
    ×
  </button>
</div>
  {formError && (
    <div style={{
      marginBottom: 15,
      padding: 12,
      background: '#fef2f2',
      color: '#b91c1c',
      border: '1px solid #fecaca',
      borderRadius: 7,
      fontWeight: 600
    }}>
      {formError}
    </div>
  )}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 18
          }}>
            <div>
              <label style={labelStyle}>NUMERO PREVENTIVO *</label>
              <input
                style={inputStyle}
                value={form.quote_number}
                onChange={e => updateForm('quote_number', e.target.value)}
                placeholder="Inserisci numero preventivo"
              />
            </div>

            <div>
              <label style={labelStyle}>DATA EMISSIONE *</label>
              <input
                type="date"
                style={inputStyle}
                value={form.quote_date}
                onChange={e => updateForm('quote_date', e.target.value)}
              />
            </div>
            <div>
  <label style={labelStyle}>REPARTO *</label>
  <select
    style={inputStyle}
    value={form.department}
    onChange={e => updateForm('department', e.target.value)}
  >
    <option value="">Seleziona reparto</option>
    <option value="BANCO">BANCO</option>
    <option value="OFFICINA">OFFICINA</option>
  </select>
</div>
<div>
  <label style={labelStyle}>STATO PREVENTIVO *</label>
  <select
    style={inputStyle}
    value={form.status}
    onChange={e => updateForm('status', e.target.value)}
  >
    <option value="draft">BOZZA</option>
    <option value="sent">INVIATO</option>
    <option value="accepted">ACCETTATO</option>
    <option value="partially_accepted">ACCETTATO PARZIALMENTE</option>
    <option value="rejected">RIFIUTATO</option>
    <option value="expired">SCADUTO</option>
  </select>
</div>

            <div>
              <label style={labelStyle}>CLIENTE *</label>
              <select
                style={inputStyle}
                value={form.customer_id}
                onChange={e => {
                  updateForm('customer_id', e.target.value);
                  updateForm('site_id', '');
                  updateForm('contact_id', '');
                }}
              >
                <option value="">Seleziona cliente</option>
                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.company_name}
                  </option>
                ))}
              </select>
              <button
  type="button"
  onClick={() => setShowNewCustomerForm(!showNewCustomerForm)}
  style={{
    marginTop: 8,
    padding: '8px 12px',
    background: '#0f766e',
    color: '#ffffff',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer'
  }}
>
  + NUOVO CLIENTE
</button>
{showNewCustomerForm && (
  <div style={{
    marginTop: 12,
    padding: 18,
    background: '#f0fdfa',
    border: '1px solid #99f6e4',
    borderRadius: 8
  }}>
    <h3>NUOVO CLIENTE</h3>

    {[
      ['company_name', 'Ragione sociale *'],
      ['customer_code', 'Codice cliente'],
      ['vat_number', 'Partita IVA'],
      ['tax_code', 'Codice fiscale'],
      ['main_email', 'Email'],
      ['main_phone', 'Telefono'],
      ['notes', 'Note']
    ].map(([field, label]) => (
      <div key={field} style={{ marginBottom: 10 }}>
        <label style={labelStyle}>{label}</label>
        <input
          style={inputStyle}
          type="text"
          value={newCustomer[field]}
          onChange={e => setNewCustomer(previous => ({
            ...previous,
            [field]: e.target.value
          }))}
          required={field === 'company_name'}
        />
      </div>
    ))}

    <button
      type="button"
      onClick={saveNewCustomer}
      disabled={savingCustomer}
      style={{
        padding: '10px 16px',
        background: '#0f766e',
        color: '#ffffff',
        border: 'none',
        borderRadius: 6,
        cursor: 'pointer'
      }}
    >
      {savingCustomer ? 'SALVATAGGIO...' : 'SALVA NUOVO CLIENTE'}
    </button>

    <button
      type="button"
      onClick={() => setShowNewCustomerForm(false)}
      style={{
        marginLeft: 8,
        padding: '10px 16px'
      }}
    >
      ANNULLA
    </button>
  </div>
)}
            </div>

            <div>
              <label style={labelStyle}>SEDE</label>
              <select
                style={inputStyle}
                value={form.site_id}
                disabled={!form.customer_id}
                onChange={e => {
                  updateForm('site_id', e.target.value);
                  updateForm('contact_id', '');
                }}
              >
                <option value="">Seleziona sede</option>
                {availableSites.map(site => (
                  <option key={site.id} value={site.id}>
                    {site.site_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={labelStyle}>REFERENTE</label>
              <select
                style={inputStyle}
                value={form.contact_id}
                disabled={!form.customer_id}
                onChange={e => updateForm('contact_id', e.target.value)}
              >
                <option value="">Seleziona referente</option>
                {availableContacts.map(contact => (
                  <option key={contact.id} value={contact.id}>
                    {contact.full_name}
                  </option>
                ))}
              </select>
            </div>

            

            <div>
              <label style={labelStyle}>IMPORTO TOTALE (€) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                style={inputStyle}
                value={form.total_amount}
                onChange={e => updateForm('total_amount', e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            <label style={labelStyle}>DESCRIZIONE OFFERTA</label>
            <textarea
              style={{ ...inputStyle, minHeight: 110 }}
              value={form.description}
              onChange={e => updateForm('description', e.target.value)}
              placeholder="Descrizione del preventivo..."
            />
          </div>

          <div style={{ marginTop: 20 }}>
            <label style={labelStyle}>CONDIZIONI COMMERCIALI</label>
            <textarea
              style={{ ...inputStyle, minHeight: 110 }}
              value={form.commercial_conditions}
              onChange={e => updateForm('commercial_conditions', e.target.value)}
              placeholder="Inserisci le condizioni commerciali..."
            />
          </div>
                    <div style={{
            marginTop: 25,
            padding: 20,
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: 10
          }}>
            <h3 style={{ marginTop: 0 }}>ALLEGATI PDF</h3>

            {!editingQuote ? (
              <p style={{ color: '#64748b' }}>
                Per allegare un PDF, salva prima il preventivo.
              </p>
            ) : (
              <>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={uploadQuoteAttachment}
                  disabled={uploadingAttachment || (permission !== 'full' && permission !== 'edit')}
                />

                {uploadingAttachment && (
                  <p>Caricamento PDF in corso...</p>
                )}

                <div style={{ marginTop: 15 }}>
                  {quoteAttachments.length === 0 ? (
                    <p style={{ color: '#64748b' }}>
                      Nessun PDF allegato.
                    </p>
                  ) : (
                    quoteAttachments.map(attachment => (
                      <div
                        key={attachment.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                          padding: 10,
                          marginBottom: 8,
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: 7
                        }}
                      >
                        <div style={{
  display: 'flex',
  flexDirection: 'column',
  gap: 5
}}>
  <strong>{attachment.file_name}</strong>

  <button
    type="button"
    onClick={() => openQuoteAttachment(attachment)}
    style={{
      padding: '7px 12px',
      background: '#2563eb',
      color: '#ffffff',
      border: 'none',
      borderRadius: 5,
      cursor: 'pointer',
      width: 'fit-content'
    }}
  >
    APRI PDF
  </button>
  <button
  type="button"
  onClick={() => deleteQuoteAttachment(attachment)}
  disabled={false}
  style={{
    padding: '7px 12px',
    background: '#dc2626',
    color: '#ffffff',
    border: 'none',
    borderRadius: 5,
    cursor: canEdit ? 'pointer' : 'not-allowed',
    width: 'fit-content',
    opacity: canEdit ? 1 : 0.5
  }}
>
  ELIMINA PDF
</button>
</div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          <div style={{
  display: 'flex',
  gap: 12,
  marginTop: 25,
  flexWrap: 'wrap',
  alignItems: 'center'
}}>
  <button
    onClick={resetForm}
    style={{
      padding: '12px 22px',
      background: '#64748b',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      cursor: 'pointer',
      fontWeight: 700
    }}
  >
    ANNULLA
  </button>
  {editingQuote && (
    <>
      <button
        onClick={() => updateQuoteOutcome('accepted')}
        style={{
          padding: '12px 18px',
          background: '#16a34a',
          color: '#ffffff',
          border: 'none',
          borderRadius: 7,
          cursor: 'pointer',
          fontWeight: 700
        }}
      >
        ACCETTATO
      </button>

      <button
        onClick={() => updateQuoteOutcome('partially_accepted')}
        style={{
          padding: '12px 18px',
          background: '#d97706',
          color: '#ffffff',
          border: 'none',
          borderRadius: 7,
          cursor: 'pointer',
          fontWeight: 700
        }}
      >
        ACCETTATO PARZIALMENTE
      </button>

      <button
        onClick={() => updateQuoteOutcome('rejected')}
        style={{
          padding: '12px 18px',
          background: '#dc2626',
          color: '#ffffff',
          border: 'none',
          borderRadius: 7,
          cursor: 'pointer',
          fontWeight: 700
        }}
      >
        RIFIUTATO
      </button>
    </>
  )}
  {editingQuote?.status === 'draft' && (
    <button
      onClick={markQuoteAsSent}
      style={{
        padding: '12px 22px',
        background: '#2563eb',
        color: '#ffffff',
        border: 'none',
        borderRadius: 7,
        cursor: 'pointer',
        fontWeight: 700
      }}
    >
      SEGNA COME INVIATO
    </button>
  )}
  {editingQuote && (
    <button
      type="button"
      onClick={deleteQuote}
      disabled={permission !== 'full' && permission !== 'edit'}
      style={{
        padding: '12px 22px',
        background: '#dc2626',
        color: '#ffffff',
        border: 'none',
        borderRadius: 7,
        cursor: 'pointer',
        fontWeight: 700
      }}
    >
      ELIMINA PREVENTIVO
    </button>
  )}
    {editingQuote && (
    <button
      type="button"
      onClick={sendQuoteEmail}
      disabled={quoteAttachments.length === 0}
      style={{
        padding: '12px 22px',
        background: '#2563eb',
        color: '#ffffff',
        border: 'none',
        borderRadius: 7,
        cursor: quoteAttachments.length === 0 ? 'not-allowed' : 'pointer',
        fontWeight: 700,
        opacity: quoteAttachments.length === 0 ? 0.5 : 1
      }}
    >
      INVIA EMAIL
    </button>
  )}
  <button
    onClick={saveQuote}
    style={{
      padding: '12px 22px',
      background: '#16a34a',
      color: '#ffffff',
      border: 'none',
      borderRadius: 7,
      cursor: 'pointer',
      fontWeight: 700
    }}
  >
    SALVA PREVENTIVO
  </button>
</div>
        </div>
      </div>
      )}
    </div>
  );
}
