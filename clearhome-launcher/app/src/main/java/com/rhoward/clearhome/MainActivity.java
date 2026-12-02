package com.rhoward.clearhome;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.app.WallpaperColors;
import android.app.WallpaperManager;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.LauncherActivityInfo;
import android.content.pm.LauncherApps;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ShortcutInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.Bitmap;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Process;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextWatcher;
import android.util.Base64;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RemoteViews;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.Collator;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** A deliberately small, original Android home-screen launcher. */
public final class MainActivity extends Activity {
    private static final int WIDGET_HOST_ID = 4801;
    private static final int REQUEST_PICK_WIDGET = 4802;
    private static final int REQUEST_CONFIGURE_WIDGET = 4803;
    private static final int REQUEST_BIND_WIDGET = 4804;
    private static final int REQUEST_EXPORT_BACKUP = 4805;
    private static final int REQUEST_IMPORT_BACKUP = 4806;
    private static final int REQUEST_CALENDAR = 4807;
    private static final int PAPER = Color.rgb(14, 18, 15);
    private static final int INK = Color.rgb(244, 247, 241);
    private static final int MUTED = Color.rgb(158, 169, 160);
    private static final int MOSS = Color.rgb(169, 211, 174);
    private static final String THEME_ADAPTIVE = "adaptive";
    private static final String THEME_ASTRAL = "astral";
    private static final int ASTRAL_INK = Color.rgb(235, 242, 255);
    private static final int ASTRAL_MUTED = Color.rgb(176, 190, 236);
    private static final int ASTRAL_ACCENT = Color.rgb(117, 220, 255);
    private static final int MIST = Color.argb(150, 18, 23, 20);
    private static final int CARD = Color.argb(112, 18, 24, 20);
    private int inkColor = INK;
    private int mutedColor = MUTED;
    private int accentColor = MOSS;
    private boolean paletteReady;

    private final ArrayList<AppEntry> allApps = new ArrayList<>();
    private final ArrayList<AppEntry> shownApps = new ArrayList<>();
    private final Set<String> favorites = new HashSet<>();
    private LinearLayout appsColumn;
    private ElasticScrollView appScroll;
    private EditText searchInput;
    private FrameLayout widgetSlot;
    private FrameLayout mediaSlot;
    private SharedPreferences preferences;
    private AppWidgetManager appWidgetManager;
    private AppWidgetHost appWidgetHost;
    private int pendingWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private int shownWidgetIndex;
    private boolean widgetPickerOpen;
    private ArrayList<WidgetApp> widgetPickerApps = new ArrayList<>();
    private boolean changingSearchText;
    private int appRenderToken;
    private boolean appDrawerRendering;
    private char pendingAppJumpLetter;
    private final ArrayList<TextView> alphabetCells = new ArrayList<>();
    private char scrubLetter;
    private boolean scrubSettings;
    private TextView railSettings;
    private TextView highlightedAlphabetCell;
    private float homeScrollTouchY;
    private float edgePullStartY = Float.NaN;
    private boolean homeEdgeTicked;
    private char drawerLetter;
    private String currentQuery = "";
    private boolean drawerOpen;
    private TextView homeButton;
    private TextView clockText;
    private TextView dateText;
    private LinearLayout agendaView;
    private int agendaGeneration;
    private final java.util.concurrent.ExecutorService agendaLoader = java.util.concurrent.Executors.newSingleThreadExecutor();
    private com.microsoft.identity.client.IMultipleAccountPublicClientApplication microsoftAuth;
    private final ArrayList<AgendaEvent> outlookEvents = new ArrayList<>();
    private boolean outlookLoading;
    private long outlookLastAttempt;
    private String outlookStatus;
    private static final String[] OUTLOOK_SCOPES = {"https://graph.microsoft.com/Calendars.ReadBasic"};
    private final android.os.Handler clockHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable clockTick = new Runnable() {
        @Override public void run() {
            refreshClock();
            refreshAgenda();
            clockHandler.postDelayed(this, 60000 - System.currentTimeMillis() % 60000 + 50);
        }
    };
    private LinearLayout homeHeader;
    private View pickerScrim;
    private LinearLayout bottomDock;
    private LinearLayout dockPill;
    private int dockEditSlot = -1;
    private int widgetEnterDirection;
    private boolean widgetSwitching;
    private final Map<String, ArrayList<TextView>> notificationBadges = new HashMap<>();
    private final Map<Integer, AppWidgetHostView> widgetViewCache = new HashMap<>();
    private final Map<Integer, String> widgetSizeCache = new HashMap<>();
    private String renderedMediaKey;
    private final Runnable searchRender = this::renderCurrentSearch;
    private MediaSessionManager mediaSessionManager;
    private MediaController activeMediaController;
    private MediaPlayButton mediaPlayButton;
    private long mediaDurationMs;
    private long mediaPositionMs;
    private long mediaPositionTimestamp;
    private float mediaPlaybackSpeed = 1f;
    private boolean mediaProgressPlaying;
    private final Runnable mediaProgressTick = this::updateMediaProgress;
    private boolean mediaReceiverRegistered;
    private String dismissedMediaSession;
    private boolean mediaDismissAnimationRunning;
    private final java.util.concurrent.ExecutorService appLoader = java.util.concurrent.Executors.newSingleThreadExecutor();
    private int appLoadGeneration;
    private boolean launcherCallbackRegistered;
    private boolean launcherActive;
    private final LauncherApps.Callback launcherCallback = new LauncherApps.Callback() {
        @Override public void onPackageAdded(String name, android.os.UserHandle user) { refreshAppsAsync(true); }
        @Override public void onPackageRemoved(String name, android.os.UserHandle user) { refreshAppsAsync(true); }
        @Override public void onPackageChanged(String name, android.os.UserHandle user) { refreshAppsAsync(true); }
        @Override public void onPackagesAvailable(String[] names, android.os.UserHandle user, boolean replacing) { refreshAppsAsync(true); }
        @Override public void onPackagesUnavailable(String[] names, android.os.UserHandle user, boolean replacing) { refreshAppsAsync(true); }
    };
    private final MediaController.Callback mediaCallback = new MediaController.Callback() {
        @Override public void onPlaybackStateChanged(PlaybackState state) { refreshMediaCard(); }
        @Override public void onMetadataChanged(MediaMetadata metadata) { refreshMediaCard(); }
    };
    private final BroadcastReceiver mediaReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (MediaListenerService.ACTION_NOTIFICATIONS_CHANGED.equals(intent.getAction())) {
                refreshNotificationBadges();
            } else {
                refreshMediaCard();
            }
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        Window window = getWindow();
        window.setStatusBarColor(PAPER);
        window.setNavigationBarColor(PAPER);
        window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WALLPAPER);
        window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        window.getDecorView().setSystemUiVisibility(0);
        preferences = getSharedPreferences("clearhome", MODE_PRIVATE);
        initMicrosoftAuth();
        refreshWallpaperPalette();
        paletteReady = true;
        appWidgetManager = AppWidgetManager.getInstance(this);
        appWidgetHost = new AppWidgetHost(this, WIDGET_HOST_ID);
        mediaSessionManager = (MediaSessionManager) getSystemService(MEDIA_SESSION_SERVICE);
        favorites.addAll(preferences.getStringSet("favorites", Collections.emptySet()));
        loadApps();
        buildScreen();
        handlePinShortcutRequest(getIntent());
    }

    @Override protected void onResume() {
        super.onResume();
        if (paletteReady && refreshWallpaperPalette() && appScroll != null) buildScreen();
        refreshClock();
        registerMediaReceiver();
        refreshMediaCard();
        // A notification listener can reconnect shortly after the activity.
        // Retry after that handshake so a paused/playing session is not missed.
        if (mediaSlot != null) mediaSlot.postDelayed(this::refreshMediaCard, 450);
        promptForMediaAccessIfNeeded();
    }

    private void refreshClock() {
        java.util.Date now = new java.util.Date();
        if (clockText != null) {
            String format = preferences.getString("clock_format", "12");
            boolean use24 = "24".equals(format) || ("system".equals(format)
                    && android.text.format.DateFormat.is24HourFormat(this));
            String pattern = android.text.format.DateFormat.getBestDateTimePattern(
                    Locale.getDefault(), use24 ? "Hm" : "hm");
            clockText.setText(new java.text.SimpleDateFormat(pattern, Locale.getDefault()).format(now));
        }
        if (dateText != null) {
            dateText.setText(new java.text.SimpleDateFormat("EEE, MMM d", Locale.getDefault()).format(now));
        }
    }

    /** Derives a Material-style readable foreground palette from the wallpaper. */
    private boolean refreshWallpaperPalette() {
        int oldInk = inkColor, oldMuted = mutedColor, oldAccent = accentColor;
        if (THEME_ASTRAL.equals(preferences.getString("theme_id", THEME_ADAPTIVE))) {
            inkColor = ASTRAL_INK;
            mutedColor = ASTRAL_MUTED;
            accentColor = ASTRAL_ACCENT;
            return oldInk != inkColor || oldMuted != mutedColor || oldAccent != accentColor;
        }
        if (android.os.Build.VERSION.SDK_INT >= 27) {
            try {
                WallpaperColors colors = WallpaperManager.getInstance(this)
                        .getWallpaperColors(WallpaperManager.FLAG_SYSTEM);
                if (colors != null) {
                    int base = (colors.getSecondaryColor() != null ? colors.getSecondaryColor()
                            : colors.getPrimaryColor()).toArgb();
                    int primary = colors.getPrimaryColor().toArgb();
                    boolean dark = luminance(primary) < .48f;
                    int contrast = dark ? Color.WHITE : Color.BLACK;
                    inkColor = blend(base, contrast, .78f);
                    accentColor = blend(base, contrast, .48f);
                    mutedColor = blend(inkColor, primary, .36f);
                }
            } catch (Exception ignored) { }
        }
        return oldInk != inkColor || oldMuted != mutedColor || oldAccent != accentColor;
    }

    private int blend(int from, int to, float amount) {
        return Color.rgb(Math.round(Color.red(from) + (Color.red(to) - Color.red(from)) * amount),
                Math.round(Color.green(from) + (Color.green(to) - Color.green(from)) * amount),
                Math.round(Color.blue(from) + (Color.blue(to) - Color.blue(from)) * amount));
    }

    private float luminance(int color) {
        return (.2126f * Color.red(color) + .7152f * Color.green(color)
                + .0722f * Color.blue(color)) / 255f;
    }

    /** Shared surfaces keep sheets readable in both wallpaper-adaptive modes. */
    private int overlaySurfaceColor() {
        return luminance(inkColor) < .5f ? Color.rgb(246, 248, 245) : Color.rgb(20, 26, 22);
    }

    private int raisedOverlaySurfaceColor() {
        return luminance(inkColor) < .5f ? Color.rgb(232, 237, 232) : Color.rgb(47, 52, 49);
    }

    private int overlayOutlineColor() {
        return Color.argb(120, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor));
    }

    private void openCalendar() {
        try {
            Intent calendar = new Intent(Intent.ACTION_MAIN);
            calendar.addCategory(Intent.CATEGORY_APP_CALENDAR);
            startActivity(calendar);
            return;
        } catch (Exception ignored) { }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW,
                    Uri.parse("content://com.android.calendar/time")));
        } catch (Exception ignored) { }
    }

    /** Android sends this whenever the user invokes their default HOME launcher. */
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (Intent.ACTION_MAIN.equals(intent.getAction())
                && intent.hasCategory(Intent.CATEGORY_HOME)) {
            returnHome();
        } else {
            handlePinShortcutRequest(intent);
        }
    }

    private void handlePinShortcutRequest(Intent intent) {
        if (intent == null || !LauncherApps.ACTION_CONFIRM_PIN_SHORTCUT.equals(intent.getAction())) return;
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcher == null) return;
        LauncherApps.PinItemRequest request = launcher.getPinItemRequest(intent);
        if (request == null || !request.isValid()
                || request.getRequestType() != LauncherApps.PinItemRequest.REQUEST_TYPE_SHORTCUT) return;
        ShortcutInfo shortcut = request.getShortcutInfo();
        String name = shortcut.getShortLabel() == null ? "Shortcut" : shortcut.getShortLabel().toString();
        showLauncherSheet("Add to Lilt?", "Add “" + name + "” to your home screen?",
                new String[]{"Add shortcut", "Cancel"}, (dialog, which) -> {
                    if (which != 0) return;
                    try {
                        if (request.isValid() && request.accept()) {
                            returnHome();
                            showHome();
                        } else {
                            Toast.makeText(this, "Couldn't add this shortcut.", Toast.LENGTH_SHORT).show();
                        }
                    } catch (Exception e) {
                        Toast.makeText(this, "Couldn't add this shortcut.", Toast.LENGTH_SHORT).show();
                    }
                });
    }

    private List<ShortcutInfo> pinnedShortcuts() {
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcher == null) return Collections.emptyList();
        try {
            List<ShortcutInfo> shortcuts = launcher.getShortcuts(
                    new LauncherApps.ShortcutQuery().setQueryFlags(LauncherApps.ShortcutQuery.FLAG_MATCH_PINNED),
                    Process.myUserHandle());
            return shortcuts == null ? Collections.emptyList() : shortcuts;
        } catch (Exception ignored) {
            return Collections.emptyList();
        }
    }

    private View shortcutRow(ShortcutInfo shortcut) {
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        String name = shortcut.getShortLabel() == null ? "Shortcut" : shortcut.getShortLabel().toString();
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(8), dp(4), dp(2), dp(4));
        ImageView icon = new ImageView(this);
        try { icon.setImageDrawable(launcher.getShortcutIconDrawable(shortcut, 0)); }
        catch (Exception ignored) { }
        if (icon.getDrawable() == null) {
            try { icon.setImageDrawable(getPackageManager().getApplicationIcon(shortcut.getPackage())); }
            catch (Exception ignored) { }
        }
        icon.setPadding(dp(3), dp(3), dp(3), dp(3));
        applyThemeIconTreatment(icon);
        row.addView(icon, new LinearLayout.LayoutParams(dp(40), dp(40)));
        TextView title = label(name, 16, inkColor, false);
        title.setPadding(dp(12), 0, 0, 0);
        title.setGravity(Gravity.CENTER_VERTICAL);
        title.setSingleLine(true);
        row.addView(title, new LinearLayout.LayoutParams(0, dp(52), 1));
        row.setContentDescription("Open " + name + ". Long press to remove shortcut.");
        row.setOnClickListener(v -> {
            try { launcher.startShortcut(shortcut, null, null); }
            catch (Exception e) { Toast.makeText(this, "Couldn't open this shortcut.", Toast.LENGTH_SHORT).show(); }
        });
        row.setOnLongClickListener(v -> {
            showLauncherSheet(name, null, new String[]{"Open shortcut", "Reorder favorites", "Remove from home"},
                    (dialog, which) -> {
                        if (which == 0) row.performClick();
                        else if (which == 1) beginFavoriteReorder();
                        else removePinnedShortcut(shortcut);
                    });
            return true;
        });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(52));
        params.bottomMargin = dp(2);
        row.setLayoutParams(params);
        return row;
    }

    private void removePinnedShortcut(ShortcutInfo removed) {
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcher == null) return;
        try {
            List<ShortcutInfo> existing = launcher.getShortcuts(new LauncherApps.ShortcutQuery()
                    .setPackage(removed.getPackage())
                    .setQueryFlags(LauncherApps.ShortcutQuery.FLAG_MATCH_PINNED), Process.myUserHandle());
            if (existing == null) throw new IllegalStateException("Pinned shortcuts unavailable");
            ArrayList<String> keep = new ArrayList<>();
            boolean found = false;
            for (ShortcutInfo shortcut : existing) {
                if (removed.getId().equals(shortcut.getId())) found = true;
                else keep.add(shortcut.getId());
            }
            if (!found) throw new IllegalStateException("Shortcut no longer pinned");
            launcher.pinShortcuts(removed.getPackage(), keep, Process.myUserHandle());
            showHome();
        } catch (Exception e) {
            Toast.makeText(this, "Couldn't remove this shortcut.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override protected void onStart() {
        super.onStart();
        launcherActive = true;
        clockHandler.removeCallbacks(clockTick);
        clockTick.run();
        try { appWidgetHost.startListening(); } catch (Exception ignored) { }
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcher != null && !launcherCallbackRegistered) {
            try { launcher.registerCallback(launcherCallback); launcherCallbackRegistered = true; }
            catch (Exception ignored) { }
        }
        refreshAppsAsync(false);
    }

    @Override protected void onStop() {
        launcherActive = false;
        clockHandler.removeCallbacks(clockTick);
        try { appWidgetHost.stopListening(); } catch (Exception ignored) { }
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcher != null && launcherCallbackRegistered) {
            launcher.unregisterCallback(launcherCallback);
            launcherCallbackRegistered = false;
        }
        appLoadGeneration++;
        if (mediaReceiverRegistered) {
            unregisterReceiver(mediaReceiver);
            mediaReceiverRegistered = false;
        }
        if (activeMediaController != null) {
            activeMediaController.unregisterCallback(mediaCallback);
            activeMediaController = null;
        }
        super.onStop();
    }

    @Override protected void onDestroy() {
        appLoader.shutdownNow();
        agendaLoader.shutdownNow();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (drawerOpen) {
            returnHome();
        } else {
            super.onBackPressed();
        }
    }

    private void loadApps() {
        allApps.clear();
        allApps.addAll(queryInstalledApps());
    }

    private ArrayList<AppEntry> queryInstalledApps() {
        ArrayList<AppEntry> result = new ArrayList<>();
        // LauncherApps is the system's launcher-facing source of installed apps.
        // PackageManager remains as a fallback for devices that do not expose it.
        LauncherApps launcherApps = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcherApps != null) {
            try {
                for (LauncherActivityInfo info : launcherApps.getActivityList(null, Process.myUserHandle())) {
                    if (getPackageName().equals(info.getApplicationInfo().packageName)) continue;
                    String name = info.getLabel().toString().trim();
                    String packageName = info.getComponentName().getPackageName();
                    String activityName = info.getComponentName().getClassName();
                    if (name.isEmpty()) name = info.getApplicationInfo().packageName;
                    result.add(new AppEntry(savedAppLabel(name, packageName, activityName), packageName,
                            activityName, info.getBadgedIcon(0)));
                }
            } catch (SecurityException ignored) {
                // The standard query below handles unusual managed-device policies.
            }
        }
        if (result.isEmpty()) loadAppsWithPackageManager(result);
        final Collator collator = Collator.getInstance(Locale.getDefault());
        result.sort((left, right) -> collator.compare(left.label, right.label));
        return result;
    }

    private void loadAppsWithPackageManager(ArrayList<AppEntry> result) {
        Intent intent = new Intent(Intent.ACTION_MAIN, null);
        intent.addCategory(Intent.CATEGORY_LAUNCHER);
        PackageManager pm = getPackageManager();
        for (ResolveInfo info : pm.queryIntentActivities(intent, 0)) {
            if (info.activityInfo == null || getPackageName().equals(info.activityInfo.packageName)) continue;
            String name = info.loadLabel(pm).toString().trim();
            if (name.isEmpty()) name = info.activityInfo.packageName;
            result.add(new AppEntry(savedAppLabel(name, info.activityInfo.packageName, info.activityInfo.name), info.activityInfo.packageName, info.activityInfo.name,
                    info.loadIcon(pm)));
        }
    }

    private String appLabelKey(String packageName, String activityName) {
        return "app_label." + packageName + "/" + activityName;
    }

    private String savedAppLabel(String systemLabel, String packageName, String activityName) {
        String custom = preferences.getString(appLabelKey(packageName, activityName), null);
        return custom == null || custom.trim().isEmpty() ? systemLabel : custom;
    }

    private void refreshAppsAsync(boolean force) {
        if (!launcherActive || isDestroyed()) return;
        final int generation = ++appLoadGeneration;
        appLoader.execute(() -> {
            ArrayList<AppEntry> updated = queryInstalledApps();
            runOnUiThread(() -> {
                if (generation != appLoadGeneration || isFinishing() || isDestroyed()) return;
                boolean changed = force || updated.size() != allApps.size();
                if (!changed) for (int i = 0; i < updated.size(); i++) {
                    AppEntry a = updated.get(i), b = allApps.get(i);
                    if (!a.key().equals(b.key()) || !a.label.equals(b.label)) { changed = true; break; }
                }
                if (!changed) return;
                if (scrubLetter != 0 || widgetPickerOpen) {
                    if (appScroll != null) appScroll.postDelayed(() -> refreshAppsAsync(force), 400);
                    return;
                }
                int scrollY = appScroll == null ? 0 : appScroll.getScrollY();
                allApps.clear(); allApps.addAll(updated);
                if (appScroll == null) return;
                if (!drawerOpen) showHome();
                else if (drawerLetter != 0) showLetterApps(drawerLetter);
                else showApps(currentQuery);
                rebuildBottomDock();
                appScroll.post(() -> appScroll.scrollTo(0, scrollY));
            });
        });
    }

    private void buildScreen() {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.TRANSPARENT);
        pickerScrim = new View(this);
        pickerScrim.setBackgroundColor(Color.argb(42, 0, 0, 0));
        pickerScrim.setVisibility(View.GONE);
        frame.addView(pickerScrim, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(8), dp(6), dp(8));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(dp(20), insets.getSystemWindowInsetTop() + dp(8), dp(6),
                    insets.getSystemWindowInsetBottom() + dp(8));
            return insets;
        });

        LinearLayout heading = new LinearLayout(this);
        heading.setOrientation(LinearLayout.VERTICAL);
        homeHeader = heading;
        LinearLayout eyebrowRow = new LinearLayout(this);
        eyebrowRow.setGravity(Gravity.CENTER_VERTICAL);
        // Keep this row visually quiet: it only reserves the optional drawer
        // navigation control, rather than branding the user's home screen.
        View spacer = new View(this);
        eyebrowRow.addView(spacer, new LinearLayout.LayoutParams(0, dp(25), 1));
        homeButton = label("HOME", 10, accentColor, true);
        homeButton.setLetterSpacing(.12f);
        homeButton.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        homeButton.setContentDescription("Return to favorites");
        homeButton.setOnClickListener(v -> returnHome());
        eyebrowRow.addView(homeButton, new LinearLayout.LayoutParams(dp(76), dp(25)));
        heading.addView(eyebrowRow);
        // Niagara's clock is large but not heavy; keep it at the same display
        // scale while letting the wallpaper breathe through a regular weight.
        clockText = label("", 60, inkColor, false);
        clockText.setSingleLine(true);
        clockText.setIncludeFontPadding(false);
        clockText.setContentDescription("Open calendar. Long press for clock and date settings.");
        clockText.setOnClickListener(v -> openCalendar());
        clockText.setOnLongClickListener(v -> { v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); showClockSettings(); return true; });
        clockText.setVisibility(preferences.getBoolean("show_clock", true) ? View.VISIBLE : View.GONE);
        heading.addView(clockText, new LinearLayout.LayoutParams(-1, dp(68)));
        dateText = label("", 18, inkColor, false);
        dateText.setSingleLine(true);
        dateText.setIncludeFontPadding(false);
        dateText.setContentDescription("Open calendar. Long press for clock and date settings.");
        dateText.setOnClickListener(v -> openCalendar());
        dateText.setOnLongClickListener(v -> { v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS); showClockSettings(); return true; });
        dateText.setVisibility(preferences.getBoolean("show_date", true) ? View.VISIBLE : View.GONE);
        heading.addView(dateText, new LinearLayout.LayoutParams(-1, dp(30)));
        agendaView = new LinearLayout(this);
        agendaView.setOrientation(LinearLayout.VERTICAL);
        heading.addView(agendaView, new LinearLayout.LayoutParams(-1, -2));
        refreshClock();
        refreshAgenda();
        widgetSlot = new FrameLayout(this);
        widgetSlot.setPadding(0, dp(4), 0, dp(8));

        mediaSlot = new FrameLayout(this);
        mediaSlot.setPadding(0, 0, 0, dp(8));
        mediaSlot.setVisibility(View.GONE);

        EditText search = new EditText(this);
        searchInput = search;
        search.setSingleLine(true);
        search.setTextSize(17);
        search.setTextColor(inkColor);
        search.setHintTextColor(mutedColor);
        search.setHint("⌕  Search your apps");
        search.setPadding(dp(18), 0, dp(18), 0);
        search.setBackgroundColor(Color.TRANSPARENT);
        search.setContentDescription("Search installed apps");
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) { }
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {
                if (changingSearchText) return;
                currentQuery = s.toString();
                // Batch fast typing into one layout update instead of building
                // the full app list for every key press.
                search.removeCallbacks(searchRender);
                search.postDelayed(searchRender, 70);
            }
            @Override public void afterTextChanged(Editable s) { }
        });
        root.addView(search, new LinearLayout.LayoutParams(-1, dp(56)));

        LinearLayout listArea = new LinearLayout(this);
        listArea.setOrientation(LinearLayout.HORIZONTAL);
        listArea.setClipChildren(false);
        listArea.setClipToPadding(false);
        listArea.setPadding(0, dp(12), 0, 0);
        appScroll = new ElasticScrollView();
        appScroll.setFillViewport(true);
        appScroll.setVerticalScrollBarEnabled(false);
        // Render the elastic pull on the scrolling surface itself. Some OEM
        // ScrollViews suppress the platform edge stretch, especially with a
        // transparent launcher background.
        appScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        appScroll.setClipChildren(false);
        appScroll.setClipToPadding(false);
        appScroll.setEdgeTouchListener(this::homeScrollEdgeHaptics);
        appScroll.setOnLongClickListener(v -> addWidgetFromEmptyHomeArea());
        appsColumn = new LinearLayout(this);
        appsColumn.setOrientation(LinearLayout.VERTICAL);
        appsColumn.setOnLongClickListener(v -> addWidgetFromEmptyHomeArea());
        // ScrollView's default child parameters are not suitable for a dynamic
        // vertical column on every device. Keep the column as tall as its rows.
        appScroll.addView(appsColumn, new ScrollView.LayoutParams(
                ScrollView.LayoutParams.MATCH_PARENT, ScrollView.LayoutParams.WRAP_CONTENT));
        listArea.addView(appScroll, new LinearLayout.LayoutParams(0, -1, 1));
        LinearLayout alphabet = alphabetRail();
        FrameLayout railHolder = new FrameLayout(this);
        railHolder.setClipChildren(false);
        bottomDock = buildBottomDock();
        FrameLayout.LayoutParams dockLayout = new FrameLayout.LayoutParams(dp(58), dp(178),
                Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        // Stack the three quick actions directly above the alphabet's thumb zone.
        dockLayout.bottomMargin = dp(448);
        railHolder.addView(bottomDock, dockLayout);
        // Keep the rail in the lower thumb zone rather than vertically centered.
        FrameLayout.LayoutParams railLayout = new FrameLayout.LayoutParams(dp(48), dp(420),
                Gravity.BOTTOM | Gravity.END);
        railLayout.bottomMargin = dp(20);
        railHolder.addView(alphabet, railLayout);
        // A little extra width prevents the enlarged thumb-focus glyph from
        // being cut off by the rail's own narrow layout bounds.
        // The wider lane contains the quick dock without moving the alphabet's
        // right edge or letting the dock be clipped by the rail container.
        LinearLayout.LayoutParams alphabetParams = new LinearLayout.LayoutParams(dp(64), -1);
        alphabetParams.leftMargin = dp(4);
        listArea.addView(railHolder, alphabetParams);
        root.addView(listArea, new LinearLayout.LayoutParams(-1, 0, 1));
        root.setOnLongClickListener(v -> addWidgetFromEmptyHomeArea());
        frame.addView(root);
        setContentView(frame);
        showHome();
    }

    /** A small physical end-stop when favorites reach their scroll boundary. */
    private void homeScrollEdgeHaptics(ScrollView scroll, MotionEvent event) {
        if (drawerOpen || widgetPickerOpen) return;
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                homeScrollTouchY = event.getRawY();
                edgePullStartY = Float.NaN;
                appScroll.animate().cancel();
                homeEdgeTicked = false;
                break;
            case MotionEvent.ACTION_MOVE:
                float deltaY = event.getRawY() - homeScrollTouchY;
                // canScrollVertically accounts for live widget/media relayouts,
                // unlike a cached child-height comparison at the bottom edge.
                boolean atTop = !scroll.canScrollVertically(-1) && deltaY > dp(8);
                boolean atBottom = !scroll.canScrollVertically(1) && deltaY < -dp(8);
                if ((atTop || atBottom) && !homeEdgeTicked) {
                    edgeStopHaptic();
                    homeEdgeTicked = true;
                }
                if (atTop || atBottom) {
                    if (Float.isNaN(edgePullStartY)) edgePullStartY = event.getRawY();
                    float pull = event.getRawY() - edgePullStartY;
                    // The bottom gets more travel because it has no header above
                    // it to protect; that makes the end of Favorites unmissable.
                    float limit = pull > 0 ? dp(34) : dp(62);
                    float resistance = pull > 0 ? .20f : .28f;
                    float stretch = Math.max(-limit, Math.min(limit, pull * resistance));
                    appScroll.setTranslationY(stretch);
                    float amount = Math.min(1f, Math.abs(stretch) / limit);
                    // Anchor the far edge and subtly elongate the list near the
                    // edge being pulled, like a resilient sheet rather than a
                    // plain translated panel.
                    appScroll.setPivotY(stretch > 0 ? 0f : appScroll.getHeight());
                    appScroll.setScaleY(1f + amount * (stretch > 0 ? .04f : .075f));
                    appScroll.setScaleX(1f - amount * (stretch > 0 ? .009f : .016f));
                } else if (!Float.isNaN(edgePullStartY)) {
                    edgePullStartY = Float.NaN;
                    appScroll.setTranslationY(0f);
                    appScroll.setScaleX(1f);
                    appScroll.setScaleY(1f);
                }
                break;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                edgePullStartY = Float.NaN;
                homeEdgeTicked = false;
                if (appScroll.getTranslationY() != 0f || appScroll.getScaleY() != 1f) {
                    appScroll.animate().translationY(0f).scaleX(1f).scaleY(1f).setDuration(190)
                            .setInterpolator(new DecelerateInterpolator(1.5f)).start();
                }
                break;
        }
    }

    /** Two system-calibrated ticks create a light, tactile end-stop. */
    private void edgeStopHaptic() {
        appScroll.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        appScroll.postDelayed(() -> appScroll.performHapticFeedback(
                HapticFeedbackConstants.CLOCK_TICK), 44L);
    }

    private void renderCurrentSearch() {
        if (currentQuery.trim().isEmpty()) {
            if (widgetPickerOpen && drawerLetter != 0) showWidgetLetter(drawerLetter);
            else if (widgetPickerOpen) showWidgetApps("");
            else if (drawerLetter != 0) showLetterApps(drawerLetter);
            else if (drawerOpen) showApps("");
            else showHome();
        } else {
            drawerLetter = 0;
            if (widgetPickerOpen) showWidgetApps(currentQuery); else showApps(currentQuery);
        }
    }

    private LinearLayout alphabetRail() {
        LinearLayout rail = new LinearLayout(this);
        rail.setOrientation(LinearLayout.VERTICAL);
        rail.setGravity(Gravity.CENTER);
        rail.setPadding(0, dp(6), 0, dp(6));
        rail.setClipChildren(false);
        rail.setClipToPadding(false);
        rail.setContentDescription("Drag up or down to browse apps alphabetically");
        rail.setOnTouchListener(this::scrubAlphabet);
        alphabetCells.clear();
        String letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        for (int i = 0; i < letters.length(); i++) {
            final char letter = letters.charAt(i);
            TextView cell = label(String.valueOf(letter), 15, mutedColor, true);
            cell.setGravity(Gravity.CENTER);
            cell.setIncludeFontPadding(false);
            cell.setContentDescription("Letter " + letter);
            rail.addView(cell, new LinearLayout.LayoutParams(-1, 0, 1));
            alphabetCells.add(cell);
        }
        railSettings = label("⚙", 12, mutedColor, false);
        railSettings.setGravity(Gravity.CENTER);
        railSettings.setIncludeFontPadding(false);
        railSettings.setContentDescription("Lilt settings");
        rail.addView(railSettings, new LinearLayout.LayoutParams(-1, 0, 1));
        alphabetCells.add(railSettings);
        return rail;
    }

    private boolean scrubAlphabet(View rail, MotionEvent event) {
        int action = event.getActionMasked();
        if (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_MOVE) {
            String entries = "ABCDEFGHIJKLMNOPQRSTUVWXYZ⚙";
            float usableHeight = Math.max(1, rail.getHeight() - rail.getPaddingTop() - rail.getPaddingBottom());
            int index = Math.min(entries.length() - 1, Math.max(0,
                    (int) ((event.getY() - rail.getPaddingTop()) * entries.length() / usableHeight)));
            boolean overSettings = index == entries.length() - 1;
            if (overSettings != scrubSettings) {
                scrubSettings = overSettings;
                if (railSettings != null) railSettings.setTextColor(overSettings ? inkColor : mutedColor);
                if (overSettings) rail.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
            }
            if (overSettings) {
                bendAlphabet(rail, event.getY(), '⚙');
                return true;
            }
            char letter = entries.charAt(index);
            if (letter != scrubLetter) {
                scrubLetter = letter;
                rail.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                // During the drag, render only the small matching group. This
                // keeps the thumb ring independent of a full app-list build.
                showLetterApps(letter);
            }
            bendAlphabet(rail, event.getY(), letter);
            return true;
        }
        if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
            final char releasedLetter = scrubLetter;
            boolean openSettings = action == MotionEvent.ACTION_UP && scrubSettings;
            scrubLetter = 0;
            scrubSettings = false;
            if (railSettings != null) railSettings.setTextColor(mutedColor);
            resetAlphabetCurve();
            if (openSettings) {
                if (widgetPickerOpen) returnHome();
                showLiltSettings();
                return true;
            }
            if (currentQuery.trim().isEmpty()) {
                if (widgetPickerOpen && releasedLetter != 0) showWidgetLetter(releasedLetter);
                else if (widgetPickerOpen) showWidgetApps("");
                else if (releasedLetter != 0) showLetterApps(releasedLetter);
                else showApps("");
            } else if (widgetPickerOpen) {
                showWidgetApps(currentQuery);
            } else {
                showApps(currentQuery);
            }
            rail.performClick();
            return true;
        }
        return true;
    }

    /**
     * Bends the alphabet around the thumb using a Gaussian distance falloff:
     * the selected letter moves most, with neighboring letters forming a soft arc.
     */
    private void bendAlphabet(View rail, float fingerY, char activeLetter) {
        float sigma = Math.max(dp(42), rail.getHeight() * .115f);
        float maximumOffset = dp(70);
        TextView activeCell = null;
        for (int i = 0; i < alphabetCells.size(); i++) {
            TextView cell = alphabetCells.get(i);
            boolean active = cell.getText().charAt(0) == activeLetter;
            if (active) activeCell = cell;
            float centerY = cell.getTop() + cell.getHeight() / 2f;
            float distance = centerY - fingerY;
            float influence = (float) Math.exp(-(distance * distance) / (2f * sigma * sigma));
            float offset = -maximumOffset * influence;
            if (Math.abs(cell.getTranslationX() - offset) > .5f) cell.setTranslationX(offset);
        }
        if (highlightedAlphabetCell != activeCell) {
            if (highlightedAlphabetCell != null) highlightedAlphabetCell.setTextColor(mutedColor);
            if (activeCell != null) activeCell.setTextColor(inkColor);
            highlightedAlphabetCell = activeCell;
        }
    }

    private void resetAlphabetCurve() {
        for (TextView cell : alphabetCells) {
            cell.animate().translationX(0).setDuration(230)
                    .setInterpolator(new OvershootInterpolator(.85f)).start();
            cell.setTextColor(mutedColor);
        }
        highlightedAlphabetCell = null;
    }

    private void showLetterApps(char letter) {
        if (widgetPickerOpen) {
            showWidgetLetter(letter);
            return;
        }
        // Cancel any queued full-list batches before drawing the drag preview.
        appRenderToken++;
        appDrawerRendering = false;
        drawerOpen = true;
        drawerLetter = letter;
        updateHomeButton();
        updateSearchVisibility();
        updateWidgetVisibility(false);
        updateMediaVisibility(false);
        updateDockVisibility(false);
        notificationBadges.clear();
        appsColumn.removeAllViews();
        ArrayList<AppEntry> matches = new ArrayList<>();
        for (AppEntry app : allApps) {
            if (initialFor(app.label) == letter) matches.add(app);
        }
        appsColumn.addView(section(letter + "  ·  " + matches.size() + " APPS"));
        for (AppEntry app : matches) appsColumn.addView(appRow(app));
        if (matches.isEmpty()) {
            TextView empty = label("No apps under " + letter, 16, MUTED, false);
            empty.setGravity(Gravity.CENTER);
            appsColumn.addView(empty, new LinearLayout.LayoutParams(-1, dp(140)));
        }
        appScroll.scrollTo(0, 0);
    }

    private void swipeToAdjacentLetter(int direction) {
        if (!drawerOpen || drawerLetter == 0) return;
        for (char letter = (char) (drawerLetter + direction);
             letter >= 'A' && letter <= 'Z'; letter = (char) (letter + direction)) {
            if (widgetPickerOpen) {
                for (WidgetApp app : widgetPickerApps) {
                    if (initialFor(app.label) == letter) {
                        appScroll.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                        showWidgetLetter(letter);
                        return;
                    }
                }
            } else for (AppEntry app : allApps) {
                if (app.initial == letter) {
                    appScroll.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                    showLetterApps(letter);
                    return;
                }
            }
        }
    }

    private void openAppDrawerAt(char letter) {
        drawerOpen = true;
        drawerLetter = 0;
        appDrawerRendering = true;
        pendingAppJumpLetter = letter;
        updateHomeButton();
        updateSearchVisibility();
        updateWidgetVisibility(false);
        updateMediaVisibility(false);
        updateDockVisibility(false);
        // Let the first rail touch draw before work begins.  The list itself
        // is then built as one stable pass so every alphabet target exists.
        appScroll.post(() -> showApps("", letter));
    }

    private boolean reorderingFavorites;

    /** Resting Home contains only the apps the user deliberately pinned. */
    private void showHome() {
        if (appsColumn == null) return;
        appRenderToken++;
        appDrawerRendering = false;
        drawerOpen = false;
        drawerLetter = 0;
        widgetPickerOpen = false;
        notificationBadges.clear();
        appsColumn.removeAllViews();
        updateHomeButton();
        updateSearchVisibility();
        updateWidgetVisibility(true);
        updateDockVisibility(true);
        // The clock belongs to the Home stack, so it scrolls and stretches with
        // the rest of the favorite content instead of staying pinned above it.
        appsColumn.addView(homeHeader, new LinearLayout.LayoutParams(-1, -2));
        // A small visual break keeps agenda and widgets distinct without
        // pushing the first widget away from the upcoming events.
        View homeBreathingRoom = new View(this);
        homeBreathingRoom.setContentDescription("Lilt settings. Long press to open.");
        homeBreathingRoom.setOnLongClickListener(v -> showLiltSettings());
        appsColumn.addView(homeBreathingRoom, new LinearLayout.LayoutParams(-1, dp(20)));
        if (widgetSlot.getVisibility() == View.VISIBLE) {
            appsColumn.addView(widgetSlot, new LinearLayout.LayoutParams(-1, -2));
        }
        refreshMediaCard();
        attachMediaSlotIfNeeded();
        LinkedHashMap<String, View> favoriteRows = new LinkedHashMap<>();
        for (AppEntry app : allApps) {
            if (favorites.contains(app.key())) {
                favoriteRows.put("app:" + app.key(), appRow(app, false));
            }
        }
        for (ShortcutInfo shortcut : pinnedShortcuts()) {
            favoriteRows.put(shortcutOrderKey(shortcut), shortcutRow(shortcut));
        }
        for (PopupFolder folder : popupFolders()) {
            favoriteRows.put(folder.orderKey(), popupFolderRow(folder));
        }
        if (reorderingFavorites) {
            TextView done = label("Drag favorites to reorder · Done", 14, accentColor, true);
            done.setGravity(Gravity.CENTER_VERTICAL);
            done.setPadding(dp(8), 0, 0, 0);
            done.setOnClickListener(v -> { reorderingFavorites = false; showHome(); });
            appsColumn.addView(done, new LinearLayout.LayoutParams(-1, dp(44)));
        }
        for (String key : orderedFavoriteKeys(favoriteRows.keySet())) {
            View row = favoriteRows.get(key);
            if (reorderingFavorites) configureFavoriteDrag(row, key, favoriteRows);
            appsColumn.addView(row);
        }
        if (favoriteRows.isEmpty()) {
            TextView empty = label("Search for an app, then long-press it to pin it here.", 16, INK, false);
            empty.setLineSpacing(dp(5), 1f);
            empty.setPadding(dp(8), dp(26), dp(30), 0);
            appsColumn.addView(empty, new LinearLayout.LayoutParams(-1, dp(110)));
        }
        appScroll.post(() -> { if (!drawerOpen) appScroll.scrollTo(0, 0); });
    }

    private String shortcutOrderKey(ShortcutInfo shortcut) {
        return "shortcut:" + shortcut.getPackage() + ":" + shortcut.getId();
    }

    private static final String POPUP_FOLDERS_KEY = "popup_folders_v1";

    private ArrayList<PopupFolder> popupFolders() {
        ArrayList<PopupFolder> folders = new ArrayList<>();
        try {
            org.json.JSONArray saved = new org.json.JSONArray(preferences.getString(POPUP_FOLDERS_KEY, "[]"));
            for (int i = 0; i < saved.length(); i++) {
                org.json.JSONObject value = saved.optJSONObject(i);
                if (value == null) continue;
                String id = value.optString("id", "");
                String name = value.optString("name", "").trim();
                org.json.JSONArray apps = value.optJSONArray("apps");
                if (id.isEmpty() || name.isEmpty() || apps == null) continue;
                ArrayList<String> keys = new ArrayList<>();
                for (int app = 0; app < apps.length(); app++) {
                    String key = apps.optString(app, "");
                    if (!key.isEmpty() && !keys.contains(key)) keys.add(key);
                }
                folders.add(new PopupFolder(id, name, keys));
            }
        } catch (Exception ignored) { }
        return folders;
    }

    private void persistPopupFolders(List<PopupFolder> folders) {
        org.json.JSONArray saved = new org.json.JSONArray();
        for (PopupFolder folder : folders) {
            org.json.JSONObject value = new org.json.JSONObject();
            try {
                value.put("id", folder.id).put("name", folder.name)
                        .put("apps", new org.json.JSONArray(folder.appKeys));
                saved.put(value);
            } catch (org.json.JSONException ignored) { }
        }
        preferences.edit().putString(POPUP_FOLDERS_KEY, saved.toString()).apply();
    }

    private void beginFavoriteReorder() {
        reorderingFavorites = true;
        showHome();
        Toast.makeText(this, "Touch and hold a favorite to drag it. Tap Done when finished.", Toast.LENGTH_LONG).show();
    }

    private void configureFavoriteDrag(View row, String key, LinkedHashMap<String, View> favoriteRows) {
        row.setContentDescription("Reorder " + key + ". Touch and hold, then drag.");
        row.setOnClickListener(v -> Toast.makeText(this, "Touch and hold to drag", Toast.LENGTH_SHORT).show());
        row.setOnLongClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
            return v.startDragAndDrop(null, new View.DragShadowBuilder(v), key, 0);
        });
        row.setOnDragListener((target, event) -> {
            switch (event.getAction()) {
                case android.view.DragEvent.ACTION_DRAG_STARTED:
                    return event.getLocalState() instanceof String && favoriteRows.containsKey(event.getLocalState());
                case android.view.DragEvent.ACTION_DRAG_ENTERED:
                    target.setAlpha(.55f);
                    return true;
                case android.view.DragEvent.ACTION_DRAG_LOCATION:
                    float position = target.getTop() - appScroll.getScrollY() + event.getY();
                    if (position < dp(60)) appScroll.smoothScrollBy(0, -dp(20));
                    else if (position > appScroll.getHeight() - dp(60)) appScroll.smoothScrollBy(0, dp(20));
                    return true;
                case android.view.DragEvent.ACTION_DRAG_EXITED:
                case android.view.DragEvent.ACTION_DRAG_ENDED:
                    target.setAlpha(1f);
                    return true;
                case android.view.DragEvent.ACTION_DROP:
                    target.setAlpha(1f);
                    String draggedKey = (String) event.getLocalState();
                    View dragged = favoriteRows.get(draggedKey);
                    if (dragged != null && dragged != target) {
                        boolean after = event.getY() > target.getHeight() / 2f;
                        appsColumn.removeView(dragged);
                        int index = appsColumn.indexOfChild(target) + (after ? 1 : 0);
                        appsColumn.addView(dragged, index);
                        ArrayList<String> order = new ArrayList<>();
                        for (int i = 0; i < appsColumn.getChildCount(); i++) {
                            View child = appsColumn.getChildAt(i);
                            for (Map.Entry<String, View> entry : favoriteRows.entrySet()) {
                                if (entry.getValue() == child) order.add(entry.getKey());
                            }
                        }
                        preferences.edit().putString("favorite_order", new org.json.JSONArray(order).toString()).apply();
                    }
                    return true;
                default: return true;
            }
        });
    }

    private ArrayList<String> orderedFavoriteKeys(Set<String> available) {
        ArrayList<String> ordered = new ArrayList<>();
        try {
            org.json.JSONArray saved = new org.json.JSONArray(preferences.getString("favorite_order", "[]"));
            for (int i = 0; i < saved.length(); i++) {
                String key = saved.optString(i);
                if (available.contains(key) && !ordered.contains(key)) ordered.add(key);
            }
        } catch (org.json.JSONException ignored) { }
        for (String key : available) if (!ordered.contains(key)) ordered.add(key);
        return ordered;
    }

    private void showFavoriteOrderPicker() {
        LinkedHashMap<String, String> entries = new LinkedHashMap<>();
        for (AppEntry app : allApps) if (favorites.contains(app.key())) entries.put("app:" + app.key(), app.label);
        for (ShortcutInfo shortcut : pinnedShortcuts()) entries.put(shortcutOrderKey(shortcut),
                shortcut.getShortLabel() == null ? "Shortcut" : shortcut.getShortLabel().toString());
        ArrayList<String> keys = orderedFavoriteKeys(entries.keySet());
        if (keys.isEmpty()) {
            Toast.makeText(this, "Add a favorite first.", Toast.LENGTH_SHORT).show();
            return;
        }
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        TextView hint = label("Touch and hold an item, then drag it into place.", 14, MUTED, false);
        hint.setPadding(dp(20), dp(4), dp(20), dp(12));
        content.addView(hint);
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(false);
        LinearLayout rows = new LinearLayout(this);
        rows.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(rows);
        content.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        renderFavoriteOrderRows(rows, scroll, keys, entries);
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("Reorder favorites")
                .setView(content).setPositiveButton("Done", (d, which) -> { }).create();
        dialog.setOnDismissListener(d -> {
            if (drawerOpen) returnHome();
            else showHome();
        });
        dialog.show();
        if (dialog.getWindow() != null) dialog.getWindow().setLayout(-1,
                Math.min(dp(620), (int) (getResources().getDisplayMetrics().heightPixels * .75f)));
    }

    private void renderFavoriteOrderRows(LinearLayout rows, ScrollView scroll,
                                         ArrayList<String> keys, Map<String, String> labels) {
        rows.removeAllViews();
        for (String key : keys) {
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(20), 0, dp(20), 0);
            TextView title = label(labels.get(key), 16, INK, false);
            title.setSingleLine(true);
            title.setGravity(Gravity.CENTER_VERTICAL);
            row.addView(title, new LinearLayout.LayoutParams(0, dp(56), 1));
            TextView handle = label("☰", 20, MUTED, false);
            handle.setGravity(Gravity.CENTER);
            handle.setContentDescription("Drag to reorder " + labels.get(key));
            row.addView(handle, new LinearLayout.LayoutParams(dp(48), dp(56)));
            row.setContentDescription(labels.get(key) + ", touch and hold to drag");
            row.setOnLongClickListener(v -> {
                v.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
                return v.startDragAndDrop(null, new View.DragShadowBuilder(v), key, 0);
            });
            row.setOnDragListener((view, event) -> {
                switch (event.getAction()) {
                    case android.view.DragEvent.ACTION_DRAG_STARTED:
                        return event.getLocalState() instanceof String;
                    case android.view.DragEvent.ACTION_DRAG_ENTERED:
                        view.setBackgroundColor(Color.argb(42, Color.red(accentColor),
                                Color.green(accentColor), Color.blue(accentColor)));
                        return true;
                    case android.view.DragEvent.ACTION_DRAG_LOCATION:
                        float position = view.getTop() - scroll.getScrollY() + event.getY();
                        if (position < dp(48)) scroll.smoothScrollBy(0, -dp(18));
                        else if (position > scroll.getHeight() - dp(48)) scroll.smoothScrollBy(0, dp(18));
                        return true;
                    case android.view.DragEvent.ACTION_DRAG_EXITED:
                    case android.view.DragEvent.ACTION_DRAG_ENDED:
                        view.setBackgroundColor(Color.TRANSPARENT);
                        return true;
                    case android.view.DragEvent.ACTION_DROP:
                        String dragged = (String) event.getLocalState();
                        int from = keys.indexOf(dragged), target = keys.indexOf(key);
                        if (from >= 0 && target >= 0 && from != target) {
                            boolean after = event.getY() > view.getHeight() / 2f;
                            keys.remove(from);
                            int destination = keys.indexOf(key) + (after ? 1 : 0);
                            keys.add(destination, dragged);
                            preferences.edit().putString("favorite_order", new org.json.JSONArray(keys).toString()).apply();
                            rows.post(() -> renderFavoriteOrderRows(rows, scroll, keys, labels));
                        }
                        view.setBackgroundColor(Color.TRANSPARENT);
                        return true;
                    default:
                        return true;
                }
            });
            rows.addView(row, new LinearLayout.LayoutParams(-1, dp(56)));
        }
    }

    private void showApps(String query) {
        showApps(query, (char) 0);
    }

    private void showApps(String query, char initialJumpLetter) {
        if (appsColumn == null) return;
        int token = ++appRenderToken;
        appDrawerRendering = true;
        pendingAppJumpLetter = initialJumpLetter;
        drawerOpen = true;
        drawerLetter = 0;
        updateHomeButton();
        updateSearchVisibility();
        updateWidgetVisibility(false);
        updateMediaVisibility(false);
        updateDockVisibility(false);
        String needle = query.trim().toLowerCase(Locale.getDefault());
        shownApps.clear();
        for (AppEntry app : allApps) {
            if (needle.isEmpty() || app.searchLabel.contains(needle)) shownApps.add(app);
        }
        notificationBadges.clear();
        appsColumn.removeAllViews();
        if (shownApps.isEmpty()) {
            TextView empty = label("No matching apps", 16, MUTED, false);
            empty.setGravity(Gravity.CENTER);
            appsColumn.addView(empty, new LinearLayout.LayoutParams(-1, dp(140)));
            appDrawerRendering = false;
            return;
        }
        appScroll.post(() -> {
            if (token == appRenderToken && pendingAppJumpLetter == 0) appScroll.scrollTo(0, 0);
        });
        renderAppRows(token, 0);
    }

    private void renderAppRows(int token, int start) {
        if (token != appRenderToken || !drawerOpen || widgetPickerOpen) return;
        // Render the whole drawer in one UI pass.  The previous deferred 48-row
        // batches could be invalidated by a media, package, or rail update in
        // between passes, leaving an empty or partly drawn app list behind.
        int end = shownApps.size();
        char previous = start == 0 ? 0 : shownApps.get(start - 1).initial;
        for (int i = start; i < end; i++) {
            AppEntry app = shownApps.get(i);
            char initial = app.initial;
            if (initial != previous) {
                appsColumn.addView(section(String.valueOf(initial)));
                previous = initial;
            }
            appsColumn.addView(appRow(app));
        }
        appDrawerRendering = false;
        final char target = pendingAppJumpLetter;
        if (target != 0) {
            // Row positions are only reliable after the completed list is laid out.
            appsColumn.getViewTreeObserver().addOnPreDrawListener(
                    new android.view.ViewTreeObserver.OnPreDrawListener() {
                @Override public boolean onPreDraw() {
                    if (appsColumn.getViewTreeObserver().isAlive())
                        appsColumn.getViewTreeObserver().removeOnPreDrawListener(this);
                    if (token == appRenderToken && drawerOpen && !widgetPickerOpen) {
                        jumpTo(target, false);
                        pendingAppJumpLetter = 0;
                    }
                    return true;
                }
            });
        }
    }

    private TextView section(String value) {
        TextView section = label(value, 10, accentColor, true);
        section.setLetterSpacing(.12f);
        section.setGravity(Gravity.BOTTOM);
        section.setPadding(dp(8), dp(16), 0, dp(6));
        return section;
    }

    private View appRow(AppEntry app) {
        return appRow(app, true);
    }

    private View appRow(AppEntry app, boolean showFavoriteMark) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(8), dp(4), dp(2), dp(4));
        ImageView icon = new ImageView(this);
        icon.setImageDrawable(app.icon);
        icon.setPadding(dp(3), dp(3), dp(3), dp(3));
        applyThemeIconTreatment(icon, app);
        icon.setContentDescription(app.label + " icon");
        row.addView(icon, new LinearLayout.LayoutParams(dp(40), dp(40)));
        // App names are the primary navigation targets.  Niagara's relaxed
        // 18sp rhythm reads at a glance without turning the rows into cards.
        TextView name = label(app.label, 18, inkColor, false);
        name.setPadding(dp(12), 0, 0, 0);
        name.setSingleLine(true);
        name.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(name, new LinearLayout.LayoutParams(0, dp(52), 1));
        if (showFavoriteMark) {
            TextView star = label(favorites.contains(app.key()) ? "★" : "", 15, accentColor, false);
            star.setGravity(Gravity.CENTER);
            row.addView(star, new LinearLayout.LayoutParams(dp(22), dp(52)));
        }
        TextView badge = label("•", 28, accentColor, true);
        badge.setGravity(Gravity.CENTER);
        badge.setContentDescription(app.label + " has notifications");
        badge.setVisibility(hasNotificationFor(app.packageName) ? View.VISIBLE : View.INVISIBLE);
        notificationBadges.computeIfAbsent(app.packageName, ignored -> new ArrayList<>()).add(badge);
        row.addView(badge, new LinearLayout.LayoutParams(dp(16), dp(52)));
        if (dockEditSlot >= 0) {
            row.setContentDescription("Put " + app.label + " in Quick Dock");
            row.setOnClickListener(v -> setDockApp(dockEditSlot, app));
        } else {
            row.setContentDescription("Open " + app.label + ". Swipe right for shortcuts and notifications. Long press for app options.");
            row.setOnClickListener(v -> launchFrom(v, app));
            attachAppSwipeGesture(row, app);
        }
        row.setOnLongClickListener(v -> { showAppMenu(app); return true; });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(52));
        params.bottomMargin = dp(2);
        row.setLayoutParams(params);
        return row;
    }

    private View popupFolderRow(PopupFolder folder) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(8), dp(4), dp(2), dp(4));
        TextView icon = label("◇", 31, accentColor, false);
        icon.setGravity(Gravity.CENTER);
        icon.setContentDescription(folder.name + " folder");
        row.addView(icon, new LinearLayout.LayoutParams(dp(40), dp(40)));
        LinearLayout copy = new LinearLayout(this);
        copy.setOrientation(LinearLayout.VERTICAL);
        copy.setGravity(Gravity.CENTER_VERTICAL);
        copy.setPadding(dp(12), 0, 0, 0);
        TextView name = label(folder.name, 18, inkColor, false);
        name.setSingleLine(true);
        copy.addView(name, new LinearLayout.LayoutParams(-1, dp(28)));
        TextView count = label(folder.appKeys.size() == 1 ? "1 APP" : folder.appKeys.size() + " APPS", 10, mutedColor, true);
        count.setLetterSpacing(.10f);
        copy.addView(count, new LinearLayout.LayoutParams(-1, dp(20)));
        row.addView(copy, new LinearLayout.LayoutParams(0, dp(52), 1));
        row.setContentDescription("Open " + folder.name + " pop-up folder. Long press to edit.");
        row.setOnClickListener(v -> showPopupFolder(folder));
        row.setOnLongClickListener(v -> { showPopupFolderMenu(folder); return true; });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(56));
        params.bottomMargin = dp(2);
        row.setLayoutParams(params);
        return row;
    }

    private void showPopupFolder(PopupFolder folder) {
        ArrayList<AppEntry> members = new ArrayList<>();
        for (String key : folder.appKeys) for (AppEntry app : allApps) if (key.equals(app.key())) members.add(app);
        ArrayList<String> actions = new ArrayList<>();
        for (AppEntry app : members) actions.add(app.label + (hasNotificationFor(app.packageName) ? "  •" : ""));
        if (actions.isEmpty()) actions.add("No installed apps in this folder");
        showLauncherSheet(folder.name, members.isEmpty() ? "Edit this folder to add apps." : null,
                actions.toArray(new String[0]), (dialog, which) -> {
                    if (which < members.size()) launch(members.get(which));
                });
    }

    private void showPopupFolderMenu(PopupFolder folder) {
        showLauncherSheet(folder.name, "A compact group of related apps.",
                new String[]{"Open folder", "Edit folder", "Remove folder"}, (dialog, which) -> {
                    if (which == 0) showPopupFolder(folder);
                    else if (which == 1) editPopupFolder(folder);
                    else removePopupFolder(folder);
                });
    }

    private void beginPopupFolder() { beginPopupFolder(null); }

    private void beginPopupFolder(AppEntry seed) { editPopupFolder(null, seed); }

    private void editPopupFolder(PopupFolder existing) {
        editPopupFolder(existing, null);
    }

    private void editPopupFolder(PopupFolder existing, AppEntry seed) {
        EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setHint("Folder name");
        if (existing != null) input.setText(existing.name);
        new AlertDialog.Builder(this).setTitle(existing == null ? "New pop-up folder" : "Edit pop-up folder")
                .setView(input).setNegativeButton("Cancel", null)
                .setPositiveButton("Choose apps", (dialog, which) -> {
                    String name = input.getText().toString().trim();
                    if (name.isEmpty()) { Toast.makeText(this, "Name the folder first.", Toast.LENGTH_SHORT).show(); return; }
                    choosePopupApps(existing, name, seed);
                }).show();
    }

    private void choosePopupApps(PopupFolder existing, String name, AppEntry seed) {
        String[] labels = new String[allApps.size()];
        boolean[] selected = new boolean[allApps.size()];
        for (int i = 0; i < allApps.size(); i++) {
            labels[i] = allApps.get(i).label;
            selected[i] = (existing != null && existing.appKeys.contains(allApps.get(i).key()))
                    || (seed != null && seed.key().equals(allApps.get(i).key()));
        }
        new AlertDialog.Builder(this).setTitle(name).setMultiChoiceItems(labels, selected,
                (dialog, which, checked) -> selected[which] = checked)
                .setNegativeButton("Cancel", null).setPositiveButton("Save", (dialog, which) -> {
                    ArrayList<String> keys = new ArrayList<>();
                    for (int i = 0; i < selected.length; i++) if (selected[i]) keys.add(allApps.get(i).key());
                    ArrayList<PopupFolder> folders = popupFolders();
                    PopupFolder folder = new PopupFolder(existing == null ? java.util.UUID.randomUUID().toString() : existing.id, name, keys);
                    if (existing != null) {
                        for (int i = 0; i < folders.size(); i++) if (folders.get(i).id.equals(existing.id)) { folders.set(i, folder); break; }
                    } else folders.add(folder);
                    persistPopupFolders(folders);
                    if (existing == null) {
                        ArrayList<String> order = orderedFavoriteKeys(new HashSet<String>());
                        try { order = jsonOrder(); } catch (Exception ignored) { }
                        order.add(folder.orderKey());
                        preferences.edit().putString("favorite_order", new org.json.JSONArray(order).toString()).apply();
                    }
                    showHome();
                }).show();
    }

    private ArrayList<String> jsonOrder() {
        ArrayList<String> order = new ArrayList<>();
        try {
            org.json.JSONArray saved = new org.json.JSONArray(preferences.getString("favorite_order", "[]"));
            for (int i = 0; i < saved.length(); i++) order.add(saved.optString(i));
        } catch (Exception ignored) { }
        return order;
    }

    private void removePopupFolder(PopupFolder folder) {
        ArrayList<PopupFolder> folders = popupFolders();
        folders.removeIf(item -> item.id.equals(folder.id));
        persistPopupFolders(folders);
        ArrayList<String> order = jsonOrder();
        order.remove(folder.orderKey());
        preferences.edit().putString("favorite_order", new org.json.JSONArray(order).toString()).apply();
        showHome();
    }

    /** A short right swipe exposes useful app actions without turning rows into buttons. */
    private void attachAppSwipeGesture(View row, AppEntry app) {
        final float[] down = new float[2];
        final boolean[] swiping = {false};
        final int slop = android.view.ViewConfiguration.get(this).getScaledTouchSlop();
        row.setOnTouchListener((view, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    down[0] = event.getX(); down[1] = event.getY(); swiping[0] = false;
                    break;
                case MotionEvent.ACTION_MOVE:
                    float dx = event.getX() - down[0];
                    float dy = event.getY() - down[1];
                    if (!swiping[0] && dx > slop && dx > Math.abs(dy) * 1.25f) {
                        swiping[0] = true;
                        if (view.getParent() != null) view.getParent().requestDisallowInterceptTouchEvent(true);
                    }
                    if (swiping[0]) {
                        view.setTranslationX(Math.min(dp(38), dx * .28f));
                        view.setAlpha(Math.max(.72f, 1f - dx / Math.max(1f, view.getWidth()) * .18f));
                        return true;
                    }
                    break;
                case MotionEvent.ACTION_UP:
                    if (swiping[0]) {
                        float distance = event.getX() - down[0];
                        view.animate().translationX(0).alpha(1f).setDuration(145)
                                .setInterpolator(new DecelerateInterpolator()).start();
                        if (distance >= dp(42)) {
                            view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                            showAppQuickActions(app);
                        }
                        swiping[0] = false;
                        return true;
                    }
                    break;
                case MotionEvent.ACTION_CANCEL:
                    if (swiping[0]) view.animate().translationX(0).alpha(1f).setDuration(120).start();
                    swiping[0] = false;
                    break;
            }
            return false;
        });
    }

    private void showAppQuickActions(AppEntry app) {
        List<ShortcutInfo> shortcuts = appShortcuts(app);
        ArrayList<String> labels = new ArrayList<>();
        ArrayList<Integer> targets = new ArrayList<>();
        labels.add("Open app"); targets.add(-1);
        if (hasNotificationFor(app.packageName)) {
            labels.add("Notifications"); targets.add(-2);
        }
        for (int i = 0; i < shortcuts.size(); i++) {
            CharSequence label = shortcuts.get(i).getShortLabel();
            labels.add(label == null ? "Shortcut" : label.toString());
            targets.add(i);
        }
        showLauncherSheet(app.label, shortcuts.isEmpty() && !hasNotificationFor(app.packageName)
                        ? "No shortcuts or active notifications." : null,
                labels.toArray(new String[0]), (dialog, which) -> {
                    int target = targets.get(which);
                    if (target == -1) launch(app);
                    else if (target == -2) showNotificationPreviews(app);
                    else launchShortcut(shortcuts.get(target));
                });
    }

    private void launchShortcut(ShortcutInfo shortcut) {
        try {
            LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
            if (launcher == null) throw new IllegalStateException("Launcher unavailable");
            launcher.startShortcut(shortcut, null, null);
        } catch (Exception ignored) {
            Toast.makeText(this, "Couldn't open this shortcut.", Toast.LENGTH_SHORT).show();
        }
    }

    private LinearLayout buildBottomDock() {
        LinearLayout dock = new LinearLayout(this);
        dock.setOrientation(LinearLayout.VERTICAL);
        dock.setGravity(Gravity.CENTER);
        dock.setPadding(dp(2), dp(8), dp(2), dp(8));
        if (THEME_ASTRAL.equals(preferences.getString("theme_id", THEME_ADAPTIVE))) {
            // The icon tint is deliberately bright in Astral, so the dock itself
            // needs to stay dark rather than competing with it.
            GradientDrawable astralDock = round(Color.argb(202, 8, 12, 42), 30);
            astralDock.setStroke(dp(1), Color.argb(150, 178, 139, 255));
            dock.setBackground(astralDock);
        } else {
            dock.setBackground(round(Color.argb(102, Color.red(accentColor), Color.green(accentColor),
                    Color.blue(accentColor)), 30));
        }
        dockPill = dock;
        populateDock();
        return dock;
    }

    private AppEntry dockApp(int slot, String defaultPackage, String defaultLabel) {
        String saved = preferences.getString("quick_dock_" + slot, null);
        if (saved != null) {
            if (saved.isEmpty()) return null;
            for (AppEntry app : allApps) if (saved.equals(app.packageName)) return app;
            return null;
        }
        return findDockApp(defaultPackage, defaultLabel);
    }

    private AppEntry findDockApp(String packageName, String label) {
        for (AppEntry app : allApps) if (packageName.equals(app.packageName)) return app;
        for (AppEntry app : allApps) if (label.equalsIgnoreCase(app.label)) return app;
        return null;
    }

    private void addDockApp(LinearLayout dock, int slot, AppEntry app, String fallbackLabel) {
        LinearLayout item = new LinearLayout(this);
        item.setOrientation(LinearLayout.VERTICAL);
        item.setGravity(Gravity.CENTER);
        item.setPadding(dp(10), 0, dp(10), 0);
        item.setClipChildren(false);
        ImageView icon = new ImageView(this);
        if (app != null) icon.setImageDrawable(app.icon);
        if (app != null) applyThemeIconTreatment(icon, app); else applyThemeIconTreatment(icon);
        icon.setContentDescription(app == null ? fallbackLabel : app.label);
        item.addView(icon, new LinearLayout.LayoutParams(dp(38), dp(38)));
        if (app != null) item.setOnClickListener(v -> launchFrom(v, app));
        else item.setOnClickListener(v -> showDockSlotMenu(slot));
        item.setOnLongClickListener(v -> { showDockSlotMenu(slot); return true; });
        item.setContentDescription((app == null ? "Empty" : app.label) + " Quick Dock slot. Long press to edit.");
        dock.addView(item, new LinearLayout.LayoutParams(-1, dp(54)));
    }

    private void showDockSlotMenu(int slot) {
        String[] choices = {"Choose app", "Clear slot"};
        showLauncherSheet("Edit Quick Dock", null, choices, (dialog, which) -> {
                    if (which == 0) showDockPicker(slot);
                    else {
                        preferences.edit().putString("quick_dock_" + slot, "").apply();
                        rebuildBottomDock();
                    }
                });
    }

    private void showDockPicker(int slot) {
        dockEditSlot = slot;
        // Reuse the regular sectioned library, so the right-hand alphabet can
        // jump to real A–Z anchors while this picker is open.
        showApps("");
    }

    private void setDockApp(int slot, AppEntry app) {
        preferences.edit().putString("quick_dock_" + slot, app.packageName).apply();
        rebuildBottomDock();
        dockEditSlot = -1;
        returnHome();
    }

    private void rebuildBottomDock() {
        if (dockPill == null) return;
        populateDock();
    }

    private void populateDock() {
        if (dockPill == null) return;
        dockPill.removeAllViews();
        addDockApp(dockPill, 0, dockApp(0, "com.google.android.GoogleCamera", "Camera"), "Camera");
        addDockApp(dockPill, 1, dockApp(1, "com.google.android.dialer", "Phone"), "Phone");
        addDockApp(dockPill, 2, dockApp(2, "com.google.android.apps.messaging", "Messages"), "Messages");
    }

    private void updateDockVisibility(boolean show) {
        // Keep the Quick Dock's footprint while the app library is open.
        // Collapsing it changes the list area's height and makes the alphabet
        // rail jump lower between Home and the drawer.
        if (bottomDock != null) bottomDock.setVisibility(show ? View.VISIBLE : View.INVISIBLE);
    }

    private void jumpTo(char letter) {
        jumpTo(letter, true);
    }

    private void jumpTo(char letter, boolean animate) {
        View nearest = null;
        for (int i = 0; i < appsColumn.getChildCount(); i++) {
            View row = appsColumn.getChildAt(i);
            if (row instanceof TextView) {
                String text = ((TextView) row).getText().toString();
                if (text.length() != 1) continue;
                nearest = row;
                if (text.charAt(0) >= letter) break;
            }
        }
        if (nearest != null) {
            if (animate) appScroll.smoothScrollTo(0, nearest.getTop());
            else appScroll.scrollTo(0, nearest.getTop());
        }
    }

    private void toggleFavorite(AppEntry app) {
        if (!favorites.add(app.key())) favorites.remove(app.key());
        preferences.edit().putStringSet("favorites", new HashSet<>(favorites)).apply();
        if (drawerOpen) {
            if (drawerLetter != 0) showLetterApps(drawerLetter); else showApps(currentQuery);
        } else if (!currentQuery.trim().isEmpty()) {
            showApps(currentQuery);
        } else {
            showHome();
        }
    }

    private void showAppMenu(AppEntry app) {
        String favoriteAction = favorites.contains(app.key()) ? "Remove from favorites" : "Add to favorites";
        boolean hasNotifications = hasNotificationFor(app.packageName);
        List<ShortcutInfo> shortcuts = appShortcuts(app);
        ArrayList<String> actions = new ArrayList<>();
        actions.add("Open app");
        if (!shortcuts.isEmpty()) actions.add("App shortcuts (" + shortcuts.size() + ")");
        if (hasNotifications) actions.add("Notifications");
        actions.add(favoriteAction);
        if (!drawerOpen && favorites.contains(app.key())) actions.add("Reorder favorites");
        actions.add("Rename in Lilt");
        actions.add("Icon style");
        actions.add("Create pop-up folder");
        actions.add("App info");
        actions.add("Uninstall");
        showLauncherSheet(app.label, null, actions.toArray(new String[0]), (dialog, which) -> {
            String action = actions.get(which);
            if (action.equals("Open app")) launch(app);
            else if (action.startsWith("App shortcuts (")) showAppShortcuts(app, shortcuts);
            else if (action.equals("Notifications")) showNotificationPreviews(app);
            else if (action.equals(favoriteAction)) toggleFavorite(app);
            else if (action.equals("Reorder favorites")) beginFavoriteReorder();
            else if (action.equals("Rename in Lilt")) renameApp(app);
            else if (action.equals("Icon style")) showIconStylePicker(app);
            else if (action.equals("Create pop-up folder")) beginPopupFolder(app);
            else if (action.equals("App info")) openAppInfo(app);
            else if (action.equals("Uninstall")) uninstall(app);
        });
    }

    private void renameApp(AppEntry app) {
        EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setText(app.label);
        input.setSelectAllOnFocus(true);
        input.setTextColor(inkColor);
        input.setHintTextColor(mutedColor);
        // Keep Android's familiar underline, with enough inset below the
        // baseline that it reads as a field boundary rather than a strikethrough.
        input.setPadding(dp(24), dp(8), dp(24), dp(12));
        new AlertDialog.Builder(this).setTitle("Rename app")
                .setMessage("This only changes the name shown in Lilt.")
                .setView(input)
                .setNegativeButton("Cancel", null)
                .setNeutralButton("Reset", (dialog, which) -> {
                    preferences.edit().remove(appLabelKey(app.packageName, app.activityName)).apply();
                    refreshAppsAsync(true);
                })
                .setPositiveButton("Save", (dialog, which) -> {
                    String name = input.getText().toString().trim();
                    if (name.isEmpty()) {
                        preferences.edit().remove(appLabelKey(app.packageName, app.activityName)).apply();
                    } else {
                        preferences.edit().putString(appLabelKey(app.packageName, app.activityName), name).apply();
                    }
                    refreshAppsAsync(true);
                }).show();
    }

    private String appIconStyleKey(AppEntry app) { return "app_icon_style." + app.key(); }

    private void showIconStylePicker(AppEntry app) {
        String current = preferences.getString(appIconStyleKey(app), "follow");
        String[] choices = {"Follow theme", "Original icon", "Themed outline"};
        int checked = "plain".equals(current) ? 1 : "themed".equals(current) ? 2 : 0;
        new AlertDialog.Builder(this).setTitle(app.label + " icon")
                .setSingleChoiceItems(choices, checked, (dialog, which) -> {
                    String style = which == 1 ? "plain" : which == 2 ? "themed" : "follow";
                    preferences.edit().putString(appIconStyleKey(app), style).apply();
                    dialog.dismiss();
                    if (drawerOpen) {
                        if (drawerLetter != 0) showLetterApps(drawerLetter); else showApps(currentQuery);
                    } else showHome();
                    rebuildBottomDock();
                }).setNegativeButton("Cancel", null).show();
    }

    private List<ShortcutInfo> appShortcuts(AppEntry app) {
        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
        if (launcher == null) return Collections.emptyList();
        try {
            LauncherApps.ShortcutQuery query = new LauncherApps.ShortcutQuery()
                    .setPackage(app.packageName)
                    .setQueryFlags(LauncherApps.ShortcutQuery.FLAG_MATCH_DYNAMIC
                            | LauncherApps.ShortcutQuery.FLAG_MATCH_MANIFEST
                            | LauncherApps.ShortcutQuery.FLAG_MATCH_PINNED);
            List<ShortcutInfo> found = launcher.getShortcuts(query, Process.myUserHandle());
            if (found == null) return Collections.emptyList();
            ArrayList<ShortcutInfo> available = new ArrayList<>();
            for (ShortcutInfo shortcut : found) {
                ComponentName activity = shortcut.getActivity();
                if (shortcut.isEnabled() && (activity == null || app.activityName.equals(activity.getClassName())))
                    available.add(shortcut);
            }
            available.sort(Comparator.comparingInt(ShortcutInfo::getRank));
            return available;
        } catch (Exception ignored) {
            return Collections.emptyList();
        }
    }

    private void showAppShortcuts(AppEntry app, List<ShortcutInfo> shortcuts) {
        String[] labels = new String[shortcuts.size()];
        for (int i = 0; i < shortcuts.size(); i++) {
            CharSequence label = shortcuts.get(i).getShortLabel();
            labels[i] = label == null ? "Shortcut" : label.toString();
        }
        new AlertDialog.Builder(this).setTitle(app.label + " shortcuts")
                .setItems(labels, (dialog, which) -> {
                    try {
                        LauncherApps launcher = (LauncherApps) getSystemService(LAUNCHER_APPS_SERVICE);
                        if (launcher == null) throw new IllegalStateException("Launcher unavailable");
                        launcher.startShortcut(shortcuts.get(which), null, null);
                    } catch (Exception e) {
                        Toast.makeText(this, "Couldn't open this shortcut.", Toast.LENGTH_SHORT).show();
                    }
                }).setNegativeButton("Cancel", null).show();
    }

    private boolean hasNotificationFor(String packageName) {
        for (MediaListenerService.NotificationPreview preview : notificationPreviews()) {
            if (packageName.equals(preview.packageName)) return true;
        }
        return false;
    }

    /** Updates visible badges without rebuilding app rows or recreating widgets. */
    private void refreshNotificationBadges() {
        for (Map.Entry<String, ArrayList<TextView>> entry : notificationBadges.entrySet()) {
            int visibility = hasNotificationFor(entry.getKey()) ? View.VISIBLE : View.INVISIBLE;
            for (TextView badge : entry.getValue()) badge.setVisibility(visibility);
        }
    }

    private void showNotificationPreviews(AppEntry app) {
        LinkedHashMap<String, Integer> grouped = new LinkedHashMap<>();
        for (MediaListenerService.NotificationPreview preview : notificationPreviews()) {
            if (!app.packageName.equals(preview.packageName)) continue;
            String title = preview.title.trim();
            String text = preview.text.trim();
            String item = title.isEmpty() ? text : text.isEmpty() ? title : title + "\n" + text;
            if (item.isEmpty()) item = "New notification";
            grouped.put(item, grouped.containsKey(item) ? grouped.get(item) + 1 : 1);
        }
        StringBuilder previews = new StringBuilder();
        for (Map.Entry<String, Integer> entry : grouped.entrySet()) {
            if (previews.length() > 0) previews.append("\n\n");
            previews.append(entry.getKey());
            if (entry.getValue() > 1) previews.append("  ·  ").append(entry.getValue());
        }
        if (previews.length() == 0) previews.append("No active notifications.");
        String title = grouped.size() > 1 ? app.label + " · " + grouped.size() + " notifications" : app.label;
        showLauncherSheet(title, previews.toString(), new String[]{"Open app", "Close"},
                (dialog, which) -> { if (which == 0) launch(app); });
    }

    private List<MediaListenerService.NotificationPreview> notificationPreviews() {
        if (MediaListenerService.notificationSnapshotReady()) {
            return MediaListenerService.activeNotifications();
        }
        String cached = preferences.getString("notification_cache_v1", "");
        if (cached.isEmpty()) return Collections.emptyList();
        ArrayList<MediaListenerService.NotificationPreview> previews = new ArrayList<>();
        for (String encoded : cached.split(",")) {
            try {
                String value = new String(Base64.decode(encoded, Base64.NO_WRAP | Base64.URL_SAFE),
                        java.nio.charset.StandardCharsets.UTF_8);
                String[] fields = value.split("\u0001", -1);
                if (fields.length == 3) previews.add(new MediaListenerService.NotificationPreview(
                        fields[0], fields[1], fields[2]));
            } catch (IllegalArgumentException ignored) { }
        }
        return previews;
    }

    /** Consistent, lightweight launcher sheet for menus and notification previews. */
    private void showLauncherSheet(String title, String message, String[] actions,
                                   DialogInterface.OnClickListener listener) {
        Dialog dialog = new Dialog(this);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        FrameLayout frame = new FrameLayout(this);
        frame.setPadding(dp(12), 0, dp(12), dp(16));
        LinearLayout sheet = new LinearLayout(this);
        sheet.setOrientation(LinearLayout.VERTICAL);
        sheet.setPadding(dp(20), dp(16), dp(20), dp(10));
        GradientDrawable sheetBackground = round(overlaySurfaceColor(), 28);
        sheetBackground.setStroke(dp(1), overlayOutlineColor());
        sheet.setBackground(sheetBackground);
        TextView heading = label(title, 19, inkColor, true);
        heading.setSingleLine(true);
        sheet.addView(heading, new LinearLayout.LayoutParams(-1, dp(34)));
        if (message != null && !message.isEmpty()) {
            TextView body = label(message, 15, mutedColor, false);
            body.setLineSpacing(dp(3), 1f);
            body.setPadding(0, dp(4), 0, dp(12));
            sheet.addView(body, new LinearLayout.LayoutParams(-1, -2));
        }
        for (int i = 0; i < actions.length; i++) {
            final int index = i;
            TextView action = label(actions[i], 16, index == 0 ? accentColor : inkColor, index == 0);
            action.setGravity(Gravity.CENTER_VERTICAL);
            action.setPadding(dp(12), 0, dp(12), 0);
            action.setBackground(selectable());
            action.setOnClickListener(v -> { dialog.dismiss(); listener.onClick(dialog, index); });
            sheet.addView(action, new LinearLayout.LayoutParams(-1, dp(52)));
        }
        frame.addView(sheet, new FrameLayout.LayoutParams(-1, -2));
        dialog.setContentView(frame);
        dialog.show();
        if (dialog.getWindow() != null) {
            dialog.getWindow().setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            dialog.getWindow().setLayout(WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.WRAP_CONTENT);
            dialog.getWindow().setGravity(Gravity.BOTTOM);
        }
    }

    private void openAppInfo(AppEntry app) {
        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + app.packageName)));
    }

    private void uninstall(AppEntry app) {
        startActivity(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + app.packageName)));
    }

    private void updateHomeButton() {
        if (homeButton != null) homeButton.setVisibility(drawerOpen ? View.VISIBLE : View.INVISIBLE);
    }

    private void updateSearchVisibility() {
        if (searchInput != null) searchInput.setVisibility(drawerOpen ? View.VISIBLE : View.GONE);
        if (pickerScrim != null) pickerScrim.setVisibility(drawerOpen || widgetPickerOpen
                ? View.VISIBLE : View.GONE);
    }

    private void returnHome() {
        boolean alreadyHome = !drawerOpen && !widgetPickerOpen && drawerLetter == 0
                && currentQuery.trim().isEmpty() && appsColumn != null
                && appsColumn.getChildCount() > 0;
        if (alreadyHome) return;
        drawerOpen = false;
        dockEditSlot = -1;
        drawerLetter = 0;
        currentQuery = "";
        if (searchInput != null && searchInput.length() != 0) {
            changingSearchText = true;
            searchInput.setText("");
            changingSearchText = false;
        }
        showHome();
    }

    private void updateWidgetVisibility(boolean show) {
        if (widgetSlot == null) return;
        widgetSlot.removeAllViews();
        widgetSlot.setVisibility(show ? View.VISIBLE : View.GONE);
        if (!show) return;
        ArrayList<Integer> widgetIds = homeWidgetIds();
        widgetIds.removeIf(id -> appWidgetManager.getAppWidgetInfo(id) == null);
        if (widgetIds.isEmpty()) {
            TextView add = label("＋  ADD A HOME WIDGET", 11, MOSS, true);
            add.setLetterSpacing(.10f);
            add.setGravity(Gravity.CENTER_VERTICAL);
            add.setPadding(dp(8), 0, 0, 0);
            add.setContentDescription("Add a home screen widget");
            add.setOnClickListener(v -> beginWidgetPicker());
            widgetSlot.addView(add, new FrameLayout.LayoutParams(-1, dp(42)));
            return;
        }
        if (shownWidgetIndex >= widgetIds.size()) shownWidgetIndex = 0;
        int widgetId = widgetIds.get(shownWidgetIndex);
        AppWidgetProviderInfo info = appWidgetManager.getAppWidgetInfo(widgetId);
        if (info == null) return;
        WidgetStackLayout stack = new WidgetStackLayout(widgetId, info.label);
        AppWidgetHostView widgetView = widgetViewCache.get(widgetId);
        if (widgetView == null) {
            widgetView = appWidgetHost.createView(this, widgetId, info);
            widgetView.setAppWidget(widgetId, info);
            widgetView.setBackground(round(Color.TRANSPARENT, 28));
            widgetView.setClipToOutline(true);
            widgetViewCache.put(widgetId, widgetView);
        }
        if (widgetView.getParent() instanceof ViewGroup) {
            ((ViewGroup) widgetView.getParent()).removeView(widgetView);
        }
        widgetView.setContentDescription(info.label + " widget. Swipe left or right to switch widgets; long press to manage.");
        // Some providers (such as search widgets) are intrinsically one row.
        // Give those their actual one-row footprint rather than leaving an
        // empty second row beneath them; taller widgets keep the full canvas.
        boolean compactWidget = info.minHeight > 0 && info.minHeight <= dp(72);
        FrameLayout.LayoutParams widgetLayout = compactWidget
                ? new FrameLayout.LayoutParams(-1, dp(68))
                : new FrameLayout.LayoutParams(-1, -1);
        stack.addView(widgetView, widgetLayout);
        // Widget stacks occupy a stable spot, sized to the provider's useful
        // footprint: one row for compact widgets, two for richer widgets.
        FrameLayout.LayoutParams layout = new FrameLayout.LayoutParams(-1,
                compactWidget ? dp(68) : dp(136));
        layout.leftMargin = dp(4);
        layout.rightMargin = dp(6);
        widgetSlot.addView(stack, layout);
        if (widgetEnterDirection != 0) {
            final int direction = widgetEnterDirection;
            widgetEnterDirection = 0;
            stack.setTranslationX(direction > 0 ? dp(42) : -dp(42));
            stack.setAlpha(.35f);
            stack.animate().translationX(0).alpha(1f).setDuration(180)
                    .setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
        }
        final AppWidgetHostView renderedWidgetView = widgetView;
        renderedWidgetView.post(() -> publishWidgetSize(renderedWidgetView, widgetId));
    }

    private void registerMediaReceiver() {
        if (mediaReceiverRegistered) return;
        IntentFilter filter = new IntentFilter(MediaListenerService.ACTION_MEDIA_CHANGED);
        filter.addAction(MediaListenerService.ACTION_NOTIFICATIONS_CHANGED);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            registerReceiver(mediaReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(mediaReceiver, filter);
        }
        mediaReceiverRegistered = true;
    }

    private boolean hasMediaAccess() {
        String enabled = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        return enabled != null && enabled.contains(getPackageName());
    }

    private void promptForMediaAccessIfNeeded() {
        if (hasMediaAccess() || preferences.getBoolean("media_access_prompted", false)) return;
        new AlertDialog.Builder(this)
                .setTitle("Enable media controls?")
                .setMessage("Allow notification access so Lilt can show the currently playing track and playback controls.")
                .setNegativeButton("Later", (dialog, which) -> preferences.edit()
                        .putBoolean("media_access_prompted", true).apply())
                .setPositiveButton("Enable", (dialog, which) -> {
                    preferences.edit().putBoolean("media_access_prompted", true).apply();
                    startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"));
                })
                .show();
    }

    private void refreshMediaCard() {
        if (mediaSlot == null) return;
        // Pausing a session immediately triggers its playback callback.  Let a
        // user-initiated dismissal finish its visual exit before that callback
        // removes the card.
        if (mediaDismissAnimationRunning) return;
        if (drawerOpen || widgetPickerOpen || !hasMediaAccess() || mediaSessionManager == null) {
            updateMediaVisibility(false);
            return;
        }
        MediaController controller = null;
        MediaController pausedController = null;
        try {
            for (MediaController candidate : mediaSessionManager.getActiveSessions(
                    new ComponentName(this, MediaListenerService.class))) {
                PlaybackState state = candidate.getPlaybackState();
                if (state != null && (state.getState() == PlaybackState.STATE_PLAYING
                        || state.getState() == PlaybackState.STATE_BUFFERING)) {
                    controller = candidate;
                    break;
                }
                if (state != null && state.getState() == PlaybackState.STATE_PAUSED
                        && pausedController == null) pausedController = candidate;
            }
        } catch (SecurityException ignored) { }
        if (controller == null) controller = pausedController;
        if (controller == null) {
            updateMediaVisibility(false);
            return;
        }
        final MediaController media = controller;
        PlaybackState state = media.getPlaybackState();
        final boolean playing = state != null && (state.getState() == PlaybackState.STATE_PLAYING
                || state.getState() == PlaybackState.STATE_BUFFERING);
        String sessionKey = media.getSessionToken().toString();
        if (sessionKey.equals(dismissedMediaSession) && !playing) {
            updateMediaVisibility(false);
            return;
        }
        if (playing) dismissedMediaSession = null;
        if (activeMediaController == null || !activeMediaController.getSessionToken()
                .equals(media.getSessionToken())) {
            if (activeMediaController != null) activeMediaController.unregisterCallback(mediaCallback);
            activeMediaController = media;
            activeMediaController.registerCallback(mediaCallback);
        }
        MediaMetadata metadata = controller.getMetadata();
        String title = metadata == null ? "Playing media" : metadata.getString(MediaMetadata.METADATA_KEY_TITLE);
        String artist = metadata == null ? "" : metadata.getString(MediaMetadata.METADATA_KEY_ARTIST);
        if (title == null || title.trim().isEmpty()) title = controller.getPackageName();
        if (artist == null) artist = "";
        long duration = metadata == null ? 0 : metadata.getLong(MediaMetadata.METADATA_KEY_DURATION);
        configureMediaProgress(state, duration, playing);
        String mediaKey = media.getSessionToken().hashCode() + "\n" + title + "\n" + artist + "\n" + playing;
        if (mediaKey.equals(renderedMediaKey) && mediaSlot.getChildCount() != 0) {
            updateMediaVisibility(true);
            return;
        }
        renderedMediaKey = mediaKey;
        mediaSlot.removeCallbacks(mediaProgressTick);
        mediaPlayButton = null;
        mediaSlot.removeAllViews();

        SwipeMediaCard card = new SwipeMediaCard(media, playing);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(dp(16), dp(8), dp(22), dp(8));
        card.setOnClickListener(v -> openMediaApp(media));
        card.setContentDescription("Open " + media.getPackageName());
        ImageView artwork = new ImageView(this);
        artwork.setScaleType(ImageView.ScaleType.CENTER_CROP);
        Bitmap image = metadata == null ? null : metadata.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
        if (image == null && metadata != null) image = metadata.getBitmap(MediaMetadata.METADATA_KEY_ART);
        if (image != null) artwork.setImageBitmap(image);
        else {
            try { artwork.setImageDrawable(getPackageManager().getApplicationIcon(media.getPackageName())); }
            catch (PackageManager.NameNotFoundException ignored) { }
        }
        // The artwork is an explicit target; some views consume touch before
        // their parent card can receive its click.
        artwork.setOnClickListener(v -> openMediaApp(media));
        artwork.setContentDescription("Open media app");
        artwork.setClickable(true);
        card.addView(artwork, new LinearLayout.LayoutParams(dp(92), dp(92)));
        LinearLayout details = new LinearLayout(this);
        details.setOrientation(LinearLayout.VERTICAL);
        details.setPadding(dp(16), 0, 0, 0);
        TextView track = label(title, 17, inkColor, true);
        track.setSingleLine(true);
        details.addView(track, new LinearLayout.LayoutParams(-1, dp(30)));
        TextView byline = label(artist, 13, mutedColor, false);
        byline.setSingleLine(true);
        details.addView(byline, new LinearLayout.LayoutParams(-1, dp(20)));
        LinearLayout controls = new LinearLayout(this);
        controls.setGravity(Gravity.CENTER_VERTICAL);
        addMediaButton(controls, "|◀", "Previous track", false,
                v -> media.getTransportControls().skipToPrevious());
        addMediaButton(controls, playing ? "Ⅱ" : "▶", playing ? "Pause" : "Play", true, v -> {
            if (playing) media.getTransportControls().pause();
            else media.getTransportControls().play();
        });
        addMediaButton(controls, "▶|", "Next track", false,
                v -> media.getTransportControls().skipToNext());
        details.addView(controls, new LinearLayout.LayoutParams(-1, dp(54)));
        card.addView(details, new LinearLayout.LayoutParams(0, dp(104), 1));
        updateMediaProgress();
        mediaSlot.addView(card, new FrameLayout.LayoutParams(-1, dp(130)));
        updateMediaVisibility(true);
        attachMediaSlotIfNeeded();
    }

    /** Swipe away pauses active media; a paused session receives a stop request. */
    private void dismissMediaCard(View card, MediaController media, boolean playing, int direction) {
        card.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        dismissedMediaSession = media.getSessionToken().toString();
        mediaDismissAnimationRunning = true;
        if (playing) media.getTransportControls().pause();
        else media.getTransportControls().stop();
        float exit = Math.max(dp(180), card.getWidth() * 1.08f);
        card.animate().translationX(direction * exit).alpha(0f).setDuration(180)
                .setInterpolator(new DecelerateInterpolator()).withEndAction(() -> {
                    renderedMediaKey = null;
                    mediaDismissAnimationRunning = false;
                    updateMediaVisibility(false);
                }).start();
    }

    /** Lets a card-wide horizontal swipe win over its artwork and text children. */
    private final class SwipeMediaCard extends LinearLayout {
        private final MediaController media;
        private final boolean playing;
        private float downX, downY;
        private boolean swiping;

        SwipeMediaCard(MediaController media, boolean playing) {
            super(MainActivity.this);
            this.media = media;
            this.playing = playing;
            setClickable(true);
        }

        @Override public boolean onInterceptTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                downX = event.getX(); downY = event.getY(); swiping = false;
            } else if (event.getActionMasked() == MotionEvent.ACTION_MOVE) {
                float dx = event.getX() - downX, dy = event.getY() - downY;
                int slop = android.view.ViewConfiguration.get(getContext()).getScaledTouchSlop();
                if (Math.abs(dx) > slop && Math.abs(dx) > Math.abs(dy) * 1.25f) {
                    swiping = true;
                    return true;
                }
            }
            return false;
        }

        @Override public boolean dispatchTouchEvent(MotionEvent event) {
            // Artwork and transport controls are children. Handle the drag at
            // the card so it visibly follows the user's finger across them.
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                downX = event.getX();
                downY = event.getY();
                swiping = false;
                getParent().requestDisallowInterceptTouchEvent(true);
            } else if (event.getActionMasked() == MotionEvent.ACTION_MOVE) {
                float dx = event.getX() - downX;
                float dy = event.getY() - downY;
                int slop = android.view.ViewConfiguration.get(getContext()).getScaledTouchSlop();
                if (!swiping && Math.abs(dx) > slop && Math.abs(dx) > Math.abs(dy) * 1.25f) swiping = true;
                if (swiping) {
                    setTranslationX(dx * .92f);
                    setAlpha(Math.max(.45f, 1f - Math.abs(dx) / Math.max(1f, getWidth()) * .42f));
                    return true;
                }
            } else if (event.getActionMasked() == MotionEvent.ACTION_UP && swiping) {
                float dx = event.getX() - downX;
                if (Math.abs(dx) > dp(72)) {
                    dismissMediaCard(this, media, playing, dx > 0 ? 1 : -1);
                    swiping = false;
                    return true;
                }
                swiping = false;
                animate().translationX(0).alpha(1f).setDuration(180)
                        .setInterpolator(new OvershootInterpolator(.65f)).start();
                return true;
            } else if (event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                swiping = false;
                animate().translationX(0).alpha(1f).setDuration(150).start();
            }
            return super.dispatchTouchEvent(event);
        }

        @Override public boolean onTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                swiping = false;
                animate().translationX(0).alpha(1f).setDuration(150).start();
            }
            return true;
        }
    }

    private void addMediaButton(LinearLayout card, String symbol, String description,
                                boolean primary, View.OnClickListener action) {
        TextView button = primary ? new MediaPlayButton() : label(symbol, 19, inkColor, false);
        button.setText(symbol);
        button.setTextSize(primary ? 22 : 19);
        button.setGravity(Gravity.CENTER);
        button.setContentDescription(description);
        button.setMinimumHeight(dp(primary ? 52 : 50));
        button.setBackground(primary ? new ColorDrawable(Color.TRANSPARENT) : selectable());
        if (primary) mediaPlayButton = (MediaPlayButton) button;
        button.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            if (!primary) {
                button.animate().scaleX(.88f).scaleY(.88f).setDuration(70).withEndAction(() -> {
                    action.onClick(v);
                    button.animate().scaleX(1f).scaleY(1f).setDuration(130)
                            .setInterpolator(new OvershootInterpolator(.8f)).start();
                }).start();
                return;
            }
            String nextSymbol = "Ⅱ".equals(symbol) ? "▶" : "Ⅱ";
            button.animate().scaleX(.72f).scaleY(.72f).alpha(.35f).setDuration(75)
                    .withEndAction(() -> {
                        button.setText(nextSymbol);
                        action.onClick(v);
                        button.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(180)
                                .setInterpolator(new OvershootInterpolator(.9f)).start();
                    }).start();
        });
        LinearLayout.LayoutParams params = primary
                ? new LinearLayout.LayoutParams(dp(52), dp(52))
                : new LinearLayout.LayoutParams(0, dp(52), 1);
        card.addView(button, params);
    }

    private void configureMediaProgress(PlaybackState state, long duration, boolean playing) {
        mediaDurationMs = Math.max(0L, duration);
        mediaPositionMs = state == null ? 0L : Math.max(0L, state.getPosition());
        mediaPositionTimestamp = state == null ? 0L : state.getLastPositionUpdateTime();
        mediaPlaybackSpeed = state == null ? 1f : state.getPlaybackSpeed();
        mediaProgressPlaying = playing;
        updateMediaProgress();
    }

    private void updateMediaProgress() {
        if (mediaSlot != null) mediaSlot.removeCallbacks(mediaProgressTick);
        if (mediaPlayButton == null) return;
        long position = mediaPositionMs;
        if (mediaProgressPlaying && mediaPositionTimestamp > 0L) {
            position += (long) ((android.os.SystemClock.elapsedRealtime() - mediaPositionTimestamp)
                    * mediaPlaybackSpeed);
        }
        float progress = mediaDurationMs > 0L
                ? Math.max(0f, Math.min(1f, position / (float) mediaDurationMs)) : -1f;
        mediaPlayButton.setProgress(progress);
        if (mediaProgressPlaying && mediaDurationMs > 0L && mediaSlot != null) {
            mediaSlot.postDelayed(mediaProgressTick, 750L);
        }
    }

    private void openMediaApp(MediaController controller) {
        // Prefer the app's ordinary launch activity. Some session PendingIntents
        // are valid yet intentionally no-op while playback continues in the
        // background, which makes artwork taps feel broken in a launcher.
        try {
            Intent intent = getPackageManager().getLaunchIntentForPackage(controller.getPackageName());
            if (intent != null) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                startActivity(intent);
                return;
            }
        } catch (Exception ignored) { }
        try {
            if (controller.getSessionActivity() != null) controller.getSessionActivity().send();
        } catch (Exception ignored) { }
    }

    private void updateMediaVisibility(boolean show) {
        if (!show) renderedMediaKey = null;
        if (mediaSlot != null) mediaSlot.setVisibility(show ? View.VISIBLE : View.GONE);
    }

    /** Adds a late-arriving media card into Home without recreating the list. */
    private void attachMediaSlotIfNeeded() {
        if (mediaSlot == null || appsColumn == null || drawerOpen || widgetPickerOpen
                || mediaSlot.getVisibility() != View.VISIBLE || mediaSlot.getParent() != null) return;
        int index = widgetSlot != null && widgetSlot.getParent() == appsColumn
                ? appsColumn.indexOfChild(widgetSlot) + 1 : appsColumn.getChildCount();
        appsColumn.addView(mediaSlot, index, new LinearLayout.LayoutParams(-1, -2));
    }

    private boolean addWidgetFromEmptyHomeArea() {
        if (drawerOpen) return false;
        if (homeWidgetIds().size() >= 4) {
            new AlertDialog.Builder(this).setMessage("A widget stack can hold up to four widgets.")
                    .setPositiveButton("OK", null).show();
            return true;
        }
        beginWidgetPicker();
        return true;
    }

    private boolean showLiltSettings() {
        if (widgetPickerOpen) return false;
        showLauncherSheet("Lilt settings", "Personalize your home screen.",
                new String[]{"Themes", "Change wallpaper", "Add widget", "Add pop-up folder", "Reorder favorites", "Clock and date", "Calendar agenda", "Backup and restore"}, (dialog, which) -> {
                    if (which == 0) showThemePicker();
                    else if (which == 1) openWallpaperSettings();
                    else if (which == 2) {
                        if (drawerOpen) returnHome();
                        addWidgetFromEmptyHomeArea();
                    }
                    else if (which == 3) beginPopupFolder();
                    else if (which == 4) beginFavoriteReorder();
                    else if (which == 5) showClockSettings();
                    else if (which == 6) showAgendaSettings();
                    else showBackupMenu();
                });
        return true;
    }

    private void showClockSettings() {
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20), dp(4), dp(20), dp(8));
        android.widget.CheckBox clock = new android.widget.CheckBox(this);
        clock.setText("Show clock");
        clock.setTextColor(inkColor);
        clock.setChecked(preferences.getBoolean("show_clock", true));
        content.addView(clock);
        android.widget.CheckBox date = new android.widget.CheckBox(this);
        date.setText("Show date");
        date.setTextColor(inkColor);
        date.setChecked(preferences.getBoolean("show_date", true));
        content.addView(date);
        TextView formatLabel = label("Time format", 14, inkColor, true);
        formatLabel.setPadding(0, dp(14), 0, dp(4));
        content.addView(formatLabel);
        android.widget.RadioGroup formats = new android.widget.RadioGroup(this);
        String[] keys = {"system", "12", "24"};
        String[] names = {"Follow Android setting", "12-hour", "24-hour"};
        String current = preferences.getString("clock_format", "12");
        for (int i = 0; i < keys.length; i++) {
            android.widget.RadioButton option = new android.widget.RadioButton(this);
            option.setId(i + 1);
            option.setText(names[i]);
            option.setTextColor(inkColor);
            formats.addView(option);
            if (keys[i].equals(current)) formats.check(i + 1);
        }
        content.addView(formats);
        new AlertDialog.Builder(this).setTitle("Clock and date").setView(content)
                .setNeutralButton("Agenda", (dialog, which) -> showAgendaSettings())
                .setNegativeButton("Cancel", null).setPositiveButton("Save", (dialog, which) -> {
                    int selected = formats.getCheckedRadioButtonId() - 1;
                    preferences.edit().putBoolean("show_clock", clock.isChecked())
                            .putBoolean("show_date", date.isChecked())
                            .putString("clock_format", keys[selected >= 0 && selected < keys.length ? selected : 1])
                            .apply();
                    if (drawerOpen) returnHome(); else showHome();
                    clockText.setVisibility(clock.isChecked() ? View.VISIBLE : View.GONE);
                    dateText.setVisibility(date.isChecked() ? View.VISIBLE : View.GONE);
                    refreshClock();
                }).show();
    }

    private boolean canReadCalendar() {
        return checkSelfPermission(android.Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    private void showAgendaSettings() {
        boolean enabled = preferences.getBoolean("agenda_enabled", false);
        boolean connected = preferences.getBoolean("outlook_connected", false);
        showLauncherSheet("Calendar agenda", "Show upcoming events from Android calendars and Outlook. Access is read-only.",
                new String[]{enabled ? "Turn agenda off" : "Turn agenda on", "Choose Android calendars",
                        connected ? "Reconnect Outlook" : "Connect Outlook", connected ? "Disconnect Outlook" : "Cancel"}, (dialog, which) -> {
                    if (which == 0 && enabled) {
                        preferences.edit().putBoolean("agenda_enabled", false).apply();
                        refreshAgenda();
                    } else if (which == 2) {
                        connectOutlook();
                    } else if (which == 3) {
                        if (connected) disconnectOutlook();
                    } else if (which == 0 && connected) {
                        preferences.edit().putBoolean("agenda_enabled", true).apply();
                        refreshAgenda();
                    } else if (!canReadCalendar()) {
                        requestPermissions(new String[]{android.Manifest.permission.READ_CALENDAR}, REQUEST_CALENDAR);
                    } else if (which == 0) {
                        preferences.edit().putBoolean("agenda_enabled", true).apply();
                        refreshAgenda();
                        chooseAgendaCalendars();
                    } else chooseAgendaCalendars();
                });
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_CALENDAR) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                preferences.edit().putBoolean("agenda_enabled", true).apply();
                refreshAgenda();
                chooseAgendaCalendars();
            } else {
                Toast.makeText(this, "Calendar access is needed to show events.", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void chooseAgendaCalendars() {
        agendaLoader.execute(() -> {
            ArrayList<String> ids = new ArrayList<>(), names = new ArrayList<>();
            try (android.database.Cursor cursor = getContentResolver().query(
                    android.provider.CalendarContract.Calendars.CONTENT_URI,
                    new String[]{"_id", "calendar_displayName", "account_name"}, null, null, "calendar_displayName ASC")) {
                if (cursor != null) while (cursor.moveToNext()) {
                    ids.add(cursor.getString(0));
                    String name = cursor.getString(1), account = cursor.getString(2);
                    names.add((name == null ? "Calendar" : name) + (account == null ? "" : " · " + account));
                }
            } catch (Exception ignored) { }
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (ids.isEmpty()) {
                    new AlertDialog.Builder(this).setTitle("No calendars available")
                            .setMessage("Lilt can only see calendars synced to Android. Add or sync an account in Android calendar settings, then try again. Outlook app calendars may not be shared with Android.")
                            .setPositiveButton("OK", null).show();
                    return;
                }
                Set<String> saved = preferences.getStringSet("agenda_calendar_ids", null);
                boolean[] checked = new boolean[ids.size()];
                for (int i = 0; i < ids.size(); i++) checked[i] = saved == null || saved.contains(ids.get(i));
                new AlertDialog.Builder(this).setTitle("Choose calendars")
                        .setMultiChoiceItems(names.toArray(new String[0]), checked, (dialog, which, value) -> checked[which] = value)
                        .setNegativeButton("Cancel", null).setPositiveButton("Save", (dialog, which) -> {
                            Set<String> chosen = new HashSet<>();
                            for (int i = 0; i < ids.size(); i++) if (checked[i]) chosen.add(ids.get(i));
                            preferences.edit().putStringSet("agenda_calendar_ids", chosen).putBoolean("agenda_enabled", true).apply();
                            refreshAgenda();
                        }).show();
            });
        });
    }

    private static final class AgendaEvent {
        long id, begin;
        boolean allDay;
        String title, webLink;
    }

    private void initMicrosoftAuth() {
        com.microsoft.identity.client.PublicClientApplication.createMultipleAccountPublicClientApplication(
                getApplicationContext(), R.raw.msal_config,
                new com.microsoft.identity.client.IPublicClientApplication.IMultipleAccountApplicationCreatedListener() {
                    @Override public void onCreated(com.microsoft.identity.client.IMultipleAccountPublicClientApplication app) {
                        microsoftAuth = app;
                        if (preferences.getBoolean("outlook_connected", false)) refreshAgenda();
                    }
                    @Override public void onError(com.microsoft.identity.client.exception.MsalException error) {
                        outlookStatus = "Outlook sign-in unavailable";
                        if (preferences.getBoolean("outlook_connected", false)) refreshAgenda();
                    }
                });
    }

    private void connectOutlook() {
        if (microsoftAuth == null) {
            Toast.makeText(this, "Microsoft sign-in is not ready. Please try again.", Toast.LENGTH_LONG).show();
            return;
        }
        microsoftAuth.acquireToken(this, OUTLOOK_SCOPES, new com.microsoft.identity.client.AuthenticationCallback() {
            @Override public void onSuccess(com.microsoft.identity.client.IAuthenticationResult result) {
                preferences.edit().putBoolean("outlook_connected", true).putBoolean("agenda_enabled", true)
                        .putString("outlook_account_id", result.getAccount().getId()).apply();
                outlookLastAttempt = 0;
                outlookStatus = null;
                refreshAgenda();
            }
            @Override public void onError(com.microsoft.identity.client.exception.MsalException error) {
                new AlertDialog.Builder(MainActivity.this).setTitle("Outlook sign-in didn't finish")
                        .setMessage("Microsoft couldn't authorize the connection. Your organization may require administrator approval. "
                                + "Error: " + error.getErrorCode())
                        .setPositiveButton("OK", null).show();
            }
            @Override public void onCancel() { }
        });
    }

    private void disconnectOutlook() {
        preferences.edit().putBoolean("outlook_connected", false).remove("outlook_account_id").apply();
        outlookEvents.clear();
        outlookStatus = null;
        outlookLastAttempt = 0;
        refreshAgenda();
        // Remove this app's cached account/tokens without touching the device's Outlook account.
        if (microsoftAuth != null) agendaLoader.execute(() -> {
            try {
                for (com.microsoft.identity.client.IAccount account : microsoftAuth.getAccounts())
                    microsoftAuth.removeAccount(account);
            } catch (Exception ignored) { }
        });
    }

    private void requestOutlookEvents() {
        if (microsoftAuth == null || outlookLoading || System.currentTimeMillis() - outlookLastAttempt < 300000) return;
        outlookLoading = true;
        outlookLastAttempt = System.currentTimeMillis();
        String accountId = preferences.getString("outlook_account_id", "");
        agendaLoader.execute(() -> {
            ArrayList<AgendaEvent> results = new ArrayList<>();
            String failure = null;
            try {
                com.microsoft.identity.client.IAccount account = microsoftAuth.getAccount(accountId);
                if (account == null) throw new IllegalStateException("Sign in again");
                com.microsoft.identity.client.AcquireTokenSilentParameters params =
                        new com.microsoft.identity.client.AcquireTokenSilentParameters.Builder()
                                .forAccount(account).withScopes(java.util.Arrays.asList(OUTLOOK_SCOPES))
                                .fromAuthority(microsoftAuth.getConfiguration().getDefaultAuthority().getAuthorityURL().toString()).build();
                String token = microsoftAuth.acquireTokenSilent(params).getAccessToken();
                long now = System.currentTimeMillis();
                String start = java.time.Instant.ofEpochMilli(now).toString();
                String end = java.time.Instant.ofEpochMilli(now + 7L * 24 * 60 * 60 * 1000).toString();
                String url = "https://graph.microsoft.com/v1.0/me/calendarView?startDateTime="
                        + Uri.encode(start) + "&endDateTime=" + Uri.encode(end)
                        + "&%24select=subject,start,end,isAllDay,isCancelled,webLink&%24orderby=start/dateTime&%24top=25";
                java.net.HttpURLConnection connection = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                connection.setConnectTimeout(10000); connection.setReadTimeout(10000);
                connection.setRequestProperty("Authorization", "Bearer " + token);
                connection.setRequestProperty("Accept", "application/json");
                connection.setInstanceFollowRedirects(false);
                try {
                    if (connection.getResponseCode() != 200) throw new java.io.IOException("Graph unavailable");
                    org.json.JSONObject response;
                    try (java.io.InputStream stream = connection.getInputStream(); java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream()) {
                        byte[] buffer = new byte[4096]; int count;
                        while ((count = stream.read(buffer)) != -1) {
                            if (bytes.size() + count > 1024 * 1024) throw new java.io.IOException("Response too large");
                            bytes.write(buffer, 0, count);
                        }
                        response = new org.json.JSONObject(bytes.toString("UTF-8"));
                    }
                    org.json.JSONArray values = response.getJSONArray("value");
                    for (int i = 0; i < values.length() && results.size() < 3; i++) {
                        org.json.JSONObject value = values.getJSONObject(i);
                        if (value.optBoolean("isCancelled", false)) continue;
                        long begin = java.time.LocalDateTime.parse(value.getJSONObject("start").getString("dateTime")).toInstant(java.time.ZoneOffset.UTC).toEpochMilli();
                        long endTime = java.time.LocalDateTime.parse(value.getJSONObject("end").getString("dateTime")).toInstant(java.time.ZoneOffset.UTC).toEpochMilli();
                        if (endTime <= now) continue;
                        AgendaEvent event = new AgendaEvent(); event.begin = begin;
                        event.title = value.optString("subject", "Untitled event"); event.allDay = value.optBoolean("isAllDay", false);
                        event.webLink = value.optString("webLink", ""); results.add(event);
                    }
                } finally { connection.disconnect(); }
            } catch (com.microsoft.identity.client.exception.MsalUiRequiredException e) {
                failure = "Outlook needs you to sign in again";
            } catch (Exception e) {
                failure = "Couldn't refresh Outlook calendar";
            }
            final String status = failure;
            runOnUiThread(() -> {
                outlookLoading = false;
                if (isDestroyed() || !preferences.getBoolean("outlook_connected", false)
                        || !accountId.equals(preferences.getString("outlook_account_id", ""))) return;
                if (status == null) { outlookEvents.clear(); outlookEvents.addAll(results); }
                outlookStatus = status;
                refreshAgenda();
            });
        });
    }

    private void refreshAgenda() {
        int generation = ++agendaGeneration;
        if (agendaView == null) return;
        if (!preferences.getBoolean("agenda_enabled", false)) {
            agendaView.removeAllViews();
            agendaView.setVisibility(View.GONE);
            return;
        }
        Set<String> stored = preferences.getStringSet("agenda_calendar_ids", null);
        Set<String> selected = stored == null ? null : new HashSet<>(stored);
        boolean includeAndroid = canReadCalendar();
        boolean includeOutlook = preferences.getBoolean("outlook_connected", false);
        if (includeOutlook) requestOutlookEvents();
        ArrayList<AgendaEvent> cachedOutlook = includeOutlook ? new ArrayList<>(outlookEvents) : new ArrayList<>();
        String cachedStatus = includeOutlook ? outlookStatus : null;
        agendaLoader.execute(() -> {
            ArrayList<AgendaEvent> events = new ArrayList<>(cachedOutlook);
            boolean failed = false;
            long now = System.currentTimeMillis();
            Uri.Builder uri = android.provider.CalendarContract.Instances.CONTENT_URI.buildUpon();
            android.content.ContentUris.appendId(uri, now);
            // Keep the compact three-event display, but look ahead far enough
            // that a quiet week does not make the agenda look as though it has
            // stopped working.
            android.content.ContentUris.appendId(uri, now + 30L * 24 * 60 * 60 * 1000);
            String[] columns = {"event_id", "begin", "end", "title", "allDay", "calendar_id", "eventStatus", "selfAttendeeStatus"};
            try (android.database.Cursor cursor = includeAndroid ? getContentResolver().query(uri.build(), columns, null, null, "begin ASC") : null) {
                int androidCount = 0;
                if (cursor != null) while (cursor.moveToNext() && androidCount < 3) {
                    if ((selected != null && !selected.contains(cursor.getString(5))) || cursor.getLong(2) <= now
                            || cursor.getInt(6) == android.provider.CalendarContract.Events.STATUS_CANCELED
                            || cursor.getInt(7) == android.provider.CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED) continue;
                    AgendaEvent event = new AgendaEvent();
                    event.id = cursor.getLong(0); event.begin = cursor.getLong(1);
                    event.title = cursor.getString(3); event.allDay = cursor.getInt(4) != 0;
                    events.add(event);
                    androidCount++;
                }
            } catch (Exception ignored) { failed = true; }
            events.sort(Comparator.comparingLong(event -> event.begin));
            while (events.size() > 3) events.remove(events.size() - 1);
            final boolean queryFailed = failed;
            runOnUiThread(() -> {
                if (generation != agendaGeneration || agendaView == null || isDestroyed()) return;
                agendaView.removeAllViews();
                agendaView.setVisibility(View.VISIBLE);
                if (events.isEmpty()) {
                    TextView empty = label(cachedStatus != null ? cachedStatus : queryFailed ? "Couldn't load calendar events" : "No upcoming events", 14, mutedColor, false);
                    empty.setPadding(dp(8), dp(8), 0, dp(4));
                    empty.setOnClickListener(v -> showAgendaSettings());
                    agendaView.addView(empty);
                }
                for (AgendaEvent event : events) {
                    String when = event.allDay ? "All day" : android.text.format.DateFormat.getTimeFormat(this).format(new java.util.Date(event.begin));
                    String day = android.text.format.DateUtils.formatDateTime(this, event.begin,
                            android.text.format.DateUtils.FORMAT_SHOW_DATE | android.text.format.DateUtils.FORMAT_ABBREV_ALL
                                    | (event.allDay ? android.text.format.DateUtils.FORMAT_UTC : 0));
                    TextView item = label(day + " · " + when + "  " + (event.title == null || event.title.isEmpty() ? "Untitled event" : event.title), 14, inkColor, false);
                    item.setSingleLine(true);
                    item.setEllipsize(android.text.TextUtils.TruncateAt.END);
                    item.setGravity(Gravity.CENTER_VERTICAL);
                    item.setPadding(dp(8), 0, dp(12), 0);
                    item.setOnClickListener(v -> {
                        try {
                            Intent intent;
                            if (event.webLink != null && !event.webLink.isEmpty()) {
                                Uri link = Uri.parse(event.webLink);
                                if (!"https".equalsIgnoreCase(link.getScheme()) || link.getHost() == null
                                        || !(link.getHost().equalsIgnoreCase("outlook.office.com") || link.getHost().equalsIgnoreCase("outlook.office365.com"))) throw new IllegalArgumentException();
                                intent = new Intent(Intent.ACTION_VIEW, link);
                            } else {
                                intent = new Intent(Intent.ACTION_VIEW, android.content.ContentUris.withAppendedId(android.provider.CalendarContract.Events.CONTENT_URI, event.id));
                                intent.putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME, event.begin);
                            }
                            startActivity(intent);
                        } catch (Exception ignored) { openCalendar(); }
                    });
                    item.setOnLongClickListener(v -> { showAgendaSettings(); return true; });
                    agendaView.addView(item, new LinearLayout.LayoutParams(-1, dp(40)));
                }
                if (!events.isEmpty() && cachedStatus != null) {
                    TextView warning = label(cachedStatus, 12, mutedColor, false);
                    warning.setPadding(dp(8), dp(4), 0, dp(4));
                    warning.setOnClickListener(v -> connectOutlook());
                    agendaView.addView(warning);
                }
            });
        });
    }

    private void showBackupMenu() {
        showLauncherSheet("Backup and restore",
                "Favorites, pop-up folders, custom names and icon styles, Quick Dock, theme, clock settings, and widget order can be saved. Widgets and website shortcuts may need to be added again on another device.",
                new String[]{"Save backup", "Restore backup", "Cancel"}, (dialog, which) -> {
                    if (which == 0) {
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/json").putExtra(Intent.EXTRA_TITLE, "lilt-backup.json");
                        startActivityForResult(intent, REQUEST_EXPORT_BACKUP);
                    } else if (which == 1) {
                        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/json");
                        startActivityForResult(intent, REQUEST_IMPORT_BACKUP);
                    }
                });
    }

    private void exportBackup(Uri uri) {
        try {
            org.json.JSONObject backup = new org.json.JSONObject();
            backup.put("format", "lilt-backup");
            backup.put("version", 3);
            backup.put("favorites", new org.json.JSONArray(new ArrayList<>(favorites)));
            backup.put("favorite_order", new org.json.JSONArray(preferences.getString("favorite_order", "[]")));
            backup.put("theme", preferences.getString("theme_id", THEME_ADAPTIVE));
            backup.put("show_clock", preferences.getBoolean("show_clock", true));
            backup.put("show_date", preferences.getBoolean("show_date", true));
            backup.put("clock_format", preferences.getString("clock_format", "12"));
            org.json.JSONArray dock = new org.json.JSONArray();
            for (int i = 0; i < 3; i++) {
                String value = preferences.getString("quick_dock_" + i, null);
                dock.put(value == null ? org.json.JSONObject.NULL : value);
            }
            backup.put("dock", dock);
            org.json.JSONObject overrides = new org.json.JSONObject();
            for (Map.Entry<String, ?> entry : preferences.getAll().entrySet()) {
                String key = entry.getKey();
                Object value = entry.getValue();
                if ((key.startsWith("app_label.") || key.startsWith("app_icon_style.")) && value instanceof String) {
                    overrides.put(key, value);
                }
            }
            backup.put("app_overrides", overrides);
            backup.put("popup_folders", preferences.getString(POPUP_FOLDERS_KEY, "[]"));
            org.json.JSONArray widgets = new org.json.JSONArray();
            for (int id : homeWidgetIds()) {
                AppWidgetProviderInfo info = appWidgetManager.getAppWidgetInfo(id);
                if (info != null) widgets.put(info.provider.flattenToString());
            }
            backup.put("widget_order", widgets);
            org.json.JSONArray shortcuts = new org.json.JSONArray();
            for (ShortcutInfo shortcut : pinnedShortcuts()) {
                org.json.JSONObject item = new org.json.JSONObject();
                item.put("package", shortcut.getPackage());
                item.put("id", shortcut.getId());
                item.put("label", shortcut.getShortLabel() == null ? "Shortcut" : shortcut.getShortLabel().toString());
                shortcuts.put(item);
            }
            backup.put("shortcuts_for_reference", shortcuts);
            try (java.io.OutputStream output = getContentResolver().openOutputStream(uri)) {
                if (output == null) throw new java.io.IOException("File unavailable");
                output.write(backup.toString(2).getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            Toast.makeText(this, "Lilt backup saved.", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "Couldn't save the backup.", Toast.LENGTH_LONG).show();
        }
    }

    private void importBackup(Uri uri) {
        try {
            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
            try (java.io.InputStream input = getContentResolver().openInputStream(uri)) {
                if (input == null) throw new java.io.IOException("File unavailable");
                byte[] buffer = new byte[4096];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (bytes.size() + count > 1024 * 1024) throw new java.io.IOException("Backup too large");
                    bytes.write(buffer, 0, count);
                }
            }
            org.json.JSONObject backup = new org.json.JSONObject(bytes.toString("UTF-8"));
            int version = backup.getInt("version");
            if (!"lilt-backup".equals(backup.getString("format")) || (version < 1 || version > 3))
                throw new IllegalArgumentException("Unsupported backup");
            org.json.JSONArray savedFavorites = backup.getJSONArray("favorites");
            org.json.JSONArray savedOrder = backup.getJSONArray("favorite_order");
            org.json.JSONArray dock = backup.getJSONArray("dock");
            String theme = backup.getString("theme");
            String clockFormat = backup.optString("clock_format", "12");
            org.json.JSONObject appOverrides = backup.optJSONObject("app_overrides");
            org.json.JSONArray widgetOrder = backup.optJSONArray("widget_order");
            String savedFolders = backup.optString("popup_folders", "[]");
            new org.json.JSONArray(savedFolders);
            if (!clockFormat.equals("system") && !clockFormat.equals("12") && !clockFormat.equals("24"))
                throw new IllegalArgumentException("Invalid clock format");
            if (dock.length() != 3 || !(THEME_ADAPTIVE.equals(theme) || THEME_ASTRAL.equals(theme)))
                throw new IllegalArgumentException("Invalid backup settings");
            Set<String> importedFavorites = new HashSet<>();
            for (int i = 0; i < savedFavorites.length(); i++) importedFavorites.add(savedFavorites.getString(i));
            for (int i = 0; i < savedOrder.length(); i++) savedOrder.getString(i);
            for (int i = 0; i < dock.length(); i++) if (!dock.isNull(i)) dock.getString(i);
            new AlertDialog.Builder(this).setTitle("Restore Lilt backup?")
                    .setMessage("This replaces favorites, pop-up folders, their order, custom names and icon styles, Quick Dock, theme, clock settings, and restores the order of widgets still present on this device. Website shortcuts and wallpaper will not be changed.")
                    .setNegativeButton("Cancel", null).setPositiveButton("Restore", (dialog, which) -> {
                        SharedPreferences.Editor editor = preferences.edit().putStringSet("favorites", importedFavorites)
                                .putString("favorite_order", savedOrder.toString()).putString("theme_id", theme)
                                .putBoolean("show_clock", backup.optBoolean("show_clock", true))
                                .putBoolean("show_date", backup.optBoolean("show_date", true))
                                .putString("clock_format", clockFormat);
                        try {
                            for (int i = 0; i < 3; i++) {
                                if (dock.isNull(i)) editor.remove("quick_dock_" + i);
                                else editor.putString("quick_dock_" + i, dock.getString(i));
                            }
                            editor.putString(POPUP_FOLDERS_KEY, savedFolders);
                            for (String key : preferences.getAll().keySet()) {
                                if (key.startsWith("app_label.") || key.startsWith("app_icon_style.")) editor.remove(key);
                            }
                            if (appOverrides != null) {
                                java.util.Iterator<String> keys = appOverrides.keys();
                                while (keys.hasNext()) {
                                    String key = keys.next();
                                    String value = appOverrides.optString(key, "");
                                    if ((key.startsWith("app_label.") || key.startsWith("app_icon_style."))
                                            && value.length() <= 100) editor.putString(key, value);
                                }
                            }
                            editor.apply();
                            if (widgetOrder != null) persistWidgetIds(widgetIdsForProviderOrder(widgetOrder));
                            favorites.clear(); favorites.addAll(importedFavorites);
                            refreshWallpaperPalette();
                            loadApps();
                            buildScreen();
                            Toast.makeText(this, "Backup restored.", Toast.LENGTH_LONG).show();
                        } catch (org.json.JSONException e) {
                            Toast.makeText(this, "Couldn't restore the backup.", Toast.LENGTH_LONG).show();
                        }
                    }).show();
        } catch (Exception e) {
            Toast.makeText(this, "This isn't a valid Lilt backup.", Toast.LENGTH_LONG).show();
        }
    }

    private void showThemePicker() {
        boolean astral = THEME_ASTRAL.equals(preferences.getString("theme_id", THEME_ADAPTIVE));
        String adaptive = astral ? "Wallpaper adaptive" : "✓  Wallpaper adaptive";
        String astralChoice = astral ? "✓  Astral power-metal" : "Astral power-metal";
        showLauncherSheet("Themes", "Colors, accents, and the optional matching wallpaper.",
                new String[]{adaptive, astralChoice}, (dialog, which) -> showThemePreview(
                        which == 0 ? THEME_ADAPTIVE : THEME_ASTRAL));
    }

    private void showThemePreview(String themeId) {
        boolean astral = THEME_ASTRAL.equals(themeId);
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20), dp(8), dp(20), dp(8));
        if (astral) {
            ImageView preview = new ImageView(this);
            preview.setImageResource(R.drawable.lilt_astral_theme_wallpaper);
            preview.setScaleType(ImageView.ScaleType.CENTER_CROP);
            preview.setContentDescription("Preview of the optional Astral wallpaper");
            content.addView(preview, new LinearLayout.LayoutParams(-1, dp(180)));
        }
        TextView description = label(astral
                ? "Astral colors and themed icons. The image above is the optional matching wallpaper."
                : "Colors adapt to your current wallpaper. Your wallpaper will stay as it is.", 14, INK, false);
        description.setPadding(0, dp(14), 0, dp(8));
        content.addView(description);
        android.widget.CheckBox wallpaperChoice = new android.widget.CheckBox(this);
        if (astral) {
            wallpaperChoice.setText("Also apply the Astral wallpaper");
            wallpaperChoice.setTextColor(INK);
            wallpaperChoice.setChecked(false);
            content.addView(wallpaperChoice);
        }
        new AlertDialog.Builder(this).setTitle(astral ? "Astral power-metal" : "Wallpaper adaptive")
                .setView(content).setNegativeButton("Cancel", null)
                .setPositiveButton("Apply theme", (dialog, which) -> applyTheme(themeId,
                        astral && wallpaperChoice.isChecked())).show();
    }

    private void applyTheme(String themeId, boolean applyWallpaper) {
        preferences.edit().putString("theme_id", themeId).apply();
        if (THEME_ASTRAL.equals(themeId) && applyWallpaper) {
            // Copy the image into Android's wallpaper storage rather than keep
            // a resource reference to this APK, which can change on updates.
            try (java.io.InputStream wallpaper = getResources().openRawResource(
                    R.drawable.lilt_astral_theme_wallpaper)) {
                WallpaperManager.getInstance(this).setStream(wallpaper, null, true,
                        WallpaperManager.FLAG_SYSTEM);
            } catch (Exception e) {
                Toast.makeText(this, "Couldn't apply the Astral wallpaper.", Toast.LENGTH_LONG).show();
            }
        }
        refreshWallpaperPalette();
        buildScreen();
    }

    private void openWallpaperSettings() {
        try {
            startActivity(new Intent("android.settings.WALLPAPER_SETTINGS"));
            return;
        } catch (Exception ignored) { }
        try {
            startActivity(new Intent(Intent.ACTION_SET_WALLPAPER));
        } catch (Exception ignored) { }
    }

    private void switchWidget(int direction) {
        ArrayList<Integer> ids = homeWidgetIds();
        if (ids.size() < 2 || widgetSwitching) return;
        widgetSwitching = true;
        View outgoing = widgetSlot == null || widgetSlot.getChildCount() == 0
                ? null : widgetSlot.getChildAt(0);
        Runnable change = () -> {
            shownWidgetIndex = (shownWidgetIndex + direction + ids.size()) % ids.size();
            widgetEnterDirection = direction;
            updateWidgetVisibility(true);
            widgetSwitching = false;
        };
        if (outgoing == null) {
            change.run();
            return;
        }
        outgoing.animate().translationX(direction > 0 ? -dp(42) : dp(42)).alpha(.25f)
                .setDuration(130).withEndAction(change).start();
    }

    private void showWidgetMenu(int widgetId, String label) {
        boolean canAdd = homeWidgetIds().size() < 4;
        String[] actions = canAdd ? new String[]{"Add another widget", "Remove this widget"}
                : new String[]{"Remove this widget"};
        showLauncherSheet(label, null, actions, (dialog, which) -> {
            if (canAdd && which == 0) beginWidgetPicker();
            else confirmRemoveWidget(widgetId, label);
        });
    }

    private void publishWidgetSize(AppWidgetHostView widgetView, int widgetId) {
        int widthDp = Math.max(1, Math.round(widgetView.getWidth()
                / getResources().getDisplayMetrics().density));
        int heightDp = Math.max(1, Math.round(widgetView.getHeight()
                / getResources().getDisplayMetrics().density));
        String sizeKey = widthDp + "x" + heightDp;
        if (sizeKey.equals(widgetSizeCache.get(widgetId))) return;
        widgetSizeCache.put(widgetId, sizeKey);
        Bundle options = appWidgetManager.getAppWidgetOptions(widgetId);
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, widthDp);
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, widthDp);
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, heightDp);
        options.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, heightDp);
        appWidgetManager.updateAppWidgetOptions(widgetId, options);
        widgetView.updateAppWidgetSize(options, widthDp, heightDp, widthDp, heightDp);
    }

    private void beginWidgetPicker() {
        widgetPickerApps = widgetApps();
        widgetPickerOpen = true;
        drawerOpen = true;
        drawerLetter = 0;
        currentQuery = "";
        if (searchInput != null) searchInput.setText("");
        showWidgetApps("");
    }

    /** Widget selection reuses the app library: one alphabetical entry per app. */
    private void showWidgetApps(String query) {
        if (appsColumn == null) return;
        widgetPickerOpen = true;
        drawerOpen = true;
        drawerLetter = 0;
        updateHomeButton();
        updateSearchVisibility();
        updateWidgetVisibility(false);
        updateDockVisibility(false);
        String needle = query.trim().toLowerCase(Locale.getDefault());
        ArrayList<WidgetApp> apps = widgetPickerApps;
        notificationBadges.clear();
        appsColumn.removeAllViews();
        char previous = 0;
        int count = 0;
        for (WidgetApp app : apps) {
            if (!needle.isEmpty() && !app.label.toLowerCase(Locale.getDefault()).contains(needle)) continue;
            char initial = initialFor(app.label);
            if (initial != previous) {
                appsColumn.addView(section(String.valueOf(initial)));
                previous = initial;
            }
            appsColumn.addView(widgetAppRow(app));
            count++;
        }
        if (count == 0) {
            TextView empty = label("No widget apps match that search.", 16, MUTED, false);
            empty.setGravity(Gravity.CENTER);
            appsColumn.addView(empty, new LinearLayout.LayoutParams(-1, dp(140)));
        }
        appScroll.scrollTo(0, 0);
    }

    private void showWidgetLetter(char letter) {
        if (appsColumn == null || !widgetPickerOpen) return;
        drawerOpen = true;
        drawerLetter = letter;
        updateHomeButton();
        updateSearchVisibility();
        updateWidgetVisibility(false);
        updateDockVisibility(false);
        notificationBadges.clear();
        appsColumn.removeAllViews();
        int count = 0;
        for (WidgetApp app : widgetPickerApps) if (initialFor(app.label) == letter) count++;
        appsColumn.addView(section(letter + "  ·  " + count + (count == 1 ? " APP" : " APPS")));
        for (WidgetApp app : widgetPickerApps) {
            if (initialFor(app.label) == letter) appsColumn.addView(widgetAppRow(app));
        }
        if (count == 0) {
            TextView empty = label("No widget apps under " + letter, 16, MUTED, false);
            empty.setGravity(Gravity.CENTER);
            appsColumn.addView(empty, new LinearLayout.LayoutParams(-1, dp(140)));
        }
        appScroll.scrollTo(0, 0);
    }

    private ArrayList<WidgetApp> widgetApps() {
        Map<String, WidgetApp> grouped = new LinkedHashMap<>();
        for (AppWidgetProviderInfo provider : appWidgetManager.getInstalledProviders()) {
            String packageName = provider.provider.getPackageName();
            WidgetApp app = grouped.get(packageName);
            if (app == null) {
                String appLabel = packageName;
                android.graphics.drawable.Drawable icon = null;
                try {
                    appLabel = getPackageManager().getApplicationLabel(
                            getPackageManager().getApplicationInfo(packageName, 0)).toString();
                    icon = getPackageManager().getApplicationIcon(packageName);
                } catch (PackageManager.NameNotFoundException ignored) { }
                app = new WidgetApp(appLabel, packageName, icon);
                grouped.put(packageName, app);
            }
            app.providers.add(provider);
        }
        ArrayList<WidgetApp> apps = new ArrayList<>(grouped.values());
        apps.sort((left, right) -> left.label.compareToIgnoreCase(right.label));
        return apps;
    }

    private View widgetAppRow(WidgetApp app) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(10), dp(5), dp(10), dp(5));
        ImageView icon = new ImageView(this);
        icon.setImageDrawable(app.icon);
        applyThemeIconTreatment(icon);
        row.addView(icon, new LinearLayout.LayoutParams(dp(44), dp(44)));
        LinearLayout copy = new LinearLayout(this);
        copy.setOrientation(LinearLayout.VERTICAL);
        copy.setPadding(dp(13), 0, 0, 0);
        TextView name = label(app.label, 17, inkColor, false);
        name.setSingleLine(true);
        copy.addView(name, new LinearLayout.LayoutParams(-1, dp(25)));
        String widgetCount = app.providers.size() == 1 ? "1 WIDGET" : app.providers.size() + " WIDGETS";
        TextView count = label(widgetCount, 10, mutedColor, true);
        count.setLetterSpacing(.10f);
        copy.addView(count, new LinearLayout.LayoutParams(-1, dp(18)));
        row.addView(copy, new LinearLayout.LayoutParams(0, dp(58), 1));
        row.setContentDescription("Choose a widget from " + app.label);
        row.setOnClickListener(v -> chooseWidgetApp(app));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(64));
        params.bottomMargin = dp(4);
        row.setLayoutParams(params);
        return row;
    }

    private void chooseWidgetApp(WidgetApp app) {
        appsColumn.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        if (app.providers.size() == 1) {
            widgetPickerOpen = false;
            selectWidgetProvider(app.providers.get(0));
            return;
        }
        showWidgetPreviews(app);
    }

    private void showWidgetPreviews(WidgetApp app) {
        Dialog dialog = new Dialog(this);
        LinearLayout sheet = new LinearLayout(this);
        sheet.setOrientation(LinearLayout.VERTICAL);
        sheet.setPadding(dp(20), dp(18), dp(20), dp(16));
        GradientDrawable pickerBackground = round(overlaySurfaceColor(), 28);
        pickerBackground.setStroke(dp(1), overlayOutlineColor());
        sheet.setBackground(pickerBackground);
        TextView title = label(app.label.toUpperCase(Locale.getDefault()) + " WIDGETS", 13, inkColor, true);
        title.setLetterSpacing(.10f);
        sheet.addView(title, new LinearLayout.LayoutParams(-1, dp(32)));
        TextView prompt = label("Choose a widget preview", 15, mutedColor, false);
        sheet.addView(prompt, new LinearLayout.LayoutParams(-1, dp(32)));
        ScrollView scroll = new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout choices = new LinearLayout(this);
        choices.setOrientation(LinearLayout.VERTICAL);
        for (AppWidgetProviderInfo provider : app.providers) choices.addView(widgetPreviewCard(provider, dialog));
        scroll.addView(choices);
        sheet.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        dialog.setContentView(sheet);
        dialog.show();
        Window window = dialog.getWindow();
        if (window != null) {
            window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            window.setGravity(Gravity.BOTTOM);
            window.setLayout(-1, (int) (getResources().getDisplayMetrics().heightPixels * .72f));
        }
    }

    private View widgetPreviewCard(AppWidgetProviderInfo provider, Dialog dialog) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        GradientDrawable cardBackground = round(raisedOverlaySurfaceColor(), 22);
        cardBackground.setStroke(dp(1), overlayOutlineColor());
        card.setBackground(cardBackground);
        TextView name = label(provider.label, 17, inkColor, true);
        name.setSingleLine(true);
        card.addView(name, new LinearLayout.LayoutParams(-1, dp(28)));
        FrameLayout previewBox = new FrameLayout(this);
        android.graphics.drawable.Drawable image = provider.loadPreviewImage(this,
                getResources().getDisplayMetrics().densityDpi);
        if (image != null) {
            ImageView preview = new ImageView(this);
            preview.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
            preview.setImageDrawable(image);
            previewBox.addView(preview, new FrameLayout.LayoutParams(-1, -1));
        } else if (provider.initialLayout != 0) {
            try {
                View initialView = new RemoteViews(provider.provider.getPackageName(), provider.initialLayout)
                        .apply(this, previewBox);
                previewBox.addView(initialView, new FrameLayout.LayoutParams(-1, -1));
            } catch (Exception ignored) {
                addWidgetPreviewIcon(previewBox, provider);
            }
        } else {
            addWidgetPreviewIcon(previewBox, provider);
        }
        card.addView(previewBox, new LinearLayout.LayoutParams(-1, dp(150)));
        card.setContentDescription("Choose " + provider.label + " widget preview");
        card.setOnClickListener(v -> {
            v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
            dialog.dismiss();
            widgetPickerOpen = false;
            selectWidgetProvider(provider);
        });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, dp(202));
        params.bottomMargin = dp(12);
        card.setLayoutParams(params);
        return card;
    }

    private void addWidgetPreviewIcon(FrameLayout previewBox, AppWidgetProviderInfo provider) {
        ImageView fallback = new ImageView(this);
        fallback.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        android.graphics.drawable.Drawable image = null;
        try {
            image = getPackageManager().getApplicationIcon(provider.provider.getPackageName());
        } catch (PackageManager.NameNotFoundException ignored) { }
        fallback.setImageDrawable(image);
        previewBox.addView(fallback, new FrameLayout.LayoutParams(-1, -1));
    }

    private void selectWidgetProvider(AppWidgetProviderInfo provider) {
        pendingWidgetId = appWidgetHost.allocateAppWidgetId();
        if (appWidgetManager.bindAppWidgetIdIfAllowed(pendingWidgetId, provider.provider)) {
            configureOrSaveWidget(pendingWidgetId);
            return;
        }
        Intent bind = new Intent(AppWidgetManager.ACTION_APPWIDGET_BIND);
        bind.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, pendingWidgetId);
        bind.putExtra(AppWidgetManager.EXTRA_APPWIDGET_PROVIDER, provider.provider);
        startActivityForResult(bind, REQUEST_BIND_WIDGET);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_EXPORT_BACKUP || requestCode == REQUEST_IMPORT_BACKUP) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                if (requestCode == REQUEST_EXPORT_BACKUP) exportBackup(data.getData());
                else importBackup(data.getData());
            }
            return;
        }
        if (requestCode != REQUEST_PICK_WIDGET && requestCode != REQUEST_BIND_WIDGET
                && requestCode != REQUEST_CONFIGURE_WIDGET) return;
        if (resultCode != RESULT_OK) {
            discardPendingWidget();
            return;
        }
        int widgetId = data == null ? pendingWidgetId
                : data.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, pendingWidgetId);
        if (requestCode == REQUEST_CONFIGURE_WIDGET) {
            saveWidget(widgetId);
        } else {
            configureOrSaveWidget(widgetId);
        }
    }

    private void configureOrSaveWidget(int widgetId) {
        AppWidgetProviderInfo info = appWidgetManager.getAppWidgetInfo(widgetId);
        if (info != null && info.configure != null) {
            Intent configure = new Intent(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE);
            configure.setComponent(info.configure);
            configure.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
            startActivityForResult(configure, REQUEST_CONFIGURE_WIDGET);
        } else {
            saveWidget(widgetId);
        }
    }

    private void saveWidget(int widgetId) {
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) return;
        ArrayList<Integer> widgetIds = homeWidgetIds();
        if (!widgetIds.contains(widgetId)) widgetIds.add(widgetId);
        persistWidgetIds(widgetIds);
        pendingWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
        widgetPickerOpen = false;
        returnHome();
    }

    private void discardPendingWidget() {
        if (pendingWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
            appWidgetHost.deleteAppWidgetId(pendingWidgetId);
            widgetViewCache.remove(pendingWidgetId);
            widgetSizeCache.remove(pendingWidgetId);
            pendingWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
        }
        widgetPickerOpen = false;
        returnHome();
    }

    private void confirmRemoveWidget(int widgetId, String label) {
        new AlertDialog.Builder(this)
                .setTitle("Remove " + label + "?")
                .setMessage("This removes the widget from Lilt, not the app.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Remove", (dialog, which) -> {
                    appWidgetHost.deleteAppWidgetId(widgetId);
                    widgetViewCache.remove(widgetId);
                    widgetSizeCache.remove(widgetId);
                    ArrayList<Integer> widgetIds = homeWidgetIds();
                    widgetIds.remove(Integer.valueOf(widgetId));
                    persistWidgetIds(widgetIds);
                    updateWidgetVisibility(true);
                })
                .show();
    }

    private ArrayList<Integer> homeWidgetIds() {
        ArrayList<Integer> ids = new ArrayList<>();
        String ordered = preferences.getString("home_widget_order", null);
        if (ordered != null && !ordered.isEmpty()) {
            for (String value : ordered.split(",")) {
                try {
                    int id = Integer.parseInt(value);
                    if (id != AppWidgetManager.INVALID_APPWIDGET_ID) ids.add(id);
                } catch (NumberFormatException ignored) { }
            }
        } else {
            Set<String> stored = preferences.getStringSet("home_widget_ids", null);
            if (stored != null) {
                for (String value : stored) {
                    try {
                        int id = Integer.parseInt(value);
                        if (id != AppWidgetManager.INVALID_APPWIDGET_ID) ids.add(id);
                    } catch (NumberFormatException ignored) { }
                }
            } else {
                int legacyId = preferences.getInt("home_widget_id", AppWidgetManager.INVALID_APPWIDGET_ID);
                if (legacyId != AppWidgetManager.INVALID_APPWIDGET_ID) ids.add(legacyId);
            }
        }
        return ids;
    }

    /** Maps a portable provider order onto the widgets already bound on this phone. */
    private ArrayList<Integer> widgetIdsForProviderOrder(org.json.JSONArray providerOrder) {
        ArrayList<Integer> remaining = homeWidgetIds();
        ArrayList<Integer> ordered = new ArrayList<>();
        for (int i = 0; i < providerOrder.length(); i++) {
            String provider = providerOrder.optString(i, "");
            for (int index = 0; index < remaining.size(); index++) {
                int id = remaining.get(index);
                AppWidgetProviderInfo info = appWidgetManager.getAppWidgetInfo(id);
                if (info != null && provider.equals(info.provider.flattenToString())) {
                    ordered.add(id);
                    remaining.remove(index);
                    break;
                }
            }
        }
        ordered.addAll(remaining);
        return ordered;
    }

    private void persistWidgetIds(List<Integer> ids) {
        Set<String> stored = new HashSet<>();
        StringBuilder order = new StringBuilder();
        for (int id : ids) {
            stored.add(String.valueOf(id));
            if (order.length() > 0) order.append(',');
            order.append(id);
        }
        preferences.edit().putStringSet("home_widget_ids", stored).putString("home_widget_order", order.toString())
                .remove("home_widget_id").apply();
    }

    private void launch(AppEntry app) {
        Intent intent = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
                .setComponent(new ComponentName(app.packageName, app.activityName))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        try { startActivity(intent); } catch (Exception ignored) { }
    }

    /** Confirms an app tap immediately, before Android hands focus to the target app. */
    private void launchFrom(View source, AppEntry app) {
        source.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
        source.animate().cancel();
        source.animate().scaleX(.965f).scaleY(.965f).alpha(.82f).setDuration(55)
                .withEndAction(() -> source.animate().scaleX(1f).scaleY(1f).alpha(1f)
                        .setDuration(115).setInterpolator(new DecelerateInterpolator()).start()).start();
        source.postDelayed(() -> launch(app), 45L);
    }

    private char initialFor(String label) {
        if (label.isEmpty()) return '#';
        char c = Character.toUpperCase(label.charAt(0));
        return c >= 'A' && c <= 'Z' ? c : '#';
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private TextView label(String text, float size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(text); view.setTextSize(size); view.setTextColor(color);
        // Use the platform sans family throughout. "Medium" is intentional:
        // it preserves hierarchy without the hard, overly-bold look produced
        // by DEFAULT_BOLD over a wallpaper.
        view.setTypeface(Typeface.create(bold ? "sans-serif-medium" : "sans-serif", Typeface.NORMAL));
        return view;
    }
    private GradientDrawable round(int color, int radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color); drawable.setCornerRadius(dp(radius)); return drawable;
    }
    private GradientDrawable outlinedCircle() {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(Color.argb(18, 244, 247, 241));
        drawable.setShape(GradientDrawable.OVAL);
        drawable.setStroke(dp(2), INK);
        return drawable;
    }
    /** Keeps app glyphs recognizable while giving the Astral preset shared icon chrome. */
    private void applyThemeIconTreatment(ImageView icon) {
        if (!THEME_ASTRAL.equals(preferences.getString("theme_id", THEME_ADAPTIVE))) return;
        applyThemedIconTreatment(icon);
    }

    /** A per-app choice can override the global theme without changing the app itself. */
    private void applyThemeIconTreatment(ImageView icon, AppEntry app) {
        String style = preferences.getString(appIconStyleKey(app), "follow");
        if ("plain".equals(style)) {
            icon.setBackground(null);
            return;
        }
        if ("themed".equals(style) || THEME_ASTRAL.equals(preferences.getString("theme_id", THEME_ADAPTIVE))) {
            applyThemedIconTreatment(icon);
        }
    }

    private void applyThemedIconTreatment(ImageView icon) {
        Drawable original = icon.getDrawable();
        // Android 13+ apps can publish a purpose-built monochrome layer.  Use it
        // when present instead of attempting to recolor a brand logo ourselves.
        if (android.os.Build.VERSION.SDK_INT >= 33 && original instanceof AdaptiveIconDrawable) {
            Drawable monochrome = ((AdaptiveIconDrawable) original).getMonochrome();
            if (monochrome != null) {
                Drawable themed = monochrome.mutate();
                themed.setTint(accentColor);
                icon.setImageDrawable(themed);
            }
        }
        GradientDrawable halo = new GradientDrawable();
        halo.setShape(GradientDrawable.OVAL);
        halo.setColor(Color.argb(48, 54, 78, 170));
        halo.setStroke(dp(1), Color.rgb(207, 181, 255));
        icon.setBackground(halo);
        icon.setPadding(dp(3), dp(3), dp(3), dp(3));
    }
    private android.graphics.drawable.Drawable selectable() {
        android.util.TypedValue value = new android.util.TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackground, value, true);
        return getDrawable(value.resourceId);
    }

    /** Primary media control with a playback-progress ring drawn above its outline. */
    private final class MediaPlayButton extends TextView {
        private final android.graphics.Paint ringPaint = new android.graphics.Paint(
                android.graphics.Paint.ANTI_ALIAS_FLAG);
        private final android.graphics.Paint outlinePaint = new android.graphics.Paint(
                android.graphics.Paint.ANTI_ALIAS_FLAG);
        private float progress = -1f;

        MediaPlayButton() {
            super(MainActivity.this);
            ringPaint.setColor(accentColor);
            ringPaint.setStyle(android.graphics.Paint.Style.STROKE);
            // The green uses the exact same path as the white outline, just a
            // little wider, so played progress replaces the outline cleanly.
            ringPaint.setStrokeWidth(dp(4));
            ringPaint.setStrokeCap(android.graphics.Paint.Cap.ROUND);
            outlinePaint.setColor(inkColor);
            outlinePaint.setStyle(android.graphics.Paint.Style.STROKE);
            outlinePaint.setStrokeWidth(dp(2));
        }

        void setProgress(float value) {
            progress = value;
            invalidate();
        }

        @Override protected void onDraw(android.graphics.Canvas canvas) {
            float centerX = getWidth() / 2f;
            float centerY = getHeight() / 2f;
            float half = Math.min(getWidth(), getHeight()) / 2f;
            float radius = half - dp(4);
            canvas.drawCircle(centerX, centerY, radius, outlinePaint);
            if (progress >= 0f) {
                // Keep a small green start marker visible on a newly selected
                // track; otherwise the first few seconds are imperceptible.
                float visibleProgress = Math.max(.025f, progress);
                canvas.drawArc(centerX - radius, centerY - radius, centerX + radius, centerY + radius,
                        -90f, visibleProgress * 360f, false, ringPaint);
            }
            super.onDraw(canvas);
        }
    }

    private interface EdgeTouchListener {
        void onTouch(ScrollView scroll, MotionEvent event);
    }

    /**
     * The app column doubles as Niagara-like one-handed letter navigation.
     * Once a rail letter is active, a vertical swipe anywhere in the left
     * content area advances through populated letters rather than requiring a
     * return to the narrow right rail.
     */
    private final class ElasticScrollView extends ScrollView {
        private EdgeTouchListener edgeTouchListener;
        private float letterDownX, letterDownY;
        private boolean letterPageGesture;

        ElasticScrollView() {
            super(MainActivity.this);
        }

        void setEdgeTouchListener(EdgeTouchListener listener) {
            edgeTouchListener = listener;
        }

        @Override public boolean dispatchTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                letterDownX = event.getX();
                letterDownY = event.getY();
                letterPageGesture = false;
            }
            boolean handled = super.dispatchTouchEvent(event);
            if (edgeTouchListener != null) edgeTouchListener.onTouch(this, event);
            return handled;
        }

        @Override public boolean onInterceptTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_MOVE && drawerOpen
                    && drawerLetter != 0) {
                float dy = event.getY() - letterDownY;
                float dx = event.getX() - letterDownX;
                int slop = android.view.ViewConfiguration.get(getContext()).getScaledTouchSlop();
                int scrollDirection = dy < 0 ? 1 : -1;
                if (Math.abs(dy) > slop && Math.abs(dy) > Math.abs(dx)) {
                    letterPageGesture = true;
                    return true;
                }
            }
            return super.onInterceptTouchEvent(event);
        }

        @Override public boolean onTouchEvent(MotionEvent event) {
            if (letterPageGesture) {
                if (event.getActionMasked() == MotionEvent.ACTION_UP) {
                    float dy = event.getY() - letterDownY;
                    letterPageGesture = false;
                    if (Math.abs(dy) >= dp(36)) swipeToAdjacentLetter(dy < 0 ? 1 : -1);
                } else if (event.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                    letterPageGesture = false;
                }
                return true;
            }
            return super.onTouchEvent(event);
        }
    }

    /** Intercepts only deliberate horizontal drags, leaving widget buttons usable. */
    private final class WidgetStackLayout extends FrameLayout {
        private final int touchSlop = android.view.ViewConfiguration.get(MainActivity.this).getScaledTouchSlop();
        private final int widgetId;
        private final String widgetLabel;
        private float downX;
        private float downY;
        private boolean longPressed;
        private final Runnable longPress;

        WidgetStackLayout(int widgetId, String widgetLabel) {
            super(MainActivity.this);
            this.widgetId = widgetId;
            this.widgetLabel = widgetLabel;
            this.longPress = () -> {
                longPressed = true;
                performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
                showWidgetMenu(this.widgetId, this.widgetLabel);
            };
        }

        @Override public boolean dispatchTouchEvent(MotionEvent event) {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downX = event.getX();
                    downY = event.getY();
                    longPressed = false;
                    // Keep the gesture with the widget stack from its first
                    // frame; a parent scroll container must not steal it.
                    getParent().requestDisallowInterceptTouchEvent(true);
                    postDelayed(longPress, android.view.ViewConfiguration.getLongPressTimeout());
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (Math.abs(event.getX() - downX) > touchSlop
                            || Math.abs(event.getY() - downY) > touchSlop) removeCallbacks(longPress);
                    break;
                case MotionEvent.ACTION_UP:
                    float dx = event.getX() - downX;
                    float dy = event.getY() - downY;
                    removeCallbacks(longPress);
                    // Providers frequently consume ACTION_UP inside their
                    // AppWidgetHostView.  Finish a deliberate stack swipe at
                    // this outer layer so switching widgets stays dependable.
                    if (!longPressed && Math.abs(dx) > touchSlop
                            && Math.abs(dx) > Math.abs(dy)) {
                        performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                        switchWidget(dx < 0 ? 1 : -1);
                        return true;
                    }
                    break;
                case MotionEvent.ACTION_CANCEL:
                    removeCallbacks(longPress);
                    break;
            }
            return super.dispatchTouchEvent(event);
        }

        @Override public boolean onInterceptTouchEvent(MotionEvent event) {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downX = event.getX();
                    downY = event.getY();
                    break;
                case MotionEvent.ACTION_MOVE:
                    float dx = event.getX() - downX;
                    float dy = event.getY() - downY;
                    if (Math.abs(dx) > touchSlop && Math.abs(dx) > Math.abs(dy)) return true;
                    break;
            }
            return false;
        }

        @Override public boolean onTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_UP) {
                float dx = event.getX() - downX;
                if (!longPressed && Math.abs(dx) > touchSlop) {
                    performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                    switchWidget(dx < 0 ? 1 : -1);
                }
                performClick();
            }
            return true;
        }

        @Override public boolean performClick() {
            super.performClick();
            return true;
        }
    }

    private static final class AppEntry {
        final String label, packageName, activityName;
        final android.graphics.drawable.Drawable icon;
        final String searchLabel;
        final char initial;
        AppEntry(String label, String packageName, String activityName, android.graphics.drawable.Drawable icon) {
            this.label = label; this.packageName = packageName; this.activityName = activityName; this.icon = icon;
            this.searchLabel = label.toLowerCase(Locale.getDefault());
            if (label.isEmpty()) this.initial = '#';
            else {
                char first = Character.toUpperCase(label.charAt(0));
                this.initial = first >= 'A' && first <= 'Z' ? first : '#';
            }
        }
        String key() { return packageName + "/" + activityName; }
    }

    private static final class PopupFolder {
        final String id;
        final String name;
        final ArrayList<String> appKeys;
        PopupFolder(String id, String name, ArrayList<String> appKeys) {
            this.id = id; this.name = name; this.appKeys = appKeys;
        }
        String orderKey() { return "folder:" + id; }
    }

    private static final class WidgetApp {
        final String label;
        final String packageName;
        final android.graphics.drawable.Drawable icon;
        final ArrayList<AppWidgetProviderInfo> providers = new ArrayList<>();

        WidgetApp(String label, String packageName, android.graphics.drawable.Drawable icon) {
            this.label = label;
            this.packageName = packageName;
            this.icon = icon;
        }
    }
}
