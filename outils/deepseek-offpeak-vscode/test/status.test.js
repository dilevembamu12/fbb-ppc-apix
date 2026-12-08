'use strict';

const assert = require('node:assert/strict');
const status = require('../src/status');

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok   - ${name}`);
  } catch (error) {
    console.error(`FAIL - ${name}`);
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

const at = (iso) => new Date(iso);

// 2026-12-08 est un mardi, 2026-12-12 un samedi, 2026-12-14 un lundi.
test('creux avant 01:00 UTC en semaine', () => {
  assert.equal(status.isPeak(at('2026-12-08T00:30:00Z')), false);
});

test('pointe de 01:00 a 04:00 UTC', () => {
  assert.equal(status.isPeak(at('2026-12-08T01:00:00Z')), true);
  assert.equal(status.isPeak(at('2026-12-08T03:59:00Z')), true);
  assert.equal(status.isPeak(at('2026-12-08T04:00:00Z')), false);
});

test('pointe de 06:00 a 10:00 UTC', () => {
  assert.equal(status.isPeak(at('2026-12-08T06:00:00Z')), true);
  assert.equal(status.isPeak(at('2026-12-08T09:59:00Z')), true);
  assert.equal(status.isPeak(at('2026-12-08T10:00:00Z')), false);
});

test('week-end entierement en creux', () => {
  assert.equal(status.isPeak(at('2026-12-12T02:00:00Z')), false);
  assert.equal(status.isPeak(at('2026-12-13T07:00:00Z')), false);
});

test('jour ferie chinois = creux', () => {
  const options = { holidays: ['2026-12-08'] };
  assert.equal(status.isPeak(at('2026-12-08T02:00:00Z'), options), false);
  assert.equal(status.isPeak(at('2026-12-09T02:00:00Z'), options), true);
});

test('option weekdaysOnly=false : pointe aussi le samedi', () => {
  assert.equal(
    status.isPeak(at('2026-12-12T02:00:00Z'), { weekdaysOnly: false }),
    true
  );
});

test('prochain changement : passage en pointe', () => {
  const next = status.nextTransition(at('2026-12-08T00:30:00Z'));
  assert.equal(next.at.toISOString(), '2026-12-08T01:00:00.000Z');
  assert.equal(next.to, status.PEAK);
});

test('prochain changement : retour en creux', () => {
  const next = status.nextTransition(at('2026-12-08T03:00:00Z'));
  assert.equal(next.at.toISOString(), '2026-12-08T04:00:00.000Z');
  assert.equal(next.to, status.OFF_PEAK);
});

test('vendredi : la pointe suivante est le lundi', () => {
  const next = status.nextTransition(at('2026-12-11T10:00:00Z'));
  assert.equal(next.at.toISOString(), '2026-12-14T01:00:00.000Z');
  assert.equal(next.to, status.PEAK);
});

test('plage a cheval sur minuit', () => {
  const options = { peakRanges: ['22:00-02:00'], weekdaysOnly: false };
  assert.equal(status.isPeak(at('2026-12-08T23:00:00Z'), options), true);
  assert.equal(status.isPeak(at('2026-12-08T01:00:00Z'), options), true);
  assert.equal(status.isPeak(at('2026-12-08T03:00:00Z'), options), false);
});

test('plages invalides ignorees', () => {
  const options = { peakRanges: ['25:00-26:00', 'nawak'], weekdaysOnly: false };
  assert.equal(status.isPeak(at('2026-12-08T02:00:00Z'), options), false);
});

test('evaluate retourne un etat complet', () => {
  const info = status.evaluate(at('2026-12-08T02:00:00Z'));
  assert.equal(info.peak, true);
  assert.equal(info.discountPercent, 0);
  assert.equal(info.next.to, status.OFF_PEAK);
  assert.ok(Array.isArray(info.ranges) && info.ranges.length === 2);
});

console.log(`\n${passed} test(s) reussi(s)`);
