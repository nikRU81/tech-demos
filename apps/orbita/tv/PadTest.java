package com.nik81.orbita;

public final class PadTest {
    public static void main(String[] args) {
        // Android TV 9 Generic.kl keys from square to the touchpad.
        int[] codes = {96, 4, 98, 99, 100, 101, 102, 103, 104, 105, 109, 108, 110, 106};
        String[] wanted = {"camera","ok","circle","auto","map","speed","analog","analog",
            "help","menu","focus","resetLook",null,"overhead"};
        for (int i = 0; i < codes.length; ++i) {
            String actual = Pad.key(true, 304 + i, codes[i]);
            if (!java.util.Objects.equals(wanted[i], actual))
                throw new AssertionError("scan " + (304 + i) + " got " + actual);
        }
        check("ok".equals(Pad.key(true, 305, 97)));
        check("back".equals(Pad.key(false, 305, 4)));
        check("circle".equals(Pad.key(false, 0, 97)));
        check("ok".equals(Pad.key(false, 0, 23)));
        check("menu".equals(Pad.key(false, 0, 108)));
        check("camera".equals(Pad.key(false, 0, 87)));
        check("speed".equals(Pad.key(false, 0, 90)));
        check("auto".equals(Pad.key(false, 0, 85)));
        check(Pad.key(false, 0, 24) == null);
        check(Pad.trigger(-1, true) == 0 && Pad.trigger(-.96f, true) == 0);
        check(Pad.trigger(0, true) > .4f && Pad.trigger(0, true) < .5f);
        check(Pad.trigger(1, true) == 1 && Pad.trigger(0, false) == 0);
        System.out.println("PASS DualSense scans, Android keys, trigger normalization");
    }
    private static void check(boolean valid) {
        if (!valid) throw new AssertionError();
    }
}
