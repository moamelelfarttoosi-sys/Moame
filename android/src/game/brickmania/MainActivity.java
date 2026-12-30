package game.brickmania;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Shows the single-file build of the game, full screen and offline. */
public class MainActivity extends Activity {
  // An address reserved for app assets. It never leaves the phone, but being
  // https it gives the page a stable home for its saved progress.
  private static final String HOME = "https://appassets.androidplatform.net/";
  private WebView web;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    useWholeScreen();
    web = new WebView(this);
    web.setBackgroundColor(0xff070a11);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setHapticFeedbackEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setTextZoom(100); // the layout is measured for its own type sizes
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        try {
          if (request.isForMainFrame()) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
        } catch (IOException e) {
          // falls through to an empty answer
        }
        return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView view, String url) {
        return !url.startsWith(HOME); // the game has no outside links
      }
    });
    web.addJavascriptInterface(new Bridge(), "BrickApp");
    setContentView(web);
    hideBars();
    web.loadUrl(HOME);
  }

  // Draw behind the camera cut-out and at the screen's fastest rate.
  private void useWholeScreen() {
    WindowManager.LayoutParams p = getWindow().getAttributes();
    if (Build.VERSION.SDK_INT >= 28) {
      try {
        WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1); // short edges
      } catch (ReflectiveOperationException e) {
        // the bar beside the camera stays black
      }
    }
    Display display = getWindowManager().getDefaultDisplay();
    Display.Mode now = display.getMode();
    Display.Mode best = now;
    for (Display.Mode m : display.getSupportedModes()) {
      if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m;
    }
    p.preferredDisplayModeId = best.getModeId();
    getWindow().setAttributes(p);
  }

  private void hideBars() {
    web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
      | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
  }

  @Override
  public void onWindowFocusChanged(boolean focused) {
    super.onWindowFocusChanged(focused);
    if (focused) hideBars();
  }

  // The page notices it is hidden: it pauses the run and stops the music.
  @Override
  protected void onPause() {
    web.onPause();
    super.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
  }

  @Override
  protected void onDestroy() {
    web.destroy();
    super.onDestroy();
  }

  // The page decides what Back means, and calls leave() from its front page.
  @Override
  public void onBackPressed() {
    web.evaluateJavascript("window.brickmania ? brickmania.back() : BrickApp.leave()", null);
  }

  private static byte[] bytes(String base64) {
    return Base64.decode(base64, Base64.DEFAULT);
  }

  /** What the page can ask of the phone. Called on a background thread. */
  private class Bridge {
    @JavascriptInterface
    public void leave() {
      runOnUiThread(new Runnable() {
        @Override
        public void run() { moveTaskToBack(true); }
      });
    }

    @JavascriptInterface
    public boolean save(String png) {
      if (Build.VERSION.SDK_INT < 29) return false; // older versions would need a permission
      ContentValues v = new ContentValues();
      v.put("_display_name", "BrickMania-" + System.currentTimeMillis() + ".png");
      v.put("mime_type", "image/png");
      v.put("relative_path", "Pictures/BrickMania");
      Uri uri = null;
      try {
        uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        OutputStream out = getContentResolver().openOutputStream(uri);
        try { out.write(bytes(png)); } finally { out.close(); }
        return true;
      } catch (Exception e) {
        if (uri != null) getContentResolver().delete(uri, null, null);
        return false;
      }
    }

    @JavascriptInterface
    public boolean share(String text, String png) {
      try {
        File file = new File(getCacheDir(), PictureProvider.NAME);
        FileOutputStream out = new FileOutputStream(file);
        try { out.write(bytes(png)); } finally { out.close(); }
        Uri uri = Uri.parse("content://game.brickmania.picture/" + PictureProvider.NAME);
        final Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, text);
        send.setClipData(ClipData.newRawUri("", uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(send, "BrickMania"));
        return true;
      } catch (Exception e) {
        return false;
      }
    }

    @JavascriptInterface
    public void copy(final String text) {
      runOnUiThread(new Runnable() {
        @Override
        public void run() { ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("BrickMania", text)); }
      });
    }
  }
}
