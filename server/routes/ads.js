// Mock rewarded-ad network. In production these three endpoints are replaced by the real provider's
// SDK + server-to-server callback; the reward path (/rewards/ad/verify) stays identical.
const router = require('express').Router();
const { protect } = require('../middleware/auth');
const ads = require('../services/ads/rewardedAdService');

const interstitial = require('../services/ads/interstitialService');

router.use(protect);
router.post('/interstitial', async (req, res) => res.json(await interstitial.decide(req.user)));
router.post('/mock/start', async (req, res) => {
  const opp = await ads.adStarted(req.user, req.body?.opportunityId);
  res.json({ status: opp.status });
});
router.post('/mock/complete', async (req, res) => {
  const { adEventId, signature, opportunity } = await ads.adCompletedByMock(req.user, req.body?.opportunityId);
  res.json({ status: opportunity.status, adEventId, signature });
});
router.post('/mock/abort', async (req, res) => {
  const opp = await ads.adAborted(req.user, req.body?.opportunityId, req.body?.reason === 'failed' ? 'failed' : 'closed');
  res.json({ status: opp.status });
});
module.exports = router;
