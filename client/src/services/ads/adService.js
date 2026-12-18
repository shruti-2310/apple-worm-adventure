import { AD_PROVIDER } from '../../config/gameConfig';
import { providers } from './adProviderAdapter';

let host = null; // set by <AdHost/>: renders the mock ad player
export const registerAdHost = (fn) => {
  host = fn;
  return () => {
    if (host === fn) host = null;
  };
};

export function showRewardedAd(args) {
  const provider = providers[args.provider || AD_PROVIDER]; // the server picks the network per ad
  if (!provider) return Promise.resolve({ status: 'failed' });
  return provider(args, host && ((info) => host({ ...info, provider: args.provider || AD_PROVIDER })));
}
