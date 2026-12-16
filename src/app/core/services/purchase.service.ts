import { Injectable, inject } from '@angular/core';
import { Platform, ToastController } from '@ionic/angular/standalone';

export const DONATION_PRODUCT_ID = 'donation_99';

/**
 * Owns the cordova-plugin-purchase store for the whole app session.
 *
 * The plugin does not replay past `approved` events to handlers registered later, and repeated `initialize()`
 * calls are no-ops, so the handlers must live as long as the app: a donation approved after the user leaves
 * Settings still has to be verified and finished, or Android refunds the unacknowledged purchase.
 */
@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private readonly appPlatform = inject(Platform);
  private readonly toast = inject(ToastController);

  private store?: CdvPurchase.Store;
  private platform?: CdvPurchase.Platform;
  private starting?: Promise<void>;
  // Tracked per step so a retry after a partial failure never registers the product or the handlers twice.
  private productRegistered = false;
  private handlersRegistered = false;

  /**
   * Registers the products and the approved/verified handlers, then initializes the store. Call once the
   * platform is ready; later calls return the first call's promise, so handlers are registered once per session.
   * A failed setup is forgotten so the next call (e.g. a donation order) retries it.
   *
   * Donations go through Google Play only, so this does nothing outside the native Android app: iOS and web
   * never download the plugin chunk or initialize a Play Store adapter.
   */
  start(): Promise<void> {
    if (!this.isSupported()) return Promise.resolve();

    this.starting ??= this.setup().catch(error => {
      console.error('Failed to initialize the purchase store:', error);
      this.starting = undefined;
    });
    return this.starting;
  }

  /**
   * Opens the native purchase sheet for the donation, first (re)starting the store if the offer is not loaded
   * yet. Resolves false when the donation cannot be ordered (unsupported platform, setup failed, no product).
   */
  async orderDonation(): Promise<boolean> {
    if (!this.donationOffer()) await this.start();

    const offer = this.donationOffer();
    if (!offer) return false;
    offer.order();
    return true;
  }

  private isSupported(): boolean {
    return this.appPlatform.is('android') && this.appPlatform.is('hybrid');
  }

  private donationOffer(): CdvPurchase.Offer | undefined {
    return this.store?.get(DONATION_PRODUCT_ID, this.platform)?.getOffer();
  }

  private async setup(): Promise<void> {
    // Loaded on demand so the ~416 kB plugin stays out of the initial bundle; it defines window.CdvPurchase.
    await import('./purchase-plugin');

    const store = CdvPurchase.store;
    const platform = CdvPurchase.Platform.GOOGLE_PLAY;
    this.store = store;
    this.platform = platform;

    if (!this.productRegistered) {
      store.register({
        id: DONATION_PRODUCT_ID,
        type: CdvPurchase.ProductType.CONSUMABLE,
        platform
      });
      this.productRegistered = true;
    }

    if (!this.handlersRegistered) {
      store.when().approved(this.onApproved).verified(this.onVerified);
      this.handlersRegistered = true;
    }

    // Resolves once the products are loaded, so an order waiting on start() can find the donation offer.
    await store.initialize([platform]);
  }

  private readonly onApproved = (transaction: CdvPurchase.Transaction): void => {
    transaction.verify();
  };

  private readonly onVerified = async (receipt: CdvPurchase.VerifiedReceipt): Promise<void> => {
    receipt.finish();
    try {
      const toast = await this.toast.create({
        message: 'Your support is always appreciated!',
        duration: 10000,
        color: 'dark'
      });
      await toast.present();
    } catch (error) {
      // The plugin does not await this callback, so a failing toast would otherwise be an unhandled rejection.
      console.error('Failed to show the donation thank-you toast:', error);
    }
  };
}
