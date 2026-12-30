package com.therealadamm.guitarhub;

import android.app.Dialog;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.ViewGroup.LayoutParams;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.util.Scanner;
import org.json.JSONException;
import org.json.JSONTokener;

/** What the web page can't do alone: open a chord page and read it, catch shared links, keep the screen on. */
@CapacitorPlugin(name = "Song")
public class SongPlugin extends Plugin {

    private static final int LOOK_EVERY = 700;
    private static final int GIVE_A_HINT = 15000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private Dialog open;

    // Also runs when the app starts, so one path covers both. The event waits until the page listens for it.
    @Override
    protected void handleOnNewIntent(Intent intent) {
        // A restart from the recent-apps list replays the old intent; that isn't a new share.
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        intent.removeExtra(Intent.EXTRA_TEXT);
        if (text == null || text.isEmpty()) return;
        JSObject r = new JSObject();
        r.put("text", text);
        notifyListeners("shared", r, true);
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        main.post(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    /** Shows the page and closes by itself once extract.js finds chords. If closed before that, `page` is empty. */
    @PluginMethod
    public void read(PluginCall call) {
        String url = call.getString("url", "").replaceFirst("(?i)^http:", "https:"); // Android refuses plain http
        if (!isWeb(Uri.parse(url))) {
            call.reject("Not a web link");
            return;
        }
        String script;
        try (InputStream in = getContext().getAssets().open("public/extract.js")) {
            script = new Scanner(in, "UTF-8").useDelimiter("\\A").next();
        } catch (IOException e) {
            call.reject("Couldn't load the page reader");
            return;
        }
        main.post(() -> show(call, url, script));
    }

    private static boolean isWeb(Uri uri) {
        return "https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme());
    }

    private int dp(int n) {
        return Math.round(n * getContext().getResources().getDisplayMetrics().density);
    }

    private void show(PluginCall call, String url, String script) {
        if (open != null) open.cancel();
        Dialog dialog = new Dialog(getActivity(), android.R.style.Theme_Material_NoActionBar);
        open = dialog;

        // This page gets no way to call into the app: no JavaScript interface, no file access.
        WebView web = new WebView(getActivity());
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(
            new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    return !isWeb(request.getUrl()); // "open in our app" links go nowhere
                }
            }
        );

        TextView status = new TextView(getActivity());
        status.setText("Looking for chords");
        status.setTextColor(Color.parseColor("#ECEFEA"));
        status.setTextSize(16);
        status.setPadding(dp(20), dp(12), dp(8), dp(12));
        Button close = new Button(getActivity(), null, android.R.attr.borderlessButtonStyle);
        close.setText("Close");
        close.setAllCaps(false);
        close.setTextSize(16);
        close.setTextColor(Color.parseColor("#7BD88F"));
        close.setOnClickListener((v) -> dialog.cancel());

        LinearLayout bar = new LinearLayout(getActivity());
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.addView(status, new LinearLayout.LayoutParams(0, LayoutParams.WRAP_CONTENT, 1));
        bar.addView(close, new LinearLayout.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT));
        LinearLayout root = new LinearLayout(getActivity());
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#101211"));
        root.addView(bar, new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT));
        root.addView(web, new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, 0, 1));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            dialog.getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        String[] found = { "", "" }; // the last look, and the answer
        long started = System.currentTimeMillis();
        Runnable look = new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript(script, (value) -> {
                    if (open != dialog) return;
                    String page = "";
                    try {
                        if (new JSONTokener(value).nextValue() instanceof String text) page = text;
                    } catch (JSONException ignored) {
                        // no answer from this page yet
                    }
                    // The same answer twice means the page has finished filling in.
                    if (!page.isEmpty() && page.equals(found[0])) {
                        found[1] = page;
                        dialog.dismiss();
                        return;
                    }
                    found[0] = page;
                    if (System.currentTimeMillis() - started > GIVE_A_HINT) status.setText("No chords found yet. If the page asks you something, answer it. If not, close this and the song is saved as a link.");
                    main.postDelayed(this, LOOK_EVERY);
                });
            }
        };
        dialog.setOnKeyListener((d, key, event) -> {
            if (key != KeyEvent.KEYCODE_BACK || !web.canGoBack()) return false;
            if (event.getAction() == KeyEvent.ACTION_UP) web.goBack();
            return true;
        });
        dialog.setOnDismissListener((d) -> {
            if (open == dialog) open = null;
            main.removeCallbacks(look);
            JSObject r = new JSObject();
            r.put("name", web.getTitle());
            root.removeView(web);
            web.destroy();
            r.put("page", found[1]);
            call.resolve(r);
        });
        dialog.setContentView(root);
        dialog.show();
        dialog.getWindow().setLayout(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT);
        web.loadUrl(url);
        main.postDelayed(look, LOOK_EVERY);
    }
}
