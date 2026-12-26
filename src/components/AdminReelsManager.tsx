import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  ISLAMIC_REEL_UNITS,
  type IslamicReelTag,
} from '../data/reels';
import {
  adminDeleteReelCard,
  adminToggleReelActive,
  adminUpsertReelCard,
  loadLiveEducationalReels,
  type ManagedEducationalReelCard,
} from '../services/reelsCms';
import { ActionButton, GlassCard, StatusAlert } from './GlassUI';

const REEL_TAGS: IslamicReelTag[] = [
  'مفتاح حفظ',
  'مقارنة سريعة',
  'فخ بكالوريا',
  'قاعدة ذهبية',
  'حكم شرعي',
  'أركان وشروط',
  'دليل شرعي',
];

interface ReelFormState {
  id?: string;
  unit: string;
  customUnit: string;
  tag: IslamicReelTag;
  title: string;
  content: string;
  evidence: string;
  tip: string;
  isActive: boolean;
  sortOrder?: number;
}

function createEmptyForm(): ReelFormState {
  return {
    unit: ISLAMIC_REEL_UNITS[0] || 'العقيدة الإسلامية وأثرها على الفرد والمجتمع',
    customUnit: '',
    tag: 'مفتاح حفظ',
    title: '',
    content: '',
    evidence: '',
    tip: '',
    isActive: true,
  };
}

export const AdminReelsManager: React.FC = () => {
  const { playFeedback } = useTheme();
  const [cards, setCards] = useState<ManagedEducationalReelCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [form, setForm] = useState<ReelFormState | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCards = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    try {
      const list = await loadLiveEducationalReels({
        includeInactive: true,
        forceRefresh,
      });
      setCards(list.filter((c) => c.subject === 'islamic'));
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCards(false);
  }, [loadCards]);

  const availableUnits = useMemo(() => {
    const merged = new Set<string>(ISLAMIC_REEL_UNITS);
    cards.forEach((c) => {
      if (c.unitLabel) merged.add(c.unitLabel);
    });
    return Array.from(merged);
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (unitFilter !== 'all' && c.unitLabel !== unitFilter) return false;
      if (tagFilter !== 'all' && c.category !== tagFilter) return false;
      if (statusFilter === 'active' && !c.isActive) return false;
      if (statusFilter === 'hidden' && c.isActive) return false;
      if (!q) return true;
      return `${c.title} ${c.body} ${c.highlight || ''} ${c.bacTip} ${c.unitLabel} ${c.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [cards, search, unitFilter, tagFilter, statusFilter]);

  const stats = useMemo(() => {
    const active = cards.filter((c) => c.isActive).length;
    const hidden = cards.length - active;
    return { total: cards.length, active, hidden };
  }, [cards]);

  const openEditForm = (card: ManagedEducationalReelCard) => {
    playFeedback('tap');
    const isKnownUnit = ISLAMIC_REEL_UNITS.includes(card.unitLabel);
    setForm({
      id: card.id,
      unit: isKnownUnit ? card.unitLabel : '__custom__',
      customUnit: isKnownUnit ? '' : card.unitLabel,
      tag: (REEL_TAGS.includes(card.category as IslamicReelTag)
        ? card.category
        : 'مفتاح حفظ') as IslamicReelTag,
      title: card.title,
      content: card.body,
      evidence: card.highlight || '',
      tip: card.bacTip || '',
      isActive: card.isActive,
      sortOrder: card.sortOrder,
    });
    setConfirmDeleteId(null);
    setAlert(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const resolvedUnit = form.unit === '__custom__' ? form.customUnit.trim() : form.unit;
    if (!resolvedUnit || !form.title.trim() || !form.content.trim()) {
      setAlert({ type: 'error', text: 'يرجى ملء الوحدة والعنوان والمحتوى الأساسي.' });
      return;
    }

    setSaving(true);
    setAlert(null);
    try {
      await adminUpsertReelCard({
        id: form.id,
        unit: resolvedUnit,
        tag: form.tag,
        title: form.title,
        content: form.content,
        evidence: form.evidence,
        tip: form.tip,
        isActive: form.isActive,
        sortOrder: form.sortOrder,
      });
      playFeedback('success');
      setForm(null);
      await loadCards(true);
      setAlert({
        type: 'success',
        text: form.id
          ? 'تم تحديث بطاقة الريلز ومزامنتها فوراً مع التلاميذ ✓'
          : 'تمت إضافة بطاقة الريلز الجديدة وظهورها فوراً للتلاميذ ✓',
      });
    } catch (err) {
      playFeedback('error');
      setAlert({ type: 'error', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (card: ManagedEducationalReelCard) => {
    playFeedback('tap');
    setAlert(null);
    try {
      await adminToggleReelActive(card, !card.isActive);
      await loadCards(true);
      setAlert({
        type: 'success',
        text: !card.isActive
          ? 'تم إظهار البطاقة للتلاميذ من جديد ✓'
          : 'تم إخفاء البطاقة مؤقتاً عن التلاميذ دون حذفها.',
      });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  const handleConfirmDelete = async (card: ManagedEducationalReelCard) => {
    playFeedback('tap');
    setAlert(null);
    try {
      await adminDeleteReelCard(card);
      setConfirmDeleteId(null);
      await loadCards(true);
      setAlert({ type: 'success', text: 'تم حذف بطاقة الريلز بنجاح.' });
    } catch (err) {
      setAlert({ type: 'error', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-3.5">
      {alert && (
        <StatusAlert
          type={alert.type}
          message={alert.text}
          onClose={() => setAlert(null)}
        />
      )}

      {/* ملخص سريع + زر الإضافة */}
      <GlassCard goldBorder className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <PlayCircle className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            <div>
              <h3 className="font-display text-sm font-extrabold">
                إدارة بطاقات ريلز العلوم الإسلامية
              </h3>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                الإجمالي: <strong>{stats.total}</strong> • نشطة:{' '}
                <strong style={{ color: 'var(--success-badge)' }}>{stats.active}</strong> • مخفية:{' '}
                <strong>{stats.hidden}</strong> • إشراف الأستاذ شارف زكرياء
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                void loadCards(true);
              }}
              className="tactile-press p-2 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="تحديث القائمة"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <ActionButton
              variant="gold"
              onClick={() => {
                playFeedback('tap');
                setForm(createEmptyForm());
                setAlert(null);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>إضافة بطاقة ريلز</span>
            </ActionButton>
          </div>
        </div>
      </GlassCard>

      {/* نموذج إضافة أو تعديل بطاقة ريلز */}
      {form && (
        <GlassCard goldBorder className="p-4 space-y-3 animate-fade-slide-up">
          <div className="flex items-center justify-between gap-2">
            <h4
              className="font-display text-sm font-extrabold"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              {form.id ? 'تعديل بطاقة ريلز' : 'إضافة بطاقة ريلز جديدة (العلوم الإسلامية)'}
            </h4>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="p-1 rounded-lg opacity-75 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold block" style={{ color: 'var(--text-secondary)' }}>
                  الوحدة / الدرس *
                </label>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {ISLAMIC_REEL_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                  <option value="__custom__">+ وحدة أو محور مخصص...</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold block" style={{ color: 'var(--text-secondary)' }}>
                  التصنيف / الوسم (Tag) *
                </label>
                <select
                  value={form.tag}
                  onChange={(e) => setForm({ ...form, tag: e.target.value as IslamicReelTag })}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {REEL_TAGS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {form.unit === '__custom__' && (
              <input
                type="text"
                required
                value={form.customUnit}
                onChange={(e) => setForm({ ...form, customUnit: e.target.value })}
                placeholder="اكتب اسم الوحدة أو المحور..."
                className="glass-input w-full rounded-xl px-3 py-2 text-xs"
              />
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--text-secondary)' }}>
                عنوان البطاقة *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="مثال: الوسائل الخمس الرسمية في البكالوريا"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--text-secondary)' }}>
                المحتوى الأساسي *
              </label>
              <textarea
                rows={3}
                required
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="الشرح المركز والمطابق للمنهاج الرسمي..."
                className="glass-input w-full rounded-xl px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--text-secondary)' }}>
                الدليل الشرعي (آية قرآنية أو حديث أو قاعدة)
              </label>
              <textarea
                rows={2}
                value={form.evidence}
                onChange={(e) => setForm({ ...form, evidence: e.target.value })}
                placeholder="مثال: ﴿وَأَحَلَّ اللَّهُ الْبَيْعَ وَحَرَّمَ الرِّبَا﴾ [البقرة: 275]"
                className="glass-input w-full rounded-xl px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold block" style={{ color: 'var(--text-secondary)' }}>
                النصيحة الذهبية للبكالوريا
              </label>
              <input
                type="text"
                value={form.tip}
                onChange={(e) => setForm({ ...form, tip: e.target.value })}
                placeholder="ملاحظة منهجية تساعد التلميذ على تفادي الأخطاء..."
                className="glass-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="rounded"
              />
              <span>إظهار البطاقة فوراً للتلاميذ (نشطة)</span>
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <ActionButton
                variant="outline"
                type="button"
                disabled={saving}
                onClick={() => setForm(null)}
              >
                <span>إلغاء</span>
              </ActionButton>
              <ActionButton variant="emerald" type="submit" disabled={saving}>
                <Save className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ ومزامنة فورية'}</span>
              </ActionButton>
            </div>
          </form>
        </GlassCard>
      )}

      {/* البحث والتصفية حسب الوحدة والتصنيف والحالة */}
      <GlassCard className="p-3.5 space-y-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 absolute right-3 top-2.5 pointer-events-none"
            style={{ color: 'var(--accent-gold)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث في عناوين أو محتوى أو أدلة بطاقات الريلز..."
            className="glass-input w-full rounded-xl pr-9 pl-3 py-2 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">جميع الوحدات ({availableUnits.length})</option>
            {availableUnits.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">جميع التصنيفات</option>
            {REEL_TAGS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'hidden')
            }
            className="glass-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">الكل ({stats.total})</option>
            <option value="active">النشطة ({stats.active})</option>
            <option value="hidden">المخفية مؤقتاً ({stats.hidden})</option>
          </select>
        </div>
      </GlassCard>

      {/* قائمة البطاقات */}
      {loading ? (
        <GlassCard className="p-6 text-center text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>جاري تحميل بطاقات الريلز...</span>
        </GlassCard>
      ) : filteredCards.length === 0 ? (
        <GlassCard className="p-6 text-center text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>
            لا توجد بطاقات تطابق معايير البحث الحالية.
          </span>
        </GlassCard>
      ) : (
        <div className="space-y-2.5">
          {filteredCards.map((card) => {
            const askingDelete = confirmDeleteId === card.id;
            return (
              <GlassCard
                key={card.id}
                goldBorder={card.isCustom}
                className="p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--accent-islamic-soft)',
                          borderColor: 'var(--accent-islamic-border)',
                          color: 'var(--accent-islamic-text)',
                        }}
                      >
                        {card.category}
                      </span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full border truncate max-w-[200px]"
                        style={{
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {card.unitLabel}
                      </span>
                      {!card.isActive && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: 'var(--warning-bg)',
                            borderColor: 'var(--warning-border)',
                            color: 'var(--warning-text)',
                          }}
                        >
                          مخفية مؤقتاً
                        </span>
                      )}
                      {card.isCustom && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-0.5"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            borderColor: 'var(--border-gold)',
                            color: 'var(--accent-gold-text)',
                          }}
                        >
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          مضافة من الأستاذ
                        </span>
                      )}
                    </div>

                    <h4 className="font-display text-sm font-extrabold leading-snug">
                      {card.title}
                    </h4>
                    <p
                      className="text-xs line-clamp-2 leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {card.body}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(card)}
                      title={card.isActive ? 'إخفاء مؤقت عن التلاميذ' : 'إظهار للتلاميذ'}
                      className="tactile-press p-1.5 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: card.isActive
                          ? 'var(--accent-islamic-text)'
                          : 'var(--warning-text)',
                      }}
                    >
                      {card.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(card)}
                      title="تعديل البطاقة"
                      className="tactile-press p-1.5 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--accent-gold-soft)',
                        borderColor: 'var(--border-gold)',
                        color: 'var(--accent-gold-text)',
                      }}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setConfirmDeleteId(askingDelete ? null : card.id);
                      }}
                      title="حذف البطاقة"
                      className="tactile-press p-1.5 rounded-lg border"
                      style={{
                        backgroundColor: 'var(--error-bg)',
                        borderColor: 'var(--error-border)',
                        color: 'var(--error-badge)',
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* نافذة تأكيد الحذف */}
                {askingDelete && (
                  <div
                    className="animate-fade-slide-up rounded-xl border p-2.5 flex items-center justify-between gap-2 flex-wrap"
                    style={{
                      backgroundColor: 'var(--error-bg)',
                      borderColor: 'var(--error-border)',
                    }}
                  >
                    <span className="text-xs font-bold" style={{ color: 'var(--error-badge)' }}>
                      هل أنت متأكد من حذف هذه البطاقة نهائياً من واجهة التلاميذ؟
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="tactile-press rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete(card)}
                        className="tactile-press rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
                        style={{ backgroundColor: '#EF4444' }}
                      >
                        تأكيد الحذف
                      </button>
                    </div>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
