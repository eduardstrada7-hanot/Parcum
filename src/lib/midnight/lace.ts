import type { MidnightNetworkId, MidnightWalletInfo } from './types.ts';

interface InitialAPI {
  rdns: string;
  name: string;
  icon?: string;
  apiVersion: string;
  connect: (networkId: string) => Promise<ConnectedAPI>;
}

interface ConnectedAPI {
  getUnshieldedAddress?: () => Promise<string>;
  getConnectionStatus?: () => Promise<{ status: string; networkId: string }>;
}

declare global {
  interface Window {
    midnight?: Record<string, InitialAPI>;
  }
}

const LACE_RDNS = 'io.lace.wallet';

export function discoverMidnightWallets(): MidnightWalletInfo[] {
  if (typeof window === 'undefined' || !window.midnight) return [];
  return Object.values(window.midnight)
    .filter((wallet) => wallet && typeof wallet.connect === 'function')
    .map((wallet) => ({
      rdns: wallet.rdns,
      name: wallet.name,
      apiVersion: wallet.apiVersion,
    }));
}

export function findLaceWallet(): InitialAPI | null {
  if (typeof window === 'undefined' || !window.midnight) return null;
  const wallets = Object.values(window.midnight);
  return (
    wallets.find((wallet) => wallet.rdns === LACE_RDNS) ??
    wallets.find((wallet) => wallet.rdns?.includes('lace')) ??
    null
  );
}

export async function connectLaceWallet(
  networkId: MidnightNetworkId = 'preprod',
): Promise<{ walletName: string; unshieldedAddress: string | null; networkId: MidnightNetworkId }> {
  const wallet = findLaceWallet();
  if (!wallet) {
    throw new Error('Lace wallet was not detected in this browser.');
  }
  // Must be invoked from a click handler so the Lace popup is not blocked.
  const api = await wallet.connect(networkId);
  const status = api.getConnectionStatus ? await api.getConnectionStatus() : null;
  if (status && status.status !== 'connected') {
    throw new Error('Lace connected but the session is not ready.');
  }
  const address = api.getUnshieldedAddress ? await api.getUnshieldedAddress() : null;
  return {
    walletName: wallet.name || 'Lace',
    unshieldedAddress: address,
    networkId: (status?.networkId as MidnightNetworkId | undefined) ?? networkId,
  };
}
