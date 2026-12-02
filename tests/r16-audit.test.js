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

test('recovers the undated notice when the model omits it, without suppressing a book return', () => {
  const result = analyze('Demà no hi ha classe; la setmana que ve tornem a classe. Retorn de llibres el 16/11.', {
    esdeveniments: [{ title: 'Retorn de llibres', data: '2026-11-16' }]
  });
  assert.equal(result.mainEvent.title, 'Retorn de llibres');
  assert.equal(result.mainEvent.data, '2026-11-16');
  assert.deepEqual(result.recordatoris, [
    { text: 'La setmana que ve tornem a classe.', data: null, tipus: 'informatiu' }
  ]);
});

test('recovers the late-arrival instruction without borrowing the pickup date', () => {
  const result = analyze("El 30/11 recollida de comandes per la porta de sempre; si s'arriba tard cal avisar.", {
    mainEvent: { title: 'Recollida de comandes', data: '2026-11-30' },
    decisio: 'Cap acció necessària',
    accions: []
  });
  assert.equal(result.mainEvent.data, '2026-11-30');
  assert.equal(result.mainEvent.lloc, null);
  assert.equal(result.accions.length, 1);
  const action = result.accions[0];
  assert.equal(action.accio, "Si s'arriba tard cal avisar");
  assert.equal(action.tipus, 'tasca');
  assert.equal(action.prioritat, 'mitja');
  assert.equal(action.data, null);
  assert.equal(action.dataFi, null);
  assert.equal(result.decisio, action.accio);
});

test('preserves the condition and avoids duplicate notices', () => {
  const result = analyze('Recollida el 30/11. Aviseu la coordinadora si arribeu tard.', {
    accions: [{ accio: 'Avisar la coordinadora en cas de retard', tipus: 'tasca', data: '2026-11-30', prioritat: 'alta' }],
    recordatoris: [{ text: 'Aviseu la coordinadora si arribeu tard' }]
  });
  assert.equal(result.accions.length, 1);
  assert.equal(result.accions[0].accio, 'Avisar la coordinadora en cas de retard');
  assert.equal(result.accions[0].data, null);
  assert.equal(result.accions[0].prioritat, 'mitja');
  assert.equal(result.recordatoris.length, 0);
});

test('restores a condition dropped from the action label', () => {
  const result = analyze('La funció és dissabte. Si vais a llegar tarde, avisad.', {
    accions: [{ accio: 'Avisar', tipus: 'tasca' }]
  });
  assert.equal(result.accions.length, 1);
  assert.equal(result.accions[0].accio, 'Si vais a llegar tarde, avisad');
});

test('does not turn a sender promise or an explicit exemption into a family task', () => {
  for (const source of [
    'Si arribem tard, us avisarem.',
    'Si arribeu tard, no cal avisar.',
    'No cal avisar si arribeu tard.',
    'Aviseu dels canvis, però no cal avisar si arribeu tard.'
  ]) {
    assert.deepEqual(analyze(source, {}).accions, []);
  }
});
