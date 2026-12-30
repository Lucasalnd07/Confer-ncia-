import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Calendar, Cloud, CloudOff, ListChecks, MessageCircle } from 'lucide-react';
import { DateSidebar } from './components/DateSidebar';
import { DatesArchiveView } from './components/DatesArchiveView';
import { LabelFormModal } from './components/LabelFormModal';
import { LabelListPanel } from './components/LabelListPanel';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { TopBar, type ActiveTab } from './components/TopBar';
import { WhatsAppExportPanel } from './components/WhatsAppExportPanel';
import { auth, googleProvider } from './firebase/firebase';
import {
  createLabelInFirestore,
  deleteLabelInFirestore,
  importLocalLabelsToFirestore,
  saveOrderInFirestore,
  subscribeUserLabelDays,
  subscribeUserLabelsForDate,
  updateLabelInFirestore,
} from './firebase/firestoreService';
import type { DateSummary, LabelEntry, LabelFormInput } from './types/label';
import {
  formatDateBr,
  getTodayDateKey,
  groupDatesWithCounts,
  reindexLabels,
  reorderLabels,
  sanitizeLabelInput,
  sortLabelsByOrder,
} from './utils/labelLogic';
import { deleteLabelPhoto, getLabelPhoto, saveLabelPhoto } from './utils/photoStorage';
import { loadLocalLabels, saveLocalLabels } from './utils/seedData';

function generateLabelId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lbl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `lbl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');

  const [localLabels, setLocalLabels] = useState<LabelEntry[]>(() => loadLocalLabels());
  const [cloudLabels, setCloudLabels] = useState<LabelEntry[]>([]);
  const [cloudDays, setCloudDays] = useState<Array<{ dateKey: string; totalLabels: number }>>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [syncError, setSyncError] = useState('');

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const initial = loadLocalLabels();
    const today = getTodayDateKey();
    if (initial.some((l) => l.dateKey === today)) return today;
    return initial[0]?.dateKey || today;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('conferencia');
  const [photoMap, setPhotoMap] = useState<Record<string, string>>({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLabel, setEditingLabel] = useState<LabelEntry | null>(null);
  const [lightboxData, setLightboxData] = useState<{ label: LabelEntry; url: string } | null>(null);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Persist local labels whenever updated
  useEffect(() => {
    saveLocalLabels(localLabels);
  }, [localLabels]);

  // Subscribe to cloud labelDays & selectedDate labels when authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setCloudLabels([]);
      setCloudDays([]);
      setCloudLoading(false);
      return;
    }

    setCloudLoading(true);
    setSyncError('');

    const unsubDays = subscribeUserLabelDays(
      user.uid,
      (days) => {
        setCloudDays(days);
      },
      (err) => {
        setSyncError(err instanceof Error ? err.message : 'Erro ao sincronizar datas.');
      },
    );

    const unsubLabels = subscribeUserLabelsForDate(
      user.uid,
      selectedDate,
      (items) => {
        setCloudLabels(items);
        setCloudLoading(false);
      },
      (err) => {
        setCloudLoading(false);
        setSyncError(err instanceof Error ? err.message : 'Erro ao carregar etiquetas.');
      },
    );

    return () => {
      unsubDays();
      unsubLabels();
    };
  }, [authReady, user, selectedDate]);

  const activeLabels = useMemo(() => {
    if (user) return cloudLabels;
    return sortLabelsByOrder(localLabels.filter((item) => item.dateKey === selectedDate));
  }, [user, cloudLabels, localLabels, selectedDate]);

  const dateSummaries: DateSummary[] = useMemo(() => {
    const today = getTodayDateKey();
    if (user) {
      const map = new Map<string, DateSummary>();
      for (const d of cloudDays) {
        map.set(d.dateKey, {
          dateKey: d.dateKey,
          count: d.totalLabels,
          loadsPreview:
            d.dateKey === selectedDate
              ? cloudLabels.slice(0, 3).map((l) => l.cargaNumber)
              : [],
        });
      }
      for (const ensureDate of [selectedDate, today]) {
        if (!map.has(ensureDate)) {
          map.set(ensureDate, {
            dateKey: ensureDate,
            count: ensureDate === selectedDate ? cloudLabels.length : 0,
            loadsPreview:
              ensureDate === selectedDate
                ? cloudLabels.slice(0, 3).map((l) => l.cargaNumber)
                : [],
          });
        }
      }
      return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    }
    return groupDatesWithCounts(localLabels, [selectedDate, today]);
  }, [user, cloudDays, cloudLabels, localLabels, selectedDate]);

  // Hydrate IndexedDB local photos for activeLabels
  useEffect(() => {
    let cancelled = false;
    async function loadPhotos() {
      const updates: Record<string, string> = {};
      await Promise.all(
        activeLabels.map(async (item) => {
          if (item.hasLocalPhoto && !photoMap[item.id]) {
            const stored = await getLabelPhoto(item.id);
            if (stored) {
              updates[item.id] = stored;
            }
          }
        }),
      );
      if (!cancelled && Object.keys(updates).length > 0) {
        setPhotoMap((prev) => ({ ...prev, ...updates }));
      }
    }
    void loadPhotos();
    return () => {
      cancelled = true;
    };
  }, [activeLabels, photoMap]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await importLocalLabelsToFirestore(result.user.uid, localLabels);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? 'Não foi possível concluir o login Google. Tente novamente.'
          : 'Erro ao autenticar.',
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    try {
      await signOut(auth);
    } catch {
      setAuthError('Erro ao sair da conta.');
    }
  };

  const handleSaveLabel = useCallback(
    async (input: LabelFormInput, photoDataUrl: string | null) => {
      const cleaned = sanitizeLabelInput(input);
      const nowMs = Date.now();
      const hasCustomPhoto = Boolean(photoDataUrl && photoDataUrl.startsWith('data:'));
      const keepsBundledPhoto = Boolean(
        photoDataUrl && !photoDataUrl.startsWith('data:') && editingLabel?.bundledPhotoPath,
      );
      const hasPhoto = Boolean(photoDataUrl);

      if (editingLabel) {
        const labelId = editingLabel.id;
        if (hasCustomPhoto && photoDataUrl) {
          await saveLabelPhoto(labelId, photoDataUrl);
          setPhotoMap((prev) => ({ ...prev, [labelId]: photoDataUrl }));
        } else if (!photoDataUrl) {
          await deleteLabelPhoto(labelId);
          setPhotoMap((prev) => {
            const copy = { ...prev };
            delete copy[labelId];
            return copy;
          });
        }

        if (user) {
          await updateLabelInFirestore(
            user.uid,
            labelId,
            cleaned,
            editingLabel.orderIndex,
            hasPhoto,
          );
        } else {
          setLocalLabels((prev) => {
            const updated = prev.map((item) =>
              item.id === labelId
                ? {
                    ...item,
                    dateKey: cleaned.dateKey,
                    cargaNumber: cleaned.cargaNumber,
                    loja: cleaned.loja,
                    setor: cleaned.setor,
                    empresa: cleaned.empresa,
                    labelTimestamp: cleaned.labelTimestamp,
                    notes: cleaned.notes,
                    hasLocalPhoto: hasPhoto,
                    bundledPhotoPath: keepsBundledPhoto ? item.bundledPhotoPath : undefined,
                    updatedAtMs: nowMs,
                  }
                : item,
            );
            // Reindex both old and new dates if date changed
            const targetList = reindexLabels(
              updated.filter((i) => i.dateKey === cleaned.dateKey),
            );
            const otherList =
              editingLabel.dateKey !== cleaned.dateKey
                ? reindexLabels(updated.filter((i) => i.dateKey === editingLabel.dateKey))
                : [];
            const rest = updated.filter(
              (i) => i.dateKey !== cleaned.dateKey && i.dateKey !== editingLabel.dateKey,
            );
            return [...rest, ...otherList, ...targetList];
          });
        }
        setSelectedDate(cleaned.dateKey);
        return;
      }

      // Creating a new label
      const newId = generateLabelId();
      if (hasCustomPhoto && photoDataUrl) {
        await saveLabelPhoto(newId, photoDataUrl);
        setPhotoMap((prev) => ({ ...prev, [newId]: photoDataUrl }));
      }

      if (user) {
        const targetDayCount =
          cleaned.dateKey === selectedDate
            ? cloudLabels.length
            : cloudDays.find((d) => d.dateKey === cleaned.dateKey)?.totalLabels ?? 0;
        const dayExists = cloudDays.some((d) => d.dateKey === cleaned.dateKey);
        await createLabelInFirestore(
          user.uid,
          newId,
          cleaned,
          targetDayCount,
          hasPhoto,
          dayExists,
        );
      } else {
        setLocalLabels((prev) => {
          const sameDay = sortLabelsByOrder(
            prev.filter((item) => item.dateKey === cleaned.dateKey),
          );
          const nextEntry: LabelEntry = {
            id: newId,
            dateKey: cleaned.dateKey,
            orderIndex: sameDay.length + 1,
            cargaNumber: cleaned.cargaNumber,
            loja: cleaned.loja,
            setor: cleaned.setor,
            empresa: cleaned.empresa,
            labelTimestamp: cleaned.labelTimestamp,
            notes: cleaned.notes,
            hasLocalPhoto: hasPhoto,
            createdAtMs: nowMs,
            updatedAtMs: nowMs,
          };
          return [...prev, nextEntry];
        });
      }

      setSelectedDate(cleaned.dateKey);
    },
    [editingLabel, user, selectedDate, cloudLabels.length, cloudDays],
  );

  const handleMoveLabel = useCallback(
    async (fromIndex: number, toIndex: number) => {
      const reordered = reorderLabels(activeLabels, fromIndex, toIndex);
      if (user) {
        await saveOrderInFirestore(user.uid, selectedDate, reordered);
      } else {
        setLocalLabels((prev) => [
          ...prev.filter((item) => item.dateKey !== selectedDate),
          ...reordered,
        ]);
      }
    },
    [activeLabels, user, selectedDate],
  );

  const handleDeleteLabel = useCallback(
    async (target: LabelEntry) => {
      await deleteLabelPhoto(target.id);
      setPhotoMap((prev) => {
        const copy = { ...prev };
        delete copy[target.id];
        return copy;
      });

      const remaining = reindexLabels(activeLabels.filter((item) => item.id !== target.id));
      if (user) {
        await deleteLabelInFirestore(user.uid, selectedDate, target.id, remaining);
      } else {
        setLocalLabels((prev) => [
          ...prev.filter((item) => item.dateKey !== selectedDate),
          ...remaining,
        ]);
      }
    },
    [activeLabels, user, selectedDate],
  );

  const openNewModal = () => {
    setEditingLabel(null);
    setModalOpen(true);
  };

  const openEditModal = (label: LabelEntry) => {
    setEditingLabel(label);
    setModalOpen(true);
  };

  return (
    <div id="topo" className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-12">
      <TopBar activeTab={activeTab} onSelectTab={setActiveTab} onNewLabel={openNewModal} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Workspace Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700">
            {user ? (
              <>
                <Cloud className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>
                  Sincronizado na nuvem como{' '}
                  <strong className="font-semibold text-slate-900">{user.email}</strong>
                </span>
              </>
            ) : (
              <>
                <CloudOff className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  Salvando localmente neste aparelho · Data ativa:{' '}
                  <strong className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatDateBr(selectedDate)}
                  </strong>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {authError ? (
              <span role="alert" className="text-xs text-rose-700">
                {authError}
              </span>
            ) : null}
            {syncError ? (
              <span role="alert" className="text-xs text-rose-700">
                {syncError}
              </span>
            ) : null}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3 py-1.5 min-h-[36px] text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                Sair da nuvem
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="px-3.5 py-1.5 min-h-[36px] text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Sincronizar com Google
              </button>
            )}
          </div>
        </div>

        {/* Main Workspace Content */}
        {activeTab === 'conferencia' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-3">
              <DateSidebar
                selectedDate={selectedDate}
                dateSummaries={dateSummaries}
                onSelectDate={setSelectedDate}
              />
            </div>

            <div className="lg:col-span-5">
              <LabelListPanel
                selectedDate={selectedDate}
                labels={activeLabels}
                photoMap={photoMap}
                loading={cloudLoading}
                onAddLabel={openNewModal}
                onEditLabel={openEditModal}
                onDeleteLabel={handleDeleteLabel}
                onMoveLabel={handleMoveLabel}
                onInspectPhoto={(label, url) => setLightboxData({ label, url })}
              />
            </div>

            <div className="lg:col-span-4">
              <WhatsAppExportPanel
                selectedDate={selectedDate}
                labels={activeLabels}
                photoMap={photoMap}
              />
            </div>
          </div>
        ) : activeTab === 'whatsapp' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4">
              <DateSidebar
                selectedDate={selectedDate}
                dateSummaries={dateSummaries}
                onSelectDate={setSelectedDate}
              />
            </div>
            <div className="lg:col-span-8">
              <WhatsAppExportPanel
                selectedDate={selectedDate}
                labels={activeLabels}
                photoMap={photoMap}
              />
            </div>
          </div>
        ) : (
          <DatesArchiveView
            selectedDate={selectedDate}
            dateSummaries={dateSummaries}
            onOpenDate={(dateKey) => {
              setSelectedDate(dateKey);
              setActiveTab('conferencia');
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (within 15% sticky cap) */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-t border-slate-200 grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => setActiveTab('conferencia')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'conferencia' ? 'text-slate-900 font-bold' : 'text-slate-500'
          }`}
        >
          <ListChecks className="w-5 h-5" />
          <span>Conferência</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('whatsapp')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'whatsapp' ? 'text-emerald-700 font-bold' : 'text-slate-500'
          }`}
        >
          <MessageCircle className="w-5 h-5" />
          <span>WhatsApp</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('historico')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeTab === 'historico' ? 'text-slate-900 font-bold' : 'text-slate-500'
          }`}
        >
          <Calendar className="w-5 h-5" />
          <span>Datas</span>
        </button>
      </nav>

      <LabelFormModal
        open={modalOpen}
        defaultDateKey={selectedDate}
        editingLabel={editingLabel}
        existingPhotoUrl={
          editingLabel
            ? photoMap[editingLabel.id] || editingLabel.bundledPhotoPath || ''
            : ''
        }
        onClose={() => {
          setModalOpen(false);
          setEditingLabel(null);
        }}
        onSubmit={handleSaveLabel}
      />

      <PhotoLightboxModal
        label={lightboxData?.label ?? null}
        photoUrl={lightboxData?.url ?? ''}
        onClose={() => setLightboxData(null)}
      />
    </div>
  );
}
