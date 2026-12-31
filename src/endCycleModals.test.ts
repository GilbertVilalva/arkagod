import {
  getEndCycleCopy,
  renderReviveModalMarkup,
  renderVictoryModalMarkup,
  type ModalLocale,
} from './endCycleModals';

function assert(cond: boolean, message: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${message}`);
}

const LOCALES: ModalLocale[] = ['pt', 'en', 'es'];

for (const loc of LOCALES) {
  const copy = getEndCycleCopy(loc);
  assert(copy.reviveTitle.length > 0, `${loc}: reviveTitle missing`);
  assert(copy.victoryTitle.length > 0, `${loc}: victoryTitle missing`);

  // 1. Revive Modal verification
  const reviveHtml = renderReviveModalMarkup({
    reviveCost: 1200,
    drachmasBalance: 3122,
    canBuyLife: true,
    canWatchVideo: true,
    videoLeft: 2,
    maxVideoRevives: 2,
    locale: loc,
  });

  assert(reviveHtml.includes('moira-modal-frame'), `${loc}: missing shared modalFrame`);
  assert(reviveHtml.includes('moira-emblem-revive'), `${loc}: missing revive emblemMedal`);
  assert(reviveHtml.includes('moira-cta-video'), `${loc}: missing primary video CTA`);
  assert(reviveHtml.includes('moira-cta-bronze'), `${loc}: missing bronze secondary CTA`);
  assert(reviveHtml.includes('moira-balance-plaque'), `${loc}: missing balancePlaque`);
  assert(reviveHtml.includes('data-m="watch-ad-life"'), `${loc}: missing video action hook`);
  assert(reviveHtml.includes('data-m="buy-life"'), `${loc}: missing drachmas action hook`);
  assert(reviveHtml.includes('data-m="decline-life"'), `${loc}: missing abandon hook`);
  assert(reviveHtml.includes(copy.recommendedBadge), `${loc}: missing recommended badge`);
  assert(reviveHtml.includes(copy.onlyOneLife), `${loc}: missing +1 life secondary sub`);

  // 2. Victory Modal (before 2x video)
  const victoryHtml = renderVictoryModalMarkup({
    isBossVictory: false,
    earnedStars: 3,
    baseLoot: 640,
    displayLoot: 640,
    lootDoubled: false,
    drachmasBalance: 3762,
    persistentLives: 2,
    lifeGoalEarned: false,
    locale: loc,
  });

  assert(victoryHtml.includes('moira-modal-frame'), `${loc}: victory missing shared modalFrame`);
  assert(victoryHtml.includes('moira-emblem-victory'), `${loc}: victory missing victory emblemMedal`);
  assert(victoryHtml.includes('data-m="double-loot"'), `${loc}: victory missing 2x video hook`);
  assert(victoryHtml.includes('data-m="levels"'), `${loc}: victory missing continue hook`);
  assert(victoryHtml.includes('data-m="replay"'), `${loc}: victory missing replay hook`);
  assert(victoryHtml.includes(copy.livesKept(2)), `${loc}: victory missing lives-kept badge`);
  assert(
    victoryHtml.includes('1.280') ||
      victoryHtml.includes('1,280') ||
      victoryHtml.includes('1280'),
    `${loc}: victory 2x CTA must display doubled final amount (1280)`
  );

  // 3. Victory Modal (after 2x video + bonus life goal earned)
  const victoryDoubledHtml = renderVictoryModalMarkup({
    isBossVictory: true,
    earnedStars: 3,
    baseLoot: 640,
    displayLoot: 1280,
    lootDoubled: true,
    drachmasBalance: 4402,
    persistentLives: 3,
    lifeGoalEarned: true,
    locale: loc,
  });

  assert(!victoryDoubledHtml.includes('data-m="double-loot"'), `${loc}: doubled state must hide 2x button`);
  assert(victoryDoubledHtml.includes('moira-doubled-plaque'), `${loc}: doubled state must show confirmation plaque`);
  assert(
    victoryDoubledHtml.includes(copy.nextStageBonusLife),
    `${loc}: victory must show next-stage +1 life badge when lifeGoalEarned`
  );
}

console.log('ALL END-CYCLE MOIRAS MODAL TESTS (PT / EN / ES) PASSED!');
