import {
  BLUEPRINT_LIMITS,
  DATE_KEY_PATTERN,
  type DateSummary,
  type LabelEntry,
  type LabelFormInput,
  type ValidationResult,
} from '../types/label';

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBr(dateKey: string): string {
  if (!DATE_KEY_PATTERN.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

export function formatShortDateBr(dateKey: string): string {
  if (!DATE_KEY_PATTERN.test(dateKey)) return dateKey;
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
}

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export function getDateWeekdayPt(dateKey: string): string {
  if (!DATE_KEY_PATTERN.test(dateKey)) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return WEEKDAYS_PT[dt.getDay()] ?? '';
}

export function sanitizeLabelInput(input: LabelFormInput): LabelFormInput {
  return {
    dateKey: input.dateKey.trim(),
    cargaNumber: input.cargaNumber.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.cargaNumberMax),
    loja: input.loja.trim().slice(0, BLUEPRINT_LIMITS.lojaMax),
    setor: input.setor.trim().slice(0, BLUEPRINT_LIMITS.setorMax),
    empresa: input.empresa.trim().slice(0, BLUEPRINT_LIMITS.empresaMax),
    labelTimestamp: input.labelTimestamp.trim().slice(0, BLUEPRINT_LIMITS.labelTimestampMax),
    notes: input.notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax),
  };
}

export function validateLabelInput(input: LabelFormInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const cleaned = sanitizeLabelInput(input);

  if (!DATE_KEY_PATTERN.test(cleaned.dateKey)) {
    errors.dateKey = 'Informe uma data válida (AAAA-MM-DD).';
  }
  if (!cleaned.cargaNumber) {
    errors.cargaNumber = 'Informe o número da carga da etiqueta.';
  } else if (cleaned.cargaNumber.length > BLUEPRINT_LIMITS.cargaNumberMax) {
    errors.cargaNumber = `Máximo de ${BLUEPRINT_LIMITS.cargaNumberMax} caracteres.`;
  }
  if (cleaned.loja.length > BLUEPRINT_LIMITS.lojaMax) {
    errors.loja = `Máximo de ${BLUEPRINT_LIMITS.lojaMax} caracteres.`;
  }
  if (cleaned.setor.length > BLUEPRINT_LIMITS.setorMax) {
    errors.setor = `Máximo de ${BLUEPRINT_LIMITS.setorMax} caracteres.`;
  }
  if (cleaned.empresa.length > BLUEPRINT_LIMITS.empresaMax) {
    errors.empresa = `Máximo de ${BLUEPRINT_LIMITS.empresaMax} caracteres.`;
  }
  if (cleaned.labelTimestamp.length > BLUEPRINT_LIMITS.labelTimestampMax) {
    errors.labelTimestamp = `Máximo de ${BLUEPRINT_LIMITS.labelTimestampMax} caracteres.`;
  }
  if (cleaned.notes.length > BLUEPRINT_LIMITS.notesMax) {
    errors.notes = `Máximo de ${BLUEPRINT_LIMITS.notesMax} caracteres.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sortLabelsByOrder(labels: LabelEntry[]): LabelEntry[] {
  return [...labels].sort((a, b) => {
    if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
    return a.createdAtMs - b.createdAtMs;
  });
}

export function reindexLabels(labels: LabelEntry[]): LabelEntry[] {
  return sortLabelsByOrder(labels).map((item, idx) => ({
    ...item,
    orderIndex: idx + 1,
  }));
}

export function reorderLabels(
  labels: LabelEntry[],
  fromIndex: number,
  toIndex: number,
): LabelEntry[] {
  const ordered = sortLabelsByOrder(labels);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ordered.length ||
    toIndex >= ordered.length ||
    fromIndex === toIndex
  ) {
    return reindexLabels(ordered);
  }
  const copy = [...ordered];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy.map((item, idx) => ({
    ...item,
    orderIndex: idx + 1,
  }));
}

export function buildWhatsAppText(
  dateKey: string,
  labels: LabelEntry[],
  options: { includeStore?: boolean; includeTime?: boolean } = {},
): string {
  const includeStore = options.includeStore ?? true;
  const includeTime = options.includeTime ?? false;
  const ordered = sortLabelsByOrder(labels);
  const dateBr = formatDateBr(dateKey);

  const lines: string[] = [
    `*Conferência de Etiquetas — ${dateBr}*`,
    `*Quantidade de etiquetas:* ${ordered.length}`,
    '',
  ];

  if (ordered.length === 0) {
    lines.push('Nenhuma etiqueta registrada para esta data.');
  } else {
    lines.push('*Cargas por ordem:*');
    for (const label of ordered) {
      const parts = [`${label.orderIndex}º`, `Carga ${label.cargaNumber}`];
      if (includeStore && label.loja) {
        parts.push(label.loja);
      }
      if (includeTime && label.labelTimestamp) {
        parts.push(label.labelTimestamp);
      }
      lines.push(parts.join(' · '));
    }
  }

  return lines.join('\n');
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function groupDatesWithCounts(allLabels: LabelEntry[], ensureDates: string[] = []): DateSummary[] {
  const map = new Map<string, LabelEntry[]>();
  for (const d of ensureDates) {
    if (DATE_KEY_PATTERN.test(d) && !map.has(d)) {
      map.set(d, []);
    }
  }
  for (const label of allLabels) {
    const existing = map.get(label.dateKey) ?? [];
    existing.push(label);
    map.set(label.dateKey, existing);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, items]) => {
      const ordered = sortLabelsByOrder(items);
      return {
        dateKey,
        count: ordered.length,
        loadsPreview: ordered.slice(0, 3).map((i) => i.cargaNumber),
      };
    });
}
