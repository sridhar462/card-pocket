// Barcode knowledge shared by the app and the tests: which formats we support,
// how a scan result becomes a saved code, and how a saved code is drawn again.
(function (root) {
  // id -> [label, drawing-library name, is it a square/2D code?]
  const FORMATS = {
    EAN13: ['EAN-13 barcode', 'ean13'],
    EAN8: ['EAN-8 barcode', 'ean8'],
    UPCA: ['UPC-A barcode', 'upca'],
    UPCE: ['UPC-E barcode', 'upce'],
    Code128: ['Code 128 barcode', 'code128'],
    Code39: ['Code 39 barcode', 'code39ext'],
    Code93: ['Code 93 barcode', 'code93ext'],
    Codabar: ['Codabar barcode', 'rationalizedCodabar'],
    ITF: ['ITF barcode', 'interleaved2of5'],
    QRCode: ['QR code', 'qrcode', true],
    Aztec: ['Aztec code', 'azteccode', true],
    DataMatrix: ['Data Matrix code', 'datamatrix', true],
    PDF417: ['PDF417 code', 'pdf417', true],
  };

  // The scanner reports variants such as "QRCodeModel2"; fold them into ours.
  function normalise(f) {
    if (FORMATS[f]) return f;
    for (const [re, id] of [[/^QRCode/, 'QRCode'], [/^Aztec/, 'Aztec'], [/^PDF417/, 'PDF417'],
      [/^ITF/, 'ITF'], [/^Code39/, 'Code39'], [/^ISBN/, 'EAN13']]) if (re.test(f)) return id;
    return null;
  }

  // The scanner reports UPC-E codes in their long 12/13-digit form; squeeze back to 8.
  function shortUpc(v) {
    const a = v.slice(-12);
    if (a.length !== 12) return v;
    const m = a.slice(1, 6), p = a.slice(6, 11);
    let x = null;
    if (/^..[012]00$/.test(m) && p.startsWith('00')) x = m.slice(0, 2) + p.slice(2) + m[2];
    else if (/00$/.test(m) && p.startsWith('000')) x = m.slice(0, 3) + p.slice(3) + '3';
    else if (/0$/.test(m) && p.startsWith('0000')) x = m.slice(0, 4) + p[4] + '4';
    else if (/^0000[5-9]$/.test(p)) x = m + p[4];
    return x ? a[0] + x + a[11] : v;
  }

  // Scan result -> { format, value, gs1 } or null when we could not redraw it.
  function fromScan(r) {
    const format = normalise(r.format);
    if (!format || !r.text || r.isValid === false) return null;
    // "]C1" etc. mark GS1 codes, which start with an invisible control character.
    const gs1 = /^\](C1|d2|Q3|z1)/.test(r.symbologyIdentifier || '');
    return { format, value: format === 'UPCE' ? shortUpc(r.text) : r.text, gs1 };
  }

  function checkDigit(body) {
    let s = 0;
    [...body].reverse().forEach((d, i) => { s += +d * (i % 2 ? 1 : 3); });
    return String((10 - (s % 10)) % 10);
  }
  const validEan = v => /^\d+$/.test(v) && checkDigit(v.slice(0, -1)) === v.slice(-1);

  // Best guess for a number typed by hand.
  function guess(v) {
    if (validEan(v)) {
      if (v.length === 13) return 'EAN13';
      if (v.length === 12) return 'UPCA';
      if (v.length === 8) return 'EAN8';
    }
    return /^[\x20-\x7e]{1,40}$/.test(v) && !/^https?:/i.test(v) ? 'Code128' : 'QRCode';
  }

  // Options for the drawing library.
  function drawOptions(c) {
    const f = FORMATS[c.format];
    const o = { bcid: f[1], text: c.value, scale: 1 };
    if (!f[2]) o.height = 18;
    if (c.format === 'Code93') o.includecheck = true;
    if (c.format === 'QRCode') o.eclevel = 'M';
    if (c.gs1) {
      o.parsefnc = true;
      o.text = '^FNC1' + c.value.replace(/\^/g, '^^').replace(/\x1d/g, '^FNC1');
    }
    return o;
  }

  // Exported cards travel as one safe word that messaging apps do not alter.
  const TAG = 'CARDPOCKET1:', IDS = Object.keys(FORMATS); // add new formats at the end only
  function pack(cards, withMemo) {
    const rows = cards.map(c => [c.name, c.value, IDS.indexOf(c.format), c.color, c.gs1 ? 1 : 0, c.label || '', withMemo ? c.memo || '' : '']);
    const bytes = new TextEncoder().encode(JSON.stringify(rows));
    return TAG + btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // Finds the exported word anywhere in a pasted message. Throws when there is none.
  function unpack(text) {
    const m = text.match(/CARDPOCKET1:([\w-]+)/);
    if (!m) return JSON.parse(text); // backup text from the first version
    const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const rows = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, ch => ch.charCodeAt(0))));
    return rows.map(r => ({ name: r[0], value: r[1], format: IDS[r[2]], color: r[3], gs1: r[4] === 1, label: r[5], memo: r[6] }));
  }

  root.Codes = { TAG, pack, unpack, FORMATS, fromScan, guess, validEan, checkDigit, drawOptions, is2D: f => !!FORMATS[f][2] };
})(globalThis);
