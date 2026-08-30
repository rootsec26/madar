"use client";

import { TodoFilters } from "@/types/todo";
import { Filter, ArrowUpDown } from "lucide-react";

interface FilterBarProps {
  filters: TodoFilters;
  onFiltersChange: (filters: TodoFilters) => void;
  taskCount: number;
}

export const FilterBar = ({
  filters,
  onFiltersChange,
  taskCount,
}: FilterBarProps) => {
  const sortOptions: { value: TodoFilters["sortBy"]; label: string }[] = [
    { value: "created_at", label: "الأحدث أولاً" },
    { value: "due_date", label: "تاريخ الاستحقاق" },
    { value: "priority", label: "الأولوية" },
  ];

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-white transition-colors">
          المهام الحالية
        </h3>
        <span className="text-xs px-2.5 py-0.5 bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 rounded-full font-medium border border-blue-200 dark:border-blue-500/20 transition-colors">
          {taskCount} المهام
        </span>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative">
          <select
            value={filters.sortBy}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                sortBy: e.target.value as TodoFilters["sortBy"],
              })
            }
            className="appearance-none pl-8 pr-3 py-1.5 rounded-lg bg-gray-100 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-xs font-medium text-gray-600 dark:text-gray-300 focus:ring-2 focus:ring-teal-500/50 cursor-pointer transition-colors"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ArrowUpDown className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
        </div>
        <button className="p-1.5 rounded-lg bg-gray-100 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-slate-600/50 transition-colors">
          <Filter className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
