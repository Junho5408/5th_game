// 번호로 고른 단락만 실행: NODE_PATH=$(npm root -g) node tests/sec.js 53 101      (V=1이면 통과한 줄도 보여 줌)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), dir = path.join(__dirname, 'parts');
const src = fs.readFileSync(path.join(__dirname, 'play.test.js'), 'utf8'), split = s => s.split(/^(?=  \/\/ \d+\. )/m), parts = split(src), head = parts.shift(), want = process.argv.slice(2);
const tailAt = parts[parts.length - 1].search(/^  check\('.*(오류|에러)/m), tail = parts[parts.length - 1].slice(tailAt); parts[parts.length - 1] = parts[parts.length - 1].slice(0, tailAt);
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) parts.push(...split(fs.readFileSync(path.join(dir, f), 'utf8').trimEnd() + '\n').filter(p => /^  \/\/ \d+\. /.test(p)));
const pick = parts.filter(p => want.includes(p.match(/\d+/)[0])), f = path.join(__dirname, `.sec-${want.join('_').slice(0, 40)}-${process.pid}.js`);
fs.writeFileSync(f, head + '  let s;\n' + pick.map(p => p.replace(/^  let s = /m, '  s = ')).join('') + tail);
const r = spawnSync(process.execPath, [f], { encoding: 'utf8', timeout: 300000 }); fs.unlinkSync(f);
console.log((r.stdout + r.stderr).split('\n').filter(l => process.env.V || !/^PASS/.test(l)).join('\n').slice(0, 9000)); if (r.signal) console.log(`도중에 멈춤 (${r.signal}): 300초 안에 끝나지 않음`); process.exit(r.status ?? 1);
