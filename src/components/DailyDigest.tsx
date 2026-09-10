"use client";

import { useState, useRef, useCallback } from "react";
import { Todo } from "@/types/todo";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  Sparkles,
  X,
  Loader2,
  Download,
  Copy,
  FileText,
  Check,
  Share2,
} from "lucide-react";
import { consumeAiCall, openUpgrade } from "@/lib/subscriptionStore";
import { getFreeAiLimit } from "@/lib/systemConfigStore";

interface DailyDigestProps {
  todos: Todo[];
  stats: { total: number; completed: number; active: number; progress: number };
  streak?: number;
  totalXP?: number;
  level?: number;
}

function parseMarkdownToHTML(md: string): string {
  let html = md
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-bold text-white/95 mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold text-white mb-3">$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold text-white">$1</strong>')
    .replace(/_(.+?)_/g, '<em class="text-white/60 italic">$1</em>')
    .replace(/^- (.+)$/gm, '<li class="mr-4 mb-1 text-white/80 text-sm list-disc">$1</li>')
    .replace(/^---$/gm, '<hr class="border-white/10 my-4" />')
    .replace(/^\*([^*]+)\*$/gm, '<p class="text-white/50 text-xs italic mt-2">$1</p>')
    .replace(/\n\n/g, '<br/>');

  html = html.replace(/(<li[^>]*>.*<\/li>)+/g, (match) => {
    return `<ul class="mb-2">${match}</ul>`;
  });

  return html;
}

export const DailyDigest = ({
  todos,
  stats,
  streak,
  totalXP,
  level,
}: DailyDigestProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [digest, setDigest] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [exported, setExported] = useState<"image" | "pdf" | null>(null);
  const digestRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const generateDigest = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    if (consumeAiCall() === "limited") {
      setError(`وصلت إلى الحد الأقصى للمكالمات المجانية — ${getFreeAiLimit()} مكالمة.`);
      setIsLoading(false);
      openUpgrade("unlimited_ai");
      return;
    }

    try {
      const response = await fetch("/api/digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ todos, stats, streak, totalXP, level }),
      });

      if (!response.ok) throw new Error("حدث خطأ أثناء إنشاء التقرير");

      const data = await response.json();
      setDigest(data.digest);
    } catch (err) {
      setError(err instanceof Error ? err.message : "حدث خطأ غير متوقع");
    } finally {
      setIsLoading(false);
    }
  }, [todos, stats, streak, totalXP, level]);

  const handleOpen = () => {
    setIsOpen(true);
    if (!digest) {
      generateDigest();
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(digest);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = digest;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExportImage = async () => {
    if (!cardRef.current) return;
    setExported("image");

    try {
      const dataUrl = await toPng(cardRef.current, {
        backgroundColor: "#0f172a",
        pixelRatio: 2,
        style: {
          borderRadius: "16px",
        },
      });

      const link = document.createElement("a");
      link.download = `daily-digest-${new Date().toISOString().split("T")[0]}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Export image error:", err);
    } finally {
      setTimeout(() => setExported(null), 2000);
    }
  };

  const handleExportPDF = async () => {
    if (!cardRef.current) return;
    setExported("pdf");

    try {
      const dataUrl = await toPng(cardRef.current, {
        backgroundColor: "#0f172a",
        pixelRatio: 2,
      });

      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgRatio = img.width / img.height;
      const pdfImgWidth = pdfWidth - 20;
      const pdfImgHeight = pdfImgWidth / imgRatio;

      pdf.addImage(dataUrl, "PNG", 10, 10, pdfImgWidth, pdfImgHeight);
      pdf.save(`daily-digest-${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (err) {
      console.error("Export PDF error:", err);
    } finally {
      setTimeout(() => setExported(null), 2000);
    }
  };

  const handleRegenerate = () => {
    setDigest("");
    generateDigest();
  };

  const today = new Date();
  const dateStr = today.toLocaleDateString("ar-SA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      {/* Trigger Button */}
      <button
        onClick={handleOpen}
        className="flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 bg-gradient-to-l from-purple-500 to-indigo-600 text-white rounded-xl text-sm font-medium hover:from-purple-600 hover:to-indigo-700 transition-all duration-300 shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40"
      >
        <Sparkles className="w-4 h-4" />
        <span>تقرير الإنجاز اليومي</span>
      </button>

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fadeIn"
            onClick={() => setIsOpen(false)}
          />

          {/* Modal Content */}
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-fadeIn">
            <div
              ref={cardRef}
              className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-2xl border border-white/10 shadow-2xl shadow-purple-500/10"
            >
              {/* Header */}
              <div className="relative p-6 pb-4 border-b border-white/10">
                {/* Decorative glow */}
                <div className="absolute -top-12 -right-12 w-32 h-32 bg-purple-500/15 rounded-full blur-3xl" />
                <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-indigo-500/10 rounded-full blur-3xl" />

                <div className="flex items-start justify-between relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-lg">
                      <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        تقرير الإنجاز اليومي
                      </h2>
                      <p className="text-xs text-white/50 mt-0.5">{dateStr}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="p-2 rounded-lg hover:bg-white/10 transition-colors text-white/60 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Stats pills */}
                <div className="flex flex-wrap gap-2 mt-4 relative z-10">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
                    <div className="w-2 h-2 rounded-full bg-teal-400" />
                    <span className="text-xs text-white/70">
                      مكتملة: <span className="font-bold text-teal-400">{stats.completed}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
                    <div className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-xs text-white/70">
                      نشطة: <span className="font-bold text-amber-400">{stats.active}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
                    <div className="w-2 h-2 rounded-full bg-purple-400" />
                    <span className="text-xs text-white/70">
                      نسبة الإنجاز: <span className="font-bold text-purple-400">{stats.progress}%</span>
                    </span>
                  </div>
                  {streak !== undefined && streak > 0 && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 rounded-full border border-white/10">
                      <span className="text-xs">🔥</span>
                      <span className="text-xs text-white/70">
                        سلسلة: <span className="font-bold text-orange-400">{streak} يوم</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Digest Content */}
              <div ref={digestRef} className="p-6 min-h-[200px]">
                {isLoading && (
                  <div className="flex flex-col items-center justify-center py-12 gap-4">
                    <div className="relative">
                      <Loader2 className="w-10 h-10 text-purple-400 animate-spin" />
                      <div className="absolute inset-0 w-10 h-10 bg-purple-500/20 rounded-full blur-xl" />
                    </div>
                    <div className="text-center">
                      <p className="text-white/80 text-sm font-medium">
                        جاري إعداد تقريرك الذكي...
                      </p>
                      <p className="text-white/40 text-xs mt-1">
                        نحلل إنجازاتك اليومية
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="text-center py-8">
                    <p className="text-red-400 text-sm mb-3">{error}</p>
                    <button
                      onClick={handleRegenerate}
                      className="px-4 py-2 bg-white/10 hover:bg-white/15 rounded-lg text-white/80 text-sm transition-colors"
                    >
                      حاول مرة أخرى
                    </button>
                  </div>
                )}

                {!isLoading && !error && digest && (
                  <div
                    className="text-sm leading-relaxed text-white/80 whitespace-pre-wrap"
                    dangerouslySetInnerHTML={{ __html: parseMarkdownToHTML(digest) }}
                  />
                )}
              </div>

              {/* Export Actions */}
              {!isLoading && digest && (
                <div className="p-6 pt-0">
                  <div className="flex flex-wrap gap-2 pt-4 border-t border-white/10">
                    <button
                      onClick={handleExportImage}
                      disabled={exported === "image"}
                      className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs font-medium transition-all duration-300 disabled:opacity-50"
                    >
                      {exported === "image" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{exported === "image" ? "تم التحميل!" : "تحميل كصورة"}</span>
                    </button>

                    <button
                      onClick={handleCopyMarkdown}
                      className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl text-xs font-medium transition-all duration-300 ${
                        copied
                          ? "bg-blue-500/15 border-blue-500/30 text-blue-300"
                          : "bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-300"
                      }`}
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copied ? "تم النسخ!" : "نسخ كنص"}</span>
                    </button>

                    <button
                      onClick={handleExportPDF}
                      disabled={exported === "pdf"}
                      className="flex items-center gap-2 px-4 py-2.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-300 text-xs font-medium transition-all duration-300 disabled:opacity-50"
                    >
                      {exported === "pdf" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      <span>{exported === "pdf" ? "تم التحميل!" : "تحميل PDF"}</span>
                    </button>

                    <button
                      onClick={handleRegenerate}
                      className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white/60 text-xs font-medium transition-all duration-300"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>إعادة التوليد</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
