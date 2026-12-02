package com.rhoward.clearhome;

import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.app.Notification;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Base64;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Supplies activity updates when Android's active media sessions change. */
public final class MediaListenerService extends NotificationListenerService {
    public static final String ACTION_MEDIA_CHANGED = "com.rhoward.clearhome.MEDIA_CHANGED";
    public static final String ACTION_NOTIFICATIONS_CHANGED = "com.rhoward.clearhome.NOTIFICATIONS_CHANGED";
    private static volatile List<NotificationPreview> activeNotifications = Collections.emptyList();
    private static volatile boolean notificationSnapshotReady;
    private static final String PREFS = "clearhome";
    private static final String NOTIFICATION_CACHE = "notification_cache_v1";
    private MediaSessionManager sessionManager;
    private final MediaSessionManager.OnActiveSessionsChangedListener sessionListener = sessions -> notifyMediaChanged();

    @Override public void onCreate() {
        super.onCreate();
        sessionManager = (MediaSessionManager) getSystemService(MEDIA_SESSION_SERVICE);
    }

    @Override public void onListenerConnected() {
        super.onListenerConnected();
        if (sessionManager != null) {
            sessionManager.addOnActiveSessionsChangedListener(sessionListener,
                    new ComponentName(this, MediaListenerService.class));
        }
        refreshNotifications();
        notifyMediaChanged();
    }

    @Override public void onListenerDisconnected() {
        if (sessionManager != null) sessionManager.removeOnActiveSessionsChangedListener(sessionListener);
        super.onListenerDisconnected();
    }

    @Override public void onNotificationPosted(StatusBarNotification notification) { refreshNotifications(); }
    @Override public void onNotificationRemoved(StatusBarNotification notification) { refreshNotifications(); }

    public static List<NotificationPreview> activeNotifications() { return activeNotifications; }
    public static boolean notificationSnapshotReady() { return notificationSnapshotReady; }

    private void refreshNotifications() {
        ArrayList<NotificationPreview> previews = new ArrayList<>();
        try {
            StatusBarNotification[] notifications = getActiveNotifications();
            if (notifications != null) for (StatusBarNotification item : notifications) {
                Notification notification = item.getNotification();
                if (getPackageName().equals(item.getPackageName())
                        || Notification.CATEGORY_TRANSPORT.equals(notification.category)
                        || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;
                CharSequence title = notification.extras.getCharSequence(Notification.EXTRA_TITLE_BIG);
                if (title == null) title = notification.extras.getCharSequence(Notification.EXTRA_TITLE);
                CharSequence text = notification.extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
                if (text == null) text = notification.extras.getCharSequence(Notification.EXTRA_TEXT);
                previews.add(new NotificationPreview(item.getPackageName(),
                        title == null ? "" : title.toString(),
                        text == null ? "" : text.toString()));
            }
        } catch (SecurityException ignored) { }
        activeNotifications = Collections.unmodifiableList(previews);
        notificationSnapshotReady = true;
        persistNotifications(previews);
        sendBroadcast(new Intent(ACTION_NOTIFICATIONS_CHANGED).setPackage(getPackageName()));
    }

    private void persistNotifications(List<NotificationPreview> previews) {
        StringBuilder encoded = new StringBuilder();
        for (NotificationPreview preview : previews) {
            if (encoded.length() > 0) encoded.append(',');
            String value = preview.packageName + "\u0001" + preview.title + "\u0001" + preview.text;
            encoded.append(Base64.encodeToString(value.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                    Base64.NO_WRAP | Base64.URL_SAFE));
        }
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(NOTIFICATION_CACHE, encoded.toString()).apply();
    }

    private void notifyMediaChanged() {
        sendBroadcast(new Intent(ACTION_MEDIA_CHANGED).setPackage(getPackageName()));
    }

    public static final class NotificationPreview {
        public final String packageName;
        public final String title;
        public final String text;
        NotificationPreview(String packageName, String title, String text) {
            this.packageName = packageName;
            this.title = title;
            this.text = text;
        }
    }
}
