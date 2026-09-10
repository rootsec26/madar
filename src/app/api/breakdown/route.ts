import { NextRequest, NextResponse } from "next/server";
import { sanitizePromptInput, safeParseLLMJson } from "@/lib/promptSanitize";

interface SubTask {
  id: string;
  title: string;
  is_completed: boolean;
}

function generateId(): string {
  return crypto.randomUUID();
}

function generateMockSubTasks(title: string): SubTask[] {
  const lower = title.toLowerCase();

  const arabicKeywords: Record<string, string[]> = {
    تعلم: ["تحديد الموارد والمراجع المتاحة", "وضع جدول زمني للتعلم", "الممارسة العملية والتطبيق", "مراجعة وتقييم التقدم"],
    مشروع: ["تحليل المتطلبات والاحتياجات", "وضع خطة العمل والجدول الزمني", "تصميم الهيكل الأساسي", "التنفيذ والتطوير", "المراجعة والاختبار النهائية"],
    تقرير: ["جمع البيانات والمعلومات المطلوبة", "تحليل البيانات واستخلاص النتائج", "كتابة المسودة الأولى", "المراجعة والتنقيح", "التنسيق النهائي والتقديم"],
    اجتماع: ["تحضير جدول الأعمال", "إرسال الدعوات للمشاركين", "تجهيز العروض والمواد المطلوبة", "توثيق المحضر والملاحظات", "متابعة القرارات والمهام"],
    سفر: ["حجز التذاكر والإقامة", "تجهيز المستندات والأوراق", "وضع قائمة الأمتعة", "التخطيط للبرنامج اليومي", "التأكد من الإجراءات اللازمة"],
    بحث: ["تحديد موضوع البحث والأهداف", "جمع المصادر والمراجع", "تحليل المعلومات والأدلة", "كتابة مسودة البحث", "المراجعة النهائية والتنقيح"],
    طبخ: ["تحضير المكونات والأدوات", "قياس الكميات المطلوبة", "اتباع خطوات التحضير", "التقديم والتنسيق"],
    تمرين: ["الإحماء والتجهيز", "التمارين الأساسية", "تمارين التقوية", "التهدئة والإطالة", "تسجيل النتائج والتقدم"],
    كتابة: ["تحديد الفكرة الرئيسية والهيكل", "كتابة المسودة الأولى", "المراجعة والتنقيح", "التنسيق النهائي"],
  };

  for (const [keyword, tasks] of Object.entries(arabicKeywords)) {
    if (lower.includes(keyword)) {
      return tasks.map((t) => ({ id: generateId(), title: t, is_completed: false }));
    }
  }

  const englishKeywords: Record<string, string[]> = {
    learn: ["Research available resources and materials", "Create a study schedule", "Practice and apply concepts", "Review and assess progress"],
    project: ["Analyze requirements and needs", "Create a work plan and timeline", "Design the basic structure", "Execute and develop", "Review and final testing"],
    report: ["Gather required data and information", "Analyze data and extract insights", "Write the initial draft", "Review and refine", "Final formatting and submission"],
    meeting: ["Prepare the agenda", "Send invitations to participants", "Prepare presentations and materials", "Document minutes and notes", "Follow up on decisions and tasks"],
    travel: ["Book tickets and accommodation", "Prepare documents and papers", "Create a packing list", "Plan the daily itinerary", "Check required procedures"],
    research: ["Define research topic and objectives", "Gather sources and references", "Analyze information and evidence", "Write research draft", "Final review and refinement"],
    workout: ["Warm up and prepare", "Main exercises", "Strengthening exercises", "Cool down and stretching", "Log results and progress"],
    write: ["Define main idea and structure", "Write initial draft", "Review and refine", "Final formatting"],
  };

  for (const [keyword, tasks] of Object.entries(englishKeywords)) {
    if (lower.includes(keyword)) {
      return tasks.map((t) => ({ id: generateId(), title: t, is_completed: false }));
    }
  }

  return [
    { id: generateId(), title: "تحديد الهدف والمطلوب بدقة", is_completed: false },
    { id: generateId(), title: "تقسيم العمل إلى خطوات صغيرة", is_completed: false },
    { id: generateId(), title: "تنفيذ الخطوة الأولى", is_completed: false },
    { id: generateId(), title: "مراجعة التقدم وتعديل الخطة", is_completed: false },
  ];
}

async function generateAISubTasks(title: string): Promise<SubTask[]> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return generateMockSubTasks(title);
  }

  try {
    const sanitized = sanitizePromptInput(title);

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
            content:
              "أنت مساعد ذكي متخصص في تفكيك المهام. عند تلقيك عنوان مهمة، قم بتوليدها إلى 3-5 خطوات فرعية صغيرة وعملية قابلة للتنفيذ. أرجع النتيجة كمصفوفة JSON فقط بدون أي نص إضافي. كل عنصر يجب أن يحتوي على: id ( Random UUID string), title (string بالعربية), is_completed (false). مثال: [{\"id\":\"...\",\"title\":\"خطوة 1\",\"is_completed\":false}]",
          },
          {
            role: "user",
            content: `قم بتفكيك هذه المهمة إلى خطوات فرعية: "${sanitized}"`,
          },
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      return generateMockSubTasks(title);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return generateMockSubTasks(title);
    }

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return generateMockSubTasks(title);
    }

    const parsed = safeParseLLMJson<Array<{ id?: string; title: string; is_completed?: boolean }>>(
      jsonMatch[0],
      []
    );

    if (!Array.isArray(parsed)) {
      return generateMockSubTasks(title);
    }

    return parsed.map((item) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id : generateId(),
      title: typeof item.title === "string" ? item.title : "خطوة غير محددة",
      is_completed: Boolean(item.is_completed),
    }));
  } catch {
    return generateMockSubTasks(title);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const title = typeof body?.title === "string" ? body.title : "";

    if (!title.trim()) {
      return NextResponse.json({ error: "عنوان المهمة مطلوب" }, { status: 400 });
    }

    const subTasks = await generateAISubTasks(title);

    return NextResponse.json({ sub_tasks: subTasks });
  } catch {
    return NextResponse.json({ error: "حدث خطأ أثناء تفكيك المهمة" }, { status: 500 });
  }
}
