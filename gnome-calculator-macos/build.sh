#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
VERSION="${1:-51.1}"
if [[ "$VERSION" == 51.1 ]]; then
  REVISION=d1a7676dfd93507b12fd5362439a386daa57a345
else
  REVISION="$VERSION"
fi
BREW="${BREW:-/opt/homebrew/bin/brew}"
[[ "$(uname -m)" == arm64 ]] || { echo 'Run from an ARM64 terminal.' >&2; exit 1; }
export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1
export HOMEBREW_NO_INSTALLED_DEPENDENTS_CHECK=1
"$BREW" install meson ninja vala gtk4 libadwaita gtksourceview5 libgee libmpc mpfr gmp libsoup libxml2 itstool gettext adwaita-icon-theme pkgconf blueprint-compiler appstream yelp-tools
HB="$("$BREW" --prefix)"
export PATH="$HB/bin:$HB/opt/gettext/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export PKG_CONFIG_PATH="$HB/opt/libxml2/lib/pkgconfig:$HB/lib/pkgconfig:${PKG_CONFIG_PATH:-}"
export CFLAGS="-I$HB/include -Wno-incompatible-pointer-types -Wno-incompatible-function-pointer-types"
export LDFLAGS="-L$HB/lib"
export GDK_BACKEND=macos
export GSETTINGS_BACKEND=keyfile
export XDG_DATA_DIRS="$HB/share:/usr/local/share:/usr/share"
mkdir -p "$ROOT/logs"
if [[ ! -d "$ROOT/upstream/.git" ]]; then
  git clone https://gitlab.gnome.org/GNOME/gnome-calculator.git "$ROOT/upstream"
fi
git -C "$ROOT/upstream" diff --exit-code
git -C "$ROOT/upstream" diff --cached --exit-code
git -C "$ROOT/upstream" fetch --tags origin
git -C "$ROOT/upstream" checkout --detach "$REVISION"
SOURCE="$(mktemp -d "$ROOT/source-$VERSION-XXXXXX")"
git -C "$ROOT/upstream" archive HEAD | tar -x -C "$SOURCE"
patch -d "$SOURCE" -p1 < "$ROOT/history-on-quit.patch"
patch -d "$SOURCE" -p1 < "$ROOT/offline-help.patch"
patch -d "$SOURCE" -p1 < "$ROOT/runtime-paths.patch"
APP="${APP_PATH:-$HOME/Applications/GNOME Calculator.app}"
PREFIX="$APP/Contents/Resources"
BUILD="$ROOT/build-$VERSION"
meson setup "$BUILD" "$SOURCE" --wipe --prefix="$PREFIX" --libdir=lib --buildtype=release -Ddoc=false -Ddisable-introspection=true -Dui-tests=true -Dc_args="$CFLAGS" -Dc_link_args="$LDFLAGS" 2>&1 | tee "$ROOT/logs/configure.log"
meson compile -C "$BUILD" 2>&1 | tee "$ROOT/logs/compile.log"
meson test -C "$BUILD" --no-rebuild --exclude gci-entry-controller --print-errorlogs --timeout-multiplier=4 2>&1 | tee "$ROOT/logs/test.log"
# This optional GUI test aborts on GTK 4.24's macOS skipped-frame warning.
# The test-only interposer exempts that one warning; assertions stay fatal.
clang -arch arm64 -dynamiclib "$ROOT/macos-ui-test.c" $(pkg-config --cflags --libs glib-2.0) -o "$BUILD/macos-ui-test.dylib"
WRAPPER="$(python3 -c 'import shlex,sys; print(shlex.join(sys.argv[1:]))' "$ROOT/run-ui-test.sh" "$BUILD/macos-ui-test.dylib")"
meson test -C "$BUILD" --no-rebuild --wrapper "$WRAPPER" --print-errorlogs --timeout-multiplier=4 gci-entry-controller 2>&1 | tee "$ROOT/logs/ui-test.log"
meson install -C "$BUILD" --no-rebuild 2>&1 | tee "$ROOT/logs/install.log"
python3 "$ROOT/package.py" "$APP" "$HB" "$VERSION"
python3 "$ROOT/verify-math.py" "$APP" 2>&1 | tee "$ROOT/logs/accuracy.log"
git -C "$ROOT/upstream" rev-parse HEAD > "$PREFIX/upstream-commit.txt"
"$BREW" list --formula --versions > "$PREFIX/homebrew-versions.txt"
cp "$ROOT/upstream/COPYING" "$PREFIX/COPYING"
cp "$ROOT/history-on-quit.patch" "$PREFIX/"
cp "$ROOT/offline-help.patch" "$PREFIX/"
cp "$ROOT/runtime-paths.patch" "$PREFIX/"
cp "$ROOT/logs/test.log" "$ROOT/logs/ui-test.log" "$ROOT/logs/accuracy.log" "$PREFIX/"
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"
python3 "$ROOT/verify-standalone.py" "$APP" 2>&1 | tee "$ROOT/logs/standalone-test.log"
echo "Installed $APP"
