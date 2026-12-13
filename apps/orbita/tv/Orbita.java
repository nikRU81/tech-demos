package com.nik81.orbita;

import android.app.Activity;
import android.hardware.input.InputManager;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.IOException;
import java.util.Locale;

public final class Orbita extends Activity implements InputManager.InputDeviceListener {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private WebView web;
    private InputManager inputs;
    private int controller = -1;
    private int hatX, hatY;
    private boolean queued;
    private final float[] axes = new float[6];
    private final Runnable sendAxes = () -> {
        queued = false;
        if (web != null) web.evaluateJavascript("window.tvAxes && window.tvAxes(" +
            axes[0] + "," + axes[1] + "," + axes[2] + "," + axes[3] + "," +
            axes[4] + "," + axes[5] + ")", null);
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        inputs = getSystemService(InputManager.class);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff080b14);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
                return !req.getUrl().toString().startsWith(ORIGIN);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
                String path = req.getUrl().getPath();
                if (req.getUrl().toString().startsWith(ORIGIN) && path != null &&
                        path.matches("/[a-zA-Z0-9._/-]+") && !path.contains("..")) {
                    String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
                    String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if ("js".equals(ext)) type = "application/javascript";
                    if ("mp3".equals(ext)) type = "audio/mpeg";
                    if ("woff2".equals(ext)) type = "font/woff2";
                    if ("webp".equals(ext)) type = "image/webp";
                    try {
                        return new WebResourceResponse(type, null, getAssets().open(path.substring(1)));
                    } catch (IOException ignored) {}
                }
                return new WebResourceResponse("text/plain", "UTF-8", null);
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                ((ViewGroup)view.getParent()).removeView(view);
                view.destroy();
                web = null;
                finish();
                return true;
            }
        });
        setContentView(web);
        boolean profile = getIntent().getBooleanExtra("orbitaProfile", false);
        if (profile) web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage msg) {
                String line = msg.message();
                if (line.startsWith("ORBITA_PERF ") && line.length() < 512) {
                    android.util.Log.i("OrbitaFrame", line.substring(12));
                    return true;
                }
                return super.onConsoleMessage(msg);
            }
        });
        boolean trial = profile && getIntent().getBooleanExtra("orbitaBenchmark", false);
        String query = profile ? "?profile=1" : "";
        web.loadUrl(ORIGIN + "index.html" + query + (trial ? "&benchmark=1" : ""));
    }

    private boolean legacy(InputDevice d) {
        return d != null && d.getVendorId() == 0x054c && d.getProductId() == 0x0ce6 &&
            d.getMotionRange(MotionEvent.AXIS_RX) != null &&
            d.getMotionRange(MotionEvent.AXIS_LTRIGGER) == null;
    }

    private void sendKey(String key, boolean down) {
        if (web == null) return;
        web.evaluateJavascript("window.tvKey && window.tvKey('" + key + "'," + down + ")",
            result -> { if (down && "false".equals(result)) finish(); });
    }

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        InputDevice device = event.getDevice();
        String key = Pad.key(legacy(device), event.getScanCode(), event.getKeyCode());
        if (key == null) return super.dispatchKeyEvent(event);
        if (device != null && device.supportsSource(InputDevice.SOURCE_JOYSTICK))
            controller = device.getId();
        if (!key.equals("analog") && event.getRepeatCount() == 0)
            sendKey(key, event.getAction() == KeyEvent.ACTION_DOWN);
        return true;
    }

    private int hat(int old, float value, String negative, String positive) {
        int next = Math.round(value);
        if (old != next) {
            if (old != 0) sendKey(old < 0 ? negative : positive, false);
            if (next != 0) sendKey(next < 0 ? negative : positive, true);
        }
        return next;
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK) ||
                e.getAction() != MotionEvent.ACTION_MOVE || web == null)
            return super.dispatchGenericMotionEvent(e);
        controller = e.getDeviceId();
        for (int i = 0; i < e.getHistorySize(); i++) {
            hatX = hat(hatX, e.getHistoricalAxisValue(MotionEvent.AXIS_HAT_X, i), "left", "right");
            hatY = hat(hatY, e.getHistoricalAxisValue(MotionEvent.AXIS_HAT_Y, i), "up", "down");
        }
        hatX = hat(hatX, e.getAxisValue(MotionEvent.AXIS_HAT_X), "left", "right");
        hatY = hat(hatY, e.getAxisValue(MotionEvent.AXIS_HAT_Y), "up", "down");
        boolean sony = legacy(e.getDevice());
        float left = sony ? e.getAxisValue(MotionEvent.AXIS_RX) :
            Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
        float right = sony ? e.getAxisValue(MotionEvent.AXIS_RY) :
            Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
        float[] sample = {e.getX(), e.getY(), e.getAxisValue(MotionEvent.AXIS_Z),
            e.getAxisValue(MotionEvent.AXIS_RZ), Pad.trigger(left, sony), Pad.trigger(right, sony)};
        for (int i = 0; i < sample.length; i++) {
            float value = i < 4 && Math.abs(sample[i]) < .12f ? 0f : sample[i];
            if (axes[i] == value) continue;
            axes[i] = value;
            if (!queued) {
                queued = true;
                web.postOnAnimation(sendAxes);
            }
        }
        return true;
    }

    private void releaseControls() {
        controller = -1;
        hatX = hatY = 0;
        java.util.Arrays.fill(axes, 0f);
        queued = false;
        if (web != null) {
            web.removeCallbacks(sendAxes);
            web.evaluateJavascript("window.tvPause && window.tvPause()", null);
        }
    }
    @Override public void onInputDeviceRemoved(int id) {
        if (controller == id) releaseControls();
    }
    @Override public void onInputDeviceAdded(int id) {}
    @Override public void onInputDeviceChanged(int id) {}

    @Override protected void onPause() {
        inputs.unregisterInputDeviceListener(this);
        releaseControls();
        if (web != null) {
            web.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        inputs.registerInputDeviceListener(this, null);
        if (web != null) web.onResume();
    }
    @Override protected void onDestroy() {
        if (web != null) {
            ((ViewGroup)web.getParent()).removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }
}
