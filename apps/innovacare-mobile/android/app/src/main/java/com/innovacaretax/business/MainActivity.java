package com.innovacaretax.business;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Same edge-to-edge layout on every Android version (Android 15+ forces it anyway).
        // Capacitor's SystemBars pads the WebView or hands the insets to the page's
        // env(safe-area-inset-*) CSS, which /m already uses (viewport-fit=cover).
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
    }
}