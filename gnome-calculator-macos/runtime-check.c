/* Packaging diagnostic. Run via the bundle launcher --runtime-check. */
#include <adwaita.h>
#include <gtksourceview/gtksource.h>
#include <libsoup/soup.h>
#include <mach-o/dyld.h>
#include <stdio.h>

static gboolean finish(gpointer data) { g_main_loop_quit(data); return G_SOURCE_REMOVE; }

int main(int argc, char **argv) {
    GError *error = NULL;
    adw_init();
    gtk_source_init();
    char *bindir = g_path_get_dirname(argv[0]);
    char *resources = g_path_get_dirname(bindir);
    char *icon_dir = g_build_filename(resources, "share", "icons", NULL);
    const char *icon_paths[] = { icon_dir, NULL };
    gtk_icon_theme_set_search_path(gtk_icon_theme_get_for_display(gdk_display_get_default()), icon_paths);
    char *svg = g_build_filename(resources, "share", "icons", "hicolor", "scalable",
                                 "apps", "org.gnome.Calculator.svg", NULL);
    GdkPixbuf *image = gdk_pixbuf_new_from_file(svg, &error);
    if (!image) { g_printerr("SVG loader failed: %s\n", error->message); return 1; }
    g_print("PASS bundled SVG image loader (%dx%d)\n",
            gdk_pixbuf_get_width(image), gdk_pixbuf_get_height(image));
    if (!gtk_icon_theme_has_icon(gtk_icon_theme_get_for_display(gdk_display_get_default()),
                                 "edit-copy-symbolic")) {
        g_printerr("Adwaita icons missing\n"); return 1;
    }
    g_print("PASS bundled Adwaita icon theme\n");
    GSettings *settings = g_settings_new("org.gnome.calculator");
    g_print("PASS bundled GSettings schema, precision=%d bits\n",
             g_settings_get_int(settings, "precision"));
    GtkWidget *window = gtk_window_new();
    GtkWidget *view = gtk_source_view_new();
    gtk_text_buffer_set_text(gtk_text_view_get_buffer(GTK_TEXT_VIEW(view)), "2 + 2 = 4", -1);
    gtk_window_set_child(GTK_WINDOW(window), view);
    gtk_window_present(GTK_WINDOW(window));
    PangoFontDescription *desc = pango_font_description_from_string("sans 12");
    PangoFont *font = pango_context_load_font(gtk_widget_get_pango_context(view), desc);
    if (!font) { g_printerr("System font lookup failed\n"); return 1; }
    PangoFontDescription *actual = pango_font_describe(font);
    char *font_name = pango_font_description_to_string(actual);
    g_print("PASS native font lookup: %s\n", font_name);
    GMainLoop *loop = g_main_loop_new(NULL, FALSE);
    g_timeout_add(1200, finish, loop);
    g_main_loop_run(loop);
    g_print("PASS native GTK window, scale=%d, dark=%d\n",
            gtk_widget_get_scale_factor(window),
            adw_style_manager_get_dark(adw_style_manager_get_default()));
    gtk_window_destroy(GTK_WINDOW(window));
    GTlsDatabase *database = g_tls_file_database_new(g_getenv("GNOME_CALCULATOR_CA_FILE"), &error);
    if (!database) { g_printerr("TLS database: %s\n", error->message); return 1; }
    g_tls_backend_set_default_database(g_tls_backend_get_default(), database);
    SoupSession *session = soup_session_new();
    g_object_set(session, "timeout", 30, NULL);
    SoupMessage *message = soup_message_new("GET",
        "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml");
    GBytes *body = soup_session_send_and_read(session, message, NULL, &error);
    if (!body || soup_message_get_status(message) != 200) {
        g_printerr("HTTPS currency feed: %s (status %u)\n",
                   error ? error->message : "request failed", soup_message_get_status(message));
        return 1;
    }
    g_print("PASS certificate-verified HTTPS currency feed (%zu bytes)\n", g_bytes_get_size(body));
    for (uint32_t i = 0; i < _dyld_image_count(); i++) {
        const char *name = _dyld_get_image_name(i);
        if (g_str_has_prefix(name, "/opt/") || g_str_has_prefix(name, "/usr/local/")) {
            g_printerr("External runtime library loaded: %s\n", name); return 1;
        }
    }
    g_print("PASS loaded Mach-O images contain no Homebrew or MacPorts libraries\n");
    return 0;
}
