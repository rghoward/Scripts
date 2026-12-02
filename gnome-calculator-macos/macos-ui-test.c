/* Test-only workaround for a GTK 4.24 macOS presentation warning.
 * Keep the original upstream test executable and assertions unchanged.
 * GLib's test harness makes all warnings fatal. Exempt only this exact
 * GDK diagnostic; every other warning/error/assertion remains fatal.
 * Never load this library into the installed application.
 */
#include <glib.h>
#include <string.h>

static GLogWriterOutput test_writer(GLogLevelFlags level, const GLogField *fields,
                                    gsize count, gpointer unused) {
    const char *domain = NULL, *message = NULL;
    for (gsize i = 0; i < count; i++) {
        if (strcmp(fields[i].key, "GLIB_DOMAIN") == 0) domain = fields[i].value;
        if (strcmp(fields[i].key, "MESSAGE") == 0) message = fields[i].value;
    }
    if (g_strcmp0(domain, "Gdk") == 0 &&
        (level & G_LOG_LEVEL_WARNING) &&
        g_strcmp0(message, "gdk_frame_timings_presented() called on skipped frame.") == 0) {
        g_printerr("Known GTK macOS warning (nonfatal in optional UI test): %s\n", message);
        return G_LOG_WRITER_HANDLED;
    }
    return g_log_writer_default(level, fields, count, unused);
}

__attribute__((constructor)) static void init_test_writer(void) {
    g_log_set_writer_func(test_writer, NULL, NULL);
}
