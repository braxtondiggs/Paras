import { Capacitor, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { createServiceFactory, type SpectatorService } from '@ngneat/spectator/jest';

import { ThemeService } from './theme.service';

jest.mock('@capacitor/core', () => ({
  ...jest.requireActual('@capacitor/core'),
  Capacitor: { isNativePlatform: jest.fn() },
  SystemBars: { setStyle: jest.fn() }
}));

jest.mock('@capacitor/preferences', () => ({
  Preferences: {
    set: jest.fn().mockResolvedValue(undefined)
  }
}));

describe('ThemeService', () => {
  let spectator: SpectatorService<ThemeService>;
  const createService = createServiceFactory(ThemeService);

  beforeEach(() => {
    jest.mocked(Preferences.set).mockClear();
    jest.mocked(Capacitor.isNativePlatform).mockReset().mockReturnValue(false);
    jest.mocked(SystemBars.setStyle).mockReset().mockResolvedValue(undefined);
    document.body.classList.remove('dark');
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

    it('sets the status bar style to match the theme on native', async () => {
      jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);

      await spectator.service.setDark(true);
      expect(SystemBars.setStyle).toHaveBeenLastCalledWith({
        style: SystemBarsStyle.Dark,
        bar: SystemBarType.StatusBar
      });

      await spectator.service.setDark(false);
      expect(SystemBars.setStyle).toHaveBeenLastCalledWith({
        style: SystemBarsStyle.Light,
        bar: SystemBarType.StatusBar
      });
    });

    it('does not call the status bar on web', async () => {
      await spectator.service.setDark(true);

      expect(SystemBars.setStyle).not.toHaveBeenCalled();
    });

    it('still persists the preference when the status bar call fails', async () => {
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
