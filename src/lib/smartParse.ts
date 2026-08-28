import { Priority } from "@/types/todo";

interface ParsedResult {
  priority?: Priority;
  dueDate?: string;
  cleanTitle: string;
  detectedPriority: boolean;
  detectedDate: boolean;
  detectedDateLabel?: string;
  detectedPriorityLabel?: string;
  detectedKeywords: string[];
}

const PRIORITY_HIGH_KEYWORDS = [
  "مهم جداً",
  "مهم جدا",
  "لازم يكون",
  "ضروري",
  "عاجل",
  "عالية",
  "فوري",
  "لازم",
  "مهم",
  "high",
  "urgent",
  "important",
  "critical",
  "asap",
];

const PRIORITY_LOW_KEYWORDS = [
  "غير هام",
  "غير مهم",
  "منخفضة",
  "اختياري",
  "لو فاضي",
  " وقت فراغ",
  "مضيعة وقت",
  "optional",
  "low",
  "meta",
  "minor",
];

const DAY_NAMES_MAP: Record<string, number> = {
  "احد": 0,
  "أحد": 0,
  "الاحد": 0,
  "الأحد": 0,
  "اتنين": 1,
  "الاثنين": 1,
  "الاتنين": 1,
  "ثلاثاء": 2,
  "الثلاثاء": 2,
  "اربعاء": 3,
  "الاربعاء": 3,
  "الأربعاء": 3,
  "خميس": 4,
  "الخميس": 4,
  "جمعه": 5,
  "جمعة": 5,
  "الجمعة": 5,
  "الجمعه": 5,
  "سبت": 6,
  "السبت": 6,
  "sunday": 0,
  "monday": 1,
  "tuesday": 2,
  "wednesday": 3,
  "thursday": 4,
  "friday": 5,
  "saturday": 6,
};

const DATE_KEYWORDS_BY_LENGTH: string[] = [
  "الاسبوع الجاي",
  "الاسبوع القادم",
  "بعد اسبوع",
  "بعد أسبوع",
  "after next week",
  "بعد بكره",
  "بعد بكرة",
  "after tomorrow",
  "بكره",
  "بكرة",
  "غداً",
  "غدا",
  "tomorrow",
  "اليوم",
  "today",
  "next week",
  "الcontract",
  "الشهر الجاي",
  "الشهر القادم",
  "next month",
  ...Object.keys(DAY_NAMES_MAP),
].sort((a, b) => b.length - a.length);

function getNextDayOfWeek(dayName: string): Date {
  const today = new Date();
  const normalizedDay = dayName.replace(/^ال/, "").toLowerCase();
  let dayIndex: number | undefined;

  for (const [key, value] of Object.entries(DAY_NAMES_MAP)) {
    if (key.toLowerCase() === normalizedDay || key.toLowerCase() === dayName.toLowerCase()) {
      dayIndex = value;
      break;
    }
  }

  if (dayIndex === undefined) {
    return today;
  }

  const todayIndex = today.getDay();
  let daysUntil = dayIndex - todayIndex;

  if (daysUntil <= 0) {
    daysUntil += 7;
  }

  const result = new Date(today);
  result.setDate(today.getDate() + daysUntil);
  return result;
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getRelativeDate(keyword: string): { date: Date; label: string } | null {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const dayAfterTomorrow = new Date(today);
  dayAfterTomorrow.setDate(today.getDate() + 2);

  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 7);

  const nextMonth = new Date(today);
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  const lowerKeyword = keyword.toLowerCase();

  if (
    lowerKeyword.includes("بعد بكره") ||
    lowerKeyword.includes("بعد بكرة") ||
    lowerKeyword.includes("after tomorrow")
  ) {
    return { date: dayAfterTomorrow, label: "بعد غد" };
  }

  if (
    lowerKeyword.includes("بكره") ||
    lowerKeyword.includes("بكرة") ||
    lowerKeyword.includes("غداً") ||
    lowerKeyword.includes("غدا") ||
    lowerKeyword.includes("tomorrow")
  ) {
    return { date: tomorrow, label: "غداً" };
  }

  if (lowerKeyword.includes("اليوم") || lowerKeyword.includes("today")) {
    return { date: today, label: "اليوم" };
  }

  if (
    lowerKeyword.includes("الاسبوع الجاي") ||
    lowerKeyword.includes("الاسبوع القادم") ||
    lowerKeyword.includes("next week") ||
    lowerKeyword.includes("بعد اسبوع") ||
    lowerKeyword.includes("بعد أسبوع")
  ) {
    return { date: nextWeek, label: "الأسبوع القادم" };
  }

  if (
    lowerKeyword.includes("الشهر الجاي") ||
    lowerKeyword.includes("الشهر القادم") ||
    lowerKeyword.includes("next month")
  ) {
    return { date: nextMonth, label: "الشهر القادم" };
  }

  for (const [dayName, dayIndex] of Object.entries(DAY_NAMES_MAP)) {
    if (lowerKeyword.includes(dayName.toLowerCase())) {
      const targetDate = getNextDayOfWeek(dayName);
      const dayLabels: Record<number, string> = {
        0: "الأحد",
        1: "الاثنين",
        2: "الثلاثاء",
        3: "الأربعاء",
        4: "الخميس",
        5: "الجمعة",
        6: "السبت",
      };
      return {
        date: targetDate,
        label: dayLabels[dayIndex] || dayName,
      };
    }
  }

  return null;
}

export function parseSmartInput(text: string): ParsedResult {
  const lowerText = text.toLowerCase();
  const result: ParsedResult = {
    cleanTitle: text,
    detectedPriority: false,
    detectedDate: false,
    detectedKeywords: [],
  };

  for (const keyword of PRIORITY_HIGH_KEYWORDS) {
    if (lowerText.includes(keyword.toLowerCase())) {
      result.priority = "high";
      result.detectedPriority = true;
      result.detectedPriorityLabel = "عالية";
      result.detectedKeywords.push(keyword);
      break;
    }
  }

  if (!result.detectedPriority) {
    for (const keyword of PRIORITY_LOW_KEYWORDS) {
      if (lowerText.includes(keyword.toLowerCase())) {
        result.priority = "low";
        result.detectedPriority = true;
        result.detectedPriorityLabel = "منخفضة";
        result.detectedKeywords.push(keyword);
        break;
      }
    }
  }

  if (!result.detectedPriority) {
    if (
      lowerText.includes("متوسط") ||
      lowerText.includes(" عادي") ||
      lowerText.includes("medium") ||
      lowerText.includes("normal")
    ) {
      result.priority = "medium";
      result.detectedPriority = true;
      result.detectedPriorityLabel = "متوسطة";
      result.detectedKeywords.push("متوسط");
    }
  }

  for (const keyword of DATE_KEYWORDS_BY_LENGTH) {
    if (lowerText.includes(keyword.toLowerCase())) {
      const dateResult = getRelativeDate(keyword);
      if (dateResult) {
        result.dueDate = formatDate(dateResult.date);
        result.detectedDate = true;
        result.detectedDateLabel = dateResult.label;
        result.detectedKeywords.push(keyword);
        break;
      }
    }
  }

  let cleanTitle = text;
  for (const keyword of result.detectedKeywords) {
    const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedKeyword, 'gi');
    cleanTitle = cleanTitle.replace(regex, '');
  }

  cleanTitle = cleanTitle
    .replace(/\s+/g, ' ')
    .replace(/^\s+|\s+$/g, '')
    .trim();

  result.cleanTitle = cleanTitle || text;

  return result;
}
