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

  // 1. Revive Modal verification (NO "TECER O FIO DO DESTINO", NO "ABANDONAR" text under X!)
  const reviveHtml = renderReviveModalMarkup({
    reviveCost: 1200,
    drachmasBalance: 3795,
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
  assert(reviveHtml.includes(copy.recommendedBadge), `${loc}: missing recommended badge`);
  assert(reviveHtml.includes(copy.watchVideoReviveLine1), `${loc}: missing video line 1`);
  assert(reviveHtml.includes(copy.watchVideoReviveLine2), `${loc}: missing video line 2`);
  assert(reviveHtml.includes(copy.onlyOneLife), `${loc}: missing +1 life sub`);
  assert(!reviveHtml.includes('TECER O FIO DO DESTINO'), `${loc}: must NOT contain removed subtitle`);
  assert(!reviveHtml.includes('WEAVE THE THREAD'), `${loc}: must NOT contain removed EN subtitle`);
  assert(!reviveHtml.includes('moira-exit-label'), `${loc}: Revive X button must NOT show ABANDONAR label underneath`);

  // 2. Victory Modal (below max lives, before 2x video, bonus life goal earned)
  const victoryBonusHtml = renderVictoryModalMarkup({
    isBossVictory: false,
    earnedStars: 2,
    baseLoot: 228,
    displayLoot: 228,
    lootDoubled: false,
    drachmasBalance: 3600,
    persistentLives: 3,
    lifeGoalEarned: true,
    locale: loc,
  });

  assert(victoryBonusHtml.includes('moira-modal-frame'), `${loc}: victory missing modalFrame`);
  assert(victoryBonusHtml.includes('moira-emblem-victory'), `${loc}: victory missing crowned laurel shield medal`);
  assert(victoryBonusHtml.includes('data-m="double-loot"'), `${loc}: victory missing 2x video hook`);
  assert(victoryBonusHtml.includes('data-m="levels"'), `${loc}: victory missing continue hook`);
  assert(victoryBonusHtml.includes('data-m="replay"'), `${loc}: victory missing replay hook`);
  assert(victoryBonusHtml.includes(copy.doubleBadge), `${loc}: victory missing DOBRAR/DOUBLE badge`);
  assert(victoryBonusHtml.includes(copy.nextStageBonusLife), `${loc}: victory missing next-stage +1 life pill`);
  assert(victoryBonusHtml.includes('456'), `${loc}: victory 2x CTA must display doubled final amount (456)`);

  // 3. Victory Modal (already at MAX_LIVES = 3/3, no bonus life, after 2x video)
  const victoryMaxHtml = renderVictoryModalMarkup({
    isBossVictory: true,
    earnedStars: 3,
    baseLoot: 228,
    displayLoot: 456,
    lootDoubled: true,
    drachmasBalance: 3828,
    persistentLives: 3,
    lifeGoalEarned: false,
    locale: loc,
  });

  assert(!victoryMaxHtml.includes('data-m="double-loot"'), `${loc}: doubled state hides 2x button`);
  assert(victoryMaxHtml.includes('moira-doubled-plaque'), `${loc}: doubled state shows confirmation plaque`);
  assert(
    victoryMaxHtml.includes(copy.livesMaxedLabel),
    `${loc}: victory must display VIDAS NO MÁXIMO (3/3) when at ceiling`
  );
}

console.log('ALL END-CYCLE MOIRAS MODAL TESTS (PT / EN / ES) PASSED!');
