import { Platform, ToastController } from '@ionic/angular/standalone';
import { createServiceFactory, type SpectatorService } from '@ngneat/spectator/jest';

import { DONATION_PRODUCT_ID, PurchaseService } from './purchase.service';

// The real plugin would replace the global store mock below.
jest.mock('./purchase-plugin', () => ({}));

describe('PurchaseService', () => {
  let spectator: SpectatorService<PurchaseService>;
  let toast: { present: jest.Mock };
  let toastController: { create: jest.Mock };
  let platform: { is: jest.Mock };
  let purchaseChain: { approved: jest.Mock; verified: jest.Mock };
  let store: {
    register: jest.Mock;
    when: jest.Mock;
    initialize: jest.Mock;
    off: jest.Mock;
    get: jest.Mock;
  };

  const createService = createServiceFactory({
    service: PurchaseService,
    mocks: [Platform, ToastController]
  });

  const onApproved = () => purchaseChain.approved.mock.calls[0][0] as (transaction: unknown) => void;
  const onVerified = () => purchaseChain.verified.mock.calls[0][0] as (receipt: unknown) => Promise<void>;

  beforeEach(() => {
    purchaseChain = { approved: jest.fn(), verified: jest.fn() };
    purchaseChain.approved.mockReturnValue(purchaseChain);
    purchaseChain.verified.mockReturnValue(purchaseChain);

    store = {
      register: jest.fn(),
      when: jest.fn().mockReturnValue(purchaseChain),
      initialize: jest.fn().mockResolvedValue([]),
      off: jest.fn(),
      get: jest.fn()
    };

    (globalThis as any).CdvPurchase = {
      Platform: { GOOGLE_PLAY: 'android-playstore' },
      ProductType: { CONSUMABLE: 'consumable' },
      store
    };

    toast = { present: jest.fn().mockResolvedValue(undefined) };
    toastController = { create: jest.fn().mockResolvedValue(toast) };

    // Native Android app by default: Platform.is('android') and Platform.is('hybrid') are both true.
    platform = { is: jest.fn((name: string) => name === 'android' || name === 'hybrid') };

    spectator = createService({
      providers: [
        { provide: Platform, useValue: platform },
        { provide: ToastController, useValue: toastController }
      ]
    });
  });

  afterEach(() => {
    delete (globalThis as any).CdvPurchase;
  });

  it('does not touch the store until started', () => {
    expect(store.register).not.toHaveBeenCalled();
    expect(store.when).not.toHaveBeenCalled();
    expect(store.initialize).not.toHaveBeenCalled();
  });

  it('registers the donation product and handlers before initializing the store', async () => {
    await spectator.service.start();

    expect(store.register).toHaveBeenCalledWith({
      id: DONATION_PRODUCT_ID,
      type: 'consumable',
      platform: 'android-playstore'
    });
    expect(purchaseChain.approved).toHaveBeenCalledWith(expect.any(Function));
    expect(purchaseChain.verified).toHaveBeenCalledWith(expect.any(Function));
    expect(store.initialize).toHaveBeenCalledWith(['android-playstore']);
    expect(store.when.mock.invocationCallOrder[0]).toBeLessThan(store.initialize.mock.invocationCallOrder[0]);
  });

  it('registers once per session however many times it is started', async () => {
    await Promise.all([spectator.service.start(), spectator.service.start()]);
    await spectator.service.start();

    expect(store.register).toHaveBeenCalledTimes(1);
    expect(store.when).toHaveBeenCalledTimes(1);
    expect(store.initialize).toHaveBeenCalledTimes(1);
  });

  it('never unregisters its handlers', async () => {
    await spectator.service.start();

    expect(store.off).not.toHaveBeenCalled();
  });

  it('verifies an approved transaction', async () => {
    await spectator.service.start();
    const transaction = { verify: jest.fn() };

    onApproved()(transaction);

    expect(transaction.verify).toHaveBeenCalledTimes(1);
  });

  it('finishes a verified receipt and thanks the user', async () => {
    await spectator.service.start();
    const receipt = { finish: jest.fn() };

    await onVerified()(receipt);

    expect(receipt.finish).toHaveBeenCalledTimes(1);
    expect(toastController.create).toHaveBeenCalledWith({
      message: 'Your support is always appreciated!',
      duration: 10000,
      color: 'dark'
    });
    expect(toast.present).toHaveBeenCalled();
  });

  it('still finishes the receipt and does not reject when the thank-you toast fails', async () => {
    await spectator.service.start();
    const receipt = { finish: jest.fn() };
    toastController.create.mockRejectedValueOnce(new Error('no overlay'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(onVerified()(receipt)).resolves.toBeUndefined();

    expect(receipt.finish).toHaveBeenCalledTimes(1);
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it.each([
    ['iOS', ['ios', 'hybrid']],
    ['the web', []],
    ['mobile web on Android', ['android', 'mobileweb']]
  ])('does nothing on %s, where donations are not offered', async (_name, platforms) => {
    platform.is.mockImplementation((name: string) => platforms.includes(name));

    await spectator.service.start();
    await expect(spectator.service.orderDonation()).resolves.toBe(false);

    expect(store.register).not.toHaveBeenCalled();
    expect(store.when).not.toHaveBeenCalled();
    expect(store.initialize).not.toHaveBeenCalled();
  });

  it('orders the donation offer from the store', async () => {
    await spectator.service.start();
    const order = jest.fn();
    const getOffer = jest.fn().mockReturnValue({ order });
    store.get.mockReturnValue({ getOffer });

    await expect(spectator.service.orderDonation()).resolves.toBe(true);

    expect(store.get).toHaveBeenCalledWith(DONATION_PRODUCT_ID, 'android-playstore');
    expect(getOffer).toHaveBeenCalled();
    expect(order).toHaveBeenCalledTimes(1);
    expect(store.initialize).toHaveBeenCalledTimes(1);
  });

  it('waits for the store to load the products before ordering', async () => {
    const order = jest.fn();
    let finishInitialize!: () => void;
    store.initialize.mockReturnValueOnce(
      new Promise(resolve => {
        finishInitialize = () => {
          store.get.mockReturnValue({ getOffer: () => ({ order }) });
          resolve([]);
        };
      })
    );
    void spectator.service.start();

    const ordering = spectator.service.orderDonation();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(order).not.toHaveBeenCalled();

    finishInitialize();

    await expect(ordering).resolves.toBe(true);
    expect(order).toHaveBeenCalledTimes(1);
  });

  it('resolves false when the product has not loaded', async () => {
    await spectator.service.start();
    store.get.mockReturnValue(undefined);

    await expect(spectator.service.orderDonation()).resolves.toBe(false);
  });

  it('retries a failed setup when a donation is ordered', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    store.when.mockImplementationOnce(() => {
      throw new Error('plugin unavailable');
    });
    await spectator.service.start();
    expect(store.initialize).not.toHaveBeenCalled();

    const order = jest.fn();
    store.initialize.mockImplementationOnce(async () => {
      store.get.mockReturnValue({ getOffer: () => ({ order }) });
      return [];
    });

    await expect(spectator.service.orderDonation()).resolves.toBe(true);

    expect(store.register).toHaveBeenCalledTimes(1);
    expect(store.when).toHaveBeenCalledTimes(2);
    expect(store.initialize).toHaveBeenCalledTimes(1);
    expect(order).toHaveBeenCalledTimes(1);
    consoleSpy.mockRestore();
  });

  it('never registers the product or the handlers twice when a retry follows a partial failure', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    store.initialize.mockRejectedValueOnce(new Error('billing unavailable'));

    await spectator.service.start();
    await spectator.service.start();

    expect(store.register).toHaveBeenCalledTimes(1);
    expect(store.when).toHaveBeenCalledTimes(1);
    expect(store.initialize).toHaveBeenCalledTimes(2);
    consoleSpy.mockRestore();
  });

  it('logs and allows a retry when setup fails', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    store.register.mockImplementationOnce(() => {
      throw new Error('plugin unavailable');
    });

    await expect(spectator.service.start()).resolves.toBeUndefined();
    expect(consoleSpy).toHaveBeenCalledWith('Failed to initialize the purchase store:', expect.any(Error));
    expect(store.initialize).not.toHaveBeenCalled();

    await spectator.service.start();

    expect(store.register).toHaveBeenCalledTimes(2);
    expect(store.initialize).toHaveBeenCalledTimes(1);
    consoleSpy.mockRestore();
  });
});
