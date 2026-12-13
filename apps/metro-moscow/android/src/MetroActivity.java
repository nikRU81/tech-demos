package ru.nik360878.metromoscow.tv;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.hardware.input.InputManager;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.ValueCallback;
import android.widget.TextView;

public final class MetroActivity extends Activity implements InputManager.InputDeviceListener {
    private WebView web;
    private InputManager inputs;
    private int padId = -1;
    private boolean ready;
    private String lastAxes = "";
    private static final String HOME = "file:///android_asset/Metro.html#android-tv";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        inputs = (InputManager)getSystemService(INPUT_SERVICE);
        try {
            web = new WebView(this);
            web.setBackgroundColor(Color.rgb(16, 14, 33));
            WebSettings settings = web.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setBlockNetworkLoads(true);
            // android_asset remains readable without access to user files.
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setTextZoom(100);
            web.setWebViewClient(new WebViewClient(){
                @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOME.equals(url); }
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                    return !HOME.equals(req.getUrl().toString());
                }
                @Override public void onPageFinished(WebView v, String url) {
                    v.evaluateJavascript("typeof window.metroInput === 'function'", new ValueCallback<String>(){
                        @Override public void onReceiveValue(String result) {
                            ready = "true".equals(result);
                            if (!ready) showWebViewHelp();
                        }
                    });
                }
            });
            setContentView(web);
            web.requestFocus();
            web.loadUrl(HOME);
        } catch (RuntimeException error) {
            showWebViewHelp();
        }
    }

    private void showWebViewHelp() {
        TextView view = new TextView(this);
        view.setBackgroundColor(Color.rgb(16,14,33));
        view.setTextColor(Color.WHITE);
        view.setTextSize(23);
        view.setGravity(android.view.Gravity.CENTER);
        view.setText("Метро Москва\n\nДля запуска обновите Android System WebView\nи снова откройте игру.\n\nНазад — выход");
        setContentView(view);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override protected void onResume() {
        super.onResume();
        if (inputs != null) inputs.registerInputDeviceListener(this,null);
        if (web != null) web.onResume();
    }
    @Override protected void onPause() {
        if (inputs != null) inputs.unregisterInputDeviceListener(this);
        send("'hide'");
        lastAxes = "";
        if (web != null) web.onPause();
        super.onPause();
    }
    @Override protected void onDestroy() {
        ready = false;
        if (web != null) web.destroy();
        super.onDestroy();
    }
    private void send(String args) {
        if (ready) web.evaluateJavascript("window.metroInput("+args+")", null);
    }
    @Override public void onInputDeviceAdded(int id) {}
    @Override public void onInputDeviceChanged(int id) {}
    @Override public void onInputDeviceRemoved(int id) {
        if (id == padId) {
            send("'lost'");
            lastAxes = "";
            padId = -1;
        }
    }

    // Hyundai Android 9 uses Generic.kl for the original DualSense HID report.
    // Here RX/RY are signed triggers; the right stick is Z/RZ.
    private static boolean legacyDualSense(InputDevice d) {
        return d != null && d.getVendorId() == 0x054c && d.getProductId() == 0x0ce6
            && d.getMotionRange(MotionEvent.AXIS_RX) != null
            && d.getMotionRange(MotionEvent.AXIS_RY) != null
            && d.getMotionRange(MotionEvent.AXIS_LTRIGGER) == null
            && d.getMotionRange(MotionEvent.AXIS_RTRIGGER) == null;
    }
    private static final String[] SONY = {
        "x", "ok", "back", "y", "prev", "next", // square, cross, circle, triangle, L1, R1
        null, null, // L2/R2: axes only
        "map", "pause", "zero", "announce" // Create, Options, L3, R3
    };

    private static String command(int key){
        switch(key) {
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_BUTTON_A: return "ok";
            case KeyEvent.KEYCODE_ESCAPE:
            case KeyEvent.KEYCODE_BUTTON_B:
            case KeyEvent.KEYCODE_BACK: return "back";
            case KeyEvent.KEYCODE_BUTTON_X: return "x";
            case KeyEvent.KEYCODE_BUTTON_Y: return "y";
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return "zero";
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return "announce";
            case KeyEvent.KEYCODE_BUTTON_L1: return "prev";
            case KeyEvent.KEYCODE_BUTTON_R1: return "next";
            case KeyEvent.KEYCODE_BUTTON_L2: return "down";
            case KeyEvent.KEYCODE_BUTTON_R2: return "up";
            case KeyEvent.KEYCODE_BUTTON_SELECT: return "map";
            case KeyEvent.KEYCODE_MENU:
            case KeyEvent.KEYCODE_BUTTON_START:
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return "pause";
            default: return null;
        }
    }
    @Override public boolean dispatchKeyEvent(KeyEvent event){
        int code = event.getKeyCode();
        int index = event.getScanCode() - 304;
        boolean sony = index >= 0 && index < SONY.length && legacyDualSense(event.getDevice());
        if (sony && SONY[index] == null) return true;
        String cmd = sony ? SONY[index] : command(code);
        if (cmd == null || !ready) return super.dispatchKeyEvent(event);
        boolean down = event.getAction() == KeyEvent.ACTION_DOWN;
        if (down && event.getRepeatCount() > 0) return true;
        boolean controller = sony || event.isFromSource(InputDevice.SOURCE_GAMEPAD) ||
            event.isFromSource(InputDevice.SOURCE_JOYSTICK) || KeyEvent.isGamepadButton(code);
        if (controller) padId = event.getDeviceId();
        // Many sticks report the same trigger as both an axis and a digital key.
        if (!sony && (code == KeyEvent.KEYCODE_BUTTON_L2 || code == KeyEvent.KEYCODE_BUTTON_R2)) {
            InputDevice device = event.getDevice();
            boolean l = code == KeyEvent.KEYCODE_BUTTON_L2;
            if (device != null && (device.getMotionRange(l ? MotionEvent.AXIS_LTRIGGER : MotionEvent.AXIS_RTRIGGER)!=null ||
                device.getMotionRange(l ? MotionEvent.AXIS_BRAKE : MotionEvent.AXIS_GAS)!=null)) return true;
        }
        String args = "'"+cmd+"',"+down+","+controller;
        if (!sony && code == KeyEvent.KEYCODE_BACK && down) {
            web.evaluateJavascript("window.metroInput("+args+")", new ValueCallback<String>(){
                @Override public void onReceiveValue(String result) {
                    if ("false".equals(result)) finish();
                }
            });
        } else send(args);
        return true;
    }

    private static int quantize(float value) {
        return Math.round(Math.max(-1f, Math.min(1f,value))*100);
    }
    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (!ready || !e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getAction()!=MotionEvent.ACTION_MOVE)
            return super.dispatchGenericMotionEvent(e);
        padId = e.getDeviceId();
        float x = e.getAxisValue(MotionEvent.AXIS_HAT_X);
        float y = e.getAxisValue(MotionEvent.AXIS_HAT_Y);
        if (x==0 && y==0) {
            x = e.getAxisValue(MotionEvent.AXIS_X);
            y = e.getAxisValue(MotionEvent.AXIS_Y);
        }
        float brake = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER),e.getAxisValue(MotionEvent.AXIS_BRAKE));
        float power = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER),e.getAxisValue(MotionEvent.AXIS_GAS));
        InputDevice device = e.getDevice();
        if (legacyDualSense(device)) {
            brake = (e.getAxisValue(MotionEvent.AXIS_RX) + 1f) / 2f;
            power = (e.getAxisValue(MotionEvent.AXIS_RY) + 1f) / 2f;
        }
        boolean useZ = device != null && device.getMotionRange(MotionEvent.AXIS_Z) != null &&
            device.getMotionRange(MotionEvent.AXIS_RZ) != null;
        float rx = e.getAxisValue(useZ ? MotionEvent.AXIS_Z : MotionEvent.AXIS_RX);
        float ry = e.getAxisValue(useZ ? MotionEvent.AXIS_RZ : MotionEvent.AXIS_RY);
        String axes = "'axis',"+quantize(x)+"/100,"+quantize(y)+"/100,"+quantize(brake)+"/100,"+quantize(power)+"/100,"+quantize(rx)+"/100,"+quantize(ry)+"/100";
        if (!axes.equals(lastAxes)) { send(axes); lastAxes=axes; }
        return true;
    }
}
