import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  GitBranch,
  ImagePlus,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { ActionButton, GlassCard, StatusAlert } from './GlassUI';
import { InteractiveMindMap } from './InteractiveMindMap';
import { RichIslamicText } from './RichIslamicContent';
import {
  ISLAMIC_LEVELS,
  TERM_LABELS,
  loadIslamicLevelLessons,
  normalizeArabicSearch,
} from '../data/islamic';
import {
  adminDeleteCurriculumLesson,
  adminResetCurriculumLesson,
  adminUploadMindmapImage,
  adminUpsertCurriculumLesson,
} from '../services/curriculumCms';
import type {
  IslamicBlock,
  IslamicCurriculumLesson,
  IslamicMindMapBranch,
  IslamicSection,
  StudyLevel,
  StudyTerm,
} from '../types/islamicLibrary';

interface DraftSection {
  title: string;
  subtitle: string;
  content: string;
}

function lessonToDraftSections(lesson: IslamicCurriculumLesson): DraftSection[] {
  if (lesson.lesson.kind === 'blocks' && Array.isArray(lesson.lesson.blocks)) {
    return lesson.lesson.blocks.map((b) => ({
      title: b.title || '',
      subtitle: '',
      content: (b.lines || []).join('\n'),
    }));
  }
  if (Array.isArray(lesson.lesson.sections)) {
    return lesson.lesson.sections.map((s) => ({
      title: s.title || '',
      subtitle: s.subtitle || '',
      content: s.content || '',
    }));
  }
  return [];
}

function draftSectionsToLessonData(
  original: IslamicCurriculumLesson,
  title: string,
  field: string,
  subtitle: string,
  draftSections: DraftSection[],
): IslamicCurriculumLesson['lesson'] {
  if (original.lesson.kind === 'blocks') {
    const blocks: IslamicBlock[] = draftSections
      .filter((s) => s.title.trim() || s.content.trim())
      .map((s) => ({
        title: s.title.trim(),
        lines: s.content
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      }));
    return {
      ...original.lesson,
      kind: 'blocks',
      title,
      fullTitle: title,
      field: field.trim() || undefined,
      subtitle: subtitle.trim() || undefined,
      blocks,
    };
  }

  const sections: IslamicSection[] = draftSections
    .filter((s) => s.title.trim() || s.content.trim())
    .map((s) => ({
      title: s.title.trim(),
      subtitle: s.subtitle.trim() || undefined,
      content: s.content.trim(),
    }));
  return {
    ...original.lesson,
    kind: 'sections',
    title,
    fullTitle: title,
    field: field.trim() || undefined,
    subtitle: subtitle.trim() || undefined,
    sections,
  };
}

export const AdminCurriculumManager: React.FC = () => {
  const { playFeedback } = useTheme();
  const [selectedLevel, setSelectedLevel] = useState<StudyLevel>(3);
  const [lessons, setLessons] = useState<IslamicCurriculumLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Active editor state: edit either 'lesson' content or 'mindmap'
  const [editorMode, setEditorMode] = useState<'none' | 'lesson' | 'mindmap'>('none');
  const [editingLesson, setEditingLesson] = useState<IslamicCurriculumLesson | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Lesson editor fields
  const [draftTitle, setDraftTitle] = useState('');
  const [draftTerm, setDraftTerm] = useState<StudyTerm>(1);
  const [draftField, setDraftField] = useState('');
  const [draftSubtitle, setDraftSubtitle] = useState('');
  const [draftSections, setDraftSections] = useState<DraftSection[]>([]);

  // Mindmap editor fields
  const [draftBranches, setDraftBranches] = useState<IslamicMindMapBranch[]>([]);
  const [draftMindmapImage, setDraftMindmapImage] = useState<string>('');

  const loadLevel = useCallback(
    async (force = false) => {
      setLoading(true);
      try {
        const list = await loadIslamicLevelLessons(selectedLevel, { forceRefresh: force });
        setLessons(list);
      } catch (err) {
        setNotice({ type: 'error', text: (err as Error).message });
      } finally {
        setLoading(false);
      }
    },
    [selectedLevel],
  );

  useEffect(() => {
    void loadLevel(false);
    setEditorMode('none');
    setEditingLesson(null);
  }, [loadLevel]);

  const filteredLessons = useMemo(() => {
    const q = normalizeArabicSearch(search);
    if (!q) return lessons;
    return lessons.filter((l) =>
      normalizeArabicSearch(`${l.id} ${l.display} ${l.title}`).includes(q),
    );
  }, [lessons, search]);

  const openLessonEditor = (lesson: IslamicCurriculumLesson) => {
    playFeedback('tap');
    setEditingLesson(lesson);
    setDraftTitle(lesson.lesson.fullTitle || lesson.lesson.title || lesson.display);
    setDraftTerm(lesson.term);
    setDraftField(lesson.lesson.field || '');
    setDraftSubtitle(lesson.lesson.subtitle || '');
    setDraftSections(lessonToDraftSections(lesson));
    setShowPreview(false);
    setEditorMode('lesson');
    setNotice(null);
  };

  const openNewLessonEditor = () => {
    playFeedback('tap');
    const nextId = lessons.reduce((max, l) => Math.max(max, l.id), 0) + 1;
    const fresh: IslamicCurriculumLesson = {
      id: nextId,
      level: selectedLevel,
      term: 1,
      title: `${nextId}. درس جديد`,
      display: `${nextId}. درس جديد`,
      lesson: {
        kind: 'sections',
        title: `${nextId}. درس جديد`,
        fullTitle: `${nextId}. درس جديد`,
        sections: [{ title: '1. تعريف ومفهوم', content: '' }],
      },
      mindMapTree: [{ title: 'المحور الأول', subItems: ['عنصر فرعي 1'] }],
    };
    openLessonEditor(fresh);
  };

  const openMindmapEditor = (lesson: IslamicCurriculumLesson) => {
    playFeedback('tap');
    setEditingLesson(lesson);
    setDraftBranches(
      (lesson.mindMapTree || []).map((b) => ({
        title: b.title,
        subItems: [...(b.subItems || [])],
      })),
    );
    setDraftMindmapImage(lesson.mindmapImage || '');
    setShowPreview(false);
    setEditorMode('mindmap');
    setNotice(null);
  };

  const handleSaveLesson = async () => {
    if (!editingLesson || !draftTitle.trim() || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const cleanTitle = draftTitle.trim();
      const updatedLesson: IslamicCurriculumLesson = {
        ...editingLesson,
        level: selectedLevel,
        term: draftTerm,
        title: cleanTitle,
        display: cleanTitle,
        lesson: draftSectionsToLessonData(
          editingLesson,
          cleanTitle,
          draftField,
          draftSubtitle,
          draftSections,
        ),
      };
      const res = await adminUpsertCurriculumLesson(updatedLesson);
      await loadLevel(true);
      setEditorMode('none');
      setEditingLesson(null);
      setNotice({
        type: 'success',
        text: res.syncedToCloud
          ? 'تم حفظ الدرس ومزامنته فورياً لجميع التلاميذ عبر Supabase.'
          : 'تم حفظ الدرس وتحديثه فورياً في الواجهة المحلية.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMindmap = async () => {
    if (!editingLesson || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const cleanBranches = draftBranches
        .map((b) => ({
          title: b.title.trim(),
          subItems: b.subItems.map((s) => s.trim()).filter(Boolean),
        }))
        .filter((b) => b.title.length > 0);

      const updatedLesson: IslamicCurriculumLesson = {
        ...editingLesson,
        level: selectedLevel,
        mindMapTree: cleanBranches,
        mindmapImage: draftMindmapImage.trim() || '',
      };
      if (!draftMindmapImage.trim()) {
        // Explicit empty string signals override deletion of mindmapImage in applyCurriculumOverrides
        updatedLesson.mindmapImage = '';
      }

      const res = await adminUpsertCurriculumLesson(updatedLesson);
      await loadLevel(true);
      setEditorMode('none');
      setEditingLesson(null);
      setNotice({
        type: 'success',
        text: res.syncedToCloud
          ? 'تم حفظ المخطط الذهني ونشره فورياً لجميع التلاميذ.'
          : 'تم حفظ المخطط الذهني وتحديثه فورياً.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingLesson) return;
    setUploadingImg(true);
    setNotice(null);
    try {
      const res = await adminUploadMindmapImage({
        level: selectedLevel,
        lessonId: editingLesson.id,
        file,
      });
      setDraftMindmapImage(res.imageUrl);
      setNotice({
        type: 'success',
        text: res.uploadedToStorage
          ? 'تم رفع صورة المخطط إلى Supabase Storage بنجاح. اضغط «حفظ المخطط» للنشر.'
          : 'تم تجهيز الصورة محلياً. اضغط «حفظ المخطط» لتطبيقها.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: (err as Error).message });
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleDeleteLesson = async (lesson: IslamicCurriculumLesson) => {
    if (!window.confirm(`هل تريد حذف الدرس «${lesson.display}» من واجهة التلاميذ؟`)) return;
    try {
      playFeedback('tap');
      await adminDeleteCurriculumLesson(selectedLevel, lesson.id);
      await loadLevel(true);
      setNotice({ type: 'success', text: `تم حذف «${lesson.display}» وتحديث قائمة التلاميذ.` });
    } catch (err) {
      setNotice({ type: 'error', text: (err as Error).message });
    }
  };

  const handleResetLesson = async (lesson: IslamicCurriculumLesson) => {
    try {
      playFeedback('tap');
      await adminResetCurriculumLesson(selectedLevel, lesson.id);
      await loadLevel(true);
      setNotice({ type: 'success', text: `تمت استعادة النسخة الأصلية للدرس «${lesson.display}».` });
    } catch (err) {
      setNotice({ type: 'error', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-3.5">
      {notice && (
        <StatusAlert
          type={notice.type}
          message={notice.text}
          onClose={() => setNotice(null)}
        />
      )}

      {/* اختيار المستوى */}
      <div className="grid grid-cols-3 gap-1.5">
        {ISLAMIC_LEVELS.map((lvl) => {
          const active = selectedLevel === lvl.level;
          return (
            <button
              key={lvl.level}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSelectedLevel(lvl.level);
              }}
              style={
                active
                  ? {
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                      borderColor: 'var(--accent-islamic-border)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
              className="tactile-press py-2 px-2 rounded-xl border text-xs font-extrabold transition"
            >
              {lvl.shortTitle}
            </button>
          );
        })}
      </div>

      {/* محرر الدرس (مع معاينة فورية) */}
      {editorMode === 'lesson' && editingLesson && (
        <GlassCard goldBorder className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4
              className="font-display text-sm font-extrabold flex items-center gap-1.5"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              <BookOpen className="w-4 h-4" />
              <span>تحرير الدرس (الوحدة {editingLesson.id})</span>
            </h4>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setShowPreview((v) => !v);
                }}
                className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: showPreview
                    ? 'var(--accent-islamic-soft)'
                    : 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--text-primary)',
                }}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showPreview ? 'العودة للتحرير' : 'معاينة فورية'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorMode('none');
                  setEditingLesson(null);
                }}
                className="p-1.5 rounded-lg border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showPreview ? (
            <div className="space-y-2.5 pt-1">
              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                }}
              >
                <div className="text-[11px] font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                  {TERM_LABELS[draftTerm]} {draftField ? `• ${draftField}` : ''}
                </div>
                <div className="font-display text-sm font-extrabold">{draftTitle}</div>
                {draftSubtitle && (
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {draftSubtitle}
                  </div>
                )}
              </div>
              {draftSections.map((sec, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border p-3 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {sec.title && (
                    <h5
                      className="font-display text-xs sm:text-sm font-bold pr-2 border-r-4"
                      style={{
                        borderRightColor: 'var(--accent-islamic)',
                        color: 'var(--accent-islamic-text)',
                      }}
                    >
                      {sec.title}
                    </h5>
                  )}
                  <RichIslamicText text={sec.content} />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="عنوان الدرس الكامل"
                  className="glass-input sm:col-span-2 rounded-xl px-3 py-2 text-xs font-bold"
                />
                <select
                  value={draftTerm}
                  onChange={(e) => setDraftTerm(Number(e.target.value) as StudyTerm)}
                  className="glass-input rounded-xl px-3 py-2 text-xs"
                >
                  <option value={1}>الفصل الأول</option>
                  <option value={2}>الفصل الثاني</option>
                  <option value={3}>الفصل الثالث</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draftField}
                  onChange={(e) => setDraftField(e.target.value)}
                  placeholder="الميدان (اختياري: القرآن الكريم، العقيدة، الفقه...)"
                  className="glass-input rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={draftSubtitle}
                  onChange={(e) => setDraftSubtitle(e.target.value)}
                  placeholder="وصف مختصر أو كفاءة مستهدفة (اختياري)"
                  className="glass-input rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: 'var(--accent-islamic-text)' }}>
                    عناصر ومقاطع الدرس ({draftSections.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSections((prev) => [
                        ...prev,
                        { title: `عنصر ${prev.length + 1}`, subtitle: '', content: '' },
                      ])
                    }
                    className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--accent-islamic-soft)',
                      borderColor: 'var(--accent-islamic-border)',
                      color: 'var(--accent-islamic-text)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة عنصر / فقرة</span>
                  </button>
                </div>

                {draftSections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border p-2.5 space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.title}
                        onChange={(e) =>
                          setDraftSections((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, title: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="عنوان العنصر أو السند"
                        className="glass-input flex-1 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSections((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--error-badge)' }}
                        title="حذف هذا العنصر"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={4}
                      value={sec.content}
                      onChange={(e) =>
                        setDraftSections((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, content: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="محتوى العنصر (ضع الآيات بين ﴿ ﴾ والأحاديث بين « » للتنسيق المميّز)"
                      className="glass-input w-full rounded-lg px-2.5 py-2 text-xs leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <ActionButton
              variant="emerald"
              fullWidth
              disabled={saving}
              onClick={handleSaveLesson}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? 'جاري الحفظ...' : 'حفظ ونشر فوري للتلاميذ'}</span>
            </ActionButton>
          </div>
        </GlassCard>
      )}

      {/* محرر المخطط الذهني (تفاعلي + رفع صورة إلى Supabase Storage) */}
      {editorMode === 'mindmap' && editingLesson && (
        <GlassCard goldBorder className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4
              className="font-display text-sm font-extrabold flex items-center gap-1.5"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              <GitBranch className="w-4 h-4" />
              <span>إدارة المخطط الذهني — {editingLesson.display}</span>
            </h4>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setShowPreview((v) => !v);
                }}
                className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold"
                style={{
                  backgroundColor: showPreview
                    ? 'var(--accent-islamic-soft)'
                    : 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-gold)',
                }}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showPreview ? 'التحرير' : 'معاينة المخطط'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorMode('none');
                  setEditingLesson(null);
                }}
                className="p-1.5 rounded-lg border"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showPreview ? (
            <InteractiveMindMap
              title={editingLesson.display}
              level={selectedLevel}
              branches={draftBranches}
              compact
            />
          ) : (
            <div className="space-y-3">
              {/* رفع أو حذف صورة مخطط اختيارية (Supabase Storage) */}
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                    صورة المخطط (اختياري — تُرفع إلى Supabase Storage)
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      className="tactile-press cursor-pointer inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                      style={{
                        background: 'var(--btn-gold-bg)',
                        color: 'var(--btn-gold-text)',
                      }}
                    >
                      {uploadingImg ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingImg ? 'جاري الرفع...' : 'رفع صورة مخطط'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadImageFile}
                        className="hidden"
                      />
                    </label>
                    {draftMindmapImage && (
                      <button
                        type="button"
                        onClick={() => setDraftMindmapImage('')}
                        className="tactile-press text-[11px] font-bold px-2 py-1 rounded-lg border"
                        style={{
                          borderColor: 'var(--error-border)',
                          color: 'var(--error-badge)',
                        }}
                      >
                        حذف الصورة
                      </button>
                    )}
                  </div>
                </div>
                {draftMindmapImage ? (
                  <div className="rounded-lg overflow-hidden border bg-white max-h-40 flex items-center justify-center">
                    <img
                      src={draftMindmapImage}
                      alt="معاينة المخطط"
                      className="max-h-40 w-auto object-contain"
                    />
                  </div>
                ) : (
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    بدون صورة حالياً — سيُعرض المخطط التفاعلي المبني بالكود مع وضع «اختبر حفظك».
                  </p>
                )}
              </div>

              {/* تحرير الفروع التفاعلية */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: 'var(--accent-islamic-text)' }}>
                    المحاور والفروع التفاعلية ({draftBranches.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftBranches((prev) => [
                        ...prev,
                        { title: `المحور ${prev.length + 1}`, subItems: ['عنصر فرعي جديد'] },
                      ])
                    }
                    className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--accent-islamic-soft)',
                      borderColor: 'var(--accent-islamic-border)',
                      color: 'var(--accent-islamic-text)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة محور</span>
                  </button>
                </div>

                {draftBranches.map((br, bIdx) => (
                  <div
                    key={bIdx}
                    className="rounded-xl border p-2.5 space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={br.title}
                        onChange={(e) =>
                          setDraftBranches((prev) =>
                            prev.map((item, i) =>
                              i === bIdx ? { ...item, title: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="عنوان المحور الرئيسي"
                        className="glass-input flex-1 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftBranches((prev) => prev.filter((_, i) => i !== bIdx))
                        }
                        className="p-1.5 rounded-lg"
                        style={{ color: 'var(--error-badge)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={(br.subItems || []).join('\n')}
                      onChange={(e) =>
                        setDraftBranches((prev) =>
                          prev.map((item, i) =>
                            i === bIdx
                              ? { ...item, subItems: e.target.value.split('\n') }
                              : item,
                          ),
                        )
                      }
                      placeholder="اكتب كل عنصر فرعي في سطر مستقل..."
                      className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <ActionButton
            variant="emerald"
            fullWidth
            disabled={saving}
            onClick={handleSaveMindmap}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{saving ? 'جاري الحفظ...' : 'حفظ المخطط ونشره فوراً للتلاميذ'}</span>
          </ActionButton>
        </GlassCard>
      )}

      {/* شريط الإضافة والبحث */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute right-3 top-2.5 pointer-events-none"
            style={{ color: 'var(--accent-gold)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن درس لتعديله أو تعديل مخططه..."
            className="glass-input w-full rounded-xl pr-9 pl-3 py-2 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={openNewLessonEditor}
          className="tactile-press inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shrink-0"
          style={{
            background: 'var(--btn-gold-bg)',
            color: 'var(--btn-gold-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          <span>إضافة درس جديد</span>
        </button>
      </div>

      {/* قائمة الدروس القابلة للإدارة الفورية */}
      {loading ? (
        <GlassCard className="p-6 text-center text-xs">
          <span style={{ color: 'var(--text-secondary)' }}>جاري تحميل الدروس...</span>
        </GlassCard>
      ) : (
        <div className="space-y-2">
          {filteredLessons.map((lesson) => (
            <GlassCard key={lesson.id} className="p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-xs sm:text-sm font-bold truncate">
                    {lesson.display}
                  </div>
                  <div className="text-[11px] flex flex-wrap items-center gap-2 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    <span>{TERM_LABELS[lesson.term]}</span>
                    <span>• {(lesson.mindMapTree || []).length} محاور تفاعلية</span>
                    {lesson.mindmapImage && (
                      <span style={{ color: 'var(--accent-islamic-text)' }}>• صورة مخطط مرفقة</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => openLessonEditor(lesson)}
                  className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-islamic-soft)',
                    borderColor: 'var(--accent-islamic-border)',
                    color: 'var(--accent-islamic-text)',
                  }}
                >
                  <Edit3 className="w-3 h-3" />
                  <span>تعديل الدرس</span>
                </button>

                <button
                  type="button"
                  onClick={() => openMindmapEditor(lesson)}
                  className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-gold-soft)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--accent-gold-text)',
                  }}
                >
                  <GitBranch className="w-3 h-3" />
                  <span>المخطط الذهني</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleResetLesson(lesson)}
                  className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                  title="استعادة النسخة الافتراضية"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>استعادة</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteLesson(lesson)}
                  className="tactile-press inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold mr-auto"
                  style={{
                    borderColor: 'var(--error-border)',
                    color: 'var(--error-badge)',
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>حذف</span>
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
};
