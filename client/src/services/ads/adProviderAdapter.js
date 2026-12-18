// One adapter per ad network. Each resolves to:
//   { status: 'completed', adEventId, signature } | { status: 'closed' } | { status: 'failed' }
// Plug a real SDK in here; nothing else in the game changes.
import { post } from '../api';

const mock = async ({ placement, opportunityId }, showPlayer) => {
  if (!showPlayer) return { status: 'failed' };
  try {
    await post('/ads/mock/start', { opportunityId });
  } catch {
    return { status: 'failed' };
  }
  const ui = await showPlayer({ placement, opportunityId }); // user watches (or closes) the ad
  if (ui.status !== 'completed') {
    const reason = ui.status === 'failed' ? 'failed' : 'closed';
    post('/ads/mock/abort', { opportunityId, reason }).catch(() => {});
    return { status: reason };
  }
  try {
    const done = await post('/ads/mock/complete', { opportunityId }); // provider-side completion event
    return { status: 'completed', adEventId: done.adEventId, signature: done.signature };
  } catch {
    return { status: 'closed' };
  }
};

// Both mock networks use the same client flow; the server signs their events differently.
export const providers = { mock, 'mock-video': mock };
