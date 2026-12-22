// Card Pocket: all screens and storage. Cards never leave the phone.
{
const $ = id => document.getElementById(id);
const { FORMATS, fromScan, guess, validEan, drawOptions, is2D } = Codes;
const plugin = n => window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins[n] : null;
const NATIVE = !!plugin('Preferences');
const FRAMED = !NATIVE && self !== top; // running as a preview inside another page
const KEY = 'card-pocket.v1';
// background, text on it
const COLORS = [['#c8102e', '#fff', 'Red'], ['#0b57b7', '#fff', 'Blue'], ['#0b7a3e', '#fff', 'Green'], ['#f36f13', '#1f1903', 'Orange'],
  ['#1c1c1c', '#fff', 'Black'], ['#7a2a86', '#fff', 'Purple'], ['#0b7580', '#fff', 'Teal'], ['#f7a8c4', '#1f1903', 'Pink'], ['#ffffff', '#1f1903', 'White']];

/* ---------- storage ---------- */
let cards = [];
async function load() {
  let raw = null;
  try { raw = NATIVE ? (await plugin('Preferences').get({ key: KEY })).value : localStorage.getItem(KEY); } catch {}
  if (raw) { try { cards = clean(JSON.parse(raw)); } catch {} }
  else if (FRAMED) cards = samples();
}
async function save() {
  const value = JSON.stringify(cards);
  try {
    if (NATIVE) await plugin('Preferences').set({ key: KEY, value });
    else localStorage.setItem(KEY, value);
    return true;
  } catch { toast('This browser is not letting the app save. Cards will be lost when you close it.'); return false; }
}
// Accept only well-formed cards, whether from storage or a pasted backup.
function clean(list) {
  if (!Array.isArray(list)) throw new Error('not a list');
  return list.filter(c => c && typeof c.name === 'string' && typeof c.value === 'string' && Object.hasOwn(FORMATS, c.format)).map(c => ({
    id: String(c.id || newId()), name: c.name.slice(0, 60), value: c.value, format: c.format, gs1: c.gs1 === true,
    color: COLORS[c.color] ? +c.color : 0, label: typeof c.label === 'string' ? c.label.slice(0, 40) : '', memo: typeof c.memo === 'string' ? c.memo.slice(0, 300) : '',
  }));
}
function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function samples() {
  return [['Colruyt', '2901234567896', 'EAN13', 3, 'Mine'], ['Colruyt', '2907654321098', 'Code128', 3, 'Tom'], ['Delhaize', '6340091234567890', 'Code128', 0, ''],
    ['Carrefour', '9120004567', 'QRCode', 1, ''], ['City library', 'LIB-30012', 'Code39', 2, 'Emma']].map(([name, value, format, color, label], i) => ({ id: 'sample' + i, name, value, format, color, label, gs1: false, memo: '' }));
}

/* ---------- drawing codes ---------- */
// Draws at a whole number of pixels per bar, so the edges stay sharp for the scanner.
// "quiet" is the blank edge, counted in bars, that scanners need on both sides.
function draw(canvas, card, maxW, maxH, quiet = 0) {
  const o = drawOptions(card), dpr = Math.min(window.devicePixelRatio || 1, 4);
  bwipjs.toCanvas(canvas, { ...o }); // the library changes the options it is given, so pass a copy
  const k = Math.max(1, Math.floor(Math.min(maxW * dpr / (canvas.width + 2 * quiet), maxH * dpr / canvas.height)));
  if (k > 1) bwipjs.toCanvas(canvas, { ...o, scale: k });
  const fit = Math.min(1, maxW * dpr / canvas.width);
  canvas.style.width = canvas.width / dpr * fit + 'px';
  canvas.style.height = canvas.height / dpr * fit + 'px';
}
const pretty = v => /^\d{9,}$/.test(v) ? v.replace(/(\d{4})(?=\d)/g, '$1 ') : v.replace(/\x1d/g, ' ');

/* ---------- card list ---------- */
const fold = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); // "café" finds "Cafe"
const storeKey = name => fold(name).trim().replace(/\s+/g, ' ');
const sameStore = name => cards.filter(c => storeKey(c.name) === storeKey(name));
const title = c => c.label || (c.value.length > 8 ? 'Ends in ' + c.value.slice(-4) : c.value);
// Every word typed must appear somewhere in the card: shop, person, number, note or kind of code.
function matches(c, q) {
  const text = fold([c.name, c.label, c.memo, c.value, FORMATS[c.format][0]].join(' ')), digits = q.replace(/\s/g, '');
  return q.split(/\s+/).every(w => text.includes(w)) || (/^\d+$/.test(digits) && c.value.replace(/\s/g, '').includes(digits));
}
const found = () => { const q = fold($('q').value.trim()); return q ? cards.filter(c => matches(c, q)) : [...cards]; };
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function render() {
  const list = found(), stores = new Map();
  list.sort((a, b) => a.name.localeCompare(b.name) || title(a).localeCompare(title(b)));
  for (const c of list) { const k = storeKey(c.name); stores.has(k) ? stores.get(k).push(c) : stores.set(k, [c]); }
  $('q').hidden = !cards.length; $('empty').hidden = cards.length > 0;
  $('note').hidden = !(FRAMED && cards.some(c => c.id.startsWith('sample'))) && !(cards.length && !list.length);
  $('note').textContent = list.length ? 'These are sample cards with made-up numbers. Open one and choose Edit to delete it.' : 'No card matches that search.';
  $('list').replaceChildren(...[...stores.values()].map(group => {
    const many = sameStore(group[0].name).length > 1, li = el('li', 'store' + (many ? ' many' : ''));
    [li.style.background, li.style.color] = COLORS[group[0].color];
    if (many) { const h = el('h2'), n = sameStore(group[0].name).length; h.append(el('span', '', group[0].name), el('span', '', group.length < n ? `${group.length} of ${n} cards` : n + ' cards')); li.append(h); }
    li.append(...group.map(c => {
      const b = el('button', 'card'), t = el('span'), m = el('span', 'mini' + (is2D(c.format) ? '' : ' bar')), cv = el('canvas');
      t.append(el('b', '', many ? title(c) : c.name), el('small', '', [many ? '' : c.label, c.memo].filter(Boolean).join(', ') || pretty(c.value)));
      m.setAttribute('aria-hidden', 'true');
      try { bwipjs.toCanvas(cv, { ...drawOptions(c), scale: 2 }); m.append(cv); } catch {}
      b.append(t, m); b.onclick = () => openCard(c.id);
      return b;
    }));
    return li;
  }));
}

/* ---------- checkout screen ---------- */
let forStore = ''; // set when adding another card to a store we already have
let current = null, oldBrightness = null, wakeLock = null;
function drawCurrent() {
  const w = Math.min(innerWidth, 640), flat = !is2D(current.format);
  try {
    draw($('code'), current, w, flat ? innerHeight * .3 : Math.min(innerHeight * .4, 420), flat ? 11 : 4);
    $('code').hidden = false;
  } catch { $('code').hidden = true; }
}
function fillCard() {
  const group = sameStore(current.name).sort((a, b) => title(a).localeCompare(title(b)));
  $('tabs').hidden = group.length < 2 && !current.label;
  $('tabs').replaceChildren(...group.map(c => {
    const b = el('button', '', title(c)); b.setAttribute('aria-pressed', c === current);
    b.onclick = () => { current = c; fillCard(); drawCurrent(); $('tabs').querySelector('[aria-pressed=true]').focus(); };
    return b;
  }));
  $('another').textContent = `Add another ${current.name} card`;
  $('showName').textContent = current.name;
  $('num').textContent = pretty(current.value);
  $('showNote').textContent = current.memo;
  $('code').setAttribute('aria-label', FORMATS[current.format][0] + ' for ' + current.name);
}
async function openCard(id) {
  current = cards.find(c => c.id === id);
  if (!current) return;
  fillCard();
  $('hint').textContent = (NATIVE ? '' : 'Turn your screen brightness up. ') + 'If the scanner misses it, hold the phone a little further away or ask the cashier to type the number.';
  $('show').showModal();
  drawCurrent();
  const sb = plugin('ScreenBrightness'), ka = plugin('KeepAwake');
  try {
    if (sb) { oldBrightness = (await sb.getBrightness()).brightness; await sb.setBrightness({ brightness: 1 }); }
    if (ka) await ka.keepAwake(); else wakeLock = await navigator.wakeLock?.request('screen');
  } catch {}
  if (!$('show').open) restoreScreen(); // closed while we were waiting
}
async function restoreScreen() {
  try {
    if (oldBrightness !== null) { const b = oldBrightness; oldBrightness = null; await plugin('ScreenBrightness').setBrightness({ brightness: b }); }
    await plugin('KeepAwake')?.allowSleep();
    await wakeLock?.release(); wakeLock = null;
  } catch {}
}
$('show').addEventListener('close', restoreScreen);
addEventListener('resize', () => { if ($('show').open) drawCurrent(); });
$('showClose').onclick = () => $('show').close();
$('showEdit').onclick = () => { const c = current; $('show').close(); openEdit(c); };

$('another').onclick = () => { forStore = current.name; $('show').close(); addError(''); $('addH').textContent = `Add a ${forStore} card`; $('add').showModal(); };

/* ---------- reading codes ---------- */
ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => f.endsWith('.wasm') ? new URL('vendor/zxing_reader.wasm', document.baseURI).href : f } });
async function readImage(data, hard) {
  const found = await ZXingWASM.readBarcodes(data, { formats: ['AllReadable'], textMode: 'Plain', tryHarder: hard, tryRotate: true, tryInvert: hard, maxNumberOfSymbols: 4 });
  return found.map(fromScan).find(Boolean) || null;
}
const pad = document.createElement('canvas'), pen = pad.getContext('2d', { willReadFrequently: true });
function pixels(src, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h));
  pad.width = Math.max(1, Math.round(w * k)); pad.height = Math.max(1, Math.round(h * k));
  pen.drawImage(src, 0, 0, pad.width, pad.height);
  return pen.getImageData(0, 0, pad.width, pad.height);
}

/* ---------- adding a card ---------- */
function addError(t) { $('addErr').textContent = t; $('addErr').hidden = !t; if ($('io').open) $('inMsg').textContent = t; }
$('addBtn').onclick = () => { forStore = ''; $('addH').textContent = 'Add a card'; addError(''); $('add').showModal(); };
$('addClose').onclick = () => $('add').close();
$('typeBtn').onclick = () => { $('add').close(); openEdit(); };
$('photoBtn').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = '';
  if (!f) return;
  addError(''); $('photoBtn').textContent = 'Reading the photo…';
  const url = URL.createObjectURL(f);
  try {
    const img = new Image(); img.src = url; await img.decode();
    let hit = null;
    for (const max of [1600, 3000, 800]) if ((hit = await readImage(pixels(img, img.naturalWidth, img.naturalHeight, max), true))) break;
    if (hit) { $('add').close(); gotCode(hit); }
    else addError('No code found in that photo. Take it straight on, close up and without glare.');
  } catch { addError('That file could not be opened as a photo. Try a JPEG or a screenshot.'); }
  URL.revokeObjectURL(url); $('photoBtn').textContent = 'Use a photo or screenshot';
};

let stream = null;
$('camBtn').onclick = async () => {
  addError('');
  if (FRAMED) return addError('The camera works in the installed app. In this preview, use a photo or type the number.');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) {
    return addError(e.name === 'NotAllowedError' ? 'Camera access is off. Allow it for Card Pocket in your phone settings, or use a photo.' : 'No camera is available. Use a photo or type the number.');
  }
  $('add').close(); $('scan').showModal();
  const mine = stream, v = $('video'), track = mine.getVideoTracks()[0];
  $('torch').hidden = !track.getCapabilities?.().torch; $('torch').textContent = 'Light on';
  v.srcObject = mine;
  try { await v.play(); } catch {}
  let last = '';
  while (stream === mine) {
    await new Promise(r => setTimeout(r, 90));
    if (stream !== mine || !v.videoWidth) continue;
    let hit = null;
    try { hit = await readImage(pixels(v, v.videoWidth, v.videoHeight, 1280), false); } catch {}
    if (stream !== mine || !hit) continue;
    const id = hit.format + hit.value;
    if (id !== last) { last = id; continue; } // two equal reads in a row, so a misread is not saved
    navigator.vibrate?.(60);
    $('scan').close(); gotCode(hit);
  }
};
let torchOn = false;
$('torch').onclick = async () => {
  try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: !torchOn }] }); torchOn = !torchOn; $('torch').textContent = torchOn ? 'Light off' : 'Light on'; } catch {}
};
$('scan').addEventListener('close', () => { stream?.getTracks().forEach(t => t.stop()); stream = null; torchOn = false; $('video').srcObject = null; });
$('scanClose').onclick = () => $('scan').close();
document.addEventListener('visibilitychange', () => { if (document.hidden && $('scan').open) $('scan').close(); });

/* ---------- edit form ---------- */
let editing = null, scanned = null;
$('format').append(new Option('Choose for me', ''), ...Object.entries(FORMATS).map(([id, f]) => new Option(f[0], id)));
$('colors').innerHTML = COLORS.map((c, i) => `<label><input type="radio" name="color" value="${i}" aria-label="${c[2]}"><span style="background:${c[0]}"></span></label>`).join('');
function openEdit(card, fresh) {
  editing = card && !fresh ? card : null;
  scanned = card || null;
  $('editH').textContent = editing ? 'Edit card' : 'New card';
  $('name').value = card?.name || (editing ? '' : forStore);
  $('label').value = card?.label || '';
  $('value').value = card?.value || '';
  $('format').value = card?.format || '';
  $('memo').value = card?.memo || '';
  document.querySelector(`[name=color][value="${card?.color ?? sameStore($('name').value)[0]?.color ?? new Set(cards.map(c => storeKey(c.name))).size % COLORS.length}"]`).checked = true;
  $('del').hidden = !editing; $('formErr').hidden = true;
  $('edit').showModal(); $('edit').scrollTop = 0; preview(); storeHint();
  if (!editing) (forStore ? $('label') : $('name')).focus();
}
// Tell people when the shop already has cards, and use the same colour.
function storeHint(e) {
  const others = sameStore($('name').value).filter(c => c !== editing);
  $('same').hidden = !others.length;
  if (!others.length) return;
  $('same').textContent = `This goes with your ${others.length === 1 ? 'other card' : others.length + ' other cards'} for ${others[0].name}. The colour is shared.`;
  if (e) document.querySelector(`[name=color][value="${others[0].color}"]`).checked = true;
}
$('name').oninput = storeHint;
function formCode() {
  // A one-line field drops control characters, so keep the scanned value unless it was edited.
  const typed = $('value').value;
  if (scanned && typed === scanned.value.replace(/[\r\n]/g, '')) return { value: scanned.value, format: $('format').value || guess(typed), gs1: !!scanned.gs1 && $('format').value === scanned.format };
  let v = typed.trim();
  if (/^[\d ]+$/.test(v)) v = v.replace(/ /g, ''); // numbers are often printed with spaces
  return { value: v, format: $('format').value || guess(v), gs1: false };
}
const LENGTHS = { EAN13: 13, EAN8: 8, UPCA: 12 };
function problem(c) {
  if (!c.value) return 'Enter the number printed on the card.';
  if (LENGTHS[c.format] && !(c.value.length === LENGTHS[c.format] && validEan(c.value)))
    return `That is not a valid ${FORMATS[c.format][0]} number. Check for a typing mistake, or pick another kind of code.`;
  try { bwipjs.toCanvas(document.createElement('canvas'), drawOptions(c)); return ''; }
  catch { return `This text cannot be written as a ${FORMATS[c.format][0]}. Pick another kind of code.`; }
}
function preview() {
  const c = formCode(), p = problem(c);
  if (p) { $('preview').textContent = c.value ? p : 'The code appears here'; return; }
  const cv = document.createElement('canvas');
  draw(cv, c, Math.min(innerWidth - 80, 480), 150); $('preview').replaceChildren(cv);
}
$('value').oninput = $('format').onchange = preview;
$('editClose').onclick = () => $('edit').close();
$('form').onsubmit = async e => {
  e.preventDefault();
  const code = formCode(); let name = $('name').value.trim();
  const twin = sameStore(name).find(c => c !== editing && c.value === code.value && c.format === code.format);
  const p = !name ? 'Enter the name of the shop or library.' : problem(code) || (twin ? `This code is already saved for ${twin.name}${twin.label ? ' as ' + twin.label : ''}.` : '');
  $('formErr').textContent = p; $('formErr').hidden = !p;
  if (p) { (name ? $('value') : $('name')).focus(); $('formErr').scrollIntoView({ block: 'center' }); return; }
  // Joining a store you already have keeps that store's spelling.
  if (!editing || storeKey(editing.name) !== storeKey(name)) name = sameStore(name)[0]?.name || name;
  const card = { id: editing?.id.replace('sample', 'card') || newId(), name, ...code, color: +document.querySelector('[name=color]:checked').value, label: $('label').value.trim(), memo: $('memo').value.trim() };
  cards = editing ? cards.map(c => c === editing ? card : c) : [...cards, card];
  cards = cards.map(c => storeKey(c.name) === storeKey(name) ? { ...c, name, color: card.color } : c); // one name and colour per store
  const ok = await save(); $('q').value = ''; render(); $('edit').close();
  if (ok) toast(name + ' saved');
};
$('del').onclick = async () => {
  const gone = editing; cards = cards.filter(c => c !== gone);
  const ok = await save(); render(); $('edit').close();
  if (ok) toast(gone.name + ' deleted', () => { cards.push(gone); save(); render(); });
};

/* ---------- import and export ---------- */
const plural = n => n === 1 ? '1 card' : n + ' cards';
const cardKey = c => storeKey(c.name) + '|' + c.format + '|' + c.value;
let step = '', pick = [], chosen = new Set(), taken = new Set(), importing = false, fromCard = false;
function show(s) {
  step = s;
  for (const id of ['ioHome', 'ioPick', 'ioSend', 'ioIn']) $(id).hidden = id !== s;
  $('ioBack').textContent = s === 'ioHome' || (s === 'ioSend' && fromCard) ? 'Close' : 'Back';
  if (!$('io').open) $('io').showModal();
  $('io').scrollTop = 0;
}
$('ioBtn').onclick = () => { fromCard = false; $('goExport').disabled = !cards.length; show('ioHome'); };
$('ioBack').onclick = () => {
  if (step === 'ioHome' || (step === 'ioSend' && fromCard)) $('io').close();
  else if (step === 'ioSend') show('ioPick');
  else if (step === 'ioPick' && importing) show('ioIn');
  else show('ioHome');
};
$('goExport').onclick = () => { importing = false; startPick([...cards], new Set(), new Set()); };
$('goImport').onclick = () => { $('paste').value = ''; $('inMsg').textContent = ''; show('ioIn'); };
$('showShare').onclick = () => { const c = current; $('show').close(); chosen = new Set([c]); fromCard = true; openSend(); };

// The tick list, used both ways. Cards in "off" are already saved and cannot be ticked.
function startPick(list, ticked, off) {
  pick = list.sort((a, b) => a.name.localeCompare(b.name) || title(a).localeCompare(title(b))); chosen = ticked; taken = off;
  $('pickH').textContent = importing ? 'Choose cards to import' : 'Choose cards to export';
  $('pickP').textContent = importing ? 'Untick any card you do not want.' : 'Only the cards you tick are shared.';
  $('pickList').replaceChildren(...pick.map(c => {
    const li = el('li'), l = el('label', off.has(c) ? 'off' : ''), box = el('input'), i = el('i'), t = el('span');
    box.type = 'checkbox'; box.checked = chosen.has(c); box.disabled = off.has(c); i.style.background = COLORS[c.color][0];
    box.onchange = () => { box.checked ? chosen.add(c) : chosen.delete(c); count(); };
    t.append(el('b', '', c.label ? `${c.name}, ${c.label}` : c.name), el('small', '', off.has(c) ? 'You already have this card' : pretty(c.value)));
    l.append(box, i, t); li.append(l); return li;
  }));
  count(); show('ioPick');
}
function count() {
  const free = pick.length - taken.size, n = chosen.size;
  $('pickCount').textContent = `${n} of ${free} chosen`;
  $('pickAll').textContent = n && n === free ? 'Choose none' : 'Choose all'; $('pickAll').hidden = !free;
  $('pickGo').disabled = !n; $('pickGo').textContent = `${importing ? 'Import' : 'Export'} ${n ? plural(n) : 'cards'}`;
}
$('pickAll').onclick = () => {
  const all = chosen.size < pick.length - taken.size; chosen = new Set(all ? pick.filter(c => !taken.has(c)) : []);
  $('pickList').querySelectorAll('input:not(:disabled)').forEach(b => { b.checked = all; }); count();
};
$('pickGo').onclick = async () => {
  if (!importing) return openSend();
  const add = pick.filter(c => chosen.has(c));
  for (const c of add) { const mate = sameStore(c.name)[0]; cards.push({ ...c, id: newId(), name: mate?.name || c.name, color: mate?.color ?? c.color }); }
  const ok = await save(); $('q').value = ''; render(); $('io').close();
  if (ok) toast(plural(add.length) + ' imported');
};

/* export: ways to send */
const CAN_SEND = !!plugin('Share') || (!FRAMED && !!navigator.share);
const picked = () => cards.filter(c => chosen.has(c));
function message() {
  const list = picked();
  return `${plural(list.length)} from Card Pocket: ${list.map(c => c.name + (c.label ? ` (${c.label})` : '')).join(', ')}.\nCopy this whole message, then in Card Pocket choose Import / export, Import cards, and paste it.\n\n${Codes.pack(list, $('withMemo').checked)}`;
}
function resetSend() { $('qrBox').hidden = $('ioText').hidden = true; $('sendMsg').textContent = ''; }
function openSend() {
  const list = picked(); resetSend();
  $('sendH').textContent = 'Export ' + (list.length === 1 ? list[0].name + (list[0].label ? `, ${list[0].label}` : '') : plural(list.length));
  $('sendP').textContent = `Anyone who gets ${list.length === 1 ? 'this card' : 'these cards'} can use ${list.length === 1 ? 'it' : 'them'}, including any points. Send only to people you trust.`;
  $('memoRow').style.display = list.some(c => c.memo) ? 'flex' : 'none';
  $('sendBtn').hidden = !CAN_SEND; show('ioSend');
}
$('withMemo').onchange = resetSend;
$('sendBtn').onclick = async () => {
  resetSend(); const text = message();
  try { await (plugin('Share') ? plugin('Share').share({ text }) : navigator.share({ text })); } catch {} // closing the share menu is not an error
};
$('qrBtn').onclick = () => {
  resetSend(); const value = Codes.pack(picked(), $('withMemo').checked);
  if (value.length > 1000) { $('sendMsg').textContent = 'That is too much for one QR code. Choose fewer cards, or send them as text.'; return; }
  const cv = el('canvas'), side = Math.min(innerWidth - 64, 460);
  draw(cv, { format: 'QRCode', value }, side, side); $('qrBox').replaceChildren(cv); $('qrBox').hidden = false;
  $('sendMsg').textContent = 'On the other phone, open Card Pocket, choose Import / export, Import cards, then Scan QR code.';
  $('qrBox').scrollIntoView({ block: 'nearest' });
};
$('copyBtn').onclick = async () => {
  resetSend(); const text = message();
  try { await navigator.clipboard.writeText(text); $('sendMsg').textContent = 'Copied. Paste it in a message or a note.'; }
  catch { $('ioText').value = text; $('ioText').hidden = false; $('ioText').select(); $('sendMsg').textContent = 'Copy the selected text below.'; }
};

/* import: read, then choose */
function openImport(text) {
  let list;
  try { list = clean(Codes.unpack(text.trim())).filter(c => c.name.trim() && !problem(c)); } catch { list = []; }
  if (!list.length) { show('ioIn'); $('inMsg').textContent = 'No cards found in that. Copy the whole message, including the long line that starts with CARDPOCKET1.'; return; }
  $('inMsg').textContent = '';
  list = [...new Map(list.map(c => [cardKey(c), c])).values()];
  const have = new Set(cards.map(cardKey)), off = new Set(list.filter(c => have.has(cardKey(c))));
  importing = true; startPick(list, new Set(list.filter(c => !off.has(c))), off);
}
$('inGo').onclick = () => openImport($('paste').value);
$('inScan').onclick = () => { if (FRAMED) { $('inMsg').textContent = 'The camera works in the installed app. In this preview, use a screenshot or paste the message.'; return; } $('camBtn').click(); };
$('inPhoto').onclick = () => $('photoBtn').click();
// A scan is either someone's exported cards or an ordinary shop card.
function gotCode(hit) {
  if (hit.value.startsWith(Codes.TAG)) return openImport(hit.value);
  if ($('io').open) { $('inMsg').textContent = 'That is not a Card Pocket export. To save a shop card, use Add card.'; return; }
  openEdit(hit, true);
}

/* ---------- message with undo ---------- */
let timer;
function toast(text, undo) {
  clearTimeout(timer); $('toastText').textContent = text; $('toastBtn').hidden = !undo;
  $('toastBtn').onclick = () => { undo(); $('toast').hidePopover(); };
  try { $('toast').hidePopover(); $('toast').showPopover(); } catch {}
  timer = setTimeout(() => { try { $('toast').hidePopover(); } catch {} }, undo ? 7000 : 2500);
}

/* ---------- start ---------- */
$('q').oninput = render;
$('q').onkeydown = e => { const l = found(); if (e.key === 'Enter') { e.preventDefault(); $('q').blur(); if ($('q').value.trim() && l.length === 1) openCard(l[0].id); } };
plugin('App')?.addListener('backButton', () => { const d = [...document.querySelectorAll('dialog[open]')].pop(); d ? d.close() : plugin('App').exitApp(); });
load().then(render);
if (!NATIVE && !FRAMED) {
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
}
