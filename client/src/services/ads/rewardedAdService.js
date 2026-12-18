import { post } from '../api';
import { showRewardedAd } from './adService';

export class AdFlowError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code; // AD_CLOSED | AD_FAILED | NOT_ELIGIBLE | SERVER
  }
}

/**
 * The only way the UI obtains a rewarded-ad reward. Nothing is granted by the browser:
 *  opportunity -> request (server checks caps) -> provider shows the ad -> provider event ->
 *  verify (server checks signature + idempotency) -> claim (server computes & grants + ledger).
 */
export async function watchAdForReward({ placement, sessionId = null, itemId = null }) {
  let opp;
  let provider;
  try {
    const offer = await post('/rewards/ad/opportunity', { placement, sessionId, itemId });
    if (!offer.opportunityId) throw new AdFlowError('NOT_ELIGIBLE', offer.eligibility?.reason || 'This reward is not available right now.');
    opp = offer.opportunityId;
    ({ provider } = await post('/rewards/ad/request', { opportunityId: opp }));
  } catch (e) {
    if (e instanceof AdFlowError) throw e;
    throw new AdFlowError('NOT_ELIGIBLE', e.message);
  }
  const outcome = await showRewardedAd({ placement, opportunityId: opp, provider });
  if (outcome.status === 'failed') throw new AdFlowError('AD_FAILED', 'Unable to load reward ad. Please try again.');
  if (outcome.status !== 'completed') throw new AdFlowError('AD_CLOSED', 'Reward not completed.');
  try {
    await post('/rewards/ad/verify', { opportunityId: opp, adEventId: outcome.adEventId, signature: outcome.signature });
    return await post('/rewards/ad/claim', { opportunityId: opp });
  } catch (e) {
    throw new AdFlowError('SERVER', e.message);
  }
}
