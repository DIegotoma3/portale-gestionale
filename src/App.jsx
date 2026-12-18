import React, { useEffect, useState, useRef } from 'react';
import { configured, supabase } from './supabase';
import SellIn from './SellIn.jsx';
import Fatturazione from './Fatturazione.jsx';
import Visite from './Visite.jsx';
import Preventivi from './Preventivi.jsx';
import Riprezzamenti from './Riprezzamenti.jsx';
import './SellIn.css';
import Anagrafiche from './Anagrafiche.jsx';
import Trasporto from './Trasporto.jsx';
import Resi from './Resi.jsx';
const apps = [
  ['sell_in', 'SELL IN', 'Ordini e vendite'],
  ['fatturazione', 'FATTURAZIONE CLIENTI', 'Documenti e fatture'],
  ['preventivi', 'PREVENTIVI / OFFERTE', 'Offerte commerciali'],
  ['visite', 'VISITE CLIENTI', 'Pianificazione visite'],
  ['riprezzamenti', 'RIPREZZAMENTI', 'Aggiornamento prezzi'],
  ['trasporto', 'TRASPORTO', 'Gestione trasporti'],
  ['resi', 'RESI', 'Resi e rientri'],
  ['anagrafiche', 'ANAGRAFICHE', 'Clienti, sedi, referenti e prodotti']
];
export default function App() {
  const [session, S] = useState(null);
  const [profile, P] = useState(null);
  const [perms, Q] = useState({});
  const [page, setPage] = useState('home');
  const pageHistory = useRef([]);
const isHandlingBack = useRef(false);
function G(nextPage) {
  if (nextPage === page) return;

  pageHistory.current.push(page);

  window.history.pushState(
    { portalPage: nextPage },
    '',
    window.location.href
  );

  setPage(nextPage);
}
  const [email, E] = useState('');
  const [password, W] = useState('');
  const [error, X] = useState('');
  const [users, U] = useState([]);
  const [selected, T] = useState(null);
  const [busy, B] = useState(false);
const [newFirstName, setNewFirstName] = useState('');
const [newLastName, setNewLastName] = useState('');
const [newEmail, setNewEmail] = useState('');
const [newPassword, setNewPassword] = useState('');
const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      S(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      S(s);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    (async () => {
      if (!session) {
        P(null);
        Q({});
        return;
      }

      // Recupera il profilo usando la colonna corretta: user_id
      const { data: p, error: profileError } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (profileError) {
        X(profileError.message);
        return;
      }

      P(p);

      // Recupera i permessi delle applicazioni
      const { data: r, error: permissionError } = await supabase
        .from('user_app_permissions')
        .select('app_key, permission_level')
        .eq('user_id', session.user.id);

      if (permissionError) {
        X(permissionError.message);
        return;
      }

      const m = {};

      (r || []).forEach(x => {
        m[x.app_key] = x.permission_level;
      });

      Q(m);
    })();
  }, [session]);
    useEffect(() => {
    function handleBack(event) {
      const previousPage = event.state?.portalPage || 'home';
      setPage(previousPage);
    }

    window.addEventListener('popstate', handleBack);

    return () => {
      window.removeEventListener('popstate', handleBack);
    };
  }, []);

  if (!configured) {
    return (
      <div className="center">
        <section className="card">
          <h1>Configurazione iniziale</h1>
          <p>
            Crea il file <b>.env.local</b> copiando <b>.env.example</b> e
            inserisci la tua chiave anon pubblica Supabase.
            Non inserire chiavi service_role o secret.
          </p>
        </section>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="center">
        <form
          className="card"
          onSubmit={async e => {
            e.preventDefault();
            X('');

            const { data, error } = await supabase.auth.signInWithPassword({
              email,
              password
            });

            if (error) X(error.message);
            else S(data.session);
          }}
        >
          <div className="logo">PG</div>
          <small>AREA RISERVATA</small>
          <h1>Portale Gestionale</h1>
          <p>Accedi con le credenziali aziendali.</p>

          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={e => E(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={e => W(e.target.value)}
            required
          />

          {error && <p className="error">{error}</p>}

          <button>Accedi</button>
        </form>
      </div>
    );
  }

  const admin = profile?.is_super_admin === true;

  // L'amministratore principale vede tutte le applicazioni.
  const allowed = key =>
    admin || ['view', 'edit', 'full'].includes(perms[key]);

  async function loadUsers() {
    B(true);
    X('');

    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) X(error.message);
    else U(data || []);

    B(false);
  }

  async function selectUser(u) {
    T(u);
    X('');

    const { data, error } = await supabase
      .from('user_app_permissions')
      .select('app_key, permission_level')
      .eq('user_id', u.user_id);

    if (error) {
      X(error.message);
      return;
    }

    const m = {};

    (data || []).forEach(x => {
      m[x.app_key] = x.permission_level;
    });

    Q(m);
  }
async function createCollaborator(e) {
  e.preventDefault();
  X('');

  if (newPassword.length < 10) {
    X('La password deve contenere almeno 10 caratteri.');
    return;
  }

  setCreating(true);

  try {
    const { data, error } = await supabase.functions.invoke(
      'admin-create-user',
      {
        body: {
          first_name: newFirstName.trim(),
          last_name: newLastName.trim(),
          email: newEmail.trim(),
          password: newPassword
        }
      }
    );

    if (error) {
      let message = error.message || 'Errore durante la creazione.';

      try {
        const details = await error.context.json();
        if (details?.error) message = details.error;
      } catch {}

      X(message);
      return;
    }

    alert(data?.message || 'Collaboratore creato correttamente.');

    setNewFirstName('');
    setNewLastName('');
    setNewEmail('');
    setNewPassword('');

    await loadUsers();

  } catch (err) {
    X(err.message || 'Errore durante la creazione del collaboratore.');
  } finally {
    setCreating(false);
  }
}

  return (
    <div className="layout">
      <aside>
        <div className="brand">
          <b>PG</b>
          <span>PORTALE GESTIONALE</span>
        </div>

        <p className="caption">MENU PRINCIPALE</p>

        <button className="nav" onClick={() => G('home')}>
          ▦　Dashboard
        </button>

        {apps.filter(a => allowed(a[0])).map(a => (
          <button
            className="nav"
            key={a[0]}
            onClick={() => G(a[0])}
          >
            ▣　{a[1]}
          </button>
        ))}

        {admin && (
          <>
            <p className="caption">AMMINISTRAZIONE</p>
            <button
              className="nav"
              onClick={() => {
                G('users');
                loadUsers();
              }}
            >
              ♙　Gestione utenti
            </button>
          </>
        )}

        <button
          className="logout"
          onClick={() => supabase.auth.signOut()}
        >
          Esci
        </button>
      </aside>

      <main>
       <header>
  <div style={{
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12
  }}>
    <div>
      <small>AREA AZIENDALE</small>
      <h2>
        {page === 'home'
          ? 'Dashboard'
          : page === 'users'
            ? 'Gestione utenti'
            : apps.find(a => a[0] === page)?.[1]}
      </h2>
    </div>

    <div style={{
      display: 'flex',
      gap: 8,
      alignItems: 'center'
    }}>
      <button
        onClick={() => window.history.back()}
        disabled={page === 'home'}
        style={{
          padding: '10px 14px',
          background: page === 'home' ? '#e5e7eb' : '#214f82',
          color: page === 'home' ? '#9ca3af' : '#ffffff',
          border: 0,
          borderRadius: 8,
          fontSize: 12,
          fontWeight: 'bold',
          cursor: page === 'home' ? 'not-allowed' : 'pointer'
        }}
      >
        ← INDIETRO
      </button>

      <button
        onClick={() => G('home')}
        style={{
          padding: '10px 14px',
          background: '#eaf2fa',
          color: '#214f82',
          border: 0,
          borderRadius: 8,
          fontSize: 12,
          fontWeight: 'bold'
        }}
      >
        ⌂ HOME
      </button>
    </div>
  </div>
</header>

        {page === 'home' && (
          <section>
            <div className="hero">
              <small>BENVENUTO</small>
              <h1>Il tuo lavoro, in un unico spazio.</h1>
              <p>Seleziona un'applicazione per iniziare.</p>
            </div>

            <h3>Applicazioni</h3>

            <div className="grid">
              {apps.filter(a => allowed(a[0])).map(a => (
                <button
                  className="tile"
                  key={a[0]}
                  onClick={() => G(a[0])}
                >
                  <b>{a[1]}</b>
                  <p>{a[2]}</p>
                  <small>Apri applicazione →</small>
                </button>
              ))}
            </div>
          </section>
        )}

        {page === 'sell_in' && (
          <section className="sellin-section">
            <SellIn permission={admin ? 'full' : (perms.sell_in || 'none')} />
          </section>
        )}

               {page === 'fatturazione' && (
  <section className="sellin-section">
    <Fatturazione permission={admin ? 'full' : (perms.fatturazione || 'none')} />
  </section>
)}

{page === 'visite' && (
  <section className="sellin-section">
    <Visite permission={admin ? 'full' : (perms.visite || 'none')} />
  </section>
)}
{page === 'preventivi' && (
  <section className="sellin-section">
    <Preventivi permission={admin ? 'full' : (perms.preventivi || 'none')} />
  </section>
)}
{page === 'riprezzamenti' && (
  <section className="sellin-section">
    <Riprezzamenti permission={admin ? 'full' : (perms.riprezzamenti || 'none')} />
  </section>
)}
{page === 'anagrafiche' && (
  <section className="sellin-section">
    <Anagrafiche permission={admin ? 'full' : (perms.anagrafiche || 'none')} />
  </section>
)}
{page === 'trasporto' && (
  <section className="sellin-section">
    <Trasporto permission={admin ? 'full' : (perms.trasporto || 'none')} />
  </section>
)}
{page === 'resi' && (
  <section className="sellin-section">
    <Resi permission={admin ? 'full' : (perms.resi || 'none')} />
  </section>
)}

{page !== 'home' &&
page !== 'riprezzamenti' &&
 page !== 'users' &&
 page !== 'sell_in' &&
 page !== 'fatturazione' &&
 page !== 'visite' &&
page !== 'anagrafiche' &&
page !== 'trasporto' &&
page !== 'resi' && (
  <section className="card">
    <h1>{apps.find(a => a[0] === page)?.[1]}</h1>
    <p>
      Modulo predisposto. Le funzioni operative verranno sviluppate
      e collegate progressivamente al database centrale.
    </p>
    <button onClick={() => G('home')}>
      Torna alla dashboard
    </button>
  </section>
)}

        {page === 'users' && admin && (
          <section>
            <h1>Gestione utenti</h1>
            <p>Elenco utenti e configurazione autorizzazioni.</p>

            {error && <p className="error">{error}</p>}

            <div className="columns">
              <div className="card">
                <h3>Utenti registrati</h3>

                <button className="light" onClick={loadUsers}>
                  Aggiorna elenco
                </button>

                {busy ? 'Caricamento…' : users.map(u => (
                  <div className="user" key={u.user_id}>
                    <button
                      className="link"
                      onClick={() => selectUser(u)}
                    >
                      {u.full_name ||
                        [u.first_name, u.last_name].filter(Boolean).join(' ') ||
                        u.email}
                    </button>

                    <span>{u.is_active ? 'Attivo' : 'Disattivato'}</span>

                    <button
                      className="light"
                      onClick={async () => {
                        const { error } = await supabase
                          .from('user_profiles')
                          .update({ is_active: !u.is_active })
                          .eq('user_id', u.user_id);

                        if (error) X(error.message);
                        else loadUsers();
                      }}
                    >
                      {u.is_active ? 'Disattiva' : 'Attiva'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="card">
                <h3>Permessi applicazioni</h3>

                {selected ? (
                  <>
                    <b>
                      {selected.full_name ||
                        [selected.first_name, selected.last_name]
                          .filter(Boolean).join(' ') ||
                        selected.email}
                    </b>

                    {apps.map(a => (
                      <label className="perm" key={a[0]}>
                        {a[1]}

                        <select
                          value={perms[a[0]] || 'none'}
                          onChange={e =>
                            Q({ ...perms, [a[0]]: e.target.value })
                          }
                        >
                          <option value="none">Nessun accesso</option>
                          <option value="view">Sola visualizzazione</option>
                          <option value="edit">Inserimento / modifica</option>
                          <option value="full">Accesso completo</option>
                        </select>
                      </label>
                    ))}
                    
<button
  onClick={async () => {
    if (!selected) return;

    X('');

    const rows = apps.map(a => ({
      user_id: selected.user_id,
      app_key: a[0],
      permission_level: perms[a[0]] || 'none',
      updated_by: session.user.id,
      updated_at: new Date().toISOString()
    }));

    const { error } = await supabase
      .from('user_app_permissions')
      .upsert(rows, {
        onConflict: 'user_id,app_key'
      });

    if (error) {
      X('Errore nel salvataggio: ' + error.message);
    } else {
      alert('Permessi salvati correttamente!');
    }
  }}
>
  Salva permessi
</button>
                  </>
                ) : (
                  <p>Seleziona un utente dall'elenco.</p>
                )}
              </div>
            </div>

          <div className="card">
  <h3>Crea nuovo collaboratore</h3>

  <form onSubmit={createCollaborator}>
    <label>Nome</label>
    <input
      type="text"
      value={newFirstName}
      onChange={e => setNewFirstName(e.target.value)}
      required
    />

    <label>Cognome</label>
    <input
      type="text"
      value={newLastName}
      onChange={e => setNewLastName(e.target.value)}
      required
    />

    <label>Email aziendale</label>
    <input
      type="email"
      value={newEmail}
      onChange={e => setNewEmail(e.target.value)}
      required
    />

    <label>Password iniziale (almeno 10 caratteri)</label>
    <input
      type="password"
      value={newPassword}
      onChange={e => setNewPassword(e.target.value)}
      minLength={10}
      required
    />

    <button type="submit" disabled={creating}>
      {creating ? 'Creazione in corso...' : 'Crea collaboratore'}
    </button>
  </form>
</div>
          </section>
        )}
      </main>
    </div>
  );
}	
