PORTALE GESTIONALE – PRIMA VERSIONE

1) Installa Node.js LTS da https://nodejs.org/ .
2) Estrai lo ZIP in una cartella, ad esempio C:\\PortaleGestionale.
3) Nella cartella copia .env.example e rinomina la copia in .env.local.
4) Apri .env.local con Blocco note e incolla la tua chiave anon pubblica dopo VITE_SUPABASE_ANON_KEY=. Il Project URL è già inserito.
5) Apri la cartella in Esplora file, clicca sulla barra del percorso, scrivi cmd e premi Invio.
6) Esegui: npm install
7) Poi esegui: npm run dev
8) Apri nel browser l'indirizzo indicato (normalmente http://localhost:5173).

Per fermare il server: CTRL+C nella finestra del Prompt.

STATO:
- Login Supabase e dashboard predisposti.
- Moduli applicativi per ora sono segnaposto.
- Gestione utenti: elenco e cambio stato predisposti; permessi non ancora salvati.
- Creazione collaboratori: funzione Edge di esempio inclusa ma non distribuita.
- Prima di dati reali bisogna verificare RLS, nomi delle colonne e Storage.
- NON inserire service_role o chiavi secret nel frontend. Non condividere password o chiavi private.

Prossimo passaggio: avviare il progetto e verificare insieme il collegamento. Poi allineeremo la gestione utenti allo schema effettivo del database prima di abilitarla.