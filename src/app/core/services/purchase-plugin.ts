// Side-effect import that installs the purchase plugin's global store. PurchaseService loads this file with a
// dynamic import so the plugin is split into its own chunk instead of landing in the initial bundle.
import 'cordova-plugin-purchase';

export {};
