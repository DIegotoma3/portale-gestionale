const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const PDFDocument = require('pdfkit');

const PORT = 4179;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (req.method !== 'POST') {
    res.writeHead(404);
    return res.end('Not found');
  }

  let body = '';

  req.on('data', chunk => {
    body += chunk;

    if (body.length > 2 * 1024 * 1024) {
      req.destroy();
    }
  });

  req.on('end', async () => {
    try {
      const data = JSON.parse(body);

      // INVIO REPORT VISITE: funzione originale
      if (req.url === '/send-report') {
        if (!data.report || !data.subject) {
          throw new Error('Dati del report mancanti.');
        }

        const folder = path.join(os.tmpdir(), 'PortaleGestionaleReports');

        fs.mkdirSync(folder, { recursive: true });

        const pdfPath = path.join(folder, 'Report_Visite_Clienti.pdf');

        const doc = new PDFDocument({
          size: 'A4',
          margins: {
            top: 50,
            bottom: 50,
            left: 50,
            right: 50
          }
        });

        const output = fs.createWriteStream(pdfPath);

        doc.pipe(output);

        doc.fontSize(20)
          .font('Helvetica-Bold')
          .text('REPORT COMMERCIALE', { align: 'center' });

        doc.moveDown(0.5);

        doc.fontSize(10)
          .font('Helvetica')
          .text('Portale Gestionale Aziendale', { align: 'center' });

        doc.moveDown(1.5);

        doc.moveTo(50, doc.y)
          .lineTo(545, doc.y)
          .stroke();

        doc.moveDown();

        doc.fontSize(10)
          .font('Helvetica')
          .text(data.report, {
            width: 495,
            lineGap: 4
          });

        doc.end();

        await new Promise((resolve, reject) => {
          output.on('finish', resolve);
          output.on('error', reject);
        });

        const scriptPath = path.join(__dirname, 'open-outlook-email.ps1');

        const powershell = spawn('powershell.exe', [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          scriptPath,
          '-PdfPath',
          pdfPath,
          '-Subject',
          data.subject,
          '-Body',
          'In allegato il report commerciale delle visite effettuate.'
        ]);

        let errorOutput = '';

        powershell.stderr.on('data', chunk => {
          errorOutput += chunk.toString();
        });

        powershell.on('close', code => {
          if (code !== 0) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({
              error: errorOutput || 'Errore apertura Outlook.'
            }));
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true }));
        });

        return;
      }

      // INVIO PREVENTIVI: allega i PDF originali
      if (req.url === '/send-quote') {
        if (!data.subject || !Array.isArray(data.attachments) || data.attachments.length === 0) {
          throw new Error('Oggetto o allegati mancanti.');
        }

        const folder = path.join(os.tmpdir(), 'PortaleGestionalePreventivi');

        fs.mkdirSync(folder, { recursive: true });

        const pdfPaths = [];

        for (let i = 0; i < data.attachments.length; i++) {
          const attachment = data.attachments[i];

          if (!attachment.url || !attachment.fileName) {
            throw new Error('Dati di un allegato mancanti.');
          }

          const fileUrl = new URL(attachment.url);

          if (fileUrl.protocol !== 'https:') {
            throw new Error('Indirizzo PDF non sicuro.');
          }

          const response = await fetch(fileUrl);

          if (!response.ok) {
            throw new Error(`Impossibile scaricare ${attachment.fileName}.`);
          }

          const buffer = Buffer.from(await response.arrayBuffer());

          if (buffer.length === 0 || buffer.subarray(0, 5).toString() !== '%PDF-') {
            throw new Error(`Il file ${attachment.fileName} non è un PDF valido.`);
          }

          const safeName = path.basename(attachment.fileName)
            .replace(/[^a-zA-Z0-9._-]/g, '_');

          const pdfPath = path.join(
            folder,
            `${Date.now()}_${i}_${safeName}`
          );

          fs.writeFileSync(pdfPath, buffer);
          pdfPaths.push(pdfPath);
        }

        const scriptPath = path.join(__dirname, 'open-outlook-email.ps1');

        const powershell = spawn('powershell.exe', [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          scriptPath,
          '-PdfPathsJson',
          JSON.stringify(pdfPaths),
          '-Subject',
          data.subject,
          '-Body',
          data.body || '',
          '-To',
          data.to || ''
        ]);

        let errorOutput = '';

        powershell.stderr.on('data', chunk => {
          errorOutput += chunk.toString();
        });

        powershell.on('close', code => {
          if (code !== 0) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({
              error: errorOutput || 'Errore apertura Outlook.'
            }));
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true }));
        });

        return;
      }

      res.writeHead(404);
      res.end('Not found');

    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Servizio Outlook attivo sulla porta ${PORT}`);
});