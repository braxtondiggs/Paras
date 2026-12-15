package com.cymbit.paras;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;

import androidx.core.view.WindowCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Paints the strips behind the system bars in the app's own theme colour.
 *
 * Unless the WebView draws under the bars (Android 15+ edge-to-edge with WebView 140+), the status and navigation bar
 * strips show the decor view's background. Core SystemBars resets that background to the theme's windowBackground,
 * which follows the *system* night mode, while ThemeService styles the bar icons from the *app* theme, so the icons
 * vanish whenever the two themes differ. ThemeService calls setBackgroundColor after every SystemBars.setStyle.
 *
 * Android 7 (API 24–25) can't draw dark nav-bar icons: the light-nav-bar flag arrived in API 26, so the buttons are
 * always white. The window's navigationBarColor doesn't help either, because SystemBars' insets listener on the decor
 * view keeps the platform from laying out its bar colour views, so both strips always show the decor background.
 * There the strips stay black with light icons in both themes.
 */
@CapacitorPlugin(name = "ThemeBars")
public class ThemeBarsPlugin extends Plugin {
	private static final boolean NO_DARK_NAV_ICONS = Build.VERSION.SDK_INT < Build.VERSION_CODES.O;

	private Integer backgroundColor;

	@Override
	public void load() {
		// Before any setBackgroundColor (boot, or the WebView error page where JS never runs). A main-thread post, so it
		// runs after the SystemBars.setStyle that SystemBars posts from its own load(): SystemBars registers first.
		if (NO_DARK_NAV_ICONS) getBridge().executeOnMainThread(this::apply);
	}

	@PluginMethod
	public void setBackgroundColor(PluginCall call) {
		String color = call.getString("color");
		if (color == null) {
			call.reject("color is required");
			return;
		}
		try {
			backgroundColor = Color.parseColor(color);
		} catch (IllegalArgumentException e) {
			call.reject("Invalid color: " + color);
			return;
		}
		getActivity().runOnUiThread(() -> {
			apply();
			call.resolve();
		});
	}

	@Override
	protected void handleOnConfigurationChanged(Configuration newConfig) {
		super.handleOnConfigurationChanged(newConfig);
		// SystemBars resets the decor background on every configuration change; post so this runs after it.
		getActivity().getWindow().getDecorView().post(this::apply);
	}

	private void apply() {
		Window window = getActivity().getWindow();
		View decorView = window.getDecorView();
		if (NO_DARK_NAV_ICONS) {
			decorView.setBackgroundColor(Color.BLACK);
			WindowCompat.getInsetsController(window, decorView).setAppearanceLightStatusBars(false);
			return;
		}
		if (backgroundColor == null) return;
		decorView.setBackgroundColor(backgroundColor);
	}
}
