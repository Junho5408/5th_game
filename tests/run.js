// play.test.js를 번호 붙은 단락 단위로 나눠 여러 브라우저에서 동시에 실행 (검사 내용은 그대로, 시간만 줄임)
// 실행: node tests/run.js [동시에 돌릴 수, 기본 3]
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const N = Number(process.argv[2]) || 3, src = fs.readFileSync(path.join(__dirname, 'play.test.js'), 'utf8');
const extra = path.join(__dirname, 'parts'), more = fs.readdirSync(extra).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(extra, f), 'utf8').trimEnd() + '\n').join('');
const parts = src.split(/^(?=  \/\/ \d+\. )/m), head = parts.shift().replace(/shot-title/g, 'shot-title'), tailAt = parts[parts.length - 1].search(/^  check\('.*(오류|에러)/m);
if (tailAt < 0) throw new Error('마지막 오류 검사 줄을 찾지 못함');
const tail = parts[parts.length - 1].slice(tailAt); parts[parts.length - 1] = parts[parts.length - 1].slice(0, tailAt); parts.push(...more.split(/^(?=  \/\/ \d+\. )/m).filter(p => /^  \/\/ \d+\. /.test(p)).map(p => '  {\n' + p + '  }\n'));   // 단락끼리 변수 이름이 겹쳐도 되게
const total = ((src + more).match(/^\s*check\(/gm) || []).length;
const shards = Array.from({ length: N }, () => []);
parts.forEach((p, i) => shards[i % N].push(p.replace(/^  let s = /m, '  s = ')));
const t0 = Date.now(); let pass = 0, fail = 0, crash = 0, bad = false;
Promise.all(shards.map((list, k) => new Promise(done => {
  const f = path.join(__dirname, `.shard-${k}.js`); fs.writeFileSync(f, head + '  let s;\n' + list.join('') + tail);
  const p = spawn(process.execPath, [f], { env: process.env }); let out = '';
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => { fs.unlinkSync(f); pass += (out.match(/^PASS/gm) || []).length; fail += (out.match(/^FAIL/gm) || []).length; if (code) bad = true; if (code && !/^FAIL/m.test(out)) { crash++; console.log(`!! 조각 ${k}이 끝까지 못 돌고 멈춤`); } else if (code && /^Node\.js v/m.test(out)) { crash++; console.log(`!! 조각 ${k}이 도중에 멈춤`); } console.log(out.split('\n').filter(l => process.env.VERBOSE || !/^PASS/.test(l)).join('\n').trim()); done(); });
}))).then(() => { console.log(`통과 ${pass} · 실패 ${fail}${crash ? ` · 도중에 멈춘 조각 ${crash}` : ''} (검사 문장 ${total}개, 조각 ${N}개, ${((Date.now() - t0) / 1000).toFixed(0)}초)`); process.exit(bad || fail ? 1 : 0); });
