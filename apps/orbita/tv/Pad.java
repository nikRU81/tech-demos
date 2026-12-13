package com.nik81.orbita;

import android.view.KeyEvent;

// Generic.kl on Android 9 assigns BUTTON_B (sometimes BACK) to the physical cross.
final class Pad {
    private static final String[] SONY = {
        "camera", "ok", "circle", "auto", "map", "speed", "analog", "analog",
        "help", "menu", "focus", "resetLook", null, "overhead"
    };

    static String key(boolean legacy, int scan, int code) {
        if (legacy && scan >= 304 && scan <= 317) return SONY[scan - 304];
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_ENTER: return "ok";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_BACK: return "back";
            case KeyEvent.KEYCODE_BUTTON_B: return "circle";
            case KeyEvent.KEYCODE_MEDIA_NEXT:
            case KeyEvent.KEYCODE_BUTTON_X: return "camera";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_BUTTON_Y: return "auto";
            case KeyEvent.KEYCODE_BUTTON_L1: return "map";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:
            case KeyEvent.KEYCODE_BUTTON_R1: return "speed";
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return "focus";
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return "resetLook";
            case KeyEvent.KEYCODE_BUTTON_SELECT: return "help";
            case KeyEvent.KEYCODE_BUTTON_START:
            case KeyEvent.KEYCODE_MENU: return "menu";
            default: return null;
        }
    }

    static float trigger(float raw, boolean signed) {
        float value = signed ? (raw + 1f) / 2f : raw;
        return Math.max(0, Math.min(1, (value - .05f) / .95f));
    }
}
