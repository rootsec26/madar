"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { Todo, Priority } from "@/types/todo";
import {
  GripVertical,
  AlertTriangle,
  Clock,
  CheckCircle,
  Trash2,
  Calendar,
  Flag,
  ChevronDown,
  ArrowLeftRight,
  Zap,
  Target,
  Timer,
  Archive,
} from "lucide-react";

interface EisenhowerMatrixProps {
  todos: Todo[];
  onUpdate: (id: string, updates: Partial<Todo>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggle: (id: string) => void;
}

type Quadrant = "do" | "schedule" | "delegate" | "eliminate";

interface QuadrantConfig {
  id: Quadrant;
  title: string;
  subtitle: string;
  description: string;
  color: string;
  bgColor: string;
  borderColor: string;
  headerBg: string;
  icon: React.ReactNode;
}

const quadrants: QuadrantConfig[] = [
  {
    id: "do",
    title: "افعل الآن",
    subtitle: "عاجل ومهم",
    description: "المهام التي يجب إنجازها فوراً",
    color: "text-red-600 dark:text-red-400",
    bgColor: "bg-red-50 dark:bg-red-950/30",
    borderColor: "border-red-300 dark:border-red-500/30",
    headerBg: "bg-gradient-to-r from-red-500 to-rose-600",
    icon: <Zap className="w-4 h-4" />,
  },
  {
    id: "schedule",
    title: "حدد موعداً",
    subtitle: "مهم وليس عاجل",
    description: "المهام التي تحتاج خطة زمنية",
    color: "text-teal-600 dark:text-teal-400",
    bgColor: "bg-teal-50 dark:bg-teal-950/30",
    borderColor: "border-teal-300 dark:border-teal-500/30",
    headerBg: "bg-gradient-to-r from-teal-500 to-cyan-600",
    icon: <Target className="w-4 h-4" />,
  },
  {
    id: "delegate",
    title: "فوّض لآخرين",
    subtitle: "عاجل وليس مهم",
    description: "المهام التي يمكن تفويضها",
    color: "text-amber-600 dark:text-amber-400",
    bgColor: "bg-amber-50 dark:bg-amber-950/30",
    borderColor: "border-amber-300 dark:border-amber-500/30",
    headerBg: "bg-gradient-to-r from-amber-500 to-orange-600",
    icon: <Timer className="w-4 h-4" />,
  },
  {
    id: "eliminate",
    title: "تجاهل أو احذف",
    subtitle: "غير مهم وغير عاجل",
    description: "المهام غير الضرورية",
    color: "text-gray-500 dark:text-gray-400",
    bgColor: "bg-gray-50 dark:bg-gray-950/30",
    borderColor: "border-gray-300 dark:border-gray-600/30",
    headerBg: "bg-gradient-to-r from-gray-500 to-slate-600",
    icon: <Archive className="w-4 h-4" />,
  },
];

function classifyTask(todo: Todo): Quadrant {
  if (todo.is_completed) return "eliminate";

  const isHighPriority = todo.priority === "high";
  const isUrgent =
    todo.due_date &&
    new Date(todo.due_date).getTime() <=
      new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).getTime();

  if (isHighPriority && isUrgent) return "do";
  if (isHighPriority && !isUrgent) return "schedule";
  if (!isHighPriority && isUrgent) return "delegate";
  return "eliminate";
}

function getUpdatedFields(
  quadrant: Quadrant,
  currentDueDate: string | null
): Partial<Todo> {
  const today = new Date().toISOString().split("T")[0];
  const tomorrow = new Date(Date.now() + 86400000)
    .toISOString()
    .split("T")[0];
  const nextWeek = new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .split("T")[0];

  switch (quadrant) {
    case "do":
      return { priority: "high" as Priority, due_date: today };
    case "schedule":
      return { priority: "high" as Priority, due_date: nextWeek };
    case "delegate":
      return { priority: "medium" as Priority, due_date: tomorrow };
    case "eliminate":
      return { priority: "low" as Priority };
  }
}

function getQuadrantLabel(quadrant: Quadrant): string {
  switch (quadrant) {
    case "do":
      return "افعل الآن";
    case "schedule":
      return "حدد موعداً";
    case "delegate":
      return "فوّض";
    case "eliminate":
      return "تجاهل";
  }
}

export const EisenhowerMatrix = ({
  todos,
  onUpdate,
  onDelete,
  onToggle,
}: EisenhowerMatrixProps) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<Quadrant | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const taskClassification = useMemo(() => {
    const map: Record<Quadrant, Todo[]> = {
      do: [],
      schedule: [],
      delegate: [],
      eliminate: [],
    };
    todos.forEach((todo) => {
      const quadrant = classifyTask(todo);
      map[quadrant].push(todo);
    });
    return map;
  }, [todos]);

  const totalActive = useMemo(
    () => todos.filter((t) => !t.is_completed).length,
    [todos]
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent, todoId: string) => {
      setDraggedId(todoId);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", todoId);
    },
    []
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, quadrant: Quadrant) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDropTarget(quadrant);
    },
    []
  );

  const handleDragLeave = useCallback(() => {
    setDropTarget(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, targetQuadrant: Quadrant) => {
      e.preventDefault();
      const todoId = e.dataTransfer.getData("text/plain");
      setDraggedId(null);
      setDropTarget(null);

      const todo = todos.find((t) => t.id === todoId);
      if (!todo) return;

      const updates = getUpdatedFields(targetQuadrant, todo.due_date);
      await onUpdate(todoId, updates);
    },
    [todos, onUpdate]
  );

  const handleDragEnd = useCallback(() => {
    setDraggedId(null);
    setDropTarget(null);
  }, []);

  const handleMoveTask = useCallback(
    async (todoId: string, targetQuadrant: Quadrant) => {
      const todo = todos.find((t) => t.id === todoId);
      if (!todo) return;

      const updates = getUpdatedFields(targetQuadrant, todo.due_date);
      await onUpdate(todoId, updates);
      setOpenDropdown(null);
    },
    [todos, onUpdate]
  );

  const TaskCard = ({
    todo,
    currentQuadrant,
  }: {
    todo: Todo;
    currentQuadrant: Quadrant;
  }) => {
    const priorityColors = {
      high: "bg-red-500",
      medium: "bg-amber-500",
      low: "bg-emerald-500",
    };

    const isOverdue =
      todo.due_date &&
      new Date(todo.due_date) < new Date() &&
      !todo.is_completed;

    const isToday =
      todo.due_date &&
      new Date(todo.due_date).toDateString() === new Date().toDateString();

    return (
      <div
        draggable
        onDragStart={(e) => handleDragStart(e, todo.id)}
        onDragEnd={handleDragEnd}
        className={`group relative flex items-start gap-2 p-3 rounded-xl border transition-all duration-200 cursor-grab active:cursor-grabbing ${
          draggedId === todo.id
            ? "opacity-40 scale-95 rotate-2"
            : "bg-white dark:bg-slate-800/80 border-gray-200 dark:border-slate-600/30 hover:border-gray-300 dark:hover:border-slate-500/50 hover:shadow-lg dark:hover:shadow-slate-900/20"
        }`}
      >
        <GripVertical className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 mt-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />

        <button
          onClick={() => onToggle(todo.id)}
          className={`mt-0.5 w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
            todo.is_completed
              ? "bg-teal-500 border-teal-500"
              : "border-gray-300 dark:border-slate-500 hover:border-teal-400"
          }`}
        >
          {todo.is_completed && (
            <CheckCircle className="w-3 h-3 text-white" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <p
            className={`text-xs font-medium leading-tight ${
              todo.is_completed
                ? "line-through text-gray-400 dark:text-gray-500"
                : "text-gray-800 dark:text-white"
            }`}
          >
            {todo.title}
          </p>
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span
              className={`w-1.5 h-1.5 rounded-full ${priorityColors[todo.priority]}`}
            />
            <span className="text-[9px] text-gray-400 dark:text-gray-500">
              {todo.priority === "high"
                ? "عالية"
                : todo.priority === "medium"
                ? "متوسطة"
                : "منخفضة"}
            </span>
            {todo.due_date && (
              <span
                className={`text-[9px] px-1 py-0.5 rounded ${
                  isOverdue
                    ? "bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400"
                    : isToday
                    ? "bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400"
                    : "text-gray-400 dark:text-gray-500"
                }`}
              >
                {isOverdue ? "متأخرة" : isToday ? "اليوم" : todo.due_date}
              </span>
            )}
          </div>
        </div>

        {/* Move dropdown */}
        <div className="relative shrink-0" ref={openDropdown === todo.id ? dropdownRef : undefined}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setOpenDropdown(openDropdown === todo.id ? null : todo.id);
            }}
            className="p-1 rounded text-gray-300 dark:text-gray-600 hover:text-blue-500 dark:hover:text-blue-400 opacity-0 group-hover:opacity-100 transition-all"
            title="نقل المهمة"
          >
            <ArrowLeftRight className="w-3 h-3" />
          </button>

          {openDropdown === todo.id && (
            <div className="absolute left-0 top-7 z-50 w-40 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-xl shadow-xl dark:shadow-slate-900/50 py-1 animate-fadeIn">
              <div className="px-2.5 py-1.5 text-[9px] text-gray-400 dark:text-gray-500 font-medium border-b border-gray-100 dark:border-slate-700">
                نقل إلى:
              </div>
              {quadrants
                .filter((q) => q.id !== currentQuadrant)
                .map((q) => (
                  <button
                    key={q.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveTask(todo.id, q.id);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <span className={q.color}>{q.icon}</span>
                    <span>{getQuadrantLabel(q.id)}</span>
                  </button>
                ))}
            </div>
          )}
        </div>

        <button
          onClick={() => onDelete(todo.id)}
          className="p-1 rounded text-gray-300 dark:text-gray-600 hover:text-red-500 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all shrink-0"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Dashboard Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-teal-500" />
            مصفوفة أيزنهاور
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            قسّم مهامك حسب الأولوية والاستعجال
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-slate-800 rounded-lg">
            <Flag className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
              {totalActive} نشطة
            </span>
          </div>
        </div>
      </div>

      {/* Axis Labels */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-6">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 dark:bg-red-500/10 rounded-full border border-red-200 dark:border-red-500/20">
          <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
          <span className="text-xs font-semibold text-red-600 dark:text-red-400">
            عاجل
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 dark:bg-gray-500/10 rounded-full border border-gray-200 dark:border-gray-500/20">
          <span className="w-2 h-2 bg-gray-400 rounded-full" />
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            غير عاجل
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-teal-50 dark:bg-teal-500/10 rounded-full border border-teal-200 dark:border-teal-500/20">
          <span className="w-2 h-2 bg-teal-500 rounded-full animate-pulse" />
          <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
            مهم
          </span>
        </div>
      </div>

      {/* Matrix Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {quadrants.map((q) => {
          const tasks = taskClassification[q.id];
          const isOver = dropTarget === q.id;

          return (
            <div
              key={q.id}
              onDragOver={(e) => handleDragOver(e, q.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, q.id)}
              className={`rounded-2xl border-2 transition-all duration-300 overflow-hidden ${
                isOver
                  ? `${q.bgColor} ${q.borderColor} border-dashed scale-[1.02] shadow-lg`
                  : `bg-white dark:bg-slate-800/60 border-gray-200 dark:border-slate-700/50 hover:border-gray-300 dark:hover:border-slate-600/50`
              }`}
            >
              {/* Quadrant Header */}
              <div
                className={`${q.headerBg} px-4 py-3 flex items-center gap-2`}
              >
                <span className="text-white/90">{q.icon}</span>
                <div className="flex-1">
                  <h3 className="text-xs font-bold text-white">{q.title}</h3>
                  <p className="text-[10px] text-white/70">{q.subtitle}</p>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white font-bold min-w-[20px] text-center">
                  {tasks.length}
                </span>
              </div>

              {/* Tasks */}
              <div className="p-3 space-y-2 min-h-[140px] sm:min-h-[180px] max-h-[350px] overflow-y-auto">
                {tasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full min-h-[140px]">
                    <div className="p-3 rounded-full bg-gray-100 dark:bg-slate-700/50 mb-2">
                      {q.icon}
                    </div>
                    <p className="text-[10px] text-gray-400 dark:text-gray-500 text-center">
                      اسحب المهام هنا
                    </p>
                    <p className="text-[9px] text-gray-300 dark:text-gray-600 text-center mt-1">
                      أو استخدم القائمة المنوسلة
                    </p>
                  </div>
                ) : (
                  tasks.map((todo) => (
                    <TaskCard
                      key={todo.id}
                      todo={todo}
                      currentQuadrant={q.id}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 pt-2">
        <div className="flex items-center gap-1.5">
          <ArrowLeftRight className="w-3 h-3 text-gray-400" />
          <span className="text-[10px] text-gray-400 dark:text-gray-500">
            اسحب للنقل
          </span>
        </div>
        <span className="text-gray-300 dark:text-gray-600">•</span>
        <div className="flex items-center gap-1.5">
          <ChevronDown className="w-3 h-3 text-gray-400" />
          <span className="text-[10px] text-gray-400 dark:text-gray-500">
            أو اضغط على أيقونة النقل
          </span>
        </div>
      </div>
    </div>
  );
};
