GNOME Calculator for Apple Silicon macOS

Install or rebuild:
  ./build.sh

Build another upstream release (tag or commit):
  ./build.sh 51.0

Default destination:
  ~/Applications/GNOME Calculator.app
Override with APP_PATH, an absolute path ending in .app.

The default source is GNOME's 51.1 release, pinned to commit
d1a7676dfd93507b12fd5362439a386daa57a345 from
https://gitlab.gnome.org/GNOME/gnome-calculator.git

The application uses GTK's native macOS backend, libadwaita, and the
original GMP/MPFR/MPC engine. It is ARM64, not a web implementation.
Homebrew is required only to build. The app bundles its runtime libraries,
icon theme, image and TLS modules, schemas, translations, font configuration,
and CA trust store. Homebrew updates or removal do not affect the bundled
copies. The app is locally ad-hoc signed, not Developer ID notarized.
No X server, Linux environment, Docker, or virtual machine is used.

The build script installs dependencies, checks out the specified source,
builds all calculator components, enables the optional upstream UI test,
runs Meson tests, installs the bundle, builds its launcher and icon,
checks independent mathematical results, and verifies the signature.
It then tests a moved, read-only copy with an OS sandbox denying reads
from /opt/homebrew, /opt/local, /usr/local, and the original app location.
That test checks math, GTK rendering, native fonts, icons, SVG loading,
schemas, and a certificate-verified HTTPS request to the ECB currency feed.
Build and test logs are under logs/. The bundle records the exact source
commit and installed Homebrew formula versions. Homebrew dependencies
follow current bottles; this is a reproducible procedure, not a claim
of byte-for-byte identical binaries across future toolchain updates.

Settings and history use GLib's persistent keyfile backend rather than
requiring a GNOME dconf session. GTK/libadwaita provide the original
interface, Retina rendering, and macOS appearance integration.
Upstream shortcuts use Control (for example Control+Q).
Settings are stored in ~/.config/glib-2.0/settings/keyfile.

Compatibility measures are documented explicitly:
- history-on-quit.patch calls the existing upstream history save during
  application shutdown, so Quit saves history just like closing a window.
  It changes only application/window lifecycle code. The upstream clone
  stays clean; the script archives it to a generated source directory and
  applies the patch there. No mathematical engine code is modified.
- GTK 4.24.2 emits "gdk_frame_timings_presented() called on skipped frame."
  on macOS. GLib normally makes this warning fatal in its test harness.
  macos-ui-test.c installs a test-only log writer that keeps precisely
  that warning nonfatal in the optional gci-entry-controller test. All
  other diagnostics and test assertions retain their normal behavior.
  The seven core test targets run without this helper. The helper is
  never loaded by the installed application. The first unmodified UI
  test failure is retained in logs/test-first-run.log.
- offline-help.patch lets the macOS launcher supply an offline manual
  URI. Homebrew yelp-tools renders the original Mallard manual into HTML
  for all bundled languages. Help opens the English index in the default
  browser instead of sending an unsupported Linux help URI to macOS.
- runtime-paths.patch lets the launcher supply the relocated translation
  directory and bundled CA store for the existing GIO TLS backend. It
  also replaces GtkSourceView's fixed Homebrew icon-search path with the
  bundled icon directory.
  Certificate verification remains enabled. The CA store preserves the
  trust anchors of the working build configuration, including locally
  trusted enterprise roots; it contains certificates, not private keys.

Standalone runtime packaging:
- bundle-runtime.py recursively discovers Mach-O dependencies, copies
  non-system libraries into Contents/Frameworks, and rewrites load paths
  with @loader_path. It rejects unresolved or external non-system links.
- The launcher uses only macOS system libraries, locates the app's own
  resources, and expands its image-loader cache under ~/Library/Caches/
  org.gnome.Calculator. The app bundle itself can be moved or read-only.
- Contents/Resources/runtime-manifest.json records the bundled binaries,
  hashes, dependency graph, and source paths for provenance. Source paths
  in this manifest are informational; they are not runtime dependencies.
- ThirdPartyNotices contains installed license notices, package receipts,
  and Homebrew formula metadata for the collected libraries.
- verify-standalone.py repeats the isolation and relocation checks.
  The launcher option --runtime-check runs the bundled diagnostic.

Homebrew bottles used here require macOS 26. The bundle's minimum OS is
set to the major macOS version on which it is built.

Port investigation before source changes:
- MacPorts provides version 46.1, revision 1. Its Portfile has no patches,
  and adds Clang compatibility flags for Vala-generated C.
  https://github.com/macports/macports-ports/blob/master/gnome/gnome-calculator/Portfile
  A snapshot is saved in macports-Portfile.txt.
- Homebrew had no gnome-calculator formula (formula API returned 404),
  but supplies gtk4, libadwaita, gtksourceview5, Vala, and math libraries.
- Libadwaita documents macOS support with Homebrew:
  https://gnome.pages.gitlab.gnome.org/libadwaita/doc/main/build-howto.html

Licensing: the original source and GPL license are in upstream/; COPYING
is also installed inside the app's Contents/Resources directory.
