"""글꼴 추리기: 원본 TTF에서 이 게임에 필요한 글자만 남겨 assets/fonts/*.woff2로 만듦.

  pip install fonttools brotli
  python3 tools/fonts.py <원본이 있는 폴더>

원본(모두 SIL 오픈 글꼴 라이선스): GowunDodum.ttf, SongMyung.ttf, NotoSansKR-400.ttf, NotoSansSymbols2.ttf, NotoSansMath.ttf
남기는 글자: KS X 1001 한글 2,350자 + 라틴·문장 부호·화살표·도형 + 소스(index.html, src/*.js)에 나오는 모든 글자.
Noto 셋은 고운 돋움에 없는 글자만 차례로 나눠 맡음 (index.html의 unicode-range도 같이 고칠 것).
"""
import glob, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src, out = sys.argv[1], os.path.join(root, 'assets', 'fonts')

def ks_hangul():
    for a in range(0xB0, 0xC9):
        for b in range(0xA1, 0xFF):
            try: yield ord(bytes((a, b)).decode('euc-kr'))
            except UnicodeDecodeError: pass

base = set(ks_hangul())
for a, b in ((0x20, 0x7F), (0xA0, 0x180), (0x2010, 0x2040), (0x2190, 0x219A), (0x25A0, 0x2600), (0x3000, 0x3012), (0x3131, 0x3164)): base |= set(range(a, b))
used = set()
for f in [os.path.join(root, 'index.html'), *glob.glob(os.path.join(root, 'src', '*.js'))]: used |= {ord(c) for c in open(f, encoding='utf-8').read() if ord(c) >= 32}

def cut(name, to, keep):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'calt', 'ccmp']; o.hinting = False; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    f = subset.load_font(os.path.join(src, name), o); have = set(f.getBestCmap()); s = subset.Subsetter(o); s.populate(unicodes=keep & have); s.subset(f)
    p = os.path.join(out, to); subset.save_font(f, p, o); print(f'{to}: {len(keep & have)}자 {os.path.getsize(p) // 1024}KB'); return have

gowun = cut('GowunDodum.ttf', 'gowun-dodum.woff2', base | used)
song = cut('SongMyung.ttf', 'song-myung.woff2', base | used)
left = {c for c in used if c not in gowun}
for name, to in (('NotoSansKR-400.ttf', 'noto-sans-kr.woff2'), ('NotoSansSymbols2.ttf', 'noto-symbols.woff2'), ('NotoSansMath.ttf', 'noto-math.woff2')):
    have = cut(name, to, left); print('  unicode-range:', ','.join(f'U+{c:X}' for c in sorted(left & have))); left -= have
print('어디에도 없는 글자:', ' '.join(f'{chr(c)} U+{c:X}' for c in sorted(left)) or '없음')
