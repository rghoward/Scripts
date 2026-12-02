package com.o2bkids.honeycomb.family;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.CookieHandler;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.HttpURLConnection;
import java.net.HttpCookie;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Fully native Honeycomb client: direct HTTPS sign-in, session cookies, and native views. */
public final class NativeHoneycombActivity extends Activity {
    private static final String ORIGIN = "https://honeycomb.o2bkids.com";
    private static final String SESSION = "native_session";
    private static final String SAVED_COOKIES = "cookies";
    private static final String SAVED_EMAIL = "email";
    private static final String SAVED_PASSWORD = "encrypted_password";
    private static final String KEY_ALIAS = "honeycomb_native_login";
    private final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ORIGINAL_SERVER);
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private LinearLayout content;
    private TextView message;
    private EditText email;
    private EditText password;
    private Button signIn;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CookieHandler.setDefault(cookies);
        restoreCookies();
        if (hasSession()) loadFamily(true); else if (hasSavedPassword()) loginSaved(); else showLogin(null);
    }

    private void showLogin(String notice) {
        content = page();
        TextView mark = label("H", 21); mark.setGravity(Gravity.CENTER); mark.setTextColor(Color.rgb(43, 33, 13));
        GradientDrawable markBackground = round(Color.rgb(249, 178, 71), dp(42)); mark.setBackground(markBackground);
        content.addView(mark, sized(52, 52, 0, 22, 0, 30));
        TextView eyebrow = label("FAMILY PORTAL", 12); eyebrow.setTextColor(Color.rgb(216, 135, 16)); eyebrow.setLetterSpacing(.12f); content.addView(eyebrow);
        TextView title = label("Welcome back", 30); title.setTextColor(Color.rgb(40, 35, 27)); title.setPadding(0, 0, 0, dp(8)); content.addView(title);
        TextView subtitle = label("Sign in to see your family’s day.", 16); subtitle.setTextColor(Color.rgb(102, 95, 84)); subtitle.setPadding(0, 0, 0, dp(22)); content.addView(subtitle);
        LinearLayout form = new LinearLayout(this); form.setOrientation(LinearLayout.VERTICAL); form.setPadding(dp(24), dp(22), dp(24), dp(22)); form.setBackground(round(Color.WHITE, dp(20)));
        email = input("Email address", InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        password = input("Password", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        email.setText(prefs().getString(SAVED_EMAIL, ""));
        form.addView(email); form.addView(password);
        signIn = new Button(this); signIn.setText("Sign in"); signIn.setAllCaps(false); signIn.setGravity(Gravity.CENTER); signIn.setTextColor(Color.rgb(43, 33, 13)); signIn.setTextSize(16); signIn.setBackground(round(Color.rgb(249, 178, 71), dp(14))); signIn.setOnClickListener(v -> login());
        form.addView(signIn, sized(-1, 52, 0, 8, 0, 0));
        message = label(notice == null ? "Your sign-in is encrypted with this phone’s Android security and used only to keep you signed in." : notice, 14); message.setTextColor(notice == null ? Color.rgb(102, 95, 84) : Color.rgb(154, 52, 18)); message.setGravity(Gravity.CENTER); message.setPadding(0, dp(16), 0, 0);
        form.addView(message);
        content.addView(form, sized(-1, -2, 0, 0, 0, 0));
        setContentView(content);
    }

    private void login() {
        final String username = email.getText().toString().trim();
        final String secret = password.getText().toString();
        if (username.isEmpty() || secret.isEmpty()) { message.setText("Enter your email and password."); return; }
        signIn.setEnabled(false); message.setText("Signing in…");
        network.execute(() -> {
            try {
                JSONObject response = json("/api/membership/login", "POST", new JSONObject().put("username", username).put("password", secret));
                if (!response.optBoolean("Success")) throw new Exception(response.optString("Message", "Honeycomb did not accept that sign-in."));
                saveSession(username, secret);
                runOnUiThread(() -> loadFamily(false));
            } catch (Exception error) { runOnUiThread(() -> { signIn.setEnabled(true); message.setText(error.getMessage() == null ? "Could not sign in." : error.getMessage()); }); }
        });
    }

    private void loadFamily(boolean restoringSession) {
        content = page(); content.addView(label("Your family", 28));
        message = label("Loading…", 16); content.addView(message);
        setContentView(content);
        network.execute(() -> {
            try {
                JSONObject response = json("/api/membership/children", "GET", null);
                if (!response.optBoolean("Success")) throw new Exception(response.optString("Message", "Could not load your family."));
                JSONArray children = response.optJSONArray("Data");
                runOnUiThread(() -> showFamily(children));
            } catch (Exception error) { runOnUiThread(() -> {
                if (restoringSession) { clearCookies(); if (hasSavedPassword()) loginSaved(); else showLogin("Your saved sign-in no longer worked. Your password or access may have changed—please sign in again."); }
                else message.setText(error.getMessage());
            }); }
        });
    }

    private void showFamily(JSONArray children) {
        content.removeAllViews(); content.addView(label("Your family", 28));
        content.addView(label("Native dashboard · direct Honeycomb session", 16));
        if (children == null || children.length() == 0) content.addView(label("No children were returned for this account.", 16));
        for (int i = 0; children != null && i < children.length(); i++) {
            JSONObject child = children.optJSONObject(i); if (child == null) continue;
            Button card = new Button(this); card.setAllCaps(false);
            String name = (child.optString("FirstName") + " " + child.optString("LastName")).trim();
            card.setText(name.isEmpty() ? "Child" : name);
            card.setOnClickListener(v -> showChild(name)); content.addView(card);
        }
        Button out = new Button(this); out.setText("Sign out"); out.setAllCaps(false);
        out.setOnClickListener(v -> { clearSession(); showLogin(null); }); content.addView(out);
    }

    private void showChild(String name) {
        content.removeAllViews(); content.addView(label(name, 28));
        content.addView(label("This native child screen is the first migration point. Photos, reports, activity, and notifications will be moved here next.", 16));
        Button back = new Button(this); back.setText("Back to family"); back.setAllCaps(false); back.setOnClickListener(v -> loadFamily(false)); content.addView(back);
    }

    private JSONObject json(String path, String method, JSONObject payload) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(ORIGIN + path).openConnection();
        connection.setRequestMethod(method); connection.setConnectTimeout(12000); connection.setReadTimeout(18000); connection.setRequestProperty("Accept", "application/json");
        if (payload != null) { byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8); connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json"); connection.setFixedLengthStreamingMode(bytes.length); try (OutputStream output = connection.getOutputStream()) { output.write(bytes); } }
        int status = connection.getResponseCode(); storeResponseCookies(connection); InputStream input = status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream(); String text = read(input); connection.disconnect();
        if (status < 200 || status >= 300) throw new Exception("Honeycomb request failed (" + status + ")."); return new JSONObject(text);
    }

    private String read(InputStream input) throws Exception { StringBuilder text = new StringBuilder(); try (BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) { String line; while ((line = reader.readLine()) != null) text.append(line); } return text.toString(); }
    private void storeResponseCookies(HttpURLConnection connection) {
        try {
            for (Map.Entry<String, List<String>> header : connection.getHeaderFields().entrySet()) {
                if (header.getKey() == null || !"Set-Cookie".equalsIgnoreCase(header.getKey())) continue;
                for (String value : header.getValue()) for (HttpCookie cookie : HttpCookie.parse(value)) {
                    if (cookie.getDomain() == null || cookie.getDomain().isEmpty()) cookie.setDomain("honeycomb.o2bkids.com");
                    cookies.getCookieStore().add(new URI(ORIGIN), cookie);
                }
            }
        } catch (Exception ignored) { }
    }
    private SharedPreferences prefs() { return getSharedPreferences(SESSION, MODE_PRIVATE); }
    private boolean hasSession() { return !cookies.getCookieStore().getCookies().isEmpty(); }
    private void loginSaved() {
        final String username = prefs().getString(SAVED_EMAIL, ""); final String secret = savedPassword();
        if (username.isEmpty() || secret == null) { showLogin(null); return; }
        content = page(); message = label("Signing you in…", 16); content.addView(message); setContentView(content);
        network.execute(() -> { try { JSONObject response = json("/api/membership/login", "POST", new JSONObject().put("username", username).put("password", secret)); if (!response.optBoolean("Success")) throw new Exception(); saveSession(username, secret); runOnUiThread(() -> loadFamily(false)); } catch (Exception ignored) { runOnUiThread(() -> { clearSession(); showLogin("Your saved sign-in no longer worked. Your password or access may have changed—please sign in again."); }); } });
    }
    private void saveSession(String username, String secret) {
        JSONArray saved = new JSONArray();
        for (HttpCookie cookie : cookies.getCookieStore().getCookies()) {
            if (cookie.hasExpired()) continue;
            JSONObject item = new JSONObject();
            try { item.put("name", cookie.getName()); item.put("value", cookie.getValue()); item.put("domain", cookie.getDomain()); item.put("path", cookie.getPath()); item.put("secure", cookie.getSecure()); saved.put(item); } catch (Exception ignored) { }
        }
        prefs().edit().putString(SAVED_COOKIES, saved.toString()).putString(SAVED_EMAIL, username).apply(); savePassword(secret);
    }
    private void restoreCookies() {
        try {
            JSONArray saved = new JSONArray(prefs().getString(SAVED_COOKIES, "[]")); URI origin = new URI(ORIGIN);
            for (int i = 0; i < saved.length(); i++) { JSONObject item = saved.getJSONObject(i); HttpCookie cookie = new HttpCookie(item.getString("name"), item.getString("value")); cookie.setDomain(item.optString("domain", "honeycomb.o2bkids.com")); cookie.setPath(item.optString("path", "/")); cookie.setSecure(item.optBoolean("secure", true)); cookies.getCookieStore().add(origin, cookie); }
        } catch (Exception ignored) { clearSession(); }
    }
    private boolean hasSavedPassword() { return prefs().contains(SAVED_PASSWORD); }
    private void savePassword(String password) { try { Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, encryptionKey()); byte[] encrypted = cipher.doFinal(password.getBytes(StandardCharsets.UTF_8)); prefs().edit().putString(SAVED_PASSWORD, Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(encrypted, Base64.NO_WRAP)).apply(); } catch (Exception ignored) { } }
    private String savedPassword() { try { String stored = prefs().getString(SAVED_PASSWORD, null); if (stored == null) return null; String[] parts = stored.split(":", 2); Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.DECRYPT_MODE, encryptionKey(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP))); return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8); } catch (Exception ignored) { return null; } }
    private SecretKey encryptionKey() throws Exception { KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null); if (store.containsAlias(KEY_ALIAS)) return ((KeyStore.SecretKeyEntry) store.getEntry(KEY_ALIAS, null)).getSecretKey(); KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build()); return generator.generateKey(); }
    private void clearCookies() { cookies.getCookieStore().removeAll(); prefs().edit().remove(SAVED_COOKIES).apply(); }
    private void clearSession() { clearCookies(); prefs().edit().remove(SAVED_PASSWORD).apply(); }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private int dimension(int value) { return value < 0 ? value : dp(value); }
    private LinearLayout.LayoutParams sized(int width, int height, int left, int top, int right, int bottom) { LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(dimension(width), dimension(height)); params.setMargins(dp(left), dp(top), dp(right), dp(bottom)); return params; }
    private GradientDrawable round(int color, int radius) { GradientDrawable drawable = new GradientDrawable(); drawable.setColor(color); drawable.setCornerRadius(radius); return drawable; }
    private LinearLayout page() { LinearLayout view = new LinearLayout(this); view.setOrientation(LinearLayout.VERTICAL); view.setPadding(dp(24), dp(42), dp(24), dp(28)); view.setBackgroundColor(Color.rgb(255, 250, 240)); return view; }
    private TextView label(String text, int size) { TextView view = new TextView(this); view.setText(text); view.setTextSize(size); view.setPadding(0, 0, 0, dp(14)); return view; }
    private EditText input(String hint, int type) { EditText view = new EditText(this); view.setHint(hint); view.setTextSize(16); view.setInputType(type); view.setPadding(dp(18), dp(12), dp(18), dp(12)); GradientDrawable background = round(Color.WHITE, dp(14)); background.setStroke(dp(1), Color.rgb(222, 214, 200)); view.setBackground(background); view.setLayoutParams(sized(-1, 56, 0, 5, 0, 8)); return view; }
    @Override public void onDestroy() { network.shutdownNow(); super.onDestroy(); }
}
