#include <mach-o/dyld.h>
#include <limits.h>
#include <libgen.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <CoreFoundation/CoreFoundation.h>
#include <sys/stat.h>

/* Module caches contain absolute filenames; expand them outside the app so
 * a moved/read-only bundle works without a Homebrew installation. */
static int loader_cache(const char *resources) {
    const char *home = getenv("HOME");
    if (!home) return -1;
    char directory[PATH_MAX], source[PATH_MAX], temporary[PATH_MAX], output[PATH_MAX];
    snprintf(directory, sizeof(directory), "%s/Library/Caches/org.gnome.Calculator", home);
    if (mkdir(directory, 0700) && access(directory, W_OK)) return -1;
    snprintf(source, sizeof(source), "%s/lib/gdk-pixbuf-2.0/2.10.0/loaders.cache.in", resources);
    FILE *input = fopen(source, "rb");
    if (!input) return -1;
    fseek(input, 0, SEEK_END);
    long size = ftell(input);
    rewind(input);
    if (size < 0 || size > 1024 * 1024) { fclose(input); return -1; }
    char *text = calloc((size_t)size + 1, 1);
    if (!text) { fclose(input); return -1; }
    if (fread(text, 1, size, input) != (size_t)size) {
        free(text); fclose(input); return -1;
    }
    fclose(input);
    snprintf(temporary, sizeof(temporary), "%s/loaders-XXXXXX", directory);
    int fd = mkstemp(temporary);
    if (fd < 0) { free(text); return -1; }
    FILE *cache = fdopen(fd, "w");
    if (!cache) { close(fd); unlink(temporary); free(text); return -1; }
    char *cursor = text, *found;
    const char *token = "@RESOURCE_ROOT@";
    while ((found = strstr(cursor, token))) {
        fwrite(cursor, 1, found - cursor, cache);
        for (const char *p = resources; *p; p++) {
            if (*p == '\\' || *p == '"') fputc('\\', cache);
            fputc(*p, cache);
        }
        cursor = found + strlen(token);
    }
    fputs(cursor, cache);
    free(text);
    int failed = ferror(cache);
    if (fclose(cache)) failed = 1;
    CFStringRef key = CFStringCreateWithCString(NULL, resources, kCFStringEncodingUTF8);
    snprintf(output, sizeof(output), "%s/loaders-%lx.cache", directory, (unsigned long)CFHash(key));
    CFRelease(key);
    if (failed || rename(temporary, output)) { unlink(temporary); return -1; }
    setenv("GDK_PIXBUF_MODULE_FILE", output, 1);
    return 0;
}

static void resource_env(const char *key, const char *root, const char *suffix) {
    char path[PATH_MAX * 2];
    snprintf(path, sizeof(path), "%s/%s", root, suffix);
    setenv(key, path, 1);
}

int main(int argc, char **argv) {
    char exe[PATH_MAX], resolved[PATH_MAX], resources[PATH_MAX];
    uint32_t size = sizeof(exe);
    if (_NSGetExecutablePath(exe, &size) || !realpath(exe, resolved)) return 1;
    char candidate[PATH_MAX];
    snprintf(candidate, sizeof(candidate), "%s/../Resources", dirname(resolved));
    if (!realpath(candidate, resources)) return 1;
    /* Do not inherit loader overrides pointing at a developer's installation. */
    unsetenv("DYLD_LIBRARY_PATH");
    unsetenv("DYLD_FALLBACK_LIBRARY_PATH");
    unsetenv("GIO_EXTRA_MODULES");
    unsetenv("GTK_PATH");
    setenv("GDK_BACKEND", "macos", 1);
    setenv("GSETTINGS_BACKEND", "keyfile", 1);
    resource_env("GSETTINGS_SCHEMA_DIR", resources, "share/glib-2.0/schemas");
    resource_env("XDG_DATA_DIRS", resources, "share");
    resource_env("GTK_DATA_PREFIX", resources, ".");
    resource_env("GTK_EXE_PREFIX", resources, ".");
    resource_env("GIO_MODULE_DIR", resources, "lib/gio/modules");
    resource_env("GDK_PIXBUF_MODULEDIR", resources, "lib/gdk-pixbuf-2.0/2.10.0/loaders");
    resource_env("FONTCONFIG_FILE", resources, "etc/fonts/fonts.conf");
    resource_env("FONTCONFIG_PATH", resources, "etc/fonts");
    resource_env("GNOME_CALCULATOR_LOCALE_DIR", resources, "share/locale");
    resource_env("GNOME_CALCULATOR_CA_FILE", resources, "certs/ca-bundle.pem");
    setenv("GIO_USE_TLS", "gnutls", 1);
    if (loader_cache(resources)) { perror("Calculator image loader cache"); return 1; }
    char help_path[PATH_MAX];
    snprintf(help_path, sizeof(help_path), "%s/share/help-html/C/index.html", resources);
    CFURLRef help_url = CFURLCreateFromFileSystemRepresentation(NULL,
        (const UInt8 *)help_path, strlen(help_path), false);
    char help_uri[PATH_MAX * 3];
    if (help_url) {
        if (CFStringGetCString(CFURLGetString(help_url), help_uri,
                               sizeof(help_uri), kCFStringEncodingUTF8))
            setenv("GNOME_CALCULATOR_HELP_URI", help_uri, 1);
        CFRelease(help_url);
    }
    char binary[PATH_MAX];
    const char *tool = (argc == 2 && strcmp(argv[1], "--runtime-check") == 0)
        ? "runtime-check" : "gnome-calculator";
    snprintf(binary, sizeof(binary), "%s/bin/%s", resources, tool);
    argv[0] = binary;
    execv(binary, argv);
    perror("GNOME Calculator");
    return 1;
}
