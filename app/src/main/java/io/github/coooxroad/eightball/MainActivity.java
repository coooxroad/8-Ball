package io.github.coooxroad.eightball;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.window.OnBackInvokedDispatcher;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

/** Full-screen shell around the game page bundled in assets/. Works offline; needs no permissions. */
public class MainActivity extends Activity {
    private static final String PAGE = "file:///android_asset/index.html";
    // Back first closes whatever the page has on top (a sheet, the result screen, a match in progress);
    // the page answers 0 only on the home screen, and then Back leaves the app.
    private static final String PAGE_BACK = "(function(){return window.__back&&window.__back()?1:0})()";

    private static final int PICK_FILE = 41;

    private WebView web;
    private ValueCallback<Uri[]> filePick;   // the page is waiting for a file (the song for the highlight reel)

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 8, 6));                      // the dark of the hall, before the page draws
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setLongClickable(false);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);

        // a link out of the game (the terms, the privacy policy) opens in the browser, not over the game
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u != null && ("http".equals(u.getScheme()) || "https".equals(u.getScheme()))) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException e) { /* no browser */ }
                    return true;
                }
                return false;
            }
        });
        web.addJavascriptInterface(new Bridge(), "CueAndroid");
        // <input type="file"> in the page opens the system's file picker
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePick != null) filePick.onReceiveValue(null);
                filePick = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("audio/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(intent, "노래 고르기"), PICK_FILE);
                } catch (RuntimeException e) {
                    filePick = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(PAGE);
        hideSystemBars();
        // Back: from Android 13 the system asks this (targetSdk 36 no longer calls onBackPressed); before that, onBackPressed
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::pageBack);
    }

    /** What the page may ask of the app (window.CueAndroid in web/app/57-account.js). */
    private class Bridge {
        /** Google sign-in: the system's account picker; the ID token (or null and why) goes back to window.__googleToken. */
        @JavascriptInterface
        public void googleSignIn(String clientId) {
            runOnUiThread(() -> signInWithGoogle(clientId));
        }

        /** A short buzz at a reward's moments (web/app/50-rise.js buzz), ms long, 1-255 strong. */
        @JavascriptInterface
        public void buzz(int ms, int amp) {
            try {
                Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int a = Math.max(1, Math.min(255, amp));
                v.vibrate(VibrationEffect.createOneShot(Math.max(5, Math.min(200, ms)), v.hasAmplitudeControl() ? a : VibrationEffect.DEFAULT_AMPLITUDE));
            } catch (RuntimeException e) {
                // (no buzz here)
            }
        }
    }

    private void signInWithGoogle(String clientId) {
        try {
            CredentialManager manager = CredentialManager.create(this);
            GetGoogleIdOption option = new GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(clientId)
                    .setAutoSelectEnabled(false)
                    .build();
            GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
            manager.getCredentialAsync(this, request, new CancellationSignal(), this::runOnUiThread,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse result) {
                            Credential c = result.getCredential();
                            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                try {
                                    googleAnswer(GoogleIdTokenCredential.createFrom(((CustomCredential) c).getData()).getIdToken(), null);
                                } catch (Exception e) {
                                    googleAnswer(null, "parse");
                                }
                            } else googleAnswer(null, "type");
                        }

                        @Override
                        public void onError(GetCredentialException e) {
                            googleAnswer(null, e.getClass().getSimpleName());
                        }
                    });
        } catch (RuntimeException e) {
            googleAnswer(null, "start");
        }
    }

    private void googleAnswer(String token, String why) {
        String js = "window.__googleToken&&window.__googleToken(" + (token == null ? "null" : JSONObject.quote(token)) + ","
                + (why == null ? "null" : JSONObject.quote(why)) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != PICK_FILE || filePick == null) return;
        Uri[] picked = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {   // several songs picked at once
                int n = data.getClipData().getItemCount();
                picked = new Uri[n];
                for (int i = 0; i < n; i++) picked[i] = data.getClipData().getItemAt(i).getUri();
            } else if (data.getData() != null) picked = new Uri[] { data.getData() };
        }
        filePick.onReceiveValue(picked);
        filePick = null;
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() { pageBack(); }

    /** Back goes to the page first (a sheet closes, a screen goes back); only when it has nowhere to go does the app close. */
    private void pageBack() {
        web.evaluateJavascript(PAGE_BACK, result -> {
            if (!"1".equals(result)) finish();
        });
    }

    @Override
    protected void onPause() {
        // silence the game's sound now (web/app/05-music.js cueSleep): a WebView left in the background keeps playing it
        web.evaluateJavascript("window.cueSleep && cueSleep()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.cueWake && cueWake()", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
