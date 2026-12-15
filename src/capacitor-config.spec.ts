import type { CapacitorConfig } from '@capacitor/cli';

// The Android WebView origin decides where Firebase Auth keeps its anonymous session (IndexedDB). Store
// builds up to 3.1.2 served from http://localhost; any other scheme gives every upgrading user a new uid.
describe('capacitor.config androidScheme', () => {
  const originalEnv = process.env['NODE_ENV'];

  afterEach(() => {
    process.env['NODE_ENV'] = originalEnv;
  });

  async function loadConfig(nodeEnv: string): Promise<CapacitorConfig> {
    process.env['NODE_ENV'] = nodeEnv;
    let config!: CapacitorConfig;
    await jest.isolateModulesAsync(async () => {
      config = (await import('../capacitor.config')).default;
    });
    return config;
  }

  it('keeps the http scheme in production builds', async () => {
    expect((await loadConfig('production')).server?.androidScheme).toBe('http');
  });

  it('keeps the http scheme when the live-reload server is added', async () => {
    const config = await loadConfig('development');
    expect(config.server?.androidScheme).toBe('http');
    expect(config.server?.url).toBe('http://localhost:8100');
  });
});

// Below android.minWebViewVersion the bundle may not parse, the splash never lifts, and only server.errorPath
// gives the user a way out.
describe('capacitor.config old-WebView fallback', () => {
  it('points errorPath at a page that the build copies from src/assets', async () => {
    const { existsSync } = await import('node:fs');
    const { join } = await import('node:path');
    const config = (await import('../capacitor.config')).default;

    const errorPath = config.server?.errorPath ?? '';
    expect(errorPath).toMatch(/^assets\//);
    expect(existsSync(join(process.cwd(), 'src', errorPath))).toBe(true);
  });

  it('requires at least the WebView that can parse class static blocks', async () => {
    const config = (await import('../capacitor.config')).default;
    expect(config.android?.minWebViewVersion).toBeGreaterThanOrEqual(94);
  });
});
