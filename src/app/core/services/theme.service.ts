import { Injectable, signal } from '@angular/core';
import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

// Single owner of the dark/light theme: the body class, the reactive flag, the status-bar style and the persisted preference
@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  readonly isDark = signal(false);

  async setDark(dark: boolean): Promise<void> {
    this.isDark.set(dark);
    document.body.classList.toggle('dark', dark);
    await this.setStatusBarStyle(dark);
    await Preferences.set({ key: 'darkMode', value: dark.toString() });
  }

  async toggle(): Promise<void> {
    await this.setDark(!this.isDark());
  }

  /**
   * Core SystemBars otherwise styles the status bar from the *system* night mode, and re-applies its stored style on
   * every configuration change, so the app-level theme has to be set through it. Status bar only: on API 31–34 the
   * nav bar sits on a white colorSurface background, where light icons would vanish.
   */
  private async setStatusBarStyle(dark: boolean): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await SystemBars.setStyle({
        style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
        bar: SystemBarType.StatusBar
      });
    } catch (error) {
      // A native failure must not stop the preference from being persisted.
      console.error('Failed to set the status bar style:', error);
    }
  }
}
