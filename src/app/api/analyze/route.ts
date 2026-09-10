import { NextRequest, NextResponse } from "next/server";
import {
  sanitizeContent,
  sanitizeFileName,
  safeParseLLMJson,
} from "@/lib/promptSanitize";

interface SubTask {
  id: string;
  title: string;
  is_completed: boolean;
}

interface AnalysisResult {
  summary: string;
  subTasks: SubTask[];
}

function generateId(): string {
  return crypto.randomUUID();
}

const DEFAULT_ANALYSIS_FALLBACK: AnalysisResult = {
  summary: "تعذّر تحليل المحتوى تلقائياً",
  subTasks: [],
};

function generateMockAnalysis(content: string, fileName?: string): AnalysisResult {
  const lower = content.toLowerCase();
  const lines = content.split("\n").filter((l) => l.trim().length > 0);
  const wordCount = content.split(/\s+/).length;
  const lineCount = lines.length;

  const isCode =
    lower.includes("function ") ||
    lower.includes("const ") ||
    lower.includes("import ") ||
    lower.includes("export ") ||
    lower.includes("class ") ||
    lower.includes("def ") ||
    lower.includes("return ") ||
    lower.includes("=>") ||
    lower.includes("{") && lower.includes("}");

  const isArabic = /[\u0600-\u06FF]/.test(content);

  let summary: string;
  let subTasks: SubTask[] = [];

  if (isCode) {
    const codeLines = lines.filter(
      (l) => l.trim().startsWith("function") || l.trim().startsWith("const") || l.trim().startsWith("export") || l.trim().startsWith("class") || l.trim().startsWith("def") || l.trim().startsWith("async")
    );
    summary = isArabic
      ? `ملف كود يحتوي على ${lineCount} سطر و ${wordCount} كلمة. تم اكتشاف ${codeLines.length} تعريفات أو دوال رئيسية.${fileName ? ` الملف: ${fileName}` : ""}`
      : `Code file with ${lineCount} lines and ${wordCount} words. Found ${codeLines.length} main definitions or functions.${fileName ? ` File: ${fileName}` : ""}`;

    subTasks = [
      { id: generateId(), title: isArabic ? "مراجعة بنية الكود والهيكل العام" : "Review code structure and overall architecture", is_completed: false },
      { id: generateId(), title: isArabic ? "التحقق من دقة المنطق والمخرجات" : "Verify logic accuracy and outputs", is_completed: false },
      { id: generateId(), title: isArabic ? "تحسين الأداء والقراءة" : "Optimize performance and readability", is_completed: false },
      { id: generateId(), title: isArabic ? "إضافة الاختبارات والتغطية" : "Add tests and coverage", is_completed: false },
    ];
  } else if (fileName?.endsWith(".pdf")) {
    summary = isArabic
      ? `مستند PDF يحتوي على ${lineCount} فقرة تقريباً و ${wordCount} كلمة.${fileName ? ` الملف: ${fileName}` : ""}`
      : `PDF document with approximately ${lineCount} paragraphs and ${wordCount} words.${fileName ? ` File: ${fileName}` : ""}`;

    subTasks = [
      { id: generateId(), title: isArabic ? "قراءة وفهم المحتوى الرئيسي" : "Read and understand the main content", is_completed: false },
      { id: generateId(), title: isArabic ? "استخراج النقاط والأفكار الرئيسية" : "Extract key points and ideas", is_completed: false },
      { id: generateId(), title: isArabic ? "تطبيق المعلومات المستخرجة" : "Apply extracted information", is_completed: false },
    ];
  } else {
    summary = isArabic
      ? `نص يحتوي على ${lineCount} سطر و ${wordCount} كلمة.${fileName ? ` الملف: ${fileName}` : ""}`
      : `Text with ${lineCount} lines and ${wordCount} words.${fileName ? ` File: ${fileName}` : ""}`;

    subTasks = [
      { id: generateId(), title: isArabic ? "مراجعة المحتوى بالكامل" : "Review the full content", is_completed: false },
      { id: generateId(), title: isArabic ? "استخراج المعلومات المهمة" : "Extract important information", is_completed: false },
      { id: generateId(), title: isArabic ? "تنظيم وتخطيط الخطوات التالية" : "Organize and plan next steps", is_completed: false },
      { id: generateId(), title: isArabic ? "تنفيذ الإجراءات بناءً على المستند" : "Implement actions based on document", is_completed: false },
    ];
  }

  return { summary, subTasks };
}

async function generateAIAnalysis(
  content: string,
  fileName?: string,
): Promise<AnalysisResult> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return generateMockAnalysis(content, fileName);
  }

  try {
    const truncatedContent = sanitizeContent(content);

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content: `أنت محلل مستندات وكود ذكي. عند تلقيك محتوى (نص أو كود أو مستند)، قم بـ:
1. كتابة ملخص واضح ومختصر للمحتوى (2-3 جمل بالعربية).
2. استخراج 3-5 مهام تنفيذية فرعية قابلة للتطبيق بناءً على المحتوى.

أرجع النتيجة كـ JSON فقط بدون أي نص إضافي بالشكل:
{"summary": "الملخص هنا", "subTasks": [{"id": "...", "title": "المهمة", "is_completed": false}]}

يجب أن يكون id لكل مهمة هو UUID عشوائي.`,
          },
          {
            role: "user",
            content: `حلل هذا المحتوى${fileName ? ` (الملف: ${fileName})` : ""}:\n\n${truncatedContent}`,
          },
        ],
        temperature: 0.7,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      return generateMockAnalysis(content, fileName);
    }

    const data = await response.json();
    const aiContent = data.choices?.[0]?.message?.content;

    if (!aiContent) {
      return generateMockAnalysis(content, fileName);
    }

    const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return generateMockAnalysis(content, fileName);
    }

    const parsed = safeParseLLMJson<{
      summary?: string;
      subTasks?: Array<{ id?: string; title: string; is_completed?: boolean }>;
    }>(jsonMatch[0], {});

    if (!parsed || typeof parsed !== "object") {
      return generateMockAnalysis(content, fileName);
    }

    return {
      summary: typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary
        : generateMockAnalysis(content, fileName).summary,
      subTasks: Array.isArray(parsed.subTasks)
        ? parsed.subTasks.map((item) => ({
            id: typeof item.id === "string" && item.id.trim() ? item.id : generateId(),
            title: typeof item.title === "string" ? item.title : "مهمة غير محددة",
            is_completed: Boolean(item.is_completed),
          }))
        : generateMockAnalysis(content, fileName).subTasks,
    };
  } catch {
    return generateMockAnalysis(content, fileName);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const content = typeof body?.content === "string" ? body.content : "";
    const rawFileName = typeof body?.fileName === "string" ? body.fileName : undefined;
    const fileName = rawFileName ? sanitizeFileName(rawFileName) : undefined;

    if (!content.trim()) {
      return NextResponse.json(
        { error: "محتوى التحليل مطلوب" },
        { status: 400 }
      );
    }

    if (content.length > 50000) {
      return NextResponse.json(
        { error: "المحتوى طويل جداً. الحد الأقصى 50,000 حرف" },
        { status: 400 }
      );
    }

    const result = await generateAIAnalysis(content, fileName);

    return NextResponse.json({
      summary: result.summary,
      sub_tasks: result.subTasks,
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ أثناء التحليل" },
      { status: 500 }
    );
  }
}
