import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppText,
  buildWhatsAppUrl,
  formatDateBr,
  groupDatesWithCounts,
  reindexLabels,
  reorderLabels,
  validateLabelInput,
} from './labelLogic';
import type { LabelEntry } from '../types/label';

function makeLabel(partial: Partial<LabelEntry> & { id: string; cargaNumber: string; orderIndex: number }): LabelEntry {
  return {
    dateKey: '2026-12-29',
    loja: 'LOJA 95',
    setor: 'SORTER',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '29/12/2026 07:26:03',
    notes: '',
    hasLocalPhoto: false,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    ...partial,
  };
}

test('formatDateBr formats YYYY-MM-DD to DD/MM/YYYY', () => {
  assert.equal(formatDateBr('2026-12-29'), '29/12/2026');
  assert.equal(formatDateBr('invalid'), 'invalid');
});

test('validateLabelInput rejects empty cargaNumber and invalid date', () => {
  const res = validateLabelInput({
    dateKey: '29-12-2026',
    cargaNumber: '   ',
    loja: 'LOJA 95',
    setor: 'SORTER',
    empresa: '',
    labelTimestamp: '',
    notes: '',
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.dateKey);
  assert.ok(res.errors.cargaNumber);
});

test('validateLabelInput accepts valid label payload', () => {
  const res = validateLabelInput({
    dateKey: '2026-12-29',
    cargaNumber: 'M301128',
    loja: 'LOJA 95',
    setor: 'SORTER',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '29/12/2026 07:26:03',
    notes: 'Palete conferido',
  });
  assert.equal(res.valid, true);
  assert.deepEqual(res.errors, {});
});

test('reorderLabels moves item and reindexes 1..N sequentially', () => {
  const list = [
    makeLabel({ id: 'a', cargaNumber: 'M301128', orderIndex: 1 }),
    makeLabel({ id: 'b', cargaNumber: 'M301129', orderIndex: 2 }),
    makeLabel({ id: 'c', cargaNumber: 'M301130', orderIndex: 3 }),
  ];

  const moved = reorderLabels(list, 2, 0);
  assert.deepEqual(
    moved.map((i) => [i.id, i.orderIndex]),
    [
      ['c', 1],
      ['a', 2],
      ['b', 3],
    ],
  );
});

test('reindexLabels normalizes gaps in orderIndex', () => {
  const list = [
    makeLabel({ id: 'a', cargaNumber: 'M1', orderIndex: 5 }),
    makeLabel({ id: 'b', cargaNumber: 'M2', orderIndex: 2 }),
  ];
  const normalized = reindexLabels(list);
  assert.deepEqual(
    normalized.map((i) => [i.cargaNumber, i.orderIndex]),
    [
      ['M2', 1],
      ['M1', 2],
    ],
  );
});

test('buildWhatsAppText outputs count and ordered carga numbers', () => {
  const list = [
    makeLabel({ id: 'b', cargaNumber: 'M301129', loja: 'LOJA 108', orderIndex: 2 }),
    makeLabel({ id: 'a', cargaNumber: 'M301128', loja: 'LOJA 95', orderIndex: 1 }),
  ];

  const text = buildWhatsAppText('2026-12-29', list, { includeStore: true });
  assert.match(text, /29\/12\/2026/);
  assert.match(text, /\*Quantidade de etiquetas:\* 2/);
  assert.match(text, /1º · Carga M301128 · LOJA 95/);
  assert.match(text, /2º · Carga M301129 · LOJA 108/);

  const url = buildWhatsAppUrl(text);
  assert.ok(url.startsWith('https://wa.me/?text='));
});

test('groupDatesWithCounts sorts dates descending and preserves empty ensured dates', () => {
  const list = [
    makeLabel({ id: '1', dateKey: '2026-12-28', cargaNumber: 'M200', orderIndex: 1 }),
    makeLabel({ id: '2', dateKey: '2026-12-29', cargaNumber: 'M301', orderIndex: 1 }),
    makeLabel({ id: '3', dateKey: '2026-12-29', cargaNumber: 'M302', orderIndex: 2 }),
  ];

  const grouped = groupDatesWithCounts(list, ['2026-12-30']);
  assert.deepEqual(
    grouped.map((g) => [g.dateKey, g.count]),
    [
      ['2026-12-30', 0],
      ['2026-12-29', 2],
      ['2026-12-28', 1],
    ],
  );
});
