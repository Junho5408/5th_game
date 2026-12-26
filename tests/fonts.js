// 같이 넣은 글꼴(assets/fonts/*.woff2)에 소스의 모든 글자가 있는지. 단독 실행: node tests/fonts.js
const fs = require('fs'), path = require('path'), zlib = require('zlib'), root = path.join(__dirname, '..');
// woff2에서 cmap(글자 → 그림 번호 표)만 읽음
function chars(file) {
  const b = fs.readFileSync(file), n = b.readUInt16BE(12); let p = 48, off = 0, at = -1;
  const num = () => { let v = 0, c; do { c = b[p++]; v = v * 128 + (c & 127); } while (c & 128); return v; };
  for (let i = 0; i < n; i++) { const f = b[p++], k = f & 63, ver = f >> 6; let tag = k; if (k === 63) { tag = b.toString('latin1', p, p + 4); p += 4; } const len = num(), shape = k === 10 || k === 11 ? ver !== 3 : ver !== 0, size = shape ? num() : len; if (k === 0 || tag === 'cmap') at = off; off += size; }   // 0 cmap, 10 glyf, 11 loca
  const d = zlib.brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20))), c = d.subarray(at), out = new Set();
  for (let i = 0; i < c.readUInt16BE(2); i++) {
    const t = c.subarray(c.readUInt32BE(8 + i * 8)), f = t.readUInt16BE(0);
    if (f === 12) for (let j = 0; j < t.readUInt32BE(12); j++) for (let v = t.readUInt32BE(16 + j * 12), e = t.readUInt32BE(20 + j * 12); v <= e; v++) out.add(v);
    if (f === 4) { const s = t.readUInt16BE(6); for (let j = 0; j < s; j += 2) { const e = t.readUInt16BE(14 + j), a = t.readUInt16BE(16 + s + j), dl = t.readUInt16BE(16 + s * 2 + j), r = t.readUInt16BE(16 + s * 3 + j); for (let v = a; v <= e && v < 65535; v++) { const g = r ? t.readUInt16BE(16 + s * 3 + j + r + (v - a) * 2) : (v + dl) & 65535; if (g) out.add(v); } } }
  }
  return out;
}
function missing() {
  const dir = path.join(root, 'assets/fonts'), have = new Set(); for (const f of fs.readdirSync(dir)) if (f.endsWith('.woff2')) for (const c of chars(path.join(dir, f))) have.add(c);
  const lost = {}, files = ['index.html', ...fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.js')).map(f => 'src/' + f)];
  for (const f of files) for (const c of fs.readFileSync(path.join(root, f), 'utf8')) if (c.codePointAt(0) >= 32 && !have.has(c.codePointAt(0))) (lost[c] ||= new Set()).add(f);
  return { have: have.size, lost: Object.entries(lost).map(([c, s]) => `${c} ${[...s]}`) };
}
module.exports = { chars, missing };
if (require.main === module) { const r = missing(); console.log(`글꼴 글자 ${r.have}자, 빠진 글자 ${r.lost.length}`, r.lost); process.exit(r.lost.length ? 1 : 0); }
