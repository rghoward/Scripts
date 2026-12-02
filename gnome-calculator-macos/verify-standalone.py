#!/usr/bin/env python3
"""Verify the relocated application with package-manager directories denied."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

app = Path(sys.argv[1]).resolve()
root = Path(__file__).resolve().parent
manifest = json.loads((app / 'Contents/Resources/runtime-manifest.json').read_text())
for item in manifest:
    binary = app / 'Contents' / item['path']
    data = subprocess.check_output(['/usr/bin/otool', '-l', str(binary)], text=True)
    for block in data.split('Load command ')[1:]:
        command = re.search(r'^\s*cmd (\S+)', block, re.M)
        if not command:
            continue
        if command[1] in ('LC_LOAD_DYLIB', 'LC_LOAD_WEAK_DYLIB', 'LC_REEXPORT_DYLIB', 'LC_LOAD_UPWARD_DYLIB'):
            name = re.search(r'^\s*name (.*?) \(offset', block, re.M)[1]
            if name.startswith(('/usr/lib/', '/System/Library/')):
                continue
            assert name.startswith('@loader_path/'), (binary, name)
            target = (binary.parent / name[len('@loader_path/'):]).resolve()
            assert target.is_relative_to(app) and target.is_file(), (binary, name)
        if command[1] == 'LC_RPATH':
            path = re.search(r'^\s*path (.*?) \(offset', block, re.M)[1]
            assert not path.startswith('/'), (binary, path)
for link in app.rglob('*'):
    if link.is_symlink():
        assert link.resolve().is_relative_to(app) and link.exists(), str(link)
print(f'PASS static dependency audit: {len(manifest)} Mach-O files, no external non-system libraries', flush=True)
subprocess.run(['/usr/bin/codesign', '--verify', '--deep', '--strict', str(app)], check=True)
with tempfile.TemporaryDirectory(prefix='calculator-relocation-') as tmp:
    work = Path(tmp)
    relocated = work / 'A moved folder' / 'GNOME Calculator relocated.app'
    relocated.parent.mkdir()
    subprocess.run(['/usr/bin/ditto', str(app), str(relocated)], check=True)
    profile = work / 'no-package-managers.sb'
    # A real OS sandbox denies reads, rather than merely removing PATH entries.
    profile.write_text('(version 1)\n(allow default)\n' +
        '(deny file-read* ' + ' '.join('(subpath ' + json.dumps(p) + ')' for p in
            ('/opt/homebrew', '/opt/local', '/usr/local', str(app))) + ')\n' +
        '(deny file-write* (subpath ' + json.dumps(str(relocated)) + '))\n')
    denied = subprocess.run(['/usr/bin/sandbox-exec', '-f', str(profile),
                             '/usr/bin/stat', '/opt/homebrew/bin/brew'], capture_output=True)
    assert denied.returncode != 0, 'Package-manager sandbox was not enforced'
    print('PASS OS sandbox denies Homebrew, MacPorts, /usr/local, and the original app location', flush=True)
    env = dict(os.environ, PATH='/usr/bin:/bin:/usr/sbin:/sbin',
               CALCULATOR_SANDBOX_PROFILE=str(profile),
               XDG_CONFIG_HOME=str(work / 'config'), XDG_CACHE_HOME=str(work / 'cache'),
               LC_ALL='C')
    for name in list(env):
        if name.startswith(('DYLD_', 'GI_', 'GTK_', 'GIO_', 'GDK_', 'FONTCONFIG_')):
            env.pop(name)
    subprocess.run([sys.executable, str(root / 'verify-math.py'), str(relocated)], env=env, check=True)
    result = subprocess.run(['/usr/bin/sandbox-exec', '-f', str(profile),
                             str(relocated / 'Contents/MacOS/GNOME Calculator'), '--runtime-check'],
                            env=env, text=True, capture_output=True, timeout=60)
    print(result.stdout, end='', flush=True)
    if result.stderr:
        print(result.stderr, file=sys.stderr, end='', flush=True)
    assert result.returncode == 0, f'Runtime check failed: {result.returncode}'
    subprocess.run(['/usr/bin/codesign', '--verify', '--deep', '--strict', str(relocated)], check=True)
    print('PASS relocated bundle remains unmodified and signature-valid', flush=True)
print('Standalone verification passed.', flush=True)
