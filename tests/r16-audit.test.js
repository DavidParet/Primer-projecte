'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeAnalysis } = require('../lib/nexlupa-result');

const analyze = (source, input) => normalizeAnalysis(input, source, '2026-11-12');

test('omits an invented resumption date and retains the cancellation', () => {
  const result = analyze('No hi ha classe demà perquè és festa. La setmana següent horari habitual.', {
    mainEvent: { title: 'Festa local, no hi ha classe', data: '2026-11-13' },
    recordatoris: [{ text: 'La setmana següent horari habitual.', data: '2026-11-16' }]
  });
  assert.equal(result.mainEvent.title, 'Festa, no hi ha classe');
  assert.equal(result.mainEvent.estat, 'suspes');
  assert.equal(result.mainEvent.data, null);
  assert.equal(result.mainEvent.dataOriginal, '2026-11-13');
  assert.deepEqual(result.recordatoris, [
    { text: 'La setmana següent horari habitual.', data: null, tipus: 'informatiu' }
  ]);
});

test('does not use a date in an unrelated clause for the resumption', () => {
  const result = analyze('Demà no hi ha assaig; la setmana vinent reprenem l’horari habitual. Reunió el 16/11.', {
    esdeveniments: [
      { title: 'Represa de l’horari habitual', data: '2026-11-16' },
      { title: 'Reunió', data: '2026-11-16' }
    ],
    recordatoris: [{ text: 'Retorn a l’horari habitual', data: '2026-11-16' }]
  });
  assert.deepEqual(result.esdeveniments.map(event => event.title), ['Reunió']);
  assert.equal(result.mainEvent.data, '2026-11-16');
  assert.equal(result.recordatoris[0].data, null);
});

test('retains the stated holiday type and a resumption with an explicit weekday', () => {
  const result = analyze('No hi ha classe demà perquè és festa local. Dilluns de la setmana següent, horari habitual.', {
    esdeveniments: [{ title: 'Festa local, no hi ha classe', data: '2026-11-13' }],
    recordatoris: [{ text: 'Horari habitual', data: '2026-11-16' }]
  });
  assert.equal(result.mainEvent.title, 'Festa local, no hi ha classe');
  assert.equal(result.recordatoris[0].data, '2026-11-16');
});
