package com.cymbit.paras;

import android.os.Build;
import android.os.Bundle;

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
