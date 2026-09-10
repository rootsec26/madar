"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Priority } from "@/types/todo";
import { parseSmartInput } from "@/lib/smartParse";
import { Mic, MicOff, Loader2, X, Sparkles, Calendar, Flag } from "lucide-react";

interface VoiceToTaskProps {
  onDetected: (data: {
    title: string;
    priority: Priority;
    dueDate: string;
    description?: string;
  }) => void;
  className?: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface ISpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

declare global {
  interface Window {
    SpeechRecognition: new () => ISpeechRecognition;
    webkitSpeechRecognition: new () => ISpeechRecognition;
  }
}

export const VoiceToTask = ({ onDetected, className = "" }: VoiceToTaskProps) => {
  const [isMounted, setIsMounted] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [detectedData, setDetectedData] = useState<{
    title: string;
    priority: Priority;
    dueDate: string;
    priorityLabel: string;
    dateLabel: string;
  } | null>(null);
  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const audioLevelRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setIsMounted(true);
    return () => {
      if (audioLevelRef.current) {
        clearInterval(audioLevelRef.current);
      }
    };
  }, []);

  const simulateAudioLevel = useCallback(() => {
    if (audioLevelRef.current) {
      clearInterval(audioLevelRef.current);
    }
    audioLevelRef.current = setInterval(() => {
      setAudioLevel(Math.random() * 0.7 + 0.3);
    }, 150);
  }, []);

  const stopAudioLevel = useCallback(() => {
    if (audioLevelRef.current) {
      clearInterval(audioLevelRef.current);
      audioLevelRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const extractTimeKeywords = (text: string): { days: number; label: string } => {
    const timeKeywords: Record<string, { days: number; label: string }> = {
      "اليوم": { days: 0, label: "اليوم" },
      "بكرة": { days: 1, label: "غداً" },
      "بكره": { days: 1, label: "غداً" },
      "غداً": { days: 1, label: "غداً" },
      "غدا": { days: 1, label: "غداً" },
      "tomorrow": { days: 1, label: "غداً" },
      "بعد بكرة": { days: 2, label: "بعد غد" },
      "بعد بكره": { days: 2, label: "بعد غد" },
      "بعد غداً": { days: 2, label: "بعد غد" },
      "after tomorrow": { days: 2, label: "بعد غد" },
      "الاسبوع الجاي": { days: 7, label: "الأسبوع القادم" },
      "الاسبوع القادم": { days: 7, label: "الأسبوع القادم" },
      "next week": { days: 7, label: "الأسبوع القادم" },
      "بعد اسبوع": { days: 7, label: "الأسبوع القادم" },
      "بعد أسبوع": { days: 7, label: "الأسبوع القادم" },
    };

    const lowerText = text.toLowerCase();
    for (const [keyword, value] of Object.entries(timeKeywords)) {
      if (lowerText.includes(keyword.toLowerCase())) {
        return value;
      }
    }
    return { days: 0, label: "اليوم" };
  };

  const extractDayOfWeek = (text: string): Date | null => {
    const dayNames: Record<string, number> = {
      "الاحد": 0, "الأحد": 0, " sunday": 0,
      "الاثنين": 1, "الاتنين": 1, " monday": 1,
      "الثلاثاء": 2, " tuesday": 2,
      "الاربعاء": 3, "الأربعاء": 3, " wednesday": 3,
      "الخميس": 4, " thursday": 4,
      "الجمعة": 5, "الجمعه": 5, " friday": 5,
      "السبت": 6, " saturday": 6,
    };

    const lowerText = text.toLowerCase();
    for (const [dayName, dayIndex] of Object.entries(dayNames)) {
      if (lowerText.includes(dayName.toLowerCase())) {
        const today = new Date();
        const currentDay = today.getDay();
        let daysUntil = dayIndex - currentDay;
        if (daysUntil <= 0) daysUntil += 7;
        const targetDate = new Date(today);
        targetDate.setDate(today.getDate() + daysUntil);
        return targetDate;
      }
    }
    return null;
  };

  const processTranscript = useCallback(
    (text: string) => {
      setIsProcessing(true);
      setTranscript(text);
      setInterimTranscript("");

      setTimeout(() => {
        const smartResult = parseSmartInput(text);
        const timeInfo = extractTimeKeywords(text);
        const dayDate = extractDayOfWeek(text);

        let dueDate: Date;
        let dateLabel: string;

        if (dayDate) {
          dueDate = dayDate;
          const dayNames = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
          dateLabel = dayNames[dayDate.getDay()];
        } else {
          dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + timeInfo.days);
          dateLabel = timeInfo.label;
        }

        const dueDateStr = dueDate.toISOString().split("T")[0];

        let cleanTitle = smartResult.cleanTitle || text;
        const removePatterns = [
          /اليوم/gi, /بكرة/gi, /بكره/gi, /غداً?/gi,
          /بعد بكرة/gi, /بعد بكره/gi, /بعد غداً?/gi,
          /الاسبوع الجاي/gi, /الاسبوع القادم/gi,
          /بعد اسبوع/gi, /بعد أسبوع/gi,
          /الاثنين/gi, /الاتنين/gi, /الثلاثاء/gi, /الاربعاء/gi, /الأربعاء/gi,
          /الخميس/gi, /الجمعة/gi, /الجمعه/gi, /السبت/gi, /الاحد/gi, /الأحد/gi,
          /ضروري/gi, /مهم جداً?/gi, /عاجل/gi, /فوري/gi, /لازم/gi,
          /متوسط/gi, /عادي/gi,
          /بسيط/gi, /سهل/gi, /اختياري/gi, /منخفض/gi,
          /sunday/gi, /monday/gi, /tuesday/gi, /wednesday/gi,
          /thursday/gi, /friday/gi, /saturday/gi,
          /today/gi, /tomorrow/gi, /after tomorrow/gi, /next week/gi,
        ];
        for (const pattern of removePatterns) {
          cleanTitle = cleanTitle.replace(pattern, "").trim();
        }

        if (cleanTitle.length < 2) {
          cleanTitle = text.trim();
        }

        const priorityLabels: Record<Priority, string> = {
          high: "عالية 🔴",
          medium: "متوسطة 🟡",
          low: "منخفضة 🟢",
        };

        const detected = {
          title: cleanTitle,
          priority: smartResult.priority || "medium",
          dueDate: dueDateStr,
          priorityLabel: priorityLabels[smartResult.priority || "medium"],
          dateLabel: dateLabel,
        };

        setDetectedData(detected);
        setIsProcessing(false);

        onDetected({
          title: cleanTitle,
          priority: smartResult.priority || "medium",
          dueDate: dueDateStr,
          description: `تم الإدخال بالصوت: "${text}"`,
        });
      }, 600);
    },
    [onDetected]
  );

  const toggleListening = useCallback(() => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      stopAudioLevel();
      return;
    }

    const SpeechRecognitionAPI =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setError("المتصفح لا يدعم التعرف على الصوت");
      setTimeout(() => setError(null), 3000);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "ar-SA";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
      setDetectedData(null);
      simulateAudioLevel();
    };

    recognition.onresult = (event: SpeechRecognitionResultEvent) => {
      let finalTranscript = "";
      let interimText = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimText += result[0].transcript;
        }
      }

      if (interimText) {
        setInterimTranscript(interimText);
      }

      if (finalTranscript) {
        setTranscript(finalTranscript);
        setInterimTranscript("");
        setIsListening(false);
        stopAudioLevel();
        recognition.stop();
        processTranscript(finalTranscript);
      }
    };

    recognition.onerror = (event: { error: string }) => {
      setIsListening(false);
      stopAudioLevel();
      if (event.error === "not-allowed") {
        setError("يرجى السماح بالوصول للمايكروفون");
      } else if (event.error === "no-speech") {
        setError("لم يتم اكتشاف صوت. حاول مرة أخرى");
      } else {
        setError("حدث خطأ في التعرف على الصوت");
      }
      setTimeout(() => setError(null), 3000);
    };

    recognition.onend = () => {
      setIsListening(false);
      stopAudioLevel();
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isListening, processTranscript, simulateAudioLevel, stopAudioLevel]);

  const dismissDetected = () => {
    setDetectedData(null);
    setTranscript("");
  };

  if (!isMounted) {
    return <div className="w-10 h-10 shrink-0" />;
  }

  return (
    <div className={`relative flex items-center gap-2 ${className}`}>
      {/* Mic Button */}
      <button
        type="button"
        onClick={toggleListening}
        disabled={isProcessing}
        className={`relative flex-shrink-0 p-2.5 rounded-xl transition-all duration-300 group ${
          isListening
            ? "bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-lg shadow-red-500/40"
            : isProcessing
            ? "bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-lg shadow-teal-500/30"
            : "bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-gray-400 hover:bg-gradient-to-br hover:from-red-500 hover:to-rose-600 hover:text-white hover:shadow-lg hover:shadow-red-500/30"
        }`}
        title={isListening ? "إيقاف التسجيل" : "إدخال صوتي"}
      >
        {/* Waves animation for listening */}
        {isListening && (
          <>
            <span className="absolute inset-0 rounded-xl border-2 border-red-300 animate-ping opacity-40" />
            <span className="absolute -inset-1 rounded-xl border border-red-200 animate-pulse opacity-20" />
          </>
        )}

        {isProcessing ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : isListening ? (
          <MicOff className="w-5 h-5" />
        ) : (
          <Mic className="w-5 h-5" />
        )}

        {/* Audio level bars */}
        {isListening && (
          <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-end gap-0.5 h-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className="w-0.5 bg-white rounded-full transition-all duration-100"
                style={{
                  height: `${audioLevel * (i === 3 ? 1 : i * 0.3) * 8}px`,
                  opacity: audioLevel * 0.8,
                }}
              />
            ))}
          </span>
        )}
      </button>

      {/* Live transcript while listening */}
      {isListening && interimTranscript && (
        <div className="absolute top-full mt-2 left-0 right-0 z-50">
          <div className="bg-white dark:bg-slate-800 rounded-xl px-4 py-3 shadow-xl border border-gray-200 dark:border-slate-700">
            <div className="flex items-center gap-2 mb-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
              </span>
              <span className="text-xs font-medium text-red-500 dark:text-red-400">جاري الاستماع...</span>
            </div>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{interimTranscript}</p>
          </div>
        </div>
      )}

      {/* Detected data confirmation */}
      {detectedData && (
        <div className="absolute top-full mt-2 left-0 right-0 z-50">
          <div className="bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-500/10 dark:to-emerald-500/10 rounded-xl px-4 py-3 shadow-xl border border-teal-200 dark:border-teal-500/20">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-500" />
                <span className="text-xs font-bold text-teal-600 dark:text-teal-400">تم التعرف على المهمة</span>
              </div>
              <button
                type="button"
                onClick={dismissDetected}
                className="p-1 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-500/20 transition-colors"
              >
                <X className="w-3 h-3 text-teal-500" />
              </button>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-gray-800 dark:text-white">{detectedData.title}</p>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-600">
                  <Flag className="w-3 h-3" />
                  {detectedData.priorityLabel}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-600">
                  <Calendar className="w-3 h-3" />
                  {detectedData.dateLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="absolute top-full mt-2 left-0 right-0 z-50">
          <div className="bg-red-50 dark:bg-red-500/10 rounded-xl px-4 py-3 shadow-xl border border-red-200 dark:border-red-500/20">
            <p className="text-sm text-red-600 dark:text-red-400 font-medium">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
};
