"""Port the rendered WordPress pages of orvalta.com into an Astro project.

Reads the raw page HTML saved in RAW_DIR, rewrites asset URLs to local paths,
copies/downloads every referenced asset into public/, bundles the theme CSS
into src/styles/theme.css and writes one .astro page per route.
"""
import os, re, sys, json, shutil, subprocess, posixpath
from urllib.parse import urlsplit, urljoin, unquote
from bs4 import BeautifulSoup, NavigableString, Comment

RAW_DIR = '/tmp/raw'
MIRROR = '/tmp/mirror/orvalta.com'
CACHE = '/tmp/assetcache'
REPO = sys.argv[1]
PUBLIC = os.path.join(REPO, 'public')
SRC = os.path.join(REPO, 'src')
ORIGIN = 'https://orvalta.com'

PAGES = [
    # raw file, route file, title-bar? , key
    ('home', 'index.astro', 'home'),
    ('about-us', 'about-us.astro', 'about'),
    ('products', 'products.astro', 'products'),
    ('case-study', 'case-study.astro', 'case-study'),
    ('contact-orvalta', 'contact-orvalta.astro', 'contact'),
    ('2025_12_08_mcd', '2025/12/08/mcd.astro', 'mcd'),
]

ROUTES = {
    '/': '/', '/about-us/': '/about-us/', '/products/': '/products/',
    '/case-study/': '/case-study/', '/contact-orvalta/': '/contact-orvalta/',
    '/2025/12/08/mcd/': '/2025/12/08/mcd/',
}

missing = []


def local_path_for(path):
    """Map a /wp-content/... or /wp-includes/... path to a public URL path."""
    p = path
    if p.startswith('/wp-content/uploads/'):
        return '/media/' + p[len('/wp-content/uploads/'):]
    if p.startswith('/wp-content/themes/archub/'):
        return '/assets/theme/' + p[len('/wp-content/themes/archub/'):]
    if p.startswith('/wp-content/plugins/'):
        return '/assets/plugins/' + p[len('/wp-content/plugins/'):]
    if p.startswith('/wp-includes/'):
        return '/assets/wp/' + p[len('/wp-includes/'):]
    return None


def fetch(path):
    """Return a local file for an orvalta.com path, from the mirror or the network."""
    m = os.path.join(MIRROR, path.lstrip('/'))
    if os.path.isfile(m):
        return m
    c = os.path.join(CACHE, path.lstrip('/'))
    if os.path.isfile(c):
        return c
    os.makedirs(os.path.dirname(c), exist_ok=True)
    r = subprocess.run(['curl', '-sS', '-f', '-A', 'Mozilla/5.0', '-o', c, ORIGIN + path])
    if r.returncode != 0:
        missing.append(path)
        return None
    return c


def ensure_asset(path):
    """Copy an asset into public/ and return its new URL (or None)."""
    path = unquote(path.split('?')[0].split('#')[0])
    new = local_path_for(path)
    if not new:
        return None
    dest = os.path.join(PUBLIC, new.lstrip('/'))
    if not os.path.isfile(dest):
        src = fetch(path)
        if not src:
            return new
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copyfile(src, dest)
    return new


def rewrite_url(u):
    if not u:
        return u
    u = u.strip()
    if u.startswith(('#', 'mailto:', 'tel:', 'data:', 'javascript:')):
        return u
    s = urlsplit(u)
    host = s.netloc.lower()
    if host and host not in ('orvalta.com', 'www.orvalta.com'):
        return u
    if not host and not u.startswith('/'):
        return u
    path = s.path or '/'
    if path.startswith(('/wp-content/', '/wp-includes/')):
        new = ensure_asset(path)
        return new or u
    if path in ROUTES:
        return ROUTES[path] + (('#' + s.fragment) if s.fragment else '')
    m = re.match(r'^/portfolio-category/([^/]+)/?$', path)
    if m:
        return '/products/#' + m.group(1)
    m = re.match(r'^/portfolio/([^/]+)/?$', path)
    if m:
        return '/products/'
    if path.startswith('/cdn-cgi/l/email-protection'):
        return 'mailto:info@orvalta.com'
    return path + (('#' + s.fragment) if s.fragment else '')


def rewrite_srcset(v):
    out = []
    for part in v.split(','):
        bits = part.strip().split()
        if not bits:
            continue
        bits[0] = rewrite_url(bits[0])
        out.append(' '.join(bits))
    return ', '.join(out)


URL_ATTRS = ('src', 'href', 'data-src', 'poster', 'data-bg', 'data-lazy-src', 'action')
SRCSET_ATTRS = ('srcset', 'data-srcset', 'data-lazy-srcset')


def rewrite_css(css, base_path):
    """Rewrite url(...) in CSS. base_path is the CSS file's site path (or '/' for inline)."""
    def repl(m):
        raw = m.group(2).strip()
        if raw.startswith(('data:', '#')):
            return m.group(0)
        full = urljoin(ORIGIN + base_path, raw)
        s = urlsplit(full)
        if s.netloc not in ('orvalta.com', 'www.orvalta.com'):
            return m.group(0)
        new = ensure_asset(s.path)
        if not new:
            return m.group(0)
        return 'url("%s")' % new
    css = re.sub(r'url\((["\']?)([^)"\']+)\1\)', repl, css)
    # absolute uploads URLs inside escaped JSON/CSS strings
    css = re.sub(r'https?:\\?/\\?/(?:www\.)?orvalta\.com\\?/wp-content\\?/uploads\\?/([^"\'\s)]+)',
                 lambda m: (ensure_asset('/wp-content/uploads/' + m.group(1).replace('\\/', '/')) or m.group(0)), css)
    return css


def rewrite_inline_json_urls(text):
    def repl(m):
        p = m.group(0)
        clean = re.sub(r'^https?:', '', p).replace('\\/', '/')
        clean = re.sub(r'^//(?:www\.)?orvalta\.com', '', clean)
        new = ensure_asset(clean)
        return new or p
    return re.sub(r'https?:\\?/\\?/(?:www\.)?orvalta\.com(?:\\?/[A-Za-z0-9_.%-]+)+', repl, text)


def rewrite_tree(root):
    for el in root.find_all(True):
        for a in URL_ATTRS:
            if el.has_attr(a):
                el[a] = rewrite_url(el[a])
        for a in SRCSET_ATTRS:
            if el.has_attr(a):
                el[a] = rewrite_srcset(el[a])
        if el.has_attr('style'):
            el['style'] = rewrite_css(el['style'], '/')
        for a in list(el.attrs):
            v = el.attrs[a]
            if isinstance(v, str) and 'orvalta.com' in v and a not in URL_ATTRS:
                el[a] = rewrite_inline_json_urls(v)
        if el.name == 'style' and el.string:
            el.string = rewrite_css(el.string, '/')
        # Cloudflare email obfuscation
        if el.name == 'a' and el.has_attr('href') and 'email-protection' in el.get('href', ''):
            el['href'] = 'mailto:info@orvalta.com'
        if el.has_attr('data-cfemail'):
            el.replace_with('info@orvalta.com')


def strip_junk(root):
    for c in root.find_all(string=lambda t: isinstance(t, Comment)):
        c.extract()
    for s in root.find_all('script'):
        typ = s.get('type', '')
        if typ in ('text/template', 'text/html'):
            continue
        s.decompose()
    for n in root.find_all('noscript'):
        n.decompose()
    for l in root.find_all('link'):
        l.decompose()


# ---------------------------------------------------------------- astro escaping

def astro_escape(html):
    """Make raw HTML safe as Astro template markup.

    Braces in text are expressions in Astro, so escape them outside tags.
    <style>/<script> get is:inline so Astro leaves them alone.
    """
    out = []
    i = 0
    n = len(html)
    in_raw = None
    while i < n:
        if in_raw:
            end = html.find('</' + in_raw, i)
            if end == -1:
                end = n
            out.append(html[i:end])
            i = end
            in_raw = None
            continue
        if html[i] == '<':
            j = i
            q = None
            while j < n:
                ch = html[j]
                if q:
                    if ch == q:
                        q = None
                elif ch in '"\'':
                    q = ch
                elif ch == '>':
                    break
                j += 1
            tag = html[i:j + 1]
            m = re.match(r'<(style|script)\b', tag)
            if m:
                tag = tag[:len(m.group(0))] + ' is:inline' + tag[len(m.group(0)):]
                in_raw = m.group(1)
            out.append(tag)
            i = j + 1
        else:
            j = html.find('<', i)
            if j == -1:
                j = n
            txt = html[i:j].replace('{', '&#123;').replace('}', '&#125;')
            out.append(txt)
            i = j
    return ''.join(out)


def serialize(el):
    return el.decode(formatter='minimal') if hasattr(el, 'decode') else str(el)


# ------------------------------------------------------------------ main

def main():
    os.makedirs(PUBLIC, exist_ok=True)
    css_order = []          # (id, href path)
    page_data = {}
    for raw, route, key in PAGES:
        html = open(os.path.join(RAW_DIR, raw + '.html'), encoding='utf-8').read()
        soup = BeautifulSoup(html, 'html.parser')
        head = soup.head
        title = head.title.string if head.title else 'Orvalta'
        desc = head.find('meta', attrs={'name': 'description'})
        head_items = []
        for el in head.find_all(['link', 'style'], recursive=True):
            if el.name == 'link' and 'stylesheet' in (el.get('rel') or []):
                href = el.get('href', '')
                s = urlsplit(href)
                if 'fonts.googleapis.com' in href:
                    continue
                if s.netloc in ('orvalta.com', 'www.orvalta.com'):
                    if (el.get('id'), s.path) not in css_order:
                        css_order.append((el.get('id'), s.path))
            elif el.name == 'style':
                sid = el.get('id', '')
                if sid in ('wp-emoji-styles-inline-css',):
                    continue
                head_items.append((sid, rewrite_css(el.string or '', '/')))
        # body-level stylesheet links too
        for el in soup.body.find_all('link'):
            href = el.get('href', '')
            s = urlsplit(href)
            if 'stylesheet' in (el.get('rel') or []) and 'fonts.googleapis.com' not in href \
                    and s.netloc in ('orvalta.com', 'www.orvalta.com'):
                if (el.get('id'), s.path) not in css_order:
                    css_order.append((el.get('id'), s.path))
        body = soup.body
        body_class = ' '.join(body.get('class', []))
        wrap = body.find(id='wrap')
        extras = []
        for el in body.find_all(recursive=False):
            if el is wrap or el.name in ('script', 'link', 'noscript'):
                continue
            extras.append(el)
        strip_junk(wrap)
        rewrite_tree(wrap)
        for e in extras:
            if hasattr(e, 'find_all'):
                strip_junk(e)
                rewrite_tree(e)
        page_data[key] = dict(route=route, title=title,
                              desc=desc['content'] if desc else '',
                              body_class=body_class, head_styles=head_items,
                              wrap=wrap, extras=extras)
    json.dump(page_data and {k: dict(route=v['route'], title=v['title'], desc=v['desc'],
                                     body_class=v['body_class']) for k, v in page_data.items()},
              open('/tmp/port-meta.json', 'w'), indent=1)

    # ---- theme css bundle
    os.makedirs(os.path.join(SRC, 'styles'), exist_ok=True)
    bundle = []
    for cid, path in css_order:
        f = fetch(path)
        if not f:
            continue
        css = open(f, encoding='utf-8', errors='replace').read()
        bundle.append('/* %s */\n%s' % (cid, rewrite_css(css, path)))
    open(os.path.join(SRC, 'styles', 'theme.css'), 'w').write('\n'.join(bundle))

    # ---- dump parts for the next step
    os.makedirs('/tmp/port', exist_ok=True)
    for key, d in page_data.items():
        open('/tmp/port/%s.wrap.html' % key, 'w').write(serialize(d['wrap']))
        open('/tmp/port/%s.extras.html' % key, 'w').write('\n'.join(serialize(e) for e in d['extras']))
        json.dump(d['head_styles'], open('/tmp/port/%s.head.json' % key, 'w'))
    print('css files:', [c for c, _ in css_order])
    print('missing:', missing)


if __name__ == '__main__':
    main()
