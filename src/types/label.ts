export const BLUEPRINT_LIMITS = {
  cargaNumberMax: 40,
  lojaMax: 80,
  setorMax: 80,
  empresaMax: 100,
  labelTimestampMax: 40,
  notesMax: 240,
  maxOrderIndex: 9999,
} as const;

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface LabelEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  orderIndex: number; // 1-based ordinal position
  cargaNumber: string; // e.g., M301128
  loja: string; // e.g., LOJA 95
  setor: string; // e.g., SORTER
  empresa: string; // e.g., COMERCIAL ZAFFARI LTDA
  labelTimestamp: string; // e.g., 29/12/2026 07:26:03
  notes: string;
  hasLocalPhoto: boolean;
  bundledPhotoPath?: string; // Static asset path for sample label
  createdAtMs: number;
  updatedAtMs: number;
}

export interface LabelFormInput {
  dateKey: string;
  cargaNumber: string;
  loja: string;
  setor: string;
  empresa: string;
  labelTimestamp: string;
  notes: string;
}

export interface DateSummary {
  dateKey: string;
  count: number;
  loadsPreview: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof LabelFormInput, string>>;
}
