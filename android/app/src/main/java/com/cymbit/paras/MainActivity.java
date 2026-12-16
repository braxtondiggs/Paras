package com.cymbit.paras;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;

import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;
import com.getcapacitor.Logger;

import org.json.JSONException;

public class MainActivity extends BridgeActivity {
	@Override
	public void onCreate(Bundle savedInstanceState) {
		registerPlugin(ThemeBarsPlugin.class);
		if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
			disableSplashFadeOut();
		}
		super.onCreate(savedInstanceState);
		if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
			enableEdgeToEdge();
		}
	}

	/**
	 * Targeting SDK 35+, Android 15+ always draws the app edge-to-edge. Play Console recommends handling the insets or
	 * calling EdgeToEdge.enable() for backward compatibility ("Edge-to-edge may not display for all users", #218). The
	 * insets themselves are handled by
	 * core SystemBars: with WebView 140+ it passes them to the page, where Ionic pads with env(safe-area-inset-*)
	 * (viewport-fit=cover in index.html), and with an older WebView it pads the decor view instead.
	 *
	 * Android 15+ only: below that, EdgeToEdge calls setDecorFitsSystemWindows(false) and changes how the window fits.
	 * Transparent dark() styles keep the nav-bar contrast scrim off; their icon appearance lasts only until SystemBars
	 * applies its style (posted from its load()) and ThemeService then sets the app theme's.
	 */
	private void enableEdgeToEdge() {
		SystemBarStyle transparent = SystemBarStyle.dark(Color.TRANSPARENT);
		EdgeToEdge.enable(this, transparent, transparent);
	}

	/**
	 * Below Android 12, @capacitor/splash-screen runs its launchFadeOutDuration fade as soon as the compat splash first
	 * lays out, and a SplashScreen.hide() that arrives during that fade is ignored, so the app never leaves the splash.
	 * Without a fade the plugin registers no exit animation and hide() always lands. Android 12+ keeps the fade from
	 * capacitor.config.ts, where the platform splash API runs the exit only after hide().
	 */
	private void disableSplashFadeOut() {
		CapConfig capConfig = CapConfig.loadDefault(this);
		try {
			capConfig.getPluginConfiguration("SplashScreen").getConfigJSON().put("launchFadeOutDuration", 0);
			config = capConfig;
		} catch (JSONException e) {
			Logger.error("Could not disable the splash fade-out", e);
		}
	}
}
