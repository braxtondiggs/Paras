import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Dev-only settings (a live-reload server over cleartext HTTP, mixed-content
 * and remote web-contents debugging) must NEVER ship in a production build —
 * they expose the app to MITM and mixed-content attacks.
 *
 * They are gated behind an explicit opt-in (`NODE_ENV=development`) so they are
 * secure by default: any build that does not explicitly request development
 * mode (including CI/production where NODE_ENV is often unset) omits them. The
 * `start:android` livereload script sets `NODE_ENV=development`.
 */
const isDevelopment = process.env['NODE_ENV'] === 'development';

const config: CapacitorConfig = {
  appId: 'com.cymbit.paras',
  appName: 'ASP NYC',
  webDir: 'www',
  includePlugins: [
    '@capacitor/app',
    '@capacitor/haptics',
    '@capacitor/network',
    '@capacitor/preferences',
    '@capacitor/push-notifications',
    '@capacitor/splash-screen',
    'capacitor-email-composer',
    // Cordova plugins behind Settings -> Support Development and Rate Us. Anything missing from this list is
    // left out of the native build and its JS calls fail with "window.cordova.exec is not a function".
    'cordova-plugin-purchase',
    'cordova-launch-review'
  ],
  server: {
    // NEVER change or remove. Every store build up to 3.1.2 ran on Capacitor 5, which served the app from
    // http://localhost. Capacitor 6+ defaults to https, a different origin, so the WebView's IndexedDB is
    // gone and Firebase Auth signs the user in again as a new anonymous uid: their settings stay on the old
    // users/<uid> doc, which keeps sending to the same FCM token. Switching this now would do the same to
    // everyone on 3.2.1 or later.
    androidScheme: 'http',
    // Shown instead of a splash that never lifts when the WebView is below android.minWebViewVersion (see there).
    errorPath: 'assets/webview-update.html'
  },
  plugins: {
    App: {
      appUrlScheme: 'aspnyc'
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert']
    },
    Network: {
      alias: 'network'
    },
    Preferences: {
      alias: 'preferences'
    },
    Haptics: {
      alias: 'haptics'
    },
    SplashScreen: {
      // Stays up until AppComponent calls SplashScreen.hide() after the first route renders, so
      // Angular's boot never shows as a blank frame. Drawables come from `npx @capacitor/assets generate`.
      launchAutoHide: false,
      launchFadeOutDuration: 300,
      backgroundColor: '#A77EB0',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true
    }
  },
  android: {
    captureInput: true,
    appendUserAgent: 'ASP-NYC-App',
    backgroundColor: '#A77EB0',
    useLegacyBridge: false,
    // The bundle targets current browsers (.browserslistrc), and an older WebView can fail to parse it (class static
    // blocks need 94). The app then never calls SplashScreen.hide(), so the splash stays up forever. 119 is the
    // newest WebView Android 7 can install and the version the bundle was tested on (#210). Older WebViews get
    // server.errorPath, which tells the user to update it.
    minWebViewVersion: 119
  }
};

if (isDevelopment) {
  // Live-reload dev server + relaxed security flags. Stripped from prod builds.
  config.server = {
    ...config.server,
    url: 'http://localhost:8100',
    cleartext: true,
    allowNavigation: ['http://localhost:*', 'https://localhost:*', 'ionic://localhost/*']
  };
  config.android = {
    ...config.android,
    allowMixedContent: true,
    webContentsDebuggingEnabled: true,
    loggingBehavior: 'debug'
  };
}

export default config;
