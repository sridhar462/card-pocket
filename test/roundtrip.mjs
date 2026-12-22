// Draws each kind of code, scans it, then redraws the scan and scans it again.
import fs from 'node:fs';
import bwip from 'bwip-js/node';
import { readBarcodes, prepareZXingModule } from 'zxing-wasm/reader';
import '../www/codes.js';
await prepareZXingModule({ overrides: { wasmBinary: fs.readFileSync(new URL('../www/vendor/zxing_reader.wasm', import.meta.url)).buffer }, fireImmediately: true });
const png = o => bwip.toBuffer({ ...o, scale: 3, padding: 12, backgroundcolor: 'ffffff' });
const read = async b => (await readBarcodes(new Blob([await b]), { maxNumberOfSymbols: 1, textMode: 'Plain' }))[0];
const cases = [
  ['EAN13', '2901234567892'.slice(0, 12)], ['EAN8', '9638507'], ['UPCA', '03600029145'], ['UPCE', '0123451', 1], ['UPCE', '0123453', 1], ['UPCE', '0123454', 1], ['UPCE', '0123457', 1],
  ['Code128', '6340091234567890123'], ['Code128', 'LIB-0042 ab^c'], ['Code128', '0109501101530003\x1d10AB', true],
  ['Code39', 'LIB-30012'], ['Code39', 'lib30012'], ['Code93', 'CARD93'], ['Codabar', 'A29001234567890B'], ['ITF', '1234567890'],
  ['QRCode', 'https://example.com/c?id=42'], ['QRCode', 'Müller é 会员 7'], ['Aztec', 'AZ-1234567'], ['DataMatrix', 'DM-99812'], ['PDF417', 'PDF-55512345'],
  ['QRCode', '0109501101530003\x1d10AB', true], ['DataMatrix', '0109501101530003\x1d10AB', true],
];
let bad = 0;
for (const [format, value, gs1] of cases) {
  let line = `${format} ${JSON.stringify(value)}: `;
  try {
    const a = await read(png(Codes.drawOptions({ format, value, gs1: gs1 === true })));
    const c = Codes.fromScan(a);
    const b = await read(png(Codes.drawOptions(c)));
    const same = b && b.text === a.text && b.format === a.format && b.symbologyIdentifier === a.symbologyIdentifier
      && (format === 'UPCE' ? c.value.startsWith(value) : a.text.replace(/\x1d/g, '').includes(value.replace(/\x1d/g, '').slice(1, -1)));
    line += (same ? 'ok' : 'FAIL') + ` -> ${a.format} ${a.symbologyIdentifier} ${JSON.stringify(a.text)}` + (same ? '' : ` / ${b && b.text}`);
    if (!same) bad++;
  } catch (e) { bad++; line += 'FAIL ' + e; }
  console.log(line);
}
console.log(bad ? `${bad} failed` : 'All codes survive scan and redraw');
process.exit(bad ? 1 : 0);
