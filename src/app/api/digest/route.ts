import { NextRequest, NextResponse } from "next/server";
import { sanitizePromptInput } from "@/lib/promptSanitize";

interface DigestTask {
  title: string;
  priority: string;
  is_completed: boolean;
  due_date: string | null;
}

interface DigestData {
  tasks: DigestTask[];
  stats: {
    total: number;
    completed: number;
    active: number;
    progress: number;
  };
  streak?: number;
  totalXP?: number;
  level?: number;
}

function generateMockDigest(data: DigestData): string {
  const { stats, streak, totalXP, level } = data;
  const now = new Date();
  const hours = now.getHours();
  let greeting = "صباح الخير";
  if (hours >= 12 && hours < 17) greeting = "مساء الخير";
  else if (hours >= 17) greeting = "مساء النور";

  const completedTasks = data.tasks.filter((t) => t.is_completed);
  const highPriorityPending = data.tasks.filter(
    (t) => t.priority === "high" && !t.is_completed
  );
  const mediumPriorityPending = data.tasks.filter(
    (t) => t.priority === "medium" && !t.is_completed
  );

  let summary = `## ${greeting}! ✨\n\n`;
  summary += `**ملخص إنجازك اليومي**\n\n`;

  if (stats.completed > 0) {
    summary += `🎉 **أحسنت!** لقد أكملت **${stats.completed}** من أصل **${stats.total}** مهمة اليوم. `;
    summary += `نسبة إنجازك **${stats.progress}%**.\n\n`;
  } else if (stats.active > 0) {
    summary += `💪 لديك **${stats.active}** مهمة نشطة لم تكملها بعد. `;
    summary += `لاقِ وراءها وابدأ بالأهم أولاً!\n\n`;
  }

  if (completedTasks.length > 0) {
    summary += `### ✅ المهام المكتملة\n`;
    completedTasks.slice(0, 5).forEach((t) => {
      summary += `- **${t.title}** ${getPriorityEmoji(t.priority)}\n`;
    });
    if (completedTasks.length > 5) {
      summary += `- _...و ${completedTasks.length - 5} مهمة أخرى_\n`;
    }
    summary += "\n";
  }

  if (highPriorityPending.length > 0) {
    summary += `### 🔴 مهام عالية الأولوية مطلوب إنجازها\n`;
    highPriorityPending.slice(0, 3).forEach((t) => {
      const dueText = t.due_date ? ` (الموعد: ${formatDate(t.due_date)})` : "";
      summary += `- **${t.title}**${dueText}\n`;
    });
    summary += "\n";
  }

  if (mediumPriorityPending.length > 0) {
    summary += `### 🟡 مهام متوسطة الأولوية\n`;
    mediumPriorityPending.slice(0, 3).forEach((t) => {
      const dueText = t.due_date ? ` (الموعد: ${formatDate(t.due_date)})` : "";
      summary += `- ${t.title}${dueText}\n`;
    });
    if (mediumPriorityPending.length > 3) {
      summary += `- _...و ${mediumPriorityPending.length - 3} مهمة أخرى_\n`;
    }
    summary += "\n";
  }

  if (streak && streak > 0) {
    summary += `🔥 **سلسلة إنجازك الحالية:** ${streak} يوم متتالي! `;
    if (streak >= 7) summary += `لا تتوقف! أنت مذهل!`;
    else if (streak >= 3) summary += `رائع، واصل التقدم!`;
    else summary += `ابدأ رحلة الإنجاز!`;
    summary += "\n\n";
  }

  if (totalXP !== undefined && level !== undefined) {
    summary += `⭐ **النقاط:** ${totalXP} XP | **المستوى:** ${level}\n\n`;
  }

  summary += `---\n`;
  summary += `*${getMotivationalQuote()}*`;

  return summary;
}

function getPriorityEmoji(priority: string): string {
  switch (priority) {
    case "high":
      return "🔴";
    case "medium":
      return "🟡";
    case "low":
      return "🟢";
    default:
      return "";
  }
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("ar-SA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function getMotivationalQuote(): string {
  const quotes = [
    "كل إنجاز يبدأ بقرار",
    "النجاح ليس نهائياً والفشل ليس قاتلاً، إنما الشجاعة للاستمرار هي ما يهم",
    "اصنع ما تستطيع لإضافة قيمة للعالم",
    "لا تؤجل عمل اليوم إلى الغد",
    "الخطوة الصغيرة في الاتجاه الصحيح أفضل من الخطوة الكبيرة في الاتجاه الخاطئ",
    "الإتقان يبدأ من هنا، الآن",
    "لا تتوقف عن التعلم، فالحياة لا تتوقف عن التدريس",
  ];
  return quotes[Math.floor(Math.random() * quotes.length)];
}

async function generateAIDigest(data: DigestData): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return generateMockDigest(data);
  }

  try {
    const prompt = buildPrompt(data);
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
              'أنت مساعد ذكي متخصص في تلخيص الإنجاز اليومي للمستخدمين. قم بإنشاء تقرير ملخص مشجع وأنيق بالعربية. استخدم تنسيق Markdown. يجب أن يحتوي التقرير على: ترحيب مناسب لوقت اليوم، ملخص الإنجاز، المهام المكتملة، المهام المتبقية مع تحديد الأولوية، ونصيحة تحفيزية. قم بتنسيق النص بشكل جميل ومستوحى من تصميم لوحة تحكم حديثة. لا تستخدم كلمات صعبة، واجعل النص ممتعاً ومشجعاً.',
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.8,
        max_tokens: 800,
      }),
    });

    if (!response.ok) {
      return generateMockDigest(data);
    }

    const result = await response.json();
    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      return generateMockDigest(data);
    }

    return content;
  } catch {
    return generateMockDigest(data);
  }
}

function buildPrompt(data: DigestData): string {
  const { tasks, stats, streak, totalXP, level } = data;

  const completed = tasks
    .filter((t) => t.is_completed)
    .map((t) => `- ${sanitizePromptInput(t.title)} (${sanitizePromptInput(t.priority)})`)
    .join("\n");
  const pending = tasks
    .filter((t) => !t.is_completed)
    .map((t) => `- ${sanitizePromptInput(t.title)} (${sanitizePromptInput(t.priority)}${t.due_date ? ", due: " + t.due_date : ""})`)
    .join("\n");

  return `أنشئ تقرير إنجاز يومي بناءً على البيانات التالية:

الإحصائيات:
- إجمالي المهام: ${stats.total}
- المكتملة: ${stats.completed}
- النشطة: ${stats.active}
- نسبة الإنجاز: ${stats.progress}%
${streak ? "- سلسلة الإنجاز: " + streak + " يوم" : ""}
${totalXP !== undefined ? "- النقاط: " + totalXP + " XP" : ""}
${level !== undefined ? "- المستوى: " + level : ""}

المهام المكتملة:
${completed || "لا توجد مهام مكتملة"}

المهام المتبقية:
${pending || "لا توجد مهام متبقية"}

الرجاء إنشاء التقرير بالعربية مع تنسيق Markdown جميل ومشجع.`;
}

export async function POST(request: NextRequest) {
  try {
    const body: DigestData = await request.json();

    if (!body.tasks || !body.stats) {
      return NextResponse.json(
        { error: "بيانات غير مكتملة" },
        { status: 400 }
      );
    }

    const digest = await generateAIDigest(body);

    return NextResponse.json({ digest });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ أثناء إنشاء التقرير" },
      { status: 500 }
    );
  }
}
