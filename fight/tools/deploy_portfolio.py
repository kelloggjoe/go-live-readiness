#!/usr/bin/env python3
"""Copy the playable game into the portfolio site as /open-palm/.

Usage: python3 fight/tools/deploy_portfolio.py /path/to/joe-ferber-portfolio

Only the files the game needs are copied (no trailer, tests or tools). The site sits behind a
cache that holds scripts for hours, so every module import and asset URL gets ?v=<content hash>.
"""
import hashlib, pathlib, re, shutil, sys

SRC = pathlib.Path(__file__).resolve().parents[1]
FILES = ['index.html', 'style.css', 'vendor/three.module.min.js'] + sorted(p.relative_to(SRC).as_posix() for p in (SRC / 'js').glob('*.js'))

def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    dst = pathlib.Path(sys.argv[1]).resolve() / 'open-palm'
    h = hashlib.sha256()
    for f in FILES:
        h.update((SRC / f).read_bytes())
    v = h.hexdigest()[:10]
    if dst.exists():
        shutil.rmtree(dst)
    for f in FILES:
        out = dst / f
        out.parent.mkdir(parents=True, exist_ok=True)
        if f.endswith('.js') and not f.startswith('vendor/'):
            src = (SRC / f).read_text()
            src = re.sub(r"""(from\s+['"])(\.{1,2}/[^'"?]+\.js)(['"])""", rf"\g<1>\g<2>?v={v}\g<3>", src)
            out.write_text(src)
        elif f == 'index.html':
            s = (SRC / f).read_text()
            s = re.sub(r'<meta name="claude:search"[^>]*>\n', '', s)
            s = s.replace('<title>Open Palm: 1v1 Combat Tech Demo</title>', '\n'.join([
                '<title>Open Palm | Joe Ferber</title>',
                '<meta name="description" content="A one-on-one kung fu fighting game in the browser, with parries, counters, takedowns and an exhibition mode where two AI fighters go all out.">',
                '<meta property="og:type" content="website">',
                '<meta property="og:title" content="Open Palm">',
                '<meta property="og:description" content="A one-on-one kung fu fighting game in the browser.">',
                '<meta property="og:url" content="https://joeferber.com/open-palm/">',
                '<meta name="twitter:card" content="summary">',
                '<link rel="canonical" href="https://joeferber.com/open-palm/">',
                '<link rel="icon" href="/assets/favicon.svg?v=2" type="image/svg+xml">',
                '<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2">',
            ]))
            s = s.replace('href="style.css"', f'href="style.css?v={v}"').replace('src="js/main.js"', f'src="js/main.js?v={v}"')
            s = s.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Generated from kelloggjoe/go-live-readiness fight/ by tools/deploy_portfolio.py. Edit it there. -->', 1)
            out.write_text(s)
        else:
            shutil.copyfile(SRC / f, out)
    print(f'copied {len(FILES)} files to {dst} (v={v})')

if __name__ == '__main__':
    main()
