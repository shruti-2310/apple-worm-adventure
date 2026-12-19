import { useEffect, useState } from 'react';
import { Modal, RewardButton, Stars, CountUp, useCountdown, Spinner } from './bits';
import Icon from './Icon';
import WormMascot from './WormMascot';
import { Link } from 'react-router-dom';
import { SKIN_UNLOCKS } from '../economy/cosmetics';
import { useAuth } from '../context/AuthContext';
import { GAME_NAME } from '../config/gameConfig';
import { PLACEMENT } from '../economy/rewardTypes';
import { useOffer } from '../hooks/useOffer';
import { useEconomy } from '../context/EconomyContext';

const REASON = { body: 'Your worm ran into its own body.', spike: 'Ouch! Those thorns are sharp.', pit: 'Your worm fell into a pit.', saw: 'Ouch! The saw blade got you.', fall: 'Splash! Your worm fell into the lava.', imperfect: 'This level needs a perfect route: no bumping into obstacles.', moves: 'You ran out of moves.', time: 'Time is up! The clock ran out.' };

function MyWorm({ sad }) {
  const { user } = useAuth();
  return <div className="modal-worm"><WormMascot skin={user?.cosmetics?.skin} hat={user?.cosmetics?.hat} accessory={user?.cosmetics?.accessory} sad={sad} /></div>;
}

function OfferButton({ placement, sessionId, active, busy, onClick, children, deps }) {
  const offer = useOffer(placement, sessionId, active, deps);
  const cd = useCountdown(offer.state === 'COOLDOWN' ? offer.availableAt : null);
  if (offer.loading) return <button className="btn btn-ghost btn-block" disabled><Spinner /></button>;
  return (
    <>
      <RewardButton state={offer.state} busy={busy} cooldown={cd} onClick={onClick}>{children}</RewardButton>
      {offer.state && offer.state !== 'AVAILABLE' && offer.reason && <p className="muted small center">{offer.reason}</p>}
    </>
  );
}

export function ReviveModal({ g, onWatch, onRestart, busy }) {
  const ready = g.endReported;
  return (
    <Modal tone="danger" label="Level failed">
      <p className="eyebrow">{GAME_NAME}</p>
      <h2 className="modal-title">Level Failed!</h2>
      <MyWorm sad />
      <p className="muted center">{REASON[g.gs?.reason] || 'Something went wrong.'}</p>
      <div className="revive-box">
        <div className="revive-icon"><Icon name="heart" size={30} fill="currentColor" /></div>
        <div><strong>Revive</strong><br /><span className="muted">Continue from your last safe state</span></div>
      </div>
      {ready ? (
        <OfferButton placement={PLACEMENT.REVIVE} sessionId={g.session.sessionId} active busy={busy} onClick={onWatch}>WATCH AD &amp; REVIVE</OfferButton>
      ) : (
        <button className="btn btn-ghost btn-block" disabled><Spinner /></button>
      )}
      <button className="btn btn-secondary btn-block" onClick={onRestart}><Icon name="restart" size={18} /> RESTART</button>
    </Modal>
  );
}

export function OutOfMovesModal({ g, onWatch, onRestart, busy }) {
  const { config } = useEconomy();
  return (
    <Modal tone="danger" label="No moves left">
      <p className="eyebrow">{GAME_NAME}</p>
      <h2 className="modal-title">No Moves Left</h2>
      <MyWorm sad />
      <p className="muted center">You used all {g.level.moveLimit} moves.</p>
      {g.endReported ? (
        <OfferButton placement={PLACEMENT.EXTRA_MOVES} sessionId={g.session.sessionId} active busy={busy} onClick={onWatch}>GET +{config?.extraMoves ?? 5} MOVES · WATCH AD</OfferButton>
      ) : (
        <button className="btn btn-ghost btn-block" disabled><Spinner /></button>
      )}
      <button className="btn btn-secondary btn-block" onClick={onRestart}><Icon name="restart" size={18} /> RESTART</button>
    </Modal>
  );
}

export function HintModal({ g, coins, cost, onCoins, onCredit, onWatch, onClose, busy }) {
  return (
    <Modal onClose={onClose} label="Hint">
      <p className="eyebrow">{GAME_NAME}</p>
      <h2 className="modal-title"><Icon name="bulb" size={26} /> Need a hint?</h2>
      <p className="muted center">A hint highlights the next steps of a real solution from where you are now.</p>
      {g.session.hintCredits > 0 && <button className="btn btn-primary btn-block" disabled={busy} onClick={onCredit}>Use my free hint ({g.session.hintCredits})</button>}
      <OfferButton placement={PLACEMENT.HINT} sessionId={g.session.sessionId} active busy={busy} onClick={onWatch} deps={[g.session.hintCredits]}>GET FREE HINT · WATCH AD</OfferButton>
      <button className="btn btn-secondary btn-block" disabled={busy || coins < cost} onClick={onCoins}><Icon name="coin" size={18} /> Pay {cost} coins {coins < cost && '(not enough)'}</button>
      <button className="btn btn-link" onClick={onClose}>Not now</button>
    </Modal>
  );
}

export function UndoModal({ g, coins, cost, onCoins, onBooster, onWatch, onClose, busy }) {
  const { config } = useEconomy();
  const boosterCost = config?.costs?.booster ?? 100;
  return (
    <Modal onClose={onClose} label="Out of undos">
      <p className="eyebrow">{GAME_NAME}</p>
      <h2 className="modal-title"><Icon name="undo" size={26} /> Out of undos</h2>
      <p className="muted center">Your free undo is used. Add more for this level:</p>
      <OfferButton placement={PLACEMENT.BOOSTER} sessionId={g.session.sessionId} active busy={busy} onClick={onWatch}>MAGIC BOOSTER · WATCH AD</OfferButton>
      <button className="btn btn-secondary btn-block" disabled={busy || coins < cost} onClick={onCoins}><Icon name="coin" size={18} /> Buy 1 undo for {cost} coins</button>
      <button className="btn btn-link" onClick={onClose}>Cancel</button>
      <button className="btn btn-secondary btn-block" disabled={busy || coins < boosterCost} onClick={onBooster}><Icon name="coin" size={18} /> Magic booster (+{config?.boosterUndos ?? 3} undos) · {boosterCost} coins</button>
    </Modal>
  );
}

export function CompleteModal({ g, coinsNow, onDoubleScore, onDoubleCoins, onNext, onReplay, onLevels, busy }) {
  const { result } = g;
  const r = result.result;
  const [claimedScore, setClaimedScore] = useState(false);
  const [claimedCoins, setClaimedCoins] = useState(false);
  const offers = result.offers;
  const deps = [g.session.scoreMultiplier, g.session.coinsMultiplier];
  const doubledScore = g.session.scoreMultiplier > 1;
  const doubledCoins = g.session.coinsMultiplier > 1;
  const scoreNow = g.session.finalScore || r.score;
  const coinsNowEarned = g.session.coinsEarned || r.coins;
  return (
    <Modal tone="win" wide label="Level complete">
      <p className="eyebrow">{GAME_NAME}</p>
      <h2 className="modal-title">{r.daily ? 'Challenge Completed!' : 'Level Completed!'}</h2>
      {r.eventBonus > 0 && <p className="muted center small">{r.eventName}: +{r.eventBonus} bonus coins</p>}
      <Stars count={r.stars} size={58} animate />
      {SKIN_UNLOCKS[r.nextLevel] ? (
        <div className="new-snake">
          <div className="modal-worm"><WormMascot skin={SKIN_UNLOCKS[r.nextLevel][0]} /></div>
          <b>New snake unlocked: {SKIN_UNLOCKS[r.nextLevel][1]}!</b>
          <Link to="/wardrobe">Wear it in Wardrobe</Link>
        </div>
      ) : <MyWorm />}
      <div className="score-big">
        <span className="muted">Score</span>
        <strong className={doubledScore ? 'x2' : ''}><CountUp key={scoreNow} value={scoreNow} from={doubledScore ? r.score : 0} /></strong>
        {doubledScore && <em className="x2-badge">×{g.session.scoreMultiplier}</em>}
      </div>
      <ul className="breakdown">
        {r.breakdown.map((b) => <li key={b.label}><span>{b.label}</span><b>+{b.value}</b></li>)}
        <li className="sub"><span>Moves {r.moves} (par {r.par})</span><b>{r.apples} apples</b></li>
      </ul>
      <div className="reward-grid">
        <div className="reward-card">
          <div className="reward-title"><Icon name="trophy" size={20} /> Score {scoreNow.toLocaleString()}</div>
          <button className="btn btn-primary btn-block" onClick={() => setClaimedScore(true)} disabled={claimedScore}>{claimedScore ? 'CLAIMED' : `CLAIM ${scoreNow.toLocaleString()}`}</button>
          {r.daily || r.custom ? <p className="muted small center">This score is not ranked.</p> : doubledScore ? <button className="btn btn-ghost btn-block" disabled>2X APPLIED</button> : (
            <OfferButton placement={PLACEMENT.DOUBLE_SCORE} sessionId={g.session.sessionId} active busy={busy} onClick={onDoubleScore} deps={deps}>WATCH AD → 2X SCORE</OfferButton>
          )}
        </div>
        <div className="reward-card">
          <div className="reward-title"><Icon name="coin" size={20} /> You earned {coinsNowEarned} coins</div>
          {coinsNowEarned > 0 ? (
            <>
              <button className="btn btn-primary btn-block" onClick={() => setClaimedCoins(true)} disabled={claimedCoins}>{claimedCoins ? 'CLAIMED' : `CLAIM ${coinsNowEarned}`}</button>
              {doubledCoins ? <button className="btn btn-ghost btn-block" disabled>2X APPLIED</button> : (
                <OfferButton placement={PLACEMENT.DOUBLE_COINS} sessionId={g.session.sessionId} active busy={busy} onClick={onDoubleCoins} deps={deps}>WATCH AD → GET {offers.doubleCoinsResult}</OfferButton>
              )}
            </>
          ) : <p className="muted small center">{r.custom ? 'Community levels pay no coins.' : 'Today\'s challenge reward is already claimed.'}</p>}
        </div>
      </div>
      <p className="muted center small">Wallet: <b>{coinsNow.toLocaleString()}</b> coins</p>
      <div className="row-buttons">
        {r.nextLevel && <button className="btn btn-primary" onClick={onNext}>Next level <Icon name="right" size={18} /></button>}
        <button className="btn btn-secondary" onClick={onReplay}><Icon name="restart" size={18} /> Replay</button>
        <button className="btn btn-secondary" onClick={onLevels}><Icon name="list" size={18} /> Levels</button>
      </div>
    </Modal>
  );
}

export function OfflineModal({ won, onRestart, onLevels }) {
  return (
    <Modal tone={won ? 'win' : 'danger'} label="Offline practice">
      <p className="eyebrow">{GAME_NAME}</p>
      <h2 className="modal-title">{won ? 'Level Completed!' : 'Level Failed!'}</h2>
      <p className="muted center">Offline practice: progress and rewards are only saved when you are connected.</p>
      <button className="btn btn-primary btn-block" onClick={onRestart}><Icon name="restart" size={18} /> RESTART</button>
      <button className="btn btn-secondary btn-block" onClick={onLevels}>Levels</button>
    </Modal>
  );
}

export function RewardClaimed({ amount, balance, label = 'Coins', onClose }) {
  return (
    <Modal onClose={onClose} tone="win" label="Reward claimed">
      <div className="claimed">
        <div className="claimed-burst"><Icon name="gift" size={44} /></div>
        <h2 className="modal-title">REWARD CLAIMED!</h2>
        <p className="claimed-amount">+<CountUp value={amount} ms={700} /> {label}</p>
        {balance != null && <p className="muted center">New balance: <b><CountUp value={balance} from={Math.max(0, balance - amount)} /></b></p>}
        <button className="btn btn-primary btn-block" onClick={onClose}>Awesome</button>
      </div>
    </Modal>
  );
}

/** Optional, skippable "sponsored break" (mock). Only ever shown on the level-complete screen, server-approved, rate-limited. */
export function SponsorBreak({ seconds = 5, onDone }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <Modal label="Sponsored break">
      <p className="eyebrow">Sponsored break · demo ad</p>
      <h2 className="modal-title">Quick break</h2>
      <p className="muted center">This is a placeholder for a non-rewarded ad slot. It appears at most every few levels, never during a puzzle. {GAME_NAME} never needs you to watch ads to play.</p>
      <button className="btn btn-primary btn-block" disabled={left > 0} onClick={onDone}>{left > 0 ? `Continue in ${left}s` : 'Continue'}</button>
    </Modal>
  );
}
