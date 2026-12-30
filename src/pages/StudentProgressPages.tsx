import React, { useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileSearch,
  GraduationCap,
  KeyRound,
  Medal,
  Printer,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import { INITIAL_EXAM_GROUPS } from '../data/groups';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  StatusAlert,
} from '../components/GlassUI';
import { EncouragementsHistorySection } from '../components/TeacherEncouragementBanner';
import {
  formatArabicDate,
  formatDurationArabic,
  getGradeAppreciation,
} from '../utils/formatters';

// =========================================================
// الشاشة 9: ترتيب المتفوقين دون تكرار (Leaderboard Screen)
// =========================================================
export const LeaderboardScreen: React.FC = () => {
  const { leaderboard, student } = useApp();

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        backgroundImage="/images/portals/leaderboard-medals.webp"
        badge="لوحة الشرف والتميز • Bac 2027"
        title="ترتيب التلاميذ المتفوقين"
        subtitle="يُرتّب التلاميذ دون تكرار حسب أعلى علامة محققة، ثم المعدل العام، ثم سرعة الإنجاز"
      />

      {leaderboard.length === 0 ? (
        <GlassCard className="p-6 text-center space-y-2">
          <Trophy
            className="w-8 h-8 mx-auto"
            style={{ color: 'var(--accent-gold)' }}
          />
          <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            لوحة الشرف بانتظار أول المتنافسين!
          </p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            أتمّ أول اختبار لك الآن ليتصدّر اسمك قائمة المتفوقين.
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-2.5">
          {leaderboard.map((entry) => {
            const isTop3 = entry.rank <= 3;
            const medalStyle: React.CSSProperties =
              entry.rank === 1
                ? {
                    color: 'var(--accent-hg-text)',
                    backgroundColor: 'var(--accent-hg-soft)',
                    borderColor: 'var(--accent-hg-border)',
                  }
                : entry.rank === 2
                  ? {
                      color: 'var(--text-muted)',
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }
                  : entry.rank === 3
                    ? {
                        color: 'var(--accent-gold-text)',
                        backgroundColor: 'var(--accent-gold-soft)',
                        borderColor: 'var(--border-gold)',
                      }
                    : {
                        color: 'var(--accent-gold-text)',
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                      };

            return (
              <GlassCard
                key={entry.studentId}
                goldBorder={entry.isCurrentUser || entry.rank === 1}
                className="p-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      style={medalStyle}
                      className="w-9 h-9 rounded-xl border flex items-center justify-center font-display text-sm font-extrabold shrink-0"
                    >
                      {isTop3 ? <Medal className="w-5 h-5" /> : `#${entry.rank}`}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4
                          className="font-display text-sm font-bold truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {entry.displayName}
                        </h4>
                        {(entry.isCurrentUser || entry.studentId === student?.id) && (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                            style={{
                              background: 'var(--btn-gold-bg)',
                              color: 'var(--btn-gold-text)',
                            }}
                          >
                            أنت
                          </span>
                        )}
                      </div>
                      <p
                        className="text-[11px] truncate"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {entry.classGroup} • {entry.completedExamsCount} اختبار منجز
                      </p>
                    </div>
                  </div>

                  <div className="text-left shrink-0">
                    <div
                      className="font-display text-base font-extrabold"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      {entry.bestScore20}
                      <span
                        className="text-[11px] font-normal"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        /20
                      </span>
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      المعدل: {entry.averageScore20} •{' '}
                      {formatDurationArabic(entry.bestDurationSec)}
                    </div>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

// =========================================================
// الشاشة 10: إنجازات التلميذ وسجل المحاولات (Achievements)
// =========================================================
export const AchievementsScreen: React.FC = () => {
  const {
    student,
    stats,
    results,
    openReviewForResult,
    navigate,
  } = useApp();
  const { playFeedback } = useTheme();

  const totalCompleted = Math.max(stats.completedExams, results.length);
  const overallBestScore = results.reduce(
    (best, r) => Math.max(best, r.score20),
    stats.bestScore,
  );

  const badges = [
    {
      title: 'البداية الموفقة',
      desc: 'إتمام أول اختبار في المنصة',
      unlocked: totalCompleted >= 1,
    },
    {
      title: 'المجتهد المثابر',
      desc: 'إتمام 5 اختبارات تدريبية',
      unlocked: totalCompleted >= 5,
    },
    {
      title: 'وسام التميز (≥ 16/20)',
      desc: 'تحقيق علامة 16/20 أو أكثر',
      unlocked: overallBestScore >= 16,
    },
    {
      title: 'العلامة الكاملة (20/20)',
      desc: 'الإجابة الصحيحة على 20 سؤالاً',
      unlocked: overallBestScore >= 20,
    },
  ];

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        badge={student ? student.classGroup : 'ملف الإنجازات'}
        title={student ? student.fullName : 'سجل إنجازات التلميذ'}
        subtitle={
          student
            ? student.school
            : 'سجّل بياناتك لحفظ سجل اختباراتك وأوسمتك الدراسية'
        }
      >
        <div className="mt-3">
          <ActionButton variant="outline" onClick={() => navigate('register')}>
            <User className="w-4 h-4" />
            <span>{student ? 'تعديل البيانات الشخصية' : 'تسجيل البيانات الآن'}</span>
          </ActionButton>
        </div>
      </IslamicArchBanner>

      {/* رسائل وأوسمة تشجيع الأستاذ شارف زكرياء */}
      <EncouragementsHistorySection />

      {/* الأوسمة الدراسية */}
      <div className="space-y-2">
        <h3
          className="font-display text-sm font-bold"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          الأوسمة والشارات المحققة
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          {badges.map((b) => (
            <GlassCard
              key={b.title}
              goldBorder={b.unlocked}
              className={`p-3 ${b.unlocked ? '' : 'opacity-60'}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Award
                  className="w-4 h-4 shrink-0"
                  style={{
                    color: b.unlocked ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  }}
                />
                <span
                  className="font-display text-xs font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {b.title}
                </span>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {b.desc}
              </p>
            </GlassCard>
          ))}
        </div>
      </div>

      {/* سجل الاختبارات المنجزة */}
      <div className="space-y-2.5">
        <h3
          className="font-display text-sm font-bold"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          سجل الاختبارات السابقة ({results.length})
        </h3>

        {results.length === 0 ? (
          <GlassCard className="p-5 text-center space-y-2.5">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              لم تقم بأي اختبار بعد. ابدأ أول مجموعة تدريبية الآن!
            </p>
            <ActionButton variant="emerald" onClick={() => navigate('groups')}>
              <span>استعراض المجموعات</span>
            </ActionButton>
          </GlassCard>
        ) : (
          results.map((res) => (
            <GlassCard
              key={res.id}
              navyAccent={res.subject === 'history_geo'}
              className="p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="text-[10px] font-semibold"
                    style={{
                      color:
                        res.subject === 'history_geo'
                          ? 'var(--accent-hg-text)'
                          : 'var(--accent-gold-text)',
                    }}
                  >
                    {res.subject === 'history_geo' ? 'التاريخ والجغرافيا' : 'العلوم الإسلامية'} •{' '}
                    {formatArabicDate(res.createdAt)} • {res.certCode}
                  </span>
                  <h4
                    className="font-display text-sm font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {res.examTitle}
                  </h4>
                </div>
                <div className="text-left shrink-0">
                  <span
                    className="font-display text-base font-extrabold"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    {res.score20}/20
                  </span>
                  <span
                    className="block text-[10px] font-semibold"
                    style={{ color: 'var(--success-badge)' }}
                  >
                    {res.correctCount}/{res.totalQuestions} صحيح
                  </span>
                </div>
              </div>

              <div
                className="flex items-center justify-between pt-2 border-t text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span
                  className="inline-flex items-center gap-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                  {formatDurationArabic(res.durationSec)}
                </span>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => {
                      playFeedback('tap');
                      openReviewForResult(res);
                    }}
                    style={{ color: 'var(--accent-islamic-text)' }}
                    className="tactile-press inline-flex items-center gap-1 hover:underline font-semibold"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>التصحيح</span>
                  </button>
                  <button
                    onClick={() => {
                      playFeedback('tap');
                      navigate('certificates');
                    }}
                    style={{ color: 'var(--accent-gold-text)' }}
                    className="tactile-press inline-flex items-center gap-1 hover:underline font-semibold"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>الشهادة</span>
                  </button>
                </div>
              </div>
            </GlassCard>
          ))
        )}
      </div>
    </div>
  );
};

// =========================================================
// الشاشة 11: شهادات النجاح PDF A4 (Certificates Screen)
// =========================================================
export const CertificatesScreen: React.FC = () => {
  const { certificates, selectedCertificate, navigate } = useApp();
  const { playFeedback } = useTheme();
  const [activeCertId, setActiveCertId] = useState<string | null>(
    selectedCertificate?.id || null,
  );
  const [downloading, setDownloading] = useState(false);
  const certSheetRef = useRef<HTMLDivElement | null>(null);

  const currentCert =
    certificates.find((c) => c.id === activeCertId) || certificates[0] || null;

  const handleDownloadPdf = async () => {
    if (!certSheetRef.current || !currentCert) return;
    setDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const canvas = await html2canvas(certSheetRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#FAF8F5',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`شهادة_${currentCert.studentName}_${currentCert.certCode}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  if (!currentCert) {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <Award className="w-10 h-10 mx-auto" style={{ color: 'var(--accent-gold)' }} />
        <h3
          className="font-display text-base font-bold"
          style={{ color: 'var(--text-primary)' }}
        >
          لا توجد شهادات صادرة بعد
        </h3>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          تُصدر المنصة شهادة تقدير رقمية باسمك وقسمك تلقائياً فور إتمام أي اختبار.
        </p>
        <ActionButton variant="gold" onClick={() => navigate('groups')}>
          <span>ابدأ اختباراً للحصول على شهادتك</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const appreciation = getGradeAppreciation(currentCert.score20);

  return (
    <div className="space-y-4">
      {/* اختيار الشهادة إذا تعددت */}
      {certificates.length > 1 && (
        <div className="no-print flex items-center gap-2 overflow-x-auto pb-1">
          {certificates.map((c) => {
            const active = c.id === currentCert.id;
            return (
              <button
                key={c.id}
                onClick={() => {
                  playFeedback('tap');
                  setActiveCertId(c.id);
                }}
                style={
                  active
                    ? {
                        background: 'var(--btn-gold-bg)',
                        color: 'var(--btn-gold-text)',
                        borderColor: 'var(--border-gold)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-subtle)',
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-subtle)',
                      }
                }
                className="tactile-press shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold border transition"
              >
                {c.certCode} ({c.score20}/20)
              </button>
            );
          })}
        </div>
      )}

      {/* ورقة الشهادة الرسمية بتصميم A4 */}
      <div className="overflow-x-auto rounded-2xl shadow-2xl">
        <div
          ref={certSheetRef}
          dir="rtl"
          className="min-w-[640px] aspect-[297/210] bg-[#FAF8F5] text-[#0B192C] p-6 relative flex flex-col justify-between border-[10px] border-[#064E3B]"
        >
          {/* إطار ذهبي داخلي مزدوج */}
          <div className="absolute inset-2.5 border-2 border-[#D4AF37] pointer-events-none" />
          <div className="absolute inset-4 border border-[#064E3B]/35 pointer-events-none" />

          {/* ترويسة الشهادة */}
          <div className="relative z-10 flex items-center justify-between px-4 pt-2">
            <div className="text-right space-y-0.5">
              <p className="text-xs font-bold text-[#064E3B]">
                الجمهورية الجزائرية الديمقراطية الشعبية
              </p>
              <p className="text-[11px] font-semibold text-[#0B192C]/80">
                وزارة التربية الوطنية • مديرية التربية لولاية باتنة
              </p>
              <p className="text-[11px] font-bold text-[#9A7B1C]">
                {currentCert.schoolName}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <img
                src="/logos/school-emblem.png"
                alt="شعار الثانوية"
                className="w-14 h-14 object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <img
                src="/logos/platform-emblem.jpg"
                alt="شعار المنصة"
                className="w-14 h-14 rounded-xl object-cover border border-[#D4AF37]"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
          </div>

          {/* متن الشهادة */}
          <div className="relative z-10 text-center px-6 space-y-2 my-auto">
            <div className="inline-block px-4 py-1 rounded-full bg-[#064E3B] text-[#F3D98B] text-xs font-bold">
              منصة العلوم الإسلامية للتعليم الثانوي — إشراف الأستاذ شارف زكرياء
            </div>

            <h2 className="font-display text-3xl font-extrabold text-[#064E3B] tracking-wide">
              شَهَادَةُ تَقْدِيرٍ وَتَفَوُّقٍ
            </h2>

            <p className="text-xs text-[#0B192C]/75">
              يشهد أستاذ مادة العلوم الإسلامية أن التلميذ(ة) النجيب(ة):
            </p>

            <div className="font-display text-2xl font-extrabold text-[#0B192C] border-b-2 border-[#D4AF37] inline-block px-8 pb-1">
              {currentCert.studentName}
            </div>

            <p className="text-xs font-semibold text-[#064E3B]">
              القسم: {currentCert.studentClass}
            </p>

            <p className="text-xs sm:text-sm text-[#0B192C]/90 max-w-xl mx-auto leading-relaxed">
              قد اجتاز(ت) بنجاح <strong>«{currentCert.examTitle}»</strong> وحصل(ت) على
              علامة{' '}
              <strong className="text-[#064E3B] text-base">
                {currentCert.score20} / 20
              </strong>{' '}
              ({currentCert.percentage}%) بتقدير:{' '}
              <strong className="text-[#9A7B1C]">{appreciation.label}</strong>.
            </p>
          </div>

          {/* تذييل الشهادة والتوقيع */}
          <div className="relative z-10 flex items-end justify-between px-6 pb-2 text-xs">
            <div className="space-y-0.5 text-right">
              <p className="text-[#0B192C]/70">
                حُرّر بعين التوتة في: <strong>{formatArabicDate(currentCert.issuedAt)}</strong>
              </p>
              <p className="font-mono text-[11px] font-bold text-[#064E3B]">
                رمز التحقق: {currentCert.certCode}
              </p>
            </div>

            <div className="text-center">
              <p className="font-bold text-[#064E3B]">أستاذ المادة والمشرف على المنصة</p>
              <p className="font-display text-sm font-extrabold text-[#0B192C] mt-1">
                الأستاذ: شارف زكرياء
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* أزرار التنزيل والطباعة */}
      <div className="no-print grid grid-cols-2 gap-2.5">
        <ActionButton
          variant="gold"
          disabled={downloading}
          onClick={handleDownloadPdf}
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? 'جاري التجهيز...' : 'تنزيل شهادة PDF (A4)'}</span>
        </ActionButton>

        <ActionButton variant="emerald" onClick={() => window.print()}>
          <Printer className="w-4 h-4" />
          <span>طباعة مباشرة</span>
        </ActionButton>
      </div>
    </div>
  );
};

// =========================================================
// الشاشة 12: التعريف بالأستاذ والمنصة وبوابة الإدارة (About)
// =========================================================
export const AboutScreen: React.FC = () => {
  const { role, groups, unlockAdminWithCode, navigate } = useApp();
  const { playFeedback } = useTheme();
  const [showAdminBox, setShowAdminBox] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await unlockAdminWithCode(passcode);
    if (ok) {
      setStatusMsg({
        type: 'success',
        text: 'تم تفعيل صلاحيات الأستاذ المشرف بنجاح!',
      });
      setTimeout(() => navigate('admin_dashboard'), 600);
    } else {
      setStatusMsg({
        type: 'error',
        text: 'الرمز السري غير صحيح. يرجى التحقق والمحاولة مجدداً.',
      });
    }
  };

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        backgroundImage="/images/portals/welcome-hero.webp"
        badge="رؤية تربوية رقمية حديثة"
        title="منصة العلوم الإسلامية للتعليم الثانوي"
        subtitle="إشراف الأستاذ شارف زكرياء — السنة الأولى، الثانية، والثالثة ثانوي (جميع الشعب)"
      />

      <GlassCard className="p-4 space-y-3">
        <div
          className="flex items-center gap-2"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          <GraduationCap className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
          <h3 className="font-display text-sm font-bold">رسالة المنصة وأهدافها</h3>
        </div>
        <p
          className="text-xs sm:text-sm leading-relaxed"
          style={{ color: 'var(--text-primary)' }}
        >
          تهدف هذه المنصة التفاعلية (تعمل أوفلاين بدون إنترنت) إلى مرافقة تلاميذ الطور الثانوي (السنة الأولى، الثانية، والثالثة ثانوي) في مادة العلوم الإسلامية عبر دروس مشكولة، مخططات تفاعلية، ملخصات PDF، حوليات البكالوريا، وتحديات ذكية مبنية حصرياً على المنهاج الرسمي الجزائري.
        </p>

        <div
          className="pt-2 border-t space-y-2 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <div className="flex items-center gap-2">
            <BookOpen
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--accent-islamic)' }}
            />
            <span>
              64 درساً للسنوات الثلاث + {groups.length || INITIAL_EXAM_GROUPS.length} مجموعة تحدي تفاعلية في العلوم الإسلامية.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--accent-gold)' }}
            />
            <span>تصحيح نموذجي فوري يبيّن التعليل العلمي أو الشرعي والمرجع المعتمد.</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--accent-info-text)' }}
            />
            <span>شهادات تقدير رقمية قابلة للطباعة والتحميل بصيغة PDF A4.</span>
          </div>
        </div>
      </GlassCard>

      {/* بوابة دخول الأستاذ المشرف */}
      <GlassCard goldBorder className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div
            className="flex items-center gap-2"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            <span className="font-display text-sm font-bold">فضاء الأستاذ المشرف</span>
          </div>

          {role === 'admin' ? (
            <ActionButton
              variant="gold"
              onClick={() => navigate('admin_dashboard')}
            >
              <span>فتح لوحة التحكم</span>
            </ActionButton>
          ) : (
            <button
              onClick={() => {
                playFeedback('tap');
                setShowAdminBox((v) => !v);
              }}
              style={{ color: 'var(--accent-gold-text)' }}
              className="tactile-press text-xs hover:underline font-semibold"
            >
              {showAdminBox ? 'إخفاء' : 'تسجيل دخول الأستاذ'}
            </button>
          )}
        </div>

        {showAdminBox && role !== 'admin' && (
          <form onSubmit={handleUnlock} className="space-y-2.5 pt-2">
            {statusMsg && (
              <StatusAlert
                type={statusMsg.type}
                message={statusMsg.text}
                onClose={() => setStatusMsg(null)}
              />
            )}
            <div className="relative">
              <KeyRound
                className="w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type={showPasscode ? 'text' : 'password'}
                dir="ltr"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="current-password"
                spellCheck={false}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="أدخل رمز الأستاذ السري..."
                className="glass-input w-full rounded-xl pr-10 pl-10 py-2.5 text-sm text-left"
              />
              <button
                type="button"
                onClick={() => setShowPasscode((v) => !v)}
                aria-label={showPasscode ? 'إخفاء الرمز السري' : 'إظهار الرمز السري'}
                className="absolute left-3 top-2.5 p-1 opacity-80 hover:opacity-100"
                style={{ color: 'var(--text-secondary)' }}
              >
                {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <ActionButton type="submit" variant="gold" fullWidth>
              <span>تفعيل لوحة تحكم الأستاذ</span>
            </ActionButton>
          </form>
        )}
      </GlassCard>
    </div>
  );
};