"""Turn the ported page parts in /tmp/port into Astro layout, components and pages."""
import os, re, sys, json, hashlib
from bs4 import BeautifulSoup
sys.path.insert(0, os.path.dirname(__file__))
from port import astro_escape

REPO = sys.argv[1]
SRC = os.path.join(REPO, 'src')
P = '/tmp/port'
meta = json.load(open('/tmp/port-meta.json'))
KEYS = ['home', 'about', 'products', 'case-study', 'contact', 'mcd']

ACTIVE_RE = re.compile(r'\b(current-menu-item|current_page_item|current-menu-ancestor|current-page-ancestor|current-menu-parent|current_page_parent|page_item|page-item-\d+)\b')


def clean_html(s):
    # random per-request ids from the theme
    s = re.sub(r'ld-fancy-heading-6b24[0-9a-f]{9}', lambda m: 'ld-fh-' + hashlib.md5(m.group(0).encode()).hexdigest()[:6], s)
    return s


def strip_active(soup):
    for li in soup.find_all('li'):
        cls = li.get('class')
        if cls:
            li['class'] = [c for c in cls if not ACTIVE_RE.fullmatch(c)]
    for a in soup.find_all('a', attrs={'aria-current': True}):
        del a['aria-current']


def fix_forms(soup):
    """Contact Form 7 -> our PHP endpoint. Mailchimp newsletter -> removed."""
    for wrap in soup.select('div.wpcf7'):
        form = wrap.find('form')
        if not form:
            continue
        form['action'] = '/contact.php'
        form['method'] = 'post'
        form['data-contact-form'] = ''
        for k in ('novalidate', 'data-status'):
            if form.has_attr(k):
                del form[k]
        hid = form.find('fieldset', class_='hidden-fields-container')
        if hid:
            hid.decompose()
        for inp in form.find_all('input', attrs={'type': 'hidden'}):
            inp.decompose()
        # honeypot for spam
        hp = soup.new_tag('input', attrs={'type': 'text', 'name': 'website', 'tabindex': '-1',
                                          'autocomplete': 'off', 'class': 'hp-field', 'aria-hidden': 'true'})
        form.insert(0, hp)
    for f in soup.select('form.ld_subscribe_form'):
        f['action'] = '/contact.php'
        f['data-newsletter-form'] = ''
        for inp in f.find_all('input', attrs={'type': 'hidden'}):
            inp.decompose()
        f.append(soup.new_tag('input', attrs={'type': 'hidden', 'name': 'form_type', 'value': 'newsletter'}))
        f.insert(0, soup.new_tag('input', attrs={'type': 'text', 'name': 'website', 'tabindex': '-1',
                                                 'autocomplete': 'off', 'class': 'hp-field', 'aria-hidden': 'true'}))
        em = f.find('input', attrs={'type': 'email'})
        if em:
            em['required'] = ''
            em['aria-label'] = 'Email address'


def native_lazy(soup):
    """Theme JS lazy-loading -> native loading="lazy"."""
    for img in soup.find_all('img'):
        if img.has_attr('data-src'):
            img['src'] = img['data-src']; del img['data-src']
            if img.has_attr('data-srcset'):
                img['srcset'] = img['data-srcset']; del img['data-srcset']
            if img.has_attr('data-sizes'):
                img['sizes'] = img['data-sizes']; del img['data-sizes']
            img['loading'] = 'lazy'
            img['class'] = [c for c in img.get('class', []) if c != 'ld-lazyload']


def cleanup(soup):
    """Remove leftover theme demo content and fix dead links."""
    # sections hidden on every device are theme demo leftovers (team cards, "FloorPlan" example)
    for el in soup.find_all(class_='elementor-hidden-desktop'):
        cls = el.get('class', [])
        if 'elementor-hidden-tablet' in cls and 'elementor-hidden-mobile' in cls:
            el.decompose()
    for a in soup.find_all('a', href=True):
        txt = a.get_text(' ', strip=True)
        if a['href'] not in ('#', ''):
            continue
        if 'Learn more' in txt:
            w = a.find_parent(class_='elementor-widget') or a
            w.decompose()
        elif txt in ('Digital Printing', 'Uniform & Apparel', 'Laser Engraving', 'DTF Printing', 'Sublimation', 'Epoxy Doming'):
            a['href'] = '/products/'
        elif 'message' in txt:
            a['href'] = '/contact-orvalta/'
        elif 'call' in txt:
            a['href'] = 'tel:+971545893747'
        elif 'Privacy' in txt:
            a.unwrap()
    for t in soup.find_all(string=lambda x: x and 'or or' in x):
        t.replace_with(t.replace('Staff or or Hospitality', 'Staff or Hospitality'))
    for el in soup.find_all(attrs={'alt': True}):
        el['alt'] = el['alt'].replace('Staff or or Hospitality', 'Staff or Hospitality')


def prep(soup):
    cleanup(soup)
    fix_forms(soup)
    strip_active(soup)
    native_lazy(soup)


def to_astro(el_html):
    return astro_escape(clean_html(el_html))


def load(key):
    return BeautifulSoup(open(f'{P}/{key}.wrap.html').read(), 'html.parser')


def write(path, text):
    path = os.path.join(SRC, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    text = text.replace('https://staging-arc.liquid-themes.com/classic-two/wp-content/uploads/2023/02/title-wrapper-bg.svg',
                        '/media/2023/02/title-wrapper-bg.svg')
    open(path, 'w').write(text)


# ---------------------------------------------------------------- styles
heads = {k: json.load(open(f'{P}/{k}.head.json')) for k in KEYS}
common_ids = []
for sid, css in heads['about']:
    if all(any(c == css for _, c in heads[k]) for k in KEYS):
        common_ids.append((sid, css))
write('styles/common.css', '\n'.join(f'/* {sid or "inline"} */\n{css}' for sid, css in common_ids))
common_css = {c for _, c in common_ids}
page_css = {k: [(sid, c) for sid, c in heads[k] if c not in common_css] for k in KEYS}
for k in KEYS:
    write(f'styles/pages/{k}.css', '\n'.join(f'/* {sid} */\n{c}' for sid, c in page_css[k]))

# ---------------------------------------------------------------- shared header/footer from About
about = load('about')
prep(about)
wrap = about.find(id='wrap')
header = wrap.find('header', recursive=False)
footer = wrap.find('footer', recursive=False)
gdpr = wrap.find(class_='lqd-gdpr', recursive=False)
write('components/SiteHeader.astro', '---\n// Header for inner pages (ported from the ArcHub theme)\n---\n'
      '<div class="lqd-sticky-placeholder d-none"></div>\n' + to_astro(str(header)) + '\n')
write('components/SiteFooter.astro', '---\n// Footer with callback form (ported from the ArcHub theme)\n---\n' + to_astro(str(footer)) + '\n')
gdpr_soup = BeautifulSoup(str(gdpr), 'html.parser')
cleanup(gdpr_soup)
write('components/CookieNotice.astro', '---\n---\n' + to_astro(str(gdpr_soup)) + '\n')

# body-level extras (custom cursor, templates) minus the empty WhatsApp placeholder
ex = BeautifulSoup(open(f'{P}/about.extras.html').read(), 'html.parser')
for q in ex.select('.qlwapp'):
    q.decompose()
for d in ex.find_all('div', recursive=False):
    if not d.get('class') and not d.get_text(strip=True):
        d.decompose()
# skip-link block is in extras too
write('components/BodyExtras.astro', '---\n---\n' + to_astro(str(ex)) + '\n')

# ---------------------------------------------------------------- pages
PAGE_FILES = {'home': 'index.astro', 'about': 'about-us.astro', 'products': 'products.astro',
              'case-study': 'case-study.astro', 'contact': 'contact-orvalta.astro', 'mcd': '2025/12/08/mcd.astro'}

for k in KEYS:
    soup = load(k)
    prep(soup)
    w = soup.find(id='wrap')
    parts = []
    for c in w.find_all(recursive=False):
        cls = c.get('class') or []
        if c.name == 'header' or c.name == 'footer' or 'lqd-gdpr' in cls or 'lqd-sticky-placeholder' in cls:
            continue
        parts.append(str(c))
    body = to_astro('\n'.join(parts))
    m = meta[k]
    depth = PAGE_FILES[k].count('/')
    rel = '../' * (depth + 1)
    inner = k != 'home'
    title = m['title'].replace('&', '&amp;')
    fm = [
        '---',
        f"import Base from '{rel}layouts/Base.astro';",
    ]
    if inner:
        fm += [f"import SiteHeader from '{rel}components/SiteHeader.astro';",
               f"import SiteFooter from '{rel}components/SiteFooter.astro';"]
    fm += [f"import pageCss from '{rel}styles/pages/{k}.css?raw';",
           '---']
    out = '\n'.join(fm) + '\n'
    out += (f'<Base title={json.dumps(m["title"])} description={json.dumps(m["desc"])} '
            f'bodyClass={json.dumps(m["body_class"])} pageCss={{pageCss}}>\n')
    if inner:
        out += '<SiteHeader />\n'
    out += body + '\n'
    if inner:
        out += '<SiteFooter />\n'
    out += '</Base>\n'
    write('pages/' + PAGE_FILES[k], out)
print('ok')
