import { Injectable, signal } from '@angular/core';
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/** Native helper in ThemeBarsPlugin.java, registered by MainActivity (Android only). */
interface ThemeBarsPlugin {
  setBackgroundColor(options: { color: string }): Promise<void>;
}

const ThemeBars = registerPlugin<ThemeBarsPlugin>('ThemeBars');

/** Ionic's light background when `--ion-background-color` isn't set (src/theme/variables.scss sets only the dark one). */
const DEFAULT_BACKGROUND = '#ffffff';

// Single owner of the dark/light theme: the body class, the reactive flag, the system-bar styling and the persisted preference
@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  readonly isDark = signal(false);

  async setDark(dark: boolean): Promise<void> {
    this.isDark.set(dark);
    document.body.classList.toggle('dark', dark);
    await this.setSystemBars(dark);
    await Preferences.set({ key: 'darkMode', value: dark.toString() });
  }

  async toggle(): Promise<void> {
    await this.setDark(!this.isDark());
  }

  /**
   * Core SystemBars otherwise styles the bars from the *system* night mode, and re-applies its stored style on every
   * configuration change, so the app-level theme has to be set through it.
   *
   * Android also needs the strips behind the bars painted: unless the WebView draws under them, they show the decor
   * background, which follows the system theme, so light-on-light or dark-on-dark icons vanish whenever the system and
   * app themes differ (below Android 15, and on 15+ with a WebView older than 140). With the strips in the app's
   * background colour, and the theme's navigationBarColor transparent, both bars can follow the app theme. Below
   * Android 8 the nav icons can't turn dark, so ThemeBars keeps both strips black with light icons instead.
   */
  private async setSystemBars(dark: boolean): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    const style = dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
    try {
      await SystemBars.setStyle({ style, bar: SystemBarType.StatusBar });
      if (Capacitor.getPlatform() === 'android') {
        await SystemBars.setStyle({ style, bar: SystemBarType.NavigationBar });
        await ThemeBars.setBackgroundColor({ color: this.backgroundColor() });
      }
    } catch (error) {
      // A native failure must not stop the preference from being persisted.
      console.error('Failed to style the system bars:', error);
    }
  }

  /** The page background for the theme just applied to <body>, as a #rrggbb colour. */
  private backgroundColor(): string {
    const value = window.getComputedStyle(document.body).getPropertyValue('--ion-background-color').trim();
    return /^#[0-9a-f]{6}$/i.test(value) ? value : DEFAULT_BACKGROUND;
  }
}
