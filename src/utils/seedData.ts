import type { LabelEntry } from '../types/label';

export const SAMPLE_LABEL_PHOTO_PATH =
  '/assets/aistudio/Image_30_de_dezembro_de_2026__s_00_57_0b4242aa';

export const INITIAL_SEED_LABELS: LabelEntry[] = [
  {
    id: 'seed-20261229-1',
    dateKey: '2026-12-29',
    orderIndex: 1,
    cargaNumber: 'M301128',
    loja: 'LOJA 95',
    setor: 'SORTER',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '29/12/2026 07:26:03',
    notes: 'Palete principal conferido na doca.',
    hasLocalPhoto: true,
    bundledPhotoPath: SAMPLE_LABEL_PHOTO_PATH,
    createdAtMs: 1767021963000,
    updatedAtMs: 1767021963000,
  },
  {
    id: 'seed-20261229-2',
    dateKey: '2026-12-29',
    orderIndex: 2,
    cargaNumber: 'M301129',
    loja: 'LOJA 95',
    setor: 'SORTER',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '29/12/2026 07:31:18',
    notes: '',
    hasLocalPhoto: false,
    createdAtMs: 1767022278000,
    updatedAtMs: 1767022278000,
  },
  {
    id: 'seed-20261229-3',
    dateKey: '2026-12-29',
    orderIndex: 3,
    cargaNumber: 'M301142',
    loja: 'LOJA 108',
    setor: 'EXPEDIÇÃO',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '29/12/2026 07:44:50',
    notes: 'Carga mista setor seco.',
    hasLocalPhoto: false,
    createdAtMs: 1767023090000,
    updatedAtMs: 1767023090000,
  },
  {
    id: 'seed-20261228-1',
    dateKey: '2026-12-28',
    orderIndex: 1,
    cargaNumber: 'M299810',
    loja: 'LOJA 42',
    setor: 'SORTER',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '28/12/2026 16:12:40',
    notes: '',
    hasLocalPhoto: false,
    createdAtMs: 1766967160000,
    updatedAtMs: 1766967160000,
  },
  {
    id: 'seed-20261228-2',
    dateKey: '2026-12-28',
    orderIndex: 2,
    cargaNumber: 'M299814',
    loja: 'LOJA 42',
    setor: 'SORTER',
    empresa: 'COMERCIAL ZAFFARI LTDA',
    labelTimestamp: '28/12/2026 16:28:15',
    notes: '',
    hasLocalPhoto: false,
    createdAtMs: 1766968095000,
    updatedAtMs: 1766968095000,
  },
];

const STORAGE_KEY = 'confere_carga_labels_v1';

export function loadLocalLabels(): LabelEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SEED_LABELS));
      return [...INITIAL_SEED_LABELS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...INITIAL_SEED_LABELS];
  } catch {
    return [...INITIAL_SEED_LABELS];
  }
}

export function saveLocalLabels(labels: LabelEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(labels));
  } catch (err) {
    console.warn('Failed to persist labels in localStorage:', err);
  }
}
