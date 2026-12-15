import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { createServiceFactory, type SpectatorService } from '@ngneat/spectator/jest';

import { ThemeService } from './theme.service';

jest.mock('@capacitor/core', () => ({
  ...jest.requireActual('@capacitor/core'),
  Capacitor: { isNativePlatform: jest.fn(), getPlatform: jest.fn() },
  SystemBars: { setStyle: jest.fn() },
  registerPlugin: jest.fn(() => ({ setBackgroundColor: jest.fn() }))
}));

jest.mock('@capacitor/preferences', () => ({
  Preferences: {
    set: jest.fn().mockResolvedValue(undefined)
  }
}));

// The ThemeBars instance theme.service.ts registered when it was imported
const mockThemeBars = jest.mocked(registerPlugin).mock.results[0].value as { setBackgroundColor: jest.Mock };

describe('ThemeService', () => {
  let spectator: SpectatorService<ThemeService>;
  const createService = createServiceFactory(ThemeService);

  beforeEach(() => {
    jest.mocked(Preferences.set).mockClear();
    jest.mocked(Capacitor.isNativePlatform).mockReset().mockReturnValue(false);
    jest.mocked(Capacitor.getPlatform).mockReset().mockReturnValue('web');
    jest.mocked(SystemBars.setStyle).mockReset().mockResolvedValue(undefined);
    mockThemeBars.setBackgroundColor.mockReset().mockResolvedValue(undefined);
    document.body.classList.remove('dark');
    document.body.style.removeProperty('--ion-background-color');
    spectator = createService();
  });

  it('starts in light mode', () => {
    expect(spectator.service.isDark()).toBe(false);
    expect(document.body.classList.contains('dark')).toBe(false);
  });

  describe('setDark', () => {
    it('applies the dark class, updates state and persists the preference', async () => {
      await spectator.service.setDark(true);

      expect(spectator.service.isDark()).toBe(true);
      expect(document.body.classList.contains('dark')).toBe(true);
      expect(Preferences.set).toHaveBeenCalledWith({ key: 'darkMode', value: 'true' });
    });

    it('removes the dark class and persists false', async () => {
      document.body.classList.add('dark');

      await spectator.service.setDark(false);

      expect(spectator.service.isDark()).toBe(false);
      expect(document.body.classList.contains('dark')).toBe(false);
      expect(Preferences.set).toHaveBeenCalledWith({ key: 'darkMode', value: 'false' });
    });

    it('styles only the status bar on iOS', async () => {
      jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
      jest.mocked(Capacitor.getPlatform).mockReturnValue('ios');

      await spectator.service.setDark(true);
      expect(SystemBars.setStyle).toHaveBeenCalledTimes(1);
      expect(SystemBars.setStyle).toHaveBeenLastCalledWith({
        style: SystemBarsStyle.Dark,
        bar: SystemBarType.StatusBar
      });

      await spectator.service.setDark(false);
      expect(SystemBars.setStyle).toHaveBeenLastCalledWith({
        style: SystemBarsStyle.Light,
        bar: SystemBarType.StatusBar
      });
      expect(mockThemeBars.setBackgroundColor).not.toHaveBeenCalled();
    });

    it('styles both bars and paints their strips in the page background on Android', async () => {
      jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
      jest.mocked(Capacitor.getPlatform).mockReturnValue('android');
      document.body.style.setProperty('--ion-background-color', '#121212');

      await spectator.service.setDark(true);

      expect(SystemBars.setStyle).toHaveBeenCalledWith({ style: SystemBarsStyle.Dark, bar: SystemBarType.StatusBar });
      expect(SystemBars.setStyle).toHaveBeenCalledWith({
        style: SystemBarsStyle.Dark,
        bar: SystemBarType.NavigationBar
      });
      expect(mockThemeBars.setBackgroundColor).toHaveBeenLastCalledWith({ color: '#121212' });
    });

    it('falls back to white strips when the page background is not a hex colour', async () => {
      jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
      jest.mocked(Capacitor.getPlatform).mockReturnValue('android');

      await spectator.service.setDark(false);

      expect(SystemBars.setStyle).toHaveBeenCalledWith({
        style: SystemBarsStyle.Light,
        bar: SystemBarType.NavigationBar
      });
      expect(mockThemeBars.setBackgroundColor).toHaveBeenLastCalledWith({ color: '#ffffff' });
    });

    it('does not touch the system bars on web', async () => {
      await spectator.service.setDark(true);

      expect(SystemBars.setStyle).not.toHaveBeenCalled();
      expect(mockThemeBars.setBackgroundColor).not.toHaveBeenCalled();
    });

    it('still persists the preference when styling the system bars fails', async () => {
      jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
      jest.mocked(SystemBars.setStyle).mockRejectedValue(new Error('native failure'));
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

      await expect(spectator.service.setDark(true)).resolves.toBeUndefined();

      expect(Preferences.set).toHaveBeenCalledWith({ key: 'darkMode', value: 'true' });
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });
  });

  describe('toggle', () => {
    it('flips state, class and persisted value on repeated calls', async () => {
      await spectator.service.toggle();

      expect(spectator.service.isDark()).toBe(true);
      expect(document.body.classList.contains('dark')).toBe(true);
      expect(Preferences.set).toHaveBeenLastCalledWith({ key: 'darkMode', value: 'true' });

      await spectator.service.toggle();

      expect(spectator.service.isDark()).toBe(false);
      expect(document.body.classList.contains('dark')).toBe(false);
      expect(Preferences.set).toHaveBeenLastCalledWith({ key: 'darkMode', value: 'false' });
    });
  });
});
