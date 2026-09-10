"use client";

import { useMemo, useRef, useState } from "react";
import { Todo } from "@/types/todo";
import { UserSettings } from "@/hooks/useSettings";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { canUse, openUpgrade } from "@/lib/subscriptionStore";
import {
  FileText,
  Download,
  Loader2,
  Search,
  CalendarRange,
  CheckCircle2,
  DollarSign,
  Clock,
  User,
  Landmark,
} from "lucide-react";

interface InvoiceGeneratorProps {
  todos: Todo[];
  settings: UserSettings;
}

const formatDecimalHours = (seconds: number): string =>
  (seconds / 3600).toFixed(2);

const formatDate = (iso: string): string => {
  try {
    return new Date(iso).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
};

export const InvoiceGenerator = ({
  todos,
  settings,
}: InvoiceGeneratorProps) => {
  const [clientFilter, setClientFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const invoiceRef = useRef<HTMLDivElement>(null);

  const clientNames = useMemo(() => {
    const names = new Set<string>();
    todos.forEach((todo) => {
      if (todo.client_name && todo.client_name.trim()) {
        names.add(todo.client_name.trim());
      }
    });
    return Array.from(names).sort();
  }, [todos]);

  const clientsCount = useMemo(() => {
    const map = new Map<string, number>();
    todos.forEach((todo) => {
      if (!todo.client_name) return;
      const key = todo.client_name.trim();
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [todos]);

  const invoiceTasks = useMemo(() => {
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return todos
      .filter((todo) => todo.is_completed)
      .filter((todo) => (todo.hourly_rate || 0) > 0)
      .filter((todo) => !clientFilter || todo.client_name === clientFilter)
      .filter((todo) => {
        const created = new Date(todo.created_at).getTime();
        if (from !== null && created < from) return false;
        if (to !== null && created > to) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
  }, [todos, clientFilter, dateFrom, dateTo]);

  const totals = useMemo(() => {
    const totalSeconds = invoiceTasks.reduce(
      (sum, todo) => sum + (todo.total_seconds_worked || 0),
      0
    );
    const totalHours = invoiceTasks.reduce(
      (sum, todo) =>
        sum + (todo.total_seconds_worked || 0) / 3600,
      0
    );
    const totalAmount = invoiceTasks.reduce(
      (sum, todo) =>
        sum + ((todo.total_seconds_worked || 0) / 3600) * (todo.hourly_rate || 0),
      0
    );
    return {
      totalSeconds,
      totalHours,
      totalAmount,
      taskCount: invoiceTasks.length,
    };
  }, [invoiceTasks]);

  const providerName = settings.displayName.trim() || "rootsec";
  const providerUsername = settings.username || "rootsec";
  const invoiceId = useMemo(() => {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return `INV-${datePart}-${String(invoiceTasks.length + 1).padStart(3, "0")}`;
  }, [invoiceTasks.length]);

  const selectedClientName =
    clientFilter || (invoiceTasks[0]?.client_name ?? "") || "عميل عام";

  const handleResetFilters = () => {
    setClientFilter("");
    setDateFrom("");
    setDateTo("");
    setExportError(null);
  };

  const handleExportPDF = async () => {
    if (!canUse("invoice")) {
      openUpgrade("invoice");
      return;
    }
    if (!invoiceRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    setExported(false);

    try {
      const dataUrl = await toPng(invoiceRef.current, {
        backgroundColor: "#0b1020",
        pixelRatio: 2,
        style: {
          borderRadius: "0px",
        },
      });

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("فشل تحميل صورة الفاتورة"));
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgRatio = img.width / img.height;
      const pdfImgWidth = pdfWidth - 0;
      const pdfImgHeight = pdfImgWidth / imgRatio;

      if (pdfImgHeight > pdfHeight) {
        // Multi-page fallback: fit width and slide across vertically
        let remainingHeight = pdfImgHeight;
        let offsetY = 0;
        let pageIndex = 0;
        while (remainingHeight > 0) {
          const sliceHeight = Math.min(pdfHeight, remainingHeight);
          pdf.addImage(
            dataUrl,
            "PNG",
            0,
            offsetY,
            pdfImgWidth,
            pdfImgHeight
          );
          remainingHeight -= sliceHeight;
          offsetY -= pdfHeight;
          pageIndex += 1;
          if (remainingHeight > 0) pdf.addPage();
        }
      } else {
        pdf.addImage(dataUrl, "PNG", 0, 0, pdfImgWidth, pdfImgHeight);
      }

      pdf.save(`${invoiceId.replace(/-/g, "_")}.pdf`);
      setExported(true);
      setTimeout(() => setExported(false), 2500);
    } catch (err) {
      console.error("Invoice export error:", err);
      setExportError(
        err instanceof Error ? err.message : "حدث خطأ أثناء تصدير الفاتورة"
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-5 border border-gray-200 dark:border-slate-700/50">
        <div className="flex flex-wrap items-end gap-4">
          {/* Client filter */}
          <div className="flex-1 min-w-[180px]">
            <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
              <User className="w-3.5 h-3.5" />
              العميل
            </label>
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white text-sm focus:ring-2 focus:ring-teal-500/50 transition-all"
            >
              <option value="">جميع العملاء ({clientsCount.size})</option>
              {clientNames.map((name) => (
                <option key={name} value={name}>
                  {name} ({clientsCount.get(name)})
                </option>
              ))}
            </select>
          </div>

          {/* Date range */}
          <div className="flex items-end gap-2">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                <CalendarRange className="w-3.5 h-3.5" />
                من
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white text-sm focus:ring-2 focus:ring-teal-500/50 transition-all"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                إلى
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white text-sm focus:ring-2 focus:ring-teal-500/50 transition-all"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(clientFilter || dateFrom || dateTo) && (
              <button
                onClick={handleResetFilters}
                className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-600/50 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/50 text-sm font-medium transition-colors"
              >
                مسح الفلاتر
              </button>
            )}
            <button
              onClick={handleExportPDF}
              disabled={exporting || invoiceTasks.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white text-sm font-semibold shadow-lg shadow-teal-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : exported ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {exporting
                ? "جارٍ التوليد..."
                : exported
                ? "تم التحميل!"
                : "تحميل فاتورة PDF"}
            </button>
          </div>
        </div>

        {exportError && (
          <div className="mt-3 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-sm text-red-600 dark:text-red-400">
            {exportError}
          </div>
        )}

        {/* Summary stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
          <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-700/30">
            <p className="text-[10px] text-gray-400 dark:text-gray-500">
              مهام قابلة للفوترة
            </p>
            <p className="text-lg font-bold text-gray-800 dark:text-white mt-0.5">
              {totals.taskCount}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-700/30">
            <p className="text-[10px] text-gray-400 dark:text-gray-500 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              إجمالي الساعات
            </p>
            <p className="text-lg font-bold text-gray-800 dark:text-white mt-0.5">
              {formatDecimalHours(totals.totalSeconds)} س
            </p>
          </div>
          <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-500/10">
            <p className="text-[10px] text-teal-500/70 dark:text-teal-400/70 flex items-center gap-1">
              <DollarSign className="w-3 h-3" />
              إجمالي المبلغ
            </p>
            <p className="text-lg font-bold text-teal-600 dark:text-teal-400 mt-0.5">
              ${totals.totalAmount.toFixed(2)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10">
            <p className="text-[10px] text-indigo-500/70 dark:text-indigo-400/70 flex items-center gap-1">
              <Landmark className="w-3 h-3" />
              المتوسط
            </p>
            <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
              $
              {totals.totalHours > 0
                ? (totals.totalAmount / totals.totalHours).toFixed(2)
                : "0.00"}
              /س
            </p>
          </div>
        </div>
      </div>

      {/* Invoice preview */}
      {invoiceTasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl p-12 border border-gray-200 dark:border-slate-700/50 text-center">
          <div className="w-16 h-16 mx-auto bg-gray-100 dark:bg-slate-700 rounded-2xl flex items-center justify-center mb-4">
            <Search className="w-7 h-7 text-gray-400" />
          </div>
          <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-1">
            لا توجد مهام مطابقة
          </h3>
          <p className="text-sm text-gray-400 dark:text-gray-500 max-w-sm mx-auto">
            أكمل مهاماً بساعة محددة (Hourly Rate) ثم اختر العميل ونطاق التاريخ
            لإنشاء الفاتورة. جرّب مسح الفلاتر.
          </p>
          <button
            onClick={handleResetFilters}
            className="mt-4 px-4 py-2 rounded-xl bg-teal-500/10 hover:bg-teal-500/20 text-teal-600 dark:text-teal-400 text-sm font-medium transition-colors"
          >
            مسح الفلاتر
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800/80 backdrop-blur-xl rounded-2xl border border-gray-200 dark:border-slate-700/50 overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-gray-100 dark:border-slate-700/50">
            <FileText className="w-4 h-4 text-teal-500" />
            <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
              معاينة الفاتورة
            </span>
            <span className="mr-auto text-[10px] text-gray-400 bg-gray-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
              Cyberpunk / Pro
            </span>
          </div>

          {/* Invoice document */}
          <div className="p-5 md:p-8">
            <div className="max-w-4xl mx-auto overflow-hidden rounded-2xl p-6 md:p-8 transition-colors">
              <div
                ref={invoiceRef}
                className="bg-gradient-to-br from-[#0b1020] via-[#12183a] to-[#0b1020] text-white rounded-2xl overflow-hidden font-mono"
                dir="rtl"
              >
                {/* Cyberpunk header */}
                <div className="relative p-6 md:p-8 border-b border-cyan-400/20">
                  <div className="absolute -top-16 -right-16 w-56 h-56 bg-teal-500/10 rounded-full blur-3xl" />
                  <div className="absolute -bottom-20 -left-10 w-64 h-64 bg-fuchsia-500/10 rounded-full blur-3xl" />
                  <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-l from-cyan-400 via-teal-400 to-fuchsia-500" />

                  <div className="relative flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-cyan-300/80 mb-2">
                        <span className="inline-block w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
                        FREELANCE INVOICE // مَدار
                      </div>
                      <h1 className="text-2xl md:text-3xl font-black tracking-tight bg-gradient-to-l from-cyan-300 via-teal-300 to-fuchsia-300 bg-clip-text text-transparent">
                        فاتورة احترافية
                      </h1>
                      <p className="text-xs text-slate-400 mt-1">
                        سجّل وقتك بأمانة — ادفع مقابل إتقانك
                      </p>
                    </div>

                    <div className="text-left space-y-1.5">
                      <p className="text-sm font-bold text-cyan-300">{invoiceId}</p>
                      <p className="text-xs text-slate-400">
                        {new Date().toLocaleDateString("ar-EG", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </p>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" />
                        مستحقة الدفع
                      </span>
                    </div>
                  </div>
                </div>

                {/* Parties */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 md:p-8 border-b border-white/5">
                  <div>
                    <p className="text-[10px] text-slate-500 font-bold tracking-widest mb-2">
                      من — FROM
                    </p>
                    <p className="text-base font-bold">{providerName}</p>
                    <p className="text-xs text-cyan-300/80 mt-0.5" dir="ltr">
                      @{providerUsername}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      مَدار — مدير المهام الذكي
                    </p>
                  </div>
                  <div className="md:text-left">
                    <p className="text-[10px] text-slate-500 font-bold tracking-widest mb-2">
                      إلى — BILL TO
                    </p>
                    <p className="text-base font-bold text-teal-300">
                      {selectedClientName}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {clientFilter ? "عقد مستقل — ساعة" : "ساعة"}
                    </p>
                  </div>
                </div>

                {/* Items table */}
                <div className="p-6 md:p-8">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs md:text-sm">
                      <thead>
                        <tr className="text-slate-500 text-[10px] tracking-wider border-b border-white/10">
                          <th className="text-right py-2 pr-2 font-bold">المهمة</th>
                          <th className="text-right py-2 px-2 font-bold">العميل</th>
                          <th className="text-right py-2 px-2 font-bold">التاريخ</th>
                          <th className="text-center py-2 px-2 font-bold">الساعات</th>
                          <th className="text-center py-2 px-2 font-bold">السعر/س</th>
                          <th className="text-center py-2 pl-2 font-bold">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {invoiceTasks.map((todo, index) => {
                          const hours = (todo.total_seconds_worked || 0) / 3600;
                          const amount = hours * (todo.hourly_rate || 0);
                          return (
                            <tr
                              key={todo.id}
                              className={
                                index % 2 === 0
                                  ? "bg-white/[0.02]"
                                  : undefined
                              }
                            >
                              <td className="py-3 pr-2">
                                <p className="font-medium text-slate-200 max-w-[220px] truncate">
                                  {todo.title}
                                </p>
                              </td>
                              <td className="py-3 px-2 text-slate-400">
                                {todo.client_name || "—"}
                              </td>
                              <td className="py-3 px-2 text-slate-400">
                                {formatDate(todo.created_at)}
                              </td>
                              <td className="py-3 px-2 text-center font-mono text-cyan-300">
                                {hours.toFixed(2)}
                              </td>
                              <td className="py-3 px-2 text-center font-mono">
                                ${todo.hourly_rate}
                              </td>
                              <td className="py-3 px-2 text-center font-mono text-teal-300 font-bold">
                                ${amount.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-white/10">
                          <td colSpan={3} className="py-4 pr-2">
                            <span className="text-[10px] text-slate-500">
                              {totals.taskCount} عنصر // إجمالي الساعات:{" "}
                              <span className="text-cyan-300 font-mono">
                                {formatDecimalHours(totals.totalSeconds)}
                              </span>{" "}
                              ساعة
                            </span>
                          </td>
                          <td className="py-4 px-2 text-center text-slate-300 font-mono font-bold">
                            {formatDecimalHours(totals.totalSeconds)}
                          </td>
                          <td className="py-4 px-2" />
                          <td className="py-4 pl-2 text-center font-mono font-black text-lg bg-gradient-to-l from-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                            ${totals.totalAmount.toFixed(2)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Footer */}
                <div className="px-6 md:px-8 py-5 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[10px] text-slate-500">
                    شروط الدفع: خلال 14 يوماً // الفواتير المتأخرة تخضع لفائدة 2% شهرياً
                  </p>
                  <p className="text-[10px] text-slate-500">
                    تم إنشاؤها بواسطة {providerName} @{providerUsername} —{" "}
                    <span className="text-cyan-300/80">
                      متوسط الساعة: $
                      {totals.totalAmount > 0 && totals.totalHours > 0
                        ? (totals.totalAmount / totals.totalHours).toFixed(2)
                        : "0.00"}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};