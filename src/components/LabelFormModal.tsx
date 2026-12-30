import React, { useEffect, useState } from 'react';
import { Camera, Loader2, ScanText, X } from 'lucide-react';
import type { LabelEntry, LabelFormInput } from '../types/label';
import { BLUEPRINT_LIMITS } from '../types/label';
import { compressImageFile } from '../utils/photoStorage';
import { validateLabelInput } from '../utils/labelLogic';

interface LabelFormModalProps {
  open: boolean;
  defaultDateKey: string;
  editingLabel: LabelEntry | null;
  existingPhotoUrl: string;
  onClose: () => void;
  onSubmit: (input: LabelFormInput, photoDataUrl: string | null) => Promise<void>;
}

export const LabelFormModal: React.FC<LabelFormModalProps> = ({
  open,
  defaultDateKey,
  editingLabel,
  existingPhotoUrl,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState<LabelFormInput>({
    dateKey: defaultDateKey,
    cargaNumber: '',
    loja: '',
    setor: '',
    empresa: '',
    labelTimestamp: '',
    notes: '',
  });
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof LabelFormInput, string>>>({});
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrMessage, setOcrMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingLabel) {
      setForm({
        dateKey: editingLabel.dateKey,
        cargaNumber: editingLabel.cargaNumber,
        loja: editingLabel.loja,
        setor: editingLabel.setor,
        empresa: editingLabel.empresa,
        labelTimestamp: editingLabel.labelTimestamp,
        notes: editingLabel.notes,
      });
      setPhotoDataUrl(existingPhotoUrl || null);
    } else {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      const hh = String(now.getHours()).padStart(2, '0');
      const min = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      setForm({
        dateKey: defaultDateKey,
        cargaNumber: '',
        loja: '',
        setor: '',
        empresa: '',
        labelTimestamp: `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`,
        notes: '',
      });
      setPhotoDataUrl(null);
    }
    setErrors({});
    setOcrMessage(null);
    setSaving(false);
  }, [open, defaultDateKey, editingLabel, existingPhotoUrl]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrMessage(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setOcrMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao carregar imagem.',
      });
    }
  };

  const handleAnalyzeWithAi = async () => {
    if (!photoDataUrl) return;
    setOcrLoading(true);
    setOcrMessage(null);
    try {
      // If bundled static asset URL, convert via fetch -> FileReader
      let dataUrlToSend = photoDataUrl;
      if (!dataUrlToSend.startsWith('data:')) {
        const imgRes = await fetch(dataUrlToSend);
        const blob = await imgRes.blob();
        dataUrlToSend = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('Erro ao ler imagem'));
          reader.readAsDataURL(blob);
        });
      }

      const mimeMatch = dataUrlToSend.match(/^data:([^;]+);base64,/);
      const mimeType = mimeMatch?.[1] || 'image/jpeg';

      const response = await fetch('/api/analyze-label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrlToSend,
          mimeType,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setOcrMessage({
          type: 'error',
          text: data?.error || 'Não foi possível ler a etiqueta automaticamente.',
        });
        return;
      }

      setForm((prev) => ({
        ...prev,
        cargaNumber: data.cargaNumber || prev.cargaNumber,
        loja: data.loja || prev.loja,
        setor: data.setor || prev.setor,
        empresa: data.empresa || prev.empresa,
        dateKey: data.labelDate || prev.dateKey,
        labelTimestamp: data.labelTimestamp || prev.labelTimestamp,
      }));
      setErrors({});
      setOcrMessage({
        type: 'ok',
        text: data.confidenceNote || 'Dados extraídos da foto. Confira antes de salvar.',
      });
    } catch {
      setOcrMessage({
        type: 'error',
        text: 'Erro de conexão ao ler a etiqueta. Preencha os campos manualmente.',
      });
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateLabelInput(form);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form, photoDataUrl);
      onClose();
    } catch (err) {
      setOcrMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar etiqueta.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="label-modal-title"
    >
      <div className="bg-white w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <h2 id="label-modal-title" className="text-lg font-bold text-slate-900">
            {editingLabel ? `Editar Etiqueta ${editingLabel.cargaNumber}` : 'Nova Etiqueta'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de etiqueta"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Foto da etiqueta</p>
                <p className="text-xs text-slate-600">
                  Envie ou fotografe a etiqueta para extrair carga, loja e data automaticamente.
                </p>
              </div>
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0">
                <Camera className="w-4 h-4" />
                <span>{photoDataUrl ? 'Trocar foto' : 'Enviar / Foto'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            {photoDataUrl ? (
              <div className="mt-3 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <img
                  src={photoDataUrl}
                  alt="Pré-visualização da etiqueta"
                  referrerPolicy="no-referrer"
                  className="w-28 h-28 object-cover rounded-lg border border-slate-300 bg-white shrink-0"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={ocrLoading}
                    onClick={handleAnalyzeWithAi}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {ocrLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ScanText className="w-4 h-4 text-yellow-400" />
                    )}
                    {ocrLoading ? 'Lendo etiqueta...' : 'Ler Etiqueta com IA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl(null)}
                    className="px-3 py-2.5 min-h-[44px] text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Remover foto
                  </button>
                </div>
              </div>
            ) : null}

            {ocrMessage ? (
              <div
                role="status"
                className={`mt-3 px-3 py-2 text-xs rounded-lg border ${
                  ocrMessage.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {ocrMessage.text}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="input-carga-number"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Número da Carga *
              </label>
              <input
                id="input-carga-number"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.cargaNumberMax}
                value={form.cargaNumber}
                onChange={(e) => {
                  setForm({ ...form, cargaNumber: e.target.value });
                  if (errors.cargaNumber) setErrors({ ...errors, cargaNumber: undefined });
                }}
                placeholder="Ex: M301128"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
              {errors.cargaNumber ? (
                <p role="alert" className="text-xs text-rose-700 mt-1">
                  {errors.cargaNumber}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="input-date-key"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Data da Conferência *
              </label>
              <input
                id="input-date-key"
                type="date"
                required
                value={form.dateKey}
                onChange={(e) => {
                  setForm({ ...form, dateKey: e.target.value });
                  if (errors.dateKey) setErrors({ ...errors, dateKey: undefined });
                }}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
              {errors.dateKey ? (
                <p role="alert" className="text-xs text-rose-700 mt-1">
                  {errors.dateKey}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="input-loja"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Loja / Destino
              </label>
              <input
                id="input-loja"
                type="text"
                maxLength={BLUEPRINT_LIMITS.lojaMax}
                value={form.loja}
                onChange={(e) => setForm({ ...form, loja: e.target.value })}
                placeholder="Ex: LOJA 95"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="input-setor"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Setor / Operação
              </label>
              <input
                id="input-setor"
                type="text"
                maxLength={BLUEPRINT_LIMITS.setorMax}
                value={form.setor}
                onChange={(e) => setForm({ ...form, setor: e.target.value })}
                placeholder="Ex: SORTER"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="input-empresa"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Empresa
              </label>
              <input
                id="input-empresa"
                type="text"
                maxLength={BLUEPRINT_LIMITS.empresaMax}
                value={form.empresa}
                onChange={(e) => setForm({ ...form, empresa: e.target.value })}
                placeholder="Ex: COMERCIAL ZAFFARI LTDA"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="input-timestamp"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Data e Hora Impressas
              </label>
              <input
                id="input-timestamp"
                type="text"
                maxLength={BLUEPRINT_LIMITS.labelTimestampMax}
                value={form.labelTimestamp}
                onChange={(e) => setForm({ ...form, labelTimestamp: e.target.value })}
                placeholder="Ex: 29/12/2026 07:26:03"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="input-notes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Observação (opcional)
            </label>
            <input
              id="input-notes"
              type="text"
              maxLength={BLUEPRINT_LIMITS.notesMax}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ex: Palete lacrado na doca 3"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 min-h-[44px] text-sm font-bold text-slate-900 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Salvando...' : editingLabel ? 'Salvar Alterações' : 'Salvar Etiqueta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
