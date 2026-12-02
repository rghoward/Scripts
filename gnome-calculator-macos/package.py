#!/usr/bin/env python3
"""Wrap the unmodified upstream executable in a native macOS app bundle."""
from pathlib import Path
import os
import shlex
import platform
import plistlib
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit

app, hb, version = sys.argv[1:]
app = Path(app)
root = Path(__file__).resolve().parent
contents = app / 'Contents'
resources = contents / 'Resources'
macos = contents / 'MacOS'
macos.mkdir(parents=True, exist_ok=True)
flags = shlex.split(subprocess.check_output(
    [f'{hb}/bin/pkg-config', '--cflags', '--libs', 'libadwaita-1', 'gtksourceview-5', 'libsoup-3.0'],
    text=True))
subprocess.run(['clang', '-arch', 'arm64', '-O2', str(root / 'runtime-check.c'),
                *flags, '-o', str(resources / 'bin/runtime-check')], check=True)
subprocess.run(['clang', '-arch', 'arm64', '-O2',
                str(root / 'launcher.c'),
                '-framework', 'CoreFoundation',
                '-o', str(macos / 'GNOME Calculator')], check=True)
with (contents / 'Info.plist').open('wb') as f:
    plistlib.dump({
        'CFBundleDevelopmentRegion': 'en',
        'CFBundleDisplayName': 'GNOME Calculator',
        'CFBundleName': 'GNOME Calculator',
        'CFBundleExecutable': 'GNOME Calculator',
        'CFBundleIdentifier': 'org.gnome.Calculator',
        'CFBundlePackageType': 'APPL',
        'CFBundleShortVersionString': version,
        'CFBundleVersion': version,
        'CFBundleIconFile': 'Calculator',
        'LSMinimumSystemVersion': platform.mac_ver()[0].split('.')[0] + '.0',
        'NSHighResolutionCapable': True,
        'NSPrincipalClass': 'NSApplication',
        'NSHumanReadableCopyright': 'GNOME Calculator contributors. GPL-3.0-or-later.',
    }, f)
iconset = root / 'Calculator.iconset'
iconset.mkdir(exist_ok=True)
svg = root / 'upstream/data/icons/hicolor/scalable/apps/org.gnome.Calculator.svg'
for size in (16, 32, 128, 256, 512):
    for scale in (1, 2):
        suffix = '@2x' if scale == 2 else ''
        subprocess.run([f'{hb}/bin/rsvg-convert', '-w', str(size * scale),
                        '-h', str(size * scale), '-o',
                        str(iconset / f'icon_{size}x{size}{suffix}.png'), str(svg)], check=True)
subprocess.run(['iconutil', '-c', 'icns', str(iconset), '-o',
                str(resources / 'Calculator.icns')], check=True)
subprocess.run([f'{hb}/bin/glib-compile-schemas',
                str(resources / 'share/glib-2.0/schemas')], check=True)
class ManualLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        self.links.extend(value for key, value in attrs if key in ('href', 'src') and value)

def render_help(language):
    source = resources / 'share/help' / language / 'gnome-calculator'
    output = resources / 'share/help-html' / language
    output.mkdir(parents=True, exist_ok=True)
    # Run inside the output directory: libxslt's chunk output mishandles
    # absolute output paths containing spaces, including this app's name.
    subprocess.run([f'{hb}/bin/yelp-build', 'html', '-o', '.', str(source)],
                   cwd=output, check=True, capture_output=True, text=True,
                   env={**os.environ, 'PATH': f'{hb}/bin:/usr/bin:/bin:/usr/sbin:/sbin'})
    assert (output / 'index.html').is_file(), f'No manual index for {language}'
    for page in source.glob('*.page'):
        page_id = ET.parse(page).getroot().get('id')
        assert (output / (page_id + '.html')).is_file(), str(page)
        # Some upstream xrefs use a source filename instead of its page ID
        # (rounding.page has id="floor-ceil"). Keep both names usable.
        if page.stem != page_id:
            shutil.copyfile(output / (page_id + '.html'), output / (page.stem + '.html'))
    for html in output.glob('*.html'):
        parser = ManualLinks()
        parser.feed(html.read_text())
        for link in parser.links:
            url = urlsplit(link)
            if not url.scheme and not url.netloc and url.path:
                assert (output / unquote(url.path)).exists(), f'{html}: missing {link}'
    return len(list(output.glob('*.html')))
languages = sorted(p.name for p in (resources / 'share/help').iterdir() if p.is_dir())
with ThreadPoolExecutor(max_workers=4) as pool:
    page_count = sum(pool.map(render_help, languages))
print(f'Rendered {page_count} original manual pages in {len(languages)} languages.')
subprocess.run([sys.executable, str(root / 'bundle-runtime.py'), str(app), hb], check=True)
print(f'Packaged {app}')
