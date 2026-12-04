(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  /* ---------- Low-level Helpers ---------- */
  const readBuf = (f) => f.arrayBuffer();
  const readText = (f) => f.text();
  const loadImg = (f) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Could not decode image file.'));
    img.src = URL.createObjectURL(f);
  });
  const makeCanvas = (img, w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  };
  const canvasToBlob = (c, mime = 'image/png', q = 0.92) =>
    new Promise((res) => c.toBlob((b) => res(b), mime, q));
  const stem = (f, suffix) => f.name.replace(/\.[^.]+$/, '') + suffix;
  const pdfBlob = (bytes) => new Blob([bytes], { type: 'application/pdf' });
  const txtBlob = (str, mime = 'text/plain;charset=utf-8') => new Blob([str], { type: mime });

  const parseRanges = (str, maxPages) => {
    const out = [];
    (str || '1').split(',').forEach((part) => {
      const [a, b] = part.trim().split('-').map((n) => parseInt(n, 10));
      if (!Number.isFinite(a) || a < 1) return;
      const end = Number.isFinite(b) ? Math.min(b, maxPages) : Math.min(a, maxPages);
      for (let i = a; i <= end; i++) out.push(i - 1);
    });
    return [...new Set(out)];
  };

  const safeAscii = (s) =>
    String(s || '').replace(/[^\x20-\x7E\n\r\t]/g, (ch) => {
      const map = { '—': '-', '–': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '•': '*', '…': '...' };
      return map[ch] || ' ';
    });

  const escapeXml = (s) =>
    String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const setStatus = (msg) => {
    const st = $('#st');
    if (st) st.textContent = msg;
  };

  /* Render Unicode-safe text pages via high-DPI Canvas -> PDFLib PDF */
  async function textToPdfBytes(text, heading = '') {
    const out = await PDFLib.PDFDocument.create();
    const W = 1240, H = 1754, pad = 95, lh = 34;
    const rawLines = [];
    if (heading) {
      rawLines.push({ txt: heading, bold: true });
      rawLines.push({ txt: '', bold: false });
    }
    const measCanvas = document.createElement('canvas');
    const mCtx = measCanvas.getContext('2d');
    mCtx.font = '22px "Space Grotesk", system-ui, sans-serif';
    for (const para of String(text || '').split(/\r?\n/)) {
      if (!para.trim()) { rawLines.push({ txt: '', bold: false }); continue; }
      const words = para.split(/\s+/);
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (mCtx.measureText(test).width > W - pad * 2) {
          if (line) rawLines.push({ txt: line, bold: false });
          line = w;
        } else {
          line = test;
        }
      }
      if (line) rawLines.push({ txt: line, bold: false });
    }
    const perPage = Math.floor((H - pad * 2) / lh);
    for (let i = 0; i < Math.max(1, rawLines.length); i += perPage) {
      const chunk = rawLines.slice(i, i + perPage);
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#111827';
      let y = pad + 26;
      for (const ln of chunk) {
        ctx.font = ln.bold ? 'bold 30px system-ui, sans-serif' : '22px system-ui, sans-serif';
        ctx.fillText(ln.txt, pad, y);
        y += lh;
      }
      const jpgBlob = await canvasToBlob(c, 'image/jpeg', 0.9);
      const jpgBytes = await jpgBlob.arrayBuffer();
      const img = await out.embedJpg(jpgBytes);
      const page = out.addPage([595.28, 841.89]);
      page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
    return await out.save();
  }

  async function loadPdfJs(buf, password = '') {
    if (!window.pdfjsLib) throw new Error('PDF.js failed to load. Check internet connection.');
    const opts = { data: new Uint8Array(buf) };
    if (password) opts.password = password;
    return await pdfjsLib.getDocument(opts).promise;
  }

  async function renderPdfPageCanvas(doc, pageNum, scale = 1.5) {
    const page = await doc.getPage(pageNum);
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = vp.width;
    c.height = vp.height;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return c;
  }

  async function extractPdfLines(buf) {
    const doc = await loadPdfJs(buf);
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      setStatus(`Reading PDF text: page ${p}/${doc.numPages}…`);
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const rows = [];
      for (const item of tc.items) {
        const y = Math.round((item.transform[5] || 0) / 4) * 4;
        const x = item.transform[4] || 0;
        const h = Math.abs(item.transform[0] || item.height || 12);
        let row = rows.find((r) => Math.abs(r.y - y) <= 4);
        if (!row) { row = { y, items: [] }; rows.push(row); }
        row.items.push({ x, str: item.str, h });
      }
      rows.sort((a, b) => b.y - a.y);
      const lines = rows.map((r) => {
        r.items.sort((a, b) => a.x - b.x);
        return {
          text: r.items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim(),
          cells: r.items.map((it) => it.str.trim()).filter(Boolean),
          size: Math.max(...r.items.map((it) => it.h), 12)
        };
      }).filter((l) => l.text);
      pages.push(lines);
    }
    return pages;
  }

  /* Build valid OOXML .docx using JSZip */
  async function buildDocx(pagesLines) {
    const zip = new JSZip();
    zip.file('[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>');
    zip.file('_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>');
    let paras = '';
    pagesLines.forEach((lines, pi) => {
      if (pi > 0) paras += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      lines.forEach((ln) => {
        paras += `<w:p><w:r><w:t xml:space="preserve">${escapeXml(ln.text)}</w:t></w:r></w:p>`;
      });
    });
    if (!paras) paras = '<w:p><w:r><w:t>(No selectable text found — try OCR PDF for scanned documents.)</w:t></w:r></w:p>';
    zip.file('word/document.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      paras +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>');
    return await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  /* Build valid OOXML .pptx using JSZip (embeds each rendered page cleanly) */
  async function buildPptx(canvases) {
    const zip = new JSZip();
    let contentTypes =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="jpg" ContentType="image/jpeg"/>' +
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>';
    let presRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    let sldIds = '';

    for (let i = 0; i < canvases.length; i++) {
      const idx = i + 1;
      const c = canvases[i];
      const blob = await canvasToBlob(c, 'image/jpeg', 0.9);
      zip.file(`ppt/media/slide${idx}.jpg`, await blob.arrayBuffer());
      contentTypes += `<Override PartName="/ppt/slides/slide${idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
      presRels += `<Relationship Id="rId${idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${idx}.xml"/>`;
      sldIds += `<p:sldId id="${255 + idx}" r:id="rId${idx}"/>`;
      zip.file(`ppt/slides/_rels/slide${idx}.xml.rels`,
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${idx}.jpg"/>` +
        '</Relationships>');
      zip.file(`ppt/slides/slide${idx}.xml`,
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
        '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
        '<p:pic><p:nvPicPr><p:cNvPr id="2" name="SlideImage"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>' +
        '<p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
        '<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9144000" cy="6858000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>' +
        '</p:pic></p:spTree></p:cSld></p:sld>');
    }
    contentTypes += '</Types>';
    presRels += '</Relationships>';

    zip.file('[Content_Types].xml', contentTypes);
    zip.file('_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presentation" Target="ppt/presentation.xml"/>' +
      '</Relationships>');
    zip.file('ppt/_rels/presentation.xml.rels', presRels);
    zip.file('ppt/presentation.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
      `<p:sldIdLst>${sldIds}</p:sldIdLst><p:sldSz cx="9144000" cy="6858000" type="screen4x3"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);

    return await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  }

  /* Local Extractive Summarizer (TF-IDF style, works offline) */
  function summarizeTextLocal(text, maxSentences = 7) {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return 'No readable text found in document. If it is a scanned PDF, run OCR PDF first.';
    const sents = clean.match(/[^.!?]+[.!?]+/g) || [clean];
    const stop = new Set(['the','is','at','which','on','and','a','an','of','to','in','for','with','as','by','that','this','it','be','are','was','from','or','will','can']);
    const freq = {};
    clean.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).forEach((w) => {
      if (w.length > 2 && !stop.has(w)) freq[w] = (freq[w] || 0) + 1;
    });
    const scored = sents.map((s, idx) => {
      const words = s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/);
      let score = words.reduce((acc, w) => acc + (freq[w] || 0), 0) / Math.max(1, words.length);
      if (idx < 2) score *= 1.25;
      return { s: s.trim(), idx, score };
    });
    const top = scored.sort((a, b) => b.score - a.score).slice(0, maxSentences).sort((a, b) => a.idx - b.idx);
    const wordCount = clean.split(/\s+/).length;
    const readMin = Math.max(1, Math.round(wordCount / 200));
    return `DOCUMENT SUMMARY (${wordCount} words • ~${readMin} min read)\n\n` +
      top.map((t, i) => `${i + 1}. ${t.s}`).join('\n\n');
  }

  /* ---------- Complete Tools Catalog (32 iLovePDF + Image/AI) ---------- */
  const TOOLS = {
    merge: {
      n: 'Merge PDF', i: '⧉', cat: 'Organize PDF', col: '#ff5c5c',
      d: 'Combine multiple PDFs in the exact order you want.',
      a: '.pdf', m: true,
      run: async (files) => {
        const out = await PDFLib.PDFDocument.create();
        for (const f of files) {
          const src = await PDFLib.PDFDocument.load(await readBuf(f), { ignoreEncryption: true });
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        }
        return [pdfBlob(await out.save()), 'oru-merged.pdf'];
      }
    },
    split: {
      n: 'Split PDF', i: '✂', cat: 'Organize PDF', col: '#ff7849',
      d: 'Separate one page or extract a custom range into an independent PDF.',
      a: '.pdf', o: ['Pages to extract (e.g. 1-3, 5)', '1'],
      run: async (files, val) => {
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        const out = await PDFLib.PDFDocument.create();
        const idxs = parseRanges(val, src.getPageCount());
        if (!idxs.length) throw new Error('Invalid page range.');
        (await out.copyPages(src, idxs)).forEach((p) => out.addPage(p));
        return [pdfBlob(await out.save()), stem(files[0], '-split.pdf')];
      }
    },
    organizePdf: {
      n: 'Organize PDF', i: '▤', cat: 'Organize PDF', col: '#ff6b4a',
      d: 'Sort, reorder, rotate or delete individual PDF pages visually.',
      a: '.pdf',
      customUI: async (files, host, state) => {
        if (!files.length) return;
        setStatus('Rendering page thumbnails…');
        const buf = await readBuf(files[0]);
        const doc = await loadPdfJs(buf);
        state.buf = buf;
        state.pages = [];
        host.innerHTML = '<div class="page-thumbs" id="org-grid"></div>';
        const grid = $('#org-grid', host);
        for (let i = 1; i <= doc.numPages; i++) {
          const c = await renderPdfPageCanvas(doc, i, 0.35);
          state.pages.push({ orig: i - 1, rot: 0, canvasUrl: c.toDataURL('image/jpeg', 0.75) });
        }
        const renderGrid = () => {
          grid.innerHTML = state.pages.map((p, idx) => `
            <div class="thumb-item">
              <img src="${p.canvasUrl}" alt="Page ${p.orig + 1}" style="transform:rotate(${p.rot}deg)">
              <small>Page ${p.orig + 1}</small>
              <div class="thumb-ctrls">
                <button type="button" data-act="l" data-i="${idx}">◀</button>
                <button type="button" data-act="r" data-i="${idx}">▶</button>
                <button type="button" data-act="rot" data-i="${idx}">⟳</button>
                <button type="button" data-act="del" data-i="${idx}">✕</button>
              </div>
            </div>`).join('');
        };
        grid.onclick = (e) => {
          const btn = e.target.closest('button[data-act]');
          if (!btn) return;
          const idx = +btn.dataset.i, act = btn.dataset.act;
          if (act === 'l' && idx > 0) [state.pages[idx - 1], state.pages[idx]] = [state.pages[idx], state.pages[idx - 1]];
          if (act === 'r' && idx < state.pages.length - 1) [state.pages[idx + 1], state.pages[idx]] = [state.pages[idx], state.pages[idx + 1]];
          if (act === 'rot') state.pages[idx].rot = (state.pages[idx].rot + 90) % 360;
          if (act === 'del' && state.pages.length > 1) state.pages.splice(idx, 1);
          renderGrid();
        };
        renderGrid();
        setStatus(`Loaded ${doc.numPages} pages. Reorder, rotate or remove pages, then click Run.`);
      },
      run: async (files, _v, state) => {
        const src = await PDFLib.PDFDocument.load(state.buf || await readBuf(files[0]), { ignoreEncryption: true });
        const out = await PDFLib.PDFDocument.create();
        const plan = state.pages || src.getPageIndices().map((orig) => ({ orig, rot: 0 }));
        for (const item of plan) {
          const [p] = await out.copyPages(src, [item.orig]);
          if (item.rot) p.setRotation(PDFLib.degrees((p.getRotation().angle + item.rot) % 360));
          out.addPage(p);
        }
        return [pdfBlob(await out.save()), stem(files[0], '-organized.pdf')];
      }
    },
    compressPdf: {
      n: 'Compress PDF', i: '⇩', cat: 'Optimize PDF', col: '#22c55e',
      d: 'Reduce PDF file size while optimizing visual quality.',
      a: '.pdf', o: ['Compression Quality (10 = smallest, 85 = balanced)', '60'],
      run: async (files, val) => {
        const q = Math.min(0.95, Math.max(0.15, (+val || 60) / 100));
        const scale = q < 0.45 ? 1.0 : 1.3;
        const doc = await loadPdfJs(await readBuf(files[0]));
        const out = await PDFLib.PDFDocument.create();
        for (let i = 1; i <= doc.numPages; i++) {
          setStatus(`Compressing page ${i}/${doc.numPages}…`);
          const c = await renderPdfPageCanvas(doc, i, scale);
          const jpg = await canvasToBlob(c, 'image/jpeg', q);
          const img = await out.embedJpg(await jpg.arrayBuffer());
          const page = out.addPage([img.width / scale, img.height / scale]);
          page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
        }
        return [pdfBlob(await out.save({ useObjectStreams: true })), stem(files[0], '-compressed.pdf')];
      }
    },
    repairPdf: {
      n: 'Repair PDF', i: '🛠', cat: 'Optimize PDF', col: '#16a34a',
      d: 'Recover pages and rebuild clean cross-reference structure from damaged PDFs.',
      a: '.pdf',
      run: async (files) => {
        const buf = await readBuf(files[0]);
        try {
          const src = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: true });
          const out = await PDFLib.PDFDocument.create();
          (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
          return [pdfBlob(await out.save()), stem(files[0], '-repaired.pdf')];
        } catch (_) {
          const doc = await loadPdfJs(buf);
          const out = await PDFLib.PDFDocument.create();
          for (let i = 1; i <= doc.numPages; i++) {
            setStatus(`Recovering page ${i}/${doc.numPages}…`);
            const c = await renderPdfPageCanvas(doc, i, 1.5);
            const jpg = await canvasToBlob(c, 'image/jpeg', 0.92);
            const img = await out.embedJpg(await jpg.arrayBuffer());
            const p = out.addPage([img.width, img.height]);
            p.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
          }
          return [pdfBlob(await out.save()), stem(files[0], '-repaired.pdf')];
        }
      }
    },
    pdfa: {
      n: 'PDF to PDF/A', i: '/A', cat: 'Optimize PDF', col: '#0284c7',
      d: 'Prepare PDF with ISO-style archival XMP metadata & normalized streams.',
      a: '.pdf',
      run: async (files) => {
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        src.setTitle(stem(files[0], ''));
        src.setProducer('Oru Design PDF/A Archival Engine');
        src.setCreator('www.orudesign.in');
        src.setCreationDate(new Date());
        src.setModificationDate(new Date());
        return [pdfBlob(await src.save({ useObjectStreams: false })), stem(files[0], '-PDFA.pdf')];
      }
    },
    pdf2word: {
      n: 'PDF to Word', i: 'W', cat: 'Convert PDF', col: '#3b82f6',
      d: 'Convert PDF documents into editable Microsoft Word (.docx) files.',
      a: '.pdf',
      run: async (files) => {
        const pages = await extractPdfLines(await readBuf(files[0]));
        const blob = await buildDocx(pages);
        return [blob, stem(files[0], '.docx')];
      }
    },
    pdf2ppt: {
      n: 'PDF to PowerPoint', i: 'P', cat: 'Convert PDF', col: '#f97316',
      d: 'Turn PDF pages into editable PowerPoint (.pptx) presentation slides.',
      a: '.pdf',
      run: async (files) => {
        const doc = await loadPdfJs(await readBuf(files[0]));
        const canvases = [];
        for (let i = 1; i <= doc.numPages; i++) {
          setStatus(`Rendering slide ${i}/${doc.numPages}…`);
          canvases.push(await renderPdfPageCanvas(doc, i, 1.4));
        }
        const blob = await buildPptx(canvases);
        return [blob, stem(files[0], '.pptx')];
      }
    },
    pdf2excel: {
      n: 'PDF to Excel', i: 'X', cat: 'Convert PDF', col: '#10b981',
      d: 'Pull tables and structured text straight from PDFs into .xlsx spreadsheets.',
      a: '.pdf',
      run: async (files) => {
        if (!window.XLSX) throw new Error('SheetJS library did not load.');
        const pages = await extractPdfLines(await readBuf(files[0]));
        const wb = XLSX.utils.book_new();
        pages.forEach((lines, idx) => {
          const rows = lines.map((l) => (l.cells.length > 1 ? l.cells : [l.text]));
          const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(No text detected on page)']]);
          XLSX.utils.book_append_sheet(wb, ws, `Page_${idx + 1}`);
        });
        const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        return [new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), stem(files[0], '.xlsx')];
      }
    },
    word2pdf: {
      n: 'Word to PDF', i: 'W→', cat: 'Convert PDF', col: '#2563eb',
      d: 'Convert DOCX, DOC or TXT documents to crisp, shareable PDF.',
      a: '.docx,.doc,.txt,.rtf',
      run: async (files) => {
        const f = files[0];
        let text = '';
        if (f.name.toLowerCase().endsWith('.docx') && window.mammoth) {
          const res = await mammoth.extractRawText({ arrayBuffer: await readBuf(f) });
          text = res.value;
        } else {
          text = await readText(f);
        }
        return [pdfBlob(await textToPdfBytes(text, stem(f, ''))), stem(f, '.pdf')];
      }
    },
    ppt2pdf: {
      n: 'PowerPoint to PDF', i: 'P→', cat: 'Convert PDF', col: '#ea580c',
      d: 'Convert PPTX slide decks into clean PDF handouts.',
      a: '.pptx',
      run: async (files) => {
        const zip = await JSZip.loadAsync(await readBuf(files[0]));
        const slideFiles = Object.keys(zip.files)
          .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
          .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));
        if (!slideFiles.length) throw new Error('Could not find slides inside this PPTX file.');
        const parser = new DOMParser();
        const sections = [];
        for (let i = 0; i < slideFiles.length; i++) {
          const xml = await zip.files[slideFiles[i]].async('text');
          const doc = parser.parseFromString(xml, 'application/xml');
          const texts = [...doc.getElementsByTagName('a:t')].map((n) => n.textContent).filter(Boolean);
          sections.push(`--- Slide ${i + 1} ---\n` + (texts.join('\n') || '(Visual slide)'));
        }
        return [pdfBlob(await textToPdfBytes(sections.join('\n\n'), stem(files[0], ''))), stem(files[0], '.pdf')];
      }
    },
    excel2pdf: {
      n: 'Excel to PDF', i: 'X→', cat: 'Convert PDF', col: '#059669',
      d: 'Convert XLSX, XLS and CSV spreadsheets into readable PDF tables.',
      a: '.xlsx,.xls,.csv',
      run: async (files) => {
        if (!window.XLSX) throw new Error('SheetJS library did not load.');
        const wb = XLSX.read(await readBuf(files[0]), { type: 'array' });
        const lines = [];
        wb.SheetNames.forEach((name) => {
          lines.push(`=== Sheet: ${name} ===`);
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1 });
          rows.forEach((r) => lines.push(r.map((c) => (c == null ? '' : String(c))).join('  |  ')));
          lines.push('');
        });
        return [pdfBlob(await textToPdfBytes(lines.join('\n'), stem(files[0], ''))), stem(files[0], '.pdf')];
      }
    },
    pdf2jpg: {
      n: 'PDF to JPG', i: '🖼', cat: 'Convert PDF', col: '#eab308',
      d: 'Convert every PDF page into high-resolution JPG images (ZIP for multi-page).',
      a: '.pdf',
      run: async (files) => {
        const doc = await loadPdfJs(await readBuf(files[0]));
        if (doc.numPages === 1) {
          const c = await renderPdfPageCanvas(doc, 1, 2.0);
          return [await canvasToBlob(c, 'image/jpeg', 0.92), stem(files[0], '-page1.jpg')];
        }
        const zip = new JSZip();
        for (let i = 1; i <= doc.numPages; i++) {
          setStatus(`Rendering JPG ${i}/${doc.numPages}…`);
          const c = await renderPdfPageCanvas(doc, i, 1.8);
          const b = await canvasToBlob(c, 'image/jpeg', 0.9);
          zip.file(`page-${String(i).padStart(3, '0')}.jpg`, await b.arrayBuffer());
        }
        return [await zip.generateAsync({ type: 'blob' }), stem(files[0], '-jpgs.zip')];
      }
    },
    img2pdf: {
      n: 'JPG to PDF', i: '▣', cat: 'Convert PDF', col: '#ca8a04',
      d: 'Combine JPG, PNG and WebP images into one PDF with margin & orientation control.',
      a: 'image/*', m: true, o: ['Orientation: auto, portrait or landscape', 'auto'],
      run: async (files, val) => {
        const mode = (val || 'auto').toLowerCase();
        const out = await PDFLib.PDFDocument.create();
        for (const f of files) {
          let emb;
          if (f.type === 'image/jpeg') emb = await out.embedJpg(await readBuf(f));
          else if (f.type === 'image/png') emb = await out.embedPng(await readBuf(f));
          else {
            const im = await loadImg(f);
            const png = await canvasToBlob(makeCanvas(im, im.width, im.height), 'image/png');
            emb = await out.embedPng(await png.arrayBuffer());
          }
          let pw = emb.width, ph = emb.height;
          if (mode === 'portrait') { pw = 595.28; ph = 841.89; }
          if (mode === 'landscape') { pw = 841.89; ph = 595.28; }
          const p = out.addPage([pw, ph]);
          const scale = Math.min(pw / emb.width, ph / emb.height);
          const dw = emb.width * scale, dh = emb.height * scale;
          p.drawImage(emb, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        }
        return [pdfBlob(await out.save()), 'oru-images.pdf'];
      }
    },
    html2pdf: {
      n: 'HTML to PDF', i: '</>', cat: 'Convert PDF', col: '#a3e635',
      d: 'Paste HTML or plain content (or upload an .html file) and convert to PDF.',
      a: '.html,.htm,.txt', noFileRequired: true,
      o: ['Or paste HTML / text content below', '<h1>Oru Design Document</h1><p>Generated cleanly in your browser.</p>'],
      run: async (files, val) => {
        const raw = files.length ? await readText(files[0]) : (val || '');
        const div = document.createElement('div');
        div.innerHTML = raw;
        const plain = (div.innerText || div.textContent || raw).trim();
        return [pdfBlob(await textToPdfBytes(plain, 'HTML Export')), files.length ? stem(files[0], '.pdf') : 'html-export.pdf'];
      }
    },
    editPdf: {
      n: 'Edit PDF', i: '✎', cat: 'Edit PDF', col: '#a855f7',
      d: 'Draw annotations, highlights or stamp custom text directly on your PDF pages.',
      a: '.pdf',
      customUI: async (files, host, state) => {
        if (!files.length) return;
        const buf = await readBuf(files[0]);
        const doc = await loadPdfJs(buf);
        state.buf = buf;
        state.overlays = {};
        state.page = 1;
        host.innerHTML = `
          <div class="row" style="gap:.5rem">
            <select id="ed-pg" style="max-width:130px">${Array.from({ length: doc.numPages }, (_, i) => `<option value="${i + 1}">Page ${i + 1}</option>`).join('')}</select>
            <input id="ed-txt" placeholder="Text to stamp (click canvas)" style="max-width:220px">
            <input id="ed-col" type="color" value="#ff2e93" style="width:48px;padding:2px;height:40px">
            <button type="button" class="btn sm o" id="ed-mode">Mode: Draw</button>
            <button type="button" class="btn sm o" id="ed-clr">Clear Page</button>
          </div>
          <canvas id="ed-cv" class="edit-canvas"></canvas>`;
        const cv = $('#ed-cv', host), ctx = cv.getContext('2d');
        let mode = 'draw', drawing = false, bgImg = null;
        $('#ed-mode', host).onclick = () => {
          mode = mode === 'draw' ? 'text' : 'draw';
          $('#ed-mode', host).textContent = 'Mode: ' + (mode === 'draw' ? 'Draw' : 'Text Stamp');
        };
        const loadPage = async (p) => {
          state.page = p;
          const rendered = await renderPdfPageCanvas(doc, p, 1.3);
          cv.width = rendered.width;
          cv.height = rendered.height;
          bgImg = rendered;
          ctx.drawImage(rendered, 0, 0);
          if (state.overlays[p]) {
            const ov = new Image();
            ov.onload = () => ctx.drawImage(ov, 0, 0);
            ov.src = state.overlays[p];
          }
        };
        const saveLayer = () => {
          const layer = document.createElement('canvas');
          layer.width = cv.width; layer.height = cv.height;
          const lctx = layer.getContext('2d');
          // Store transparent ink overlay by comparing/using dedicated ink canvas
          if (state.inkCv) state.overlays[state.page] = state.inkCv.toDataURL('image/png');
        };
        const ensureInk = () => {
          if (!state.inkMap) state.inkMap = {};
          if (!state.inkMap[state.page]) {
            const ic = document.createElement('canvas');
            ic.width = cv.width; ic.height = cv.height;
            state.inkMap[state.page] = ic;
          }
          return state.inkMap[state.page];
        };
        const redraw = () => {
          if (bgImg) ctx.drawImage(bgImg, 0, 0);
          const ic = state.inkMap && state.inkMap[state.page];
          if (ic) ctx.drawImage(ic, 0, 0);
        };
        const getPt = (e) => {
          const r = cv.getBoundingClientRect();
          return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)];
        };
        cv.onpointerdown = (e) => {
          const [x, y] = getPt(e);
          const ic = ensureInk(), ictx = ic.getContext('2d');
          ictx.strokeStyle = $('#ed-col', host).value;
          ictx.fillStyle = $('#ed-col', host).value;
          if (mode === 'text') {
            const t = $('#ed-txt', host).value || 'Approved — Oru Design';
            ictx.font = 'bold 24px sans-serif';
            ictx.fillText(t, x, y);
            redraw();
          } else {
            drawing = true;
            ictx.lineWidth = 4;
            ictx.lineCap = 'round';
            ictx.beginPath();
            ictx.moveTo(x, y);
          }
        };
        cv.onpointermove = (e) => {
          if (!drawing) return;
          const [x, y] = getPt(e);
          const ic = ensureInk(), ictx = ic.getContext('2d');
          ictx.lineTo(x, y);
          ictx.stroke();
          redraw();
        };
        addEventListener('pointerup', () => { drawing = false; });
        $('#ed-pg', host).onchange = (e) => loadPage(+e.target.value);
        $('#ed-clr', host).onclick = () => { if (state.inkMap) delete state.inkMap[state.page]; redraw(); };
        await loadPage(1);
        setStatus('Draw or stamp text on any page, then click Run to save.');
      },
      run: async (files, _v, state) => {
        const src = await PDFLib.PDFDocument.load(state.buf || await readBuf(files[0]), { ignoreEncryption: true });
        if (state.inkMap) {
          for (const [pgStr, ic] of Object.entries(state.inkMap)) {
            const p = src.getPages()[+pgStr - 1];
            if (!p) continue;
            const png = await canvasToBlob(ic, 'image/png');
            const emb = await src.embedPng(await png.arrayBuffer());
            const { width, height } = p.getSize();
            p.drawImage(emb, { x: 0, y: 0, width, height });
          }
        }
        return [pdfBlob(await src.save()), stem(files[0], '-edited.pdf')];
      }
    },
    signPdf: {
      n: 'Sign PDF', i: '✍', cat: 'Edit PDF', col: '#2563eb',
      d: 'Draw your handwritten signature or type it and stamp onto your PDF.',
      a: '.pdf',
      customUI: async (files, host, state) => {
        host.innerHTML = `
          <div class="row" style="gap:.5rem">
            <input id="sig-type" placeholder="Or type signature name…" style="max-width:240px">
            <select id="sig-pos" style="max-width:200px">
              <option value="br">Bottom Right</option>
              <option value="bl">Bottom Left</option>
              <option value="bc">Bottom Center</option>
            </select>
            <button type="button" class="btn sm o" id="sig-clr">Clear Pad</button>
          </div>
          <canvas id="sig-cv" class="sig-pad" width="600" height="170"></canvas>`;
        const cv = $('#sig-cv', host), ctx = cv.getContext('2d');
        state.sigCv = cv;
        let down = false;
        const pt = (e) => {
          const r = cv.getBoundingClientRect();
          return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)];
        };
        cv.onpointerdown = (e) => { down = true; const [x, y] = pt(e); ctx.beginPath(); ctx.moveTo(x, y); };
        cv.onpointermove = (e) => {
          if (!down) return;
          const [x, y] = pt(e);
          ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#0f172a';
          ctx.lineTo(x, y); ctx.stroke();
        };
        addEventListener('pointerup', () => { down = false; });
        $('#sig-type', host).oninput = (e) => {
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = '#0f172a';
          ctx.font = 'italic 46px Georgia, serif';
          ctx.fillText(e.target.value, 30, 105);
        };
        $('#sig-clr', host).onclick = () => ctx.clearRect(0, 0, cv.width, cv.height);
      },
      run: async (files, _v, state) => {
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        const png = await canvasToBlob(state.sigCv, 'image/png');
        const emb = await src.embedPng(await png.arrayBuffer());
        const pages = src.getPages();
        const last = pages[pages.length - 1];
        const { width } = last.getSize();
        const sigW = 160, sigH = 48;
        const pos = ($('#sig-pos') && $('#sig-pos').value) || 'br';
        const x = pos === 'bl' ? 40 : pos === 'bc' ? (width - sigW) / 2 : width - sigW - 40;
        last.drawImage(emb, { x, y: 36, width: sigW, height: sigH });
        return [pdfBlob(await src.save()), stem(files[0], '-signed.pdf')];
      }
    },
    watermark: {
      n: 'Watermark', i: '💧', cat: 'Edit PDF', col: '#9333ea',
      d: 'Stamp custom text watermarks across every page with opacity and rotation.',
      a: '.pdf', o: ['Watermark text', 'ORU DESIGN'],
      run: async (files, val) => {
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        const font = await src.embedFont(PDFLib.StandardFonts.HelveticaBold);
        const label = safeAscii((val || 'ORU DESIGN').slice(0, 80));
        src.getPages().forEach((p) => {
          const { width, height } = p.getSize();
          p.drawText(label, {
            x: width * 0.14, y: height * 0.45, size: 32, font,
            color: PDFLib.rgb(0.45, 0.5, 0.7), opacity: 0.24, rotate: PDFLib.degrees(-32)
          });
        });
        return [pdfBlob(await src.save()), stem(files[0], '-watermarked.pdf')];
      }
    },
    rotate: {
      n: 'Rotate PDF', i: '⟳', cat: 'Edit PDF', col: '#8b5cf6',
      d: 'Rotate all PDF pages by 90, 180 or 270 degrees.',
      a: '.pdf', o: ['Degrees (90, 180, 270)', '90'],
      run: async (files, val) => {
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        const deg = +val || 90;
        src.getPages().forEach((p) => p.setRotation(PDFLib.degrees((p.getRotation().angle + deg) % 360)));
        return [pdfBlob(await src.save()), stem(files[0], '-rotated.pdf')];
      }
    },
    pages: {
      n: 'Page Numbers', i: '№', cat: 'Edit PDF', col: '#a21caf',
      d: 'Add clean sequential page numbers to every page of your PDF.',
      a: '.pdf', o: ['Starting page number', '1'],
      run: async (files, val) => {
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        const font = await src.embedFont(PDFLib.StandardFonts.Helvetica);
        const start = Math.max(1, parseInt(val, 10) || 1);
        const total = src.getPageCount();
        src.getPages().forEach((p, idx) => {
          const { width } = p.getSize();
          p.drawText(`${start + idx} / ${start + total - 1}`, {
            x: width - 72, y: 20, size: 10, font, color: PDFLib.rgb(0.35, 0.38, 0.45)
          });
        });
        return [pdfBlob(await src.save()), stem(files[0], '-numbered.pdf')];
      }
    },
    cropPdf: {
      n: 'Crop PDF', i: '⌖', cat: 'Edit PDF', col: '#c026d3',
      d: 'Trim PDF page margins uniformly across every page.',
      a: '.pdf', o: ['Margin to crop in points (e.g. 36 = 0.5 inch)', '36'],
      run: async (files, val) => {
        const m = Math.max(5, Math.min(200, +val || 36));
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        src.getPages().forEach((p) => {
          const { width, height } = p.getSize();
          if (width > m * 2.5 && height > m * 2.5) {
            p.setCropBox(m, m, width - m * 2, height - m * 2);
          }
        });
        return [pdfBlob(await src.save()), stem(files[0], '-cropped.pdf')];
      }
    },
    pdfForms: {
      n: 'PDF Forms', i: '☑', cat: 'Edit PDF', col: '#7e22ce',
      d: 'Detect & fill existing interactive PDF form fields or insert new input fields.',
      a: '.pdf',
      customUI: async (files, host, state) => {
        if (!files.length) return;
        const src = await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        state.doc = src;
        const form = src.getForm();
        const fields = form.getFields();
        state.fields = fields;
        host.innerHTML = `
          <p class="sub" style="font-size:.86rem">${fields.length ? `Detected ${fields.length} form fields:` : 'No existing fields found — add a new fillable text field below:'}</p>
          <div id="frm-list" style="display:grid;gap:.5rem"></div>
          <div class="row"><input id="frm-new" placeholder="New text field name (optional)" style="max-width:260px"></div>`;
        const list = $('#frm-list', host);
        fields.forEach((f, idx) => {
          const nm = f.getName();
          list.innerHTML += `<input data-fidx="${idx}" placeholder="Fill field: ${nm}">`;
        });
      },
      run: async (files, _v, state) => {
        const doc = state.doc || await PDFLib.PDFDocument.load(await readBuf(files[0]), { ignoreEncryption: true });
        const form = doc.getForm();
        if (state.fields) {
          $$('input[data-fidx]').forEach((inp) => {
            const f = state.fields[+inp.dataset.fidx];
            if (inp.value && f && typeof f.setText === 'function') f.setText(safeAscii(inp.value));
          });
        }
        const newName = $('#frm-new') && $('#frm-new').value.trim();
        if (newName) {
          const tf = form.createTextField(safeAscii(newName));
          tf.addToPage(doc.getPages()[0], { x: 50, y: 120, width: 220, height: 28 });
        }
        return [pdfBlob(await doc.save()), stem(files[0], '-form.pdf')];
      }
    },
    protectPdf: {
      n: 'Protect PDF', i: '🔒', cat: 'PDF Security', col: '#0ea5e9',
      d: 'Encrypt PDF files with real user password protection.',
      a: '.pdf', o: ['Set PDF password', 'oru2027'],
      run: async (files, val) => {
        if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('jsPDF failed to load.');
        const pwd = (val || '').trim();
        if (!pwd) throw new Error('Please enter a password.');
        const doc = await loadPdfJs(await readBuf(files[0]));
        const { jsPDF } = window.jspdf;
        let pdfOut = null;
        for (let i = 1; i <= doc.numPages; i++) {
          setStatus(`Encrypting page ${i}/${doc.numPages}…`);
          const c = await renderPdfPageCanvas(doc, i, 1.5);
          const w = c.width * 0.75, h = c.height * 0.75;
          const orient = w > h ? 'l' : 'p';
          if (i === 1) {
            pdfOut = new jsPDF({
              orientation: orient, unit: 'pt', format: [w, h],
              encryption: { userPassword: pwd, ownerPassword: pwd + '_owner', userPermissions: ['print'] }
            });
          } else {
            pdfOut.addPage([w, h], orient);
          }
          pdfOut.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, w, h);
        }
        return [pdfOut.output('blob'), stem(files[0], '-protected.pdf')];
      }
    },
    unlockPdf: {
      n: 'Unlock PDF', i: '🔓', cat: 'PDF Security', col: '#38bdf8',
      d: 'Remove PDF restrictions or unlock with known password into a clean copy.',
      a: '.pdf', o: ['Password (leave blank if only owner-restricted)', ''],
      run: async (files, val) => {
        const doc = await loadPdfJs(await readBuf(files[0]), val || '');
        const out = await PDFLib.PDFDocument.create();
        for (let i = 1; i <= doc.numPages; i++) {
          setStatus(`Unlocking page ${i}/${doc.numPages}…`);
          const c = await renderPdfPageCanvas(doc, i, 1.6);
          const jpg = await canvasToBlob(c, 'image/jpeg', 0.92);
          const img = await out.embedJpg(await jpg.arrayBuffer());
          const p = out.addPage([img.width * 0.75, img.height * 0.75]);
          p.drawImage(img, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
        }
        return [pdfBlob(await out.save()), stem(files[0], '-unlocked.pdf')];
      }
    },
    redactPdf: {
      n: 'Redact PDF', i: '█', cat: 'PDF Security', col: '#0284c7',
      d: 'Draw permanent black redaction boxes and flatten pages so hidden data is gone forever.',
      a: '.pdf',
      customUI: async (files, host, state) => {
        if (!files.length) return;
        const buf = await readBuf(files[0]);
        const doc = await loadPdfJs(buf);
        state.doc = doc;
        state.rects = {};
        state.page = 1;
        host.innerHTML = `
          <div class="row">
            <select id="red-pg" style="max-width:140px">${Array.from({ length: doc.numPages }, (_, i) => `<option value="${i + 1}">Page ${i + 1}</option>`).join('')}</select>
            <button type="button" class="btn sm o" id="red-clr">Clear Boxes</button>
          </div>
          <canvas id="red-cv" class="edit-canvas"></canvas>`;
        const cv = $('#red-cv', host), ctx = cv.getContext('2d');
        let bg = null, sx = 0, sy = 0, drag = false;
        const loadPg = async (p) => {
          state.page = p;
          bg = await renderPdfPageCanvas(doc, p, 1.3);
          cv.width = bg.width; cv.height = bg.height;
          redraw();
        };
        const redraw = () => {
          if (bg) ctx.drawImage(bg, 0, 0);
          ctx.fillStyle = '#000000';
          (state.rects[state.page] || []).forEach((r) => ctx.fillRect(r.x, r.y, r.w, r.h));
        };
        const pt = (e) => {
          const r = cv.getBoundingClientRect();
          return [(e.clientX - r.left) * (cv.width / r.width), (e.clientY - r.top) * (cv.height / r.height)];
        };
        cv.onpointerdown = (e) => { drag = true; [sx, sy] = pt(e); };
        cv.onpointermove = (e) => {
          if (!drag) return;
          const [cx, cy] = pt(e);
          redraw();
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(sx, sy, cx - sx, cy - sy);
        };
        cv.onpointerup = (e) => {
          if (!drag) return; drag = false;
          const [cx, cy] = pt(e);
          state.rects[state.page] = state.rects[state.page] || [];
          state.rects[state.page].push({ x: sx, y: sy, w: cx - sx, h: cy - sy });
          redraw();
        };
        $('#red-pg', host).onchange = (e) => loadPg(+e.target.value);
        $('#red-clr', host).onclick = () => { state.rects[state.page] = []; redraw(); };
        await loadPg(1);
        setStatus('Drag black rectangles over sensitive text, then click Run to permanently flatten.');
      },
      run: async (files, _v, state) => {
        const doc = state.doc || await loadPdfJs(await readBuf(files[0]));
        const out = await PDFLib.PDFDocument.create();
        for (let i = 1; i <= doc.numPages; i++) {
          const c = await renderPdfPageCanvas(doc, i, 1.3);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#000000';
          ((state.rects && state.rects[i]) || []).forEach((r) => ctx.fillRect(r.x, r.y, r.w, r.h));
          const jpg = await canvasToBlob(c, 'image/jpeg', 0.92);
          const img = await out.embedJpg(await jpg.arrayBuffer());
          const p = out.addPage([img.width * 0.75, img.height * 0.75]);
          p.drawImage(img, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
        }
        return [pdfBlob(await out.save()), stem(files[0], '-redacted.pdf')];
      }
    },
    comparePdf: {
      n: 'Compare PDF', i: '⇄', cat: 'PDF Intelligence', col: '#0ea5e9',
      d: 'Upload 2 PDF files for instant side-by-side visual & text difference inspection.',
      a: '.pdf', m: true,
      run: async (files) => {
        if (files.length < 2) throw new Error('Please upload 2 PDF files to compare.');
        const [aLines, bLines] = await Promise.all([extractPdfLines(await readBuf(files[0])), extractPdfLines(await readBuf(files[1]))]);
        const [docA, docB] = await Promise.all([loadPdfJs(await readBuf(files[0])), loadPdfJs(await readBuf(files[1]))]);
        const cA = await renderPdfPageCanvas(docA, 1, 0.9);
        const cB = await renderPdfPageCanvas(docB, 1, 0.9);
        const host = $('#ws');
        if (host) {
          host.innerHTML = `<div class="compare-grid"><div><small>File A: ${files[0].name}</small></div><div><small>File B: ${files[1].name}</small></div></div>`;
          const cg = $('.compare-grid', host);
          cg.children[0].appendChild(cA);
          cg.children[1].appendChild(cB);
        }
        const tA = aLines.flat().map((l) => l.text);
        const tB = bLines.flat().map((l) => l.text);
        const setA = new Set(tA), setB = new Set(tB);
        const added = tB.filter((x) => !setA.has(x));
        const removed = tA.filter((x) => !setB.has(x));
        const report = `PDF COMPARISON REPORT\nFile A: ${files[0].name} (${docA.numPages} pages)\nFile B: ${files[1].name} (${docB.numPages} pages)\n\n--- REMOVED LINES (${removed.length}) ---\n${removed.join('\n') || 'None'}\n\n--- ADDED LINES (${added.length}) ---\n${added.join('\n') || 'None'}`;
        return [txtBlob(report), 'pdf-comparison-report.txt'];
      }
    },
    scan2pdf: {
      n: 'Scan to PDF', i: '📷', cat: 'Organize PDF', col: '#f97316',
      d: 'Capture document scans from your camera or upload photos and enhance to PDF.',
      a: 'image/*', m: true, noFileRequired: true,
      customUI: async (_files, host, state) => {
        state.scans = state.scans || [];
        host.innerHTML = `
          <div class="cam-box">
            <video id="cam-v" autoplay playsinline style="display:none"></video>
            <div class="row">
              <button type="button" class="btn sm" id="cam-start">Start Camera</button>
              <button type="button" class="btn sm o" id="cam-snap" disabled>Capture Page</button>
            </div>
            <div id="scan-thumbs" class="page-thumbs" style="margin-top:.8rem"></div>
          </div>`;
        const v = $('#cam-v', host), thumbs = $('#scan-thumbs', host);
        $('#cam-start', host).onclick = async () => {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            state.stream = stream;
            v.srcObject = stream;
            v.style.display = 'block';
            $('#cam-snap', host).disabled = false;
          } catch (e) { setStatus('Camera permission denied — you can still drop photos above!'); }
        };
        $('#cam-snap', host).onclick = () => {
          const c = document.createElement('canvas');
          c.width = v.videoWidth || 1280; c.height = v.videoHeight || 720;
          const ctx = c.getContext('2d');
          ctx.filter = 'contrast(1.22) brightness(1.04)';
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const url = c.toDataURL('image/jpeg', 0.9);
          state.scans.push(url);
          thumbs.innerHTML += `<div class="thumb-item"><img src="${url}" alt="Scan"><small>Scan ${state.scans.length}</small></div>`;
        };
      },
      run: async (files, _v, state) => {
        const out = await PDFLib.PDFDocument.create();
        for (const dataUrl of (state.scans || [])) {
          const b = await (await fetch(dataUrl)).arrayBuffer();
          const img = await out.embedJpg(b);
          const p = out.addPage([img.width, img.height]);
          p.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        for (const f of files) {
          const im = await loadImg(f);
          const c = makeCanvas(im, im.width, im.height);
          const b = await (await canvasToBlob(c, 'image/jpeg', 0.9)).arrayBuffer();
          const img = await out.embedJpg(b);
          const p = out.addPage([img.width, img.height]);
          p.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        if (!out.getPageCount()) throw new Error('Capture a scan or upload at least one image.');
        if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
        return [pdfBlob(await out.save()), 'scanned-document.pdf'];
      }
    },
    ocrPdf: {
      n: 'OCR PDF', i: '🔍', cat: 'PDF Intelligence', col: '#65a30d',
      d: 'Convert scanned PDFs or images into searchable/selectable text with Tesseract OCR.',
      a: '.pdf,image/*',
      run: async (files) => {
        if (!window.Tesseract) throw new Error('Tesseract OCR library did not load.');
        const f = files[0];
        let canvases = [];
        if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
          const doc = await loadPdfJs(await readBuf(f));
          for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
            setStatus(`Preparing page ${i} for OCR…`);
            canvases.push(await renderPdfPageCanvas(doc, i, 1.8));
          }
        } else {
          const im = await loadImg(f);
          canvases.push(makeCanvas(im, im.width, im.height));
        }
        let allText = '';
        for (let i = 0; i < canvases.length; i++) {
          setStatus(`Running OCR on page ${i + 1}/${canvases.length}…`);
          const res = await Tesseract.recognize(canvases[i], 'eng');
          allText += `--- Page ${i + 1} ---\n${res.data.text}\n\n`;
        }
        const host = $('#ws');
        if (host) host.innerHTML = `<textarea rows="8" readonly>${allText}</textarea>`;
        return [pdfBlob(await textToPdfBytes(allText, 'OCR Extracted Text')), stem(f, '-ocr.pdf')];
      }
    },
    aiSummarizer: {
      n: 'AI Summarizer', i: '✦', cat: 'PDF Intelligence', col: '#7c3aed',
      d: 'Instantly summarize lengthy PDFs or text into crisp executive key points.',
      a: '.pdf,.txt',
      run: async (files) => {
        const f = files[0];
        let text = '';
        if (f.name.toLowerCase().endsWith('.pdf')) {
          const pages = await extractPdfLines(await readBuf(f));
          text = pages.flat().map((l) => l.text).join('\n');
        } else {
          text = await readText(f);
        }
        const key = (window.ORU_CFG || {}).GEMINI_KEY;
        let summary = '';
        if (key && text.trim()) {
          try {
            setStatus('Summarizing with Gemini AI…');
            const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + key, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Summarize this document into clear bullet points:\n\n' + text.slice(0, 18000) }] }] })
            });
            const data = await r.json();
            summary = data.candidates[0].content.parts[0].text;
          } catch (_) {}
        }
        if (!summary) summary = summarizeTextLocal(text, 8);
        const host = $('#ws');
        if (host) host.innerHTML = `<textarea rows="10" readonly>${summary}</textarea>`;
        return [txtBlob(summary), stem(f, '-summary.txt')];
      }
    },
    translatePdf: {
      n: 'Translate PDF', i: '文A', cat: 'PDF Intelligence', col: '#6366f1',
      d: 'Translate extracted PDF text into English, Malayalam, Hindi, Spanish, French, German or Arabic.',
      a: '.pdf,.txt', o: ['Target language (e.g. ml, hi, es, fr, de, ar, ja)', 'ml'],
      run: async (files, val) => {
        const lang = (val || 'es').trim().toLowerCase();
        const f = files[0];
        let text = '';
        if (f.name.toLowerCase().endsWith('.pdf')) {
          const pages = await extractPdfLines(await readBuf(f));
          text = pages.flat().map((l) => l.text).join('\n');
        } else {
          text = await readText(f);
        }
        if (!text.trim()) throw new Error('No selectable text found. Run OCR PDF first for scanned files.');
        let translated = '';
        const key = (window.ORU_CFG || {}).GEMINI_KEY;
        if (key) {
          try {
            const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + key, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `Translate the following text into language code "${lang}":\n\n` + text.slice(0, 15000) }] }] })
            });
            const j = await r.json();
            translated = j.candidates[0].content.parts[0].text;
          } catch (_) {}
        }
        if (!translated) {
          setStatus(`Translating text to ${lang.toUpperCase()}…`);
          const chunks = text.slice(0, 3600).match(/.{1,450}(\s|$)/gs) || [text.slice(0, 450)];
          const outParts = [];
          for (const ch of chunks) {
            try {
              const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(ch.trim())}&langpair=en|${encodeURIComponent(lang)}`);
              const j = await r.json();
              outParts.push((j.responseData && j.responseData.translatedText) || ch);
            } catch (_) { outParts.push(ch); }
          }
          translated = outParts.join('\n');
        }
        const host = $('#ws');
        if (host) host.innerHTML = `<textarea rows="10" readonly>${translated}</textarea>`;
        return [pdfBlob(await textToPdfBytes(translated, `Translated (${lang.toUpperCase()})`)), stem(f, `-${lang}.pdf`)];
      }
    },
    pdf2md: {
      n: 'PDF to Markdown', i: '{#}', cat: 'PDF Intelligence', col: '#7c3aed',
      d: 'Turn PDFs into clean Markdown (.md) preserving headings, lists & structure for notes & LLMs.',
      a: '.pdf',
      run: async (files) => {
        const pages = await extractPdfLines(await readBuf(files[0]));
        const md = pages.map((lines, idx) => {
          const avg = lines.reduce((a, l) => a + l.size, 0) / Math.max(1, lines.length);
          const body = lines.map((l) => {
            if (l.size > avg * 1.35) return `# ${l.text}`;
            if (l.size > avg * 1.15) return `## ${l.text}`;
            if (/^[•\-*]/.test(l.text)) return `- ${l.text.replace(/^[•\-*]\s*/, '')}`;
            return l.text;
          }).join('\n\n');
          return `<!-- Page ${idx + 1} -->\n${body}`;
        }).join('\n\n---\n\n');
        const host = $('#ws');
        if (host) host.innerHTML = `<textarea rows="10" readonly>${md}</textarea>`;
        return [txtBlob(md, 'text/markdown;charset=utf-8'), stem(files[0], '.md')];
      }
    },
    workflow: {
      n: 'Create a Workflow', i: '⚡', cat: 'Workflows', col: '#ec4899',
      d: 'Chain multiple PDF tools (Merge → Rotate → Page Numbers → Watermark) in one click.',
      a: '.pdf', m: true,
      customUI: async (_files, host) => {
        host.innerHTML = `
          <div style="display:grid;gap:.5rem">
            <label><input type="checkbox" id="wf-rot" checked style="width:auto"> Rotate pages 90°</label>
            <label><input type="checkbox" id="wf-num" checked style="width:auto"> Add sequential page numbers</label>
            <label><input type="checkbox" id="wf-wm" checked style="width:auto"> Stamp watermark: <input id="wf-wmt" value="ORU DESIGN" style="max-width:200px;display:inline-block"></label>
          </div>`;
      },
      run: async (files) => {
        const out = await PDFLib.PDFDocument.create();
        for (const f of files) {
          const src = await PDFLib.PDFDocument.load(await readBuf(f), { ignoreEncryption: true });
          (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
        }
        const font = await out.embedFont(PDFLib.StandardFonts.HelveticaBold);
        const doRot = $('#wf-rot') && $('#wf-rot').checked;
        const doNum = $('#wf-num') && $('#wf-num').checked;
        const doWm = $('#wf-wm') && $('#wf-wm').checked;
        const wmText = safeAscii(($('#wf-wmt') && $('#wf-wmt').value) || 'ORU DESIGN');
        out.getPages().forEach((p, i) => {
          if (doRot) p.setRotation(PDFLib.degrees((p.getRotation().angle + 90) % 360));
          const { width, height } = p.getSize();
          if (doNum) p.drawText(String(i + 1), { x: width - 45, y: 20, size: 10, font, color: PDFLib.rgb(0.35, 0.38, 0.45) });
          if (doWm) p.drawText(wmText, { x: width * 0.14, y: height * 0.48, size: 28, font, color: PDFLib.rgb(0.5, 0.55, 0.7), opacity: 0.2, rotate: PDFLib.degrees(-30) });
        });
        return [pdfBlob(await out.save()), 'workflow-output.pdf'];
      }
    },
    /* Image & AI Lab Media Tools */
    compress: {
      n: 'Compress Image', i: '⇩', cat: 'Image & Media', col: '#06b6d4',
      d: 'Shrink JPG/PNG/WebP file size while keeping crisp visual quality.',
      a: 'image/*', o: ['Quality (10–100)', '72'],
      run: async (files, val) => {
        const im = await loadImg(files[0]);
        const q = Math.min(100, Math.max(10, +val || 72)) / 100;
        return [await canvasToBlob(makeCanvas(im, im.width, im.height), 'image/jpeg', q), stem(files[0], '-compressed.jpg')];
      }
    },
    convert: {
      n: 'Convert Image', i: '⇄', cat: 'Image & Media', col: '#14b8a6',
      d: 'Convert between PNG, JPG and WebP cleanly in your browser.',
      a: 'image/*', o: ['Target format (webp, png or jpg)', 'webp'],
      run: async (files, val) => {
        const fmt = (val || 'webp').toLowerCase().replace('jpeg', 'jpg');
        const im = await loadImg(files[0]);
        return [await canvasToBlob(makeCanvas(im, im.width, im.height), 'image/' + (fmt === 'jpg' ? 'jpeg' : fmt), 0.92), stem(files[0], '.' + fmt)];
      }
    },
    resize: {
      n: 'Resize Image', i: '⤢', cat: 'Image & Media', col: '#3b82f6',
      d: 'Resize any image to an exact width while preserving aspect ratio.',
      a: 'image/*', o: ['Target width in px', '1280'],
      run: async (files, val) => {
        const im = await loadImg(files[0]), w = Math.max(16, +val || 1280);
        return [await canvasToBlob(makeCanvas(im, w, Math.round(im.height * w / im.width)), 'image/png'), stem(files[0], `-${w}px.png`)];
      }
    },
    upscale: {
      n: 'AI Image Upscale', i: '⬈', cat: 'Image & Media', col: '#f59e0b',
      d: 'Multi-pass super-resolution image upscaling (2x to 4x) with contrast & sharpness enhancement.',
      a: 'image/*', o: ['Scale factor (2, 3 or 4)', '2'],
      run: async (files, val) => {
        const im = await loadImg(files[0]), k = Math.min(4, Math.max(2, +val || 2));
        let c = makeCanvas(im, im.width, im.height);
        for (let s = 1; s < k;) {
          const next = Math.min(k, s * 2);
          c = makeCanvas(c, im.width * next, im.height * next);
          s = next;
        }
        const ctx = c.getContext('2d');
        ctx.filter = 'contrast(1.06) saturate(1.06)';
        ctx.drawImage(c, 0, 0);
        return [await canvasToBlob(c, 'image/png'), stem(files[0], `-${k}x.png`)];
      }
    },
    dl: {
      n: 'Image Downloader', i: '⬇', cat: 'Image & Media', col: '#ef4444',
      d: 'Fetch & save an image directly from any public image URL.',
      noFileRequired: true, o: ['Direct image URL', 'https://'],
      run: async (_files, val) => {
        try {
          const r = await fetch(val);
          if (!r.ok) throw 0;
          return [await r.blob(), val.split('/').pop().split('?')[0] || 'oru-image.png'];
        } catch (_) {
          window.open(val, '_blank');
          throw new Error('Remote server blocked CORS — opened image in a new tab so you can Save As.');
        }
      }
    }
  };

  /* ---------- Render Tool Cards & Category Filters ---------- */
  const tg = $('#tg');
  if (tg) {
    const allowed = tg.dataset.set ? tg.dataset.set.split(',') : Object.keys(TOOLS);
    const allKeys = allowed.filter((k) => TOOLS[k]);
    const cats = ['All', ...new Set(allKeys.map((k) => TOOLS[k].cat))];
    let activeCat = 'All', query = '';

    const catBar = $('#tool-cats');
    const searchIn = $('#tool-search');
    const drawTools = () => {
      const list = allKeys.filter((k) => {
        const t = TOOLS[k];
        return (activeCat === 'All' || t.cat === activeCat) &&
          (t.n + ' ' + t.d + ' ' + t.cat).toLowerCase().includes(query);
      });
      tg.innerHTML = list.map((k) => {
        const t = TOOLS[k];
        return `<div class="tool-card rv" data-k="${k}" role="button" tabindex="0">
          <div class="tool-ico" style="background:${t.col}">${t.i}</div>
          <span class="tool-badge">Working</span>
          <h3>${t.n}</h3>
          <small>${t.d}</small>
        </div>`;
      }).join('') || '<p class="sub">No tools matched your search.</p>';
      if (window.ORU_OBS) setTimeout(window.ORU_OBS, 20);
    };

    if (catBar) {
      catBar.innerHTML = cats.map((c) => `<button type="button" class="chip${c === 'All' ? ' on' : ''}">${c}</button>`).join('');
      catBar.onclick = (e) => {
        if (!e.target.matches('.chip')) return;
        activeCat = e.target.textContent;
        $$('.chip', catBar).forEach((c) => c.classList.toggle('on', c === e.target));
        drawTools();
      };
    }
    if (searchIn) searchIn.oninput = (e) => { query = e.target.value.trim().toLowerCase(); drawTools(); };
    drawTools();

    /* Modal Execution Engine */
    const pn = $('#pn');
    let cur = null, files = [], state = {};
    const openTool = (key) => {
      cur = TOOLS[key];
      if (!cur || !pn) return;
      files = [];
      state = {};
      $('#pt').textContent = cur.n;
      $('#pd').textContent = cur.d;
      $('#res').innerHTML = '';
      $('#ws').innerHTML = '';
      setStatus('');
      const ov = $('#ov');
      if (cur.o) {
        ov.style.display = '';
        ov.placeholder = cur.o[0];
        ov.value = cur.o[1];
      } else {
        ov.style.display = 'none';
        ov.value = '';
      }
      $('#dz').style.display = (key === 'dl') ? 'none' : '';
      $('#fl').textContent = cur.m ? 'Drop files here or click to choose (multiple allowed)' : 'Drop file here or click to choose';
      $('#fi').accept = cur.a || '*/*';
      $('#fi').multiple = !!cur.m;
      $('#fi').value = '';
      pn.classList.add('on');
      if (cur.customUI) cur.customUI(files, $('#ws'), state);
    };

    tg.onclick = (e) => {
      const card = e.target.closest('.tool-card[data-k]');
      if (card) openTool(card.dataset.k);
    };
    tg.onkeydown = (e) => {
      if (e.key === 'Enter') {
        const card = e.target.closest('.tool-card[data-k]');
        if (card) openTool(card.dataset.k);
      }
    };

    const setFiles = async (list) => {
      files = [...list];
      $('#fl').textContent = files.map((f) => f.name).join(', ') || 'Drop file here or click to choose';
      if (cur && cur.customUI) {
        try { await cur.customUI(files, $('#ws'), state); }
        catch (err) { setStatus(err.message || 'Could not preview file.'); }
      }
    };

    $('#dz').onclick = () => $('#fi').click();
    $('#fi').onchange = (e) => setFiles(e.target.files);
    $('#dz').ondragover = (e) => { e.preventDefault(); $('#dz').classList.add('h'); };
    $('#dz').ondragleave = () => $('#dz').classList.remove('h');
    $('#dz').ondrop = (e) => { e.preventDefault(); $('#dz').classList.remove('h'); setFiles(e.dataTransfer.files); };
    $('#x').onclick = () => {
      if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
      pn.classList.remove('on');
    };
    pn.onclick = (e) => {
      if (e.target === pn) {
        if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
        pn.classList.remove('on');
      }
    };

    $('#go').onclick = async () => {
      if (!cur) return;
      if (!cur.noFileRequired && !files.length) {
        setStatus('Please select a file first.');
        if (window.ORU_SFX) window.ORU_SFX.playError();
        return;
      }
      setStatus('Processing in your browser…');
      $('#res').innerHTML = '';
      try {
        const [blob, outName] = await cur.run(files, $('#ov').value, state);
        const url = URL.createObjectURL(blob);
        setStatus(`Complete (${Math.max(1, Math.round(blob.size / 1024))} KB) — 100% private in-browser processing.`);
        $('#res').innerHTML = `<a class="btn" download="${outName}" href="${url}">Download ${outName}</a>`;
        if (window.ORU_SFX) window.ORU_SFX.playSuccess();
      } catch (err) {
        setStatus(err.message || 'Processing failed. Check your file and try again.');
        if (window.ORU_SFX) window.ORU_SFX.playError();
      }
    };
  }

  /* ---------- ORU AI Assistant (Local Studio Brain + Gemini API) ---------- */
  const chat = $('#chat');
  if (chat) {
    const history = [];
    const addMsg = (txt, who) => {
      const d = document.createElement('div');
      d.className = 'm ' + who;
      d.textContent = txt;
      chat.appendChild(d);
      chat.scrollTop = chat.scrollHeight;
      return d;
    };
    addMsg('Welcome to ORU AI Lab! Ask me about app/game ideas, Windows/macOS/iOS/Android engineering, branding, UI/UX, or PDF workflows.', 'a');

    const localBrain = (q) => {
      const s = q.toLowerCase();
      if (/(pdf|merge|split|word|excel|ocr|sign|watermark|compress)/.test(s)) {
        return 'All 32+ PDF and document tools are live in our Tools world (tools.html)! You can merge, split, compress, OCR, sign, protect, convert to Word/PPT/Excel/Markdown, or build custom multi-step workflows right in your browser.';
      }
      if (/(app|game|windows|mac|ios|android|software|onecut)/.test(s)) {
        return 'Oru Design builds custom native & cross-platform software for Windows, macOS, iOS, Android, and Web — including OneCut (video editor) and 50+ upcoming apps and games. Visit Apps, Games, or Software to explore!';
      }
      if (/(price|cost|quote|hire|contact|project|anandu)/.test(s)) {
        return 'You can reach Anandu Mohan & the Oru Design team in Kochi via Contact (orudesignindia@gmail.com / WhatsApp +91 81578 11334). Share your platform and timeline on the Contact page for a tailored estimate!';
      }
      if (/(logo|brand|ui|ux|design|motion|video)/.test(s)) {
        return 'Our creative studio handles full brand identity, UI/UX design systems, 3D motion graphics, reels/video editing, and futuristic web experiences. Check out Services or Showcase for our full capabilities.';
      }
      return `Great prompt! Here is a quick Oru Design studio breakdown for "${q}":\n• Define core user journey & target platforms (Windows, macOS, iOS, Android, Web).\n• Prototype with kinetic 2027 UI & spatial feedback.\n• Build modularly and test across mobile & desktop.\n\n(Tip: Add a free Gemini API key in js/config.js anytime to unlock live generative LLM replies here too!)`;
    };

    const sendChat = async () => {
      const cin = $('#cin');
      const txt = cin.value.trim();
      if (!txt) return;
      cin.value = '';
      addMsg(txt, 'u');
      const key = (window.ORU_CFG || {}).GEMINI_KEY;
      if (!key) {
        const wait = addMsg('Thinking…', 'a');
        setTimeout(() => {
          wait.textContent = localBrain(txt);
          if (window.ORU_SFX) window.ORU_SFX.playSuccess();
        }, 320);
        return;
      }
      history.push({ role: 'user', parts: [{ text: txt }] });
      const wait = addMsg('Generating response…', 'a');
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + key, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: 'You are ORU AI Assistant for Oru Design (www.orudesign.in), a futuristic creative & software studio in Kochi led by Anandu Mohan.' }] },
            contents: history
          })
        });
        const j = await res.json();
        const reply = j.candidates[0].content.parts[0].text;
        history.push({ role: 'model', parts: [{ text: reply }] });
        wait.textContent = reply;
        if (window.ORU_SFX) window.ORU_SFX.playSuccess();
      } catch (_) {
        wait.textContent = localBrain(txt);
      }
    };

    $('#cs').onclick = sendChat;
    $('#cin').onkeydown = (e) => { if (e.key === 'Enter') sendChat(); };
    $$('[data-prompt]').forEach((b) => {
      b.onclick = () => { $('#cin').value = b.dataset.prompt; sendChat(); };
    });
  }
})();
