#!/usr/bin/env python3
"""Collect Mach-O dependencies and GTK resources; use only bundle-relative links."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

app = Path(sys.argv[1]).resolve()
hb = Path(sys.argv[2]).resolve()
contents = app / 'Contents'
resources = contents / 'Resources'
frameworks = contents / 'Frameworks'
if frameworks.exists():
    shutil.rmtree(frameworks)
frameworks.mkdir(exist_ok=True)
origins = {}
formulae = set()

def copy_file(source, target):
    target = Path(target)
    if target.exists():
        target.chmod(target.stat().st_mode | 0o200)
    return shutil.copy2(source, target)

def copytree(source, target):
    if source.exists():
        shutil.copytree(source, target, dirs_exist_ok=True, symlinks=False, copy_function=copy_file)

for tree in ('icons/Adwaita', 'icons/hicolor', 'gtksourceview-5',
             'gtk-4.0/emoji', 'glib-2.0/schemas', 'locale'):
    copytree(hb / 'share' / tree, resources / 'share' / tree)
copytree(hb / 'etc/fonts/conf.d', resources / 'etc/fonts/conf.d')
fontconfig = (hb / 'etc/fonts/fonts.conf').read_text()
fontconfig = re.sub(r'\s*<cachedir>/opt/homebrew/var/cache/fontconfig</cachedir>', '', fontconfig)
(resources / 'etc/fonts/fonts.conf').write_text(fontconfig)
(resources / 'certs').mkdir(exist_ok=True)
# Preserve the same validated trust anchors used by the current Homebrew
# runtime, including locally trusted enterprise roots. No private keys.
copy_file(hb / 'etc/gnutls/cert.pem', resources / 'certs/ca-bundle.pem')

module_dir = resources / 'lib/gio/modules'
copytree(hb / 'lib/gio/modules', module_dir)
loaders = resources / 'lib/gdk-pixbuf-2.0/2.10.0'
copytree(hb / 'lib/gdk-pixbuf-2.0/2.10.0/loaders', loaders / 'loaders')
for directory in (module_dir, loaders / 'loaders'):
    for module in directory.iterdir():
        if module.is_file() and module.suffix in ('.so', '.dylib'):
            origin = (hb / module.relative_to(resources)).resolve()
            origins[module] = origin
            if 'Cellar' in origin.parts:
                formulae.add(origin.parts[origin.parts.index('Cellar') + 1])
cache = (hb / 'lib/gdk-pixbuf-2.0/2.10.0/loaders.cache').read_text()
cache = cache.replace(str(hb), '@RESOURCE_ROOT@')
(loaders / 'loaders.cache.in').write_text(cache)

def macho(path):
    if not path.is_file() or path.is_symlink():
        return False
    with path.open('rb') as stream:
        return stream.read(4) in (b'\xcf\xfa\xed\xfe', b'\xca\xfe\xba\xbe')

def load_commands(path):
    data = subprocess.check_output(['/usr/bin/otool', '-l', str(path)], text=True)
    deps, rpaths, identity = [], [], None
    for block in data.split('Load command ')[1:]:
        command = re.search(r'^\s*cmd (\S+)', block, re.M)
        if not command:
            continue
        kind = command[1]
        if kind == 'LC_RPATH':
            rpaths.append(re.search(r'^\s*path (.*?) \(offset', block, re.M)[1])
        elif kind == 'LC_ID_DYLIB':
            identity = re.search(r'^\s*name (.*?) \(offset', block, re.M)[1]
        elif kind in ('LC_LOAD_DYLIB', 'LC_LOAD_WEAK_DYLIB', 'LC_REEXPORT_DYLIB',
                      'LC_LOAD_UPWARD_DYLIB', 'LC_LAZY_LOAD_DYLIB'):
            deps.append(re.search(r'^\s*name (.*?) \(offset', block, re.M)[1])
    return deps, rpaths, identity

def system_path(path):
    return path.startswith(('/usr/lib/', '/System/Library/'))

def resolve(name, origin, rpaths):
    if name.startswith('@loader_path/'):
        return (origin.parent / name[len('@loader_path/'):]).resolve()
    if name.startswith('@executable_path/'):
        return (resources / 'bin' / name[len('@executable_path/'):]).resolve()
    if name.startswith('@rpath/'):
        for rpath in rpaths:
            base = rpath.replace('@loader_path', str(origin.parent))
            base = base.replace('@executable_path', str(resources / 'bin'))
            candidate = Path(base) / name[len('@rpath/'):]
            if candidate.exists():
                return candidate.resolve()
        raise RuntimeError(f'Unresolved {name} in {origin}')
    return Path(name).resolve()

queue = [p for p in contents.rglob('*') if macho(p)]
seen = set()
while queue:
    target = queue.pop(0)
    if target in seen:
        continue
    seen.add(target)
    origin = origins.get(target, target)
    deps, rpaths, identity = load_commands(origin)
    changes = []
    for name in deps:
        if system_path(name):
            continue
        dependency = resolve(name, origin, rpaths)
        if dependency.is_relative_to(contents):
            destination = dependency
        else:
            if not dependency.is_relative_to(hb):
                raise RuntimeError(f'Unexpected external dependency: {dependency}')
            destination = frameworks / dependency.name
            if destination in origins and origins[destination] != dependency:
                raise RuntimeError(f'Library filename collision: {dependency}')
            if destination not in origins:
                shutil.copy2(dependency, destination)
                origins[destination] = dependency
                if 'Cellar' in dependency.parts:
                    formulae.add(dependency.parts[dependency.parts.index('Cellar') + 1])
            queue.append(destination)
        relative = os.path.relpath(destination, target.parent)
        changes += ['-change', name, '@loader_path/' + relative]
    if identity:
        changes += ['-id', '@loader_path/' + target.name]
    for rpath in rpaths:
        if not rpath.startswith('@'):
            changes += ['-delete_rpath', rpath]
    if changes:
        target.chmod(target.stat().st_mode | 0o200)
        subprocess.run(['/usr/bin/install_name_tool', *changes, str(target)], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

# The scanner rejects any remaining external non-system load command.
manifest = []
for binary in sorted(seen):
    deps, rpaths, identity = load_commands(binary)
    for name in deps:
        if system_path(name):
            continue
        assert name.startswith('@loader_path/'), (binary, name)
        assert resolve(name, binary, rpaths).is_relative_to(contents), (binary, name)
        assert resolve(name, binary, rpaths).exists(), (binary, name)
    assert not any(str(hb) in p or '/opt/local' in p for p in rpaths)
    subprocess.run(['/usr/bin/codesign', '--force', '--sign', '-', str(binary)],
                   check=True, capture_output=True)
    manifest.append({'path': str(binary.relative_to(contents)),
                     'origin': str(origins.get(binary, binary)),
                     'sha256': hashlib.sha256(binary.read_bytes()).hexdigest(),
                     'dependencies': deps})

# Preserve the notices and package receipts installed by the dependency providers.
notices = resources / 'ThirdPartyNotices'
for formula in formulae | {'adwaita-icon-theme', 'hicolor-icon-theme', 'gsettings-desktop-schemas', 'ca-certificates'}:
    opt = hb / 'opt' / formula
    if not opt.exists():
        continue
    keg = opt.resolve()
    dest = notices / formula
    dest.mkdir(parents=True, exist_ok=True)
    for path in keg.iterdir():
        if path.is_file() and (re.search(r'copying|license|notice|authors|copyright', path.name, re.I)
                               or path.name == 'INSTALL_RECEIPT.json'):
            copy_file(path, dest / path.name)
    copytree(keg / '.brew', dest / 'homebrew-formula')
(resources / 'runtime-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
subprocess.run([str(hb / 'bin/glib-compile-schemas'),
                str(resources / 'share/glib-2.0/schemas')], check=True)
subprocess.run([str(hb / 'bin/gtk4-update-icon-cache'), '-f', '-t',
                str(resources / 'share/icons/hicolor')], check=True)
print(f'Bundled {len(origins)} dependency libraries; audited {len(manifest)} Mach-O files.')
