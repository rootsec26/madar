"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { TeamMember } from "@/types/team";
import { TeamMemberAvatar } from "./TeamMemberAvatar";
import { Users, Check, X, Plus, Search, Loader2 } from "lucide-react";

interface AssigneeSelectorProps {
  members: TeamMember[];
  selectedIds: string[];
  onToggle: (memberId: string) => void;
  onAddMember?: (name: string, color: string, username?: string) => void;
  onSearchMembers?: (query: string) => Promise<TeamMember[]>;
}

const AVATAR_COLORS = [
  "#6366f1",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ef4444",
  "#06b6d4",
  "#84cc16",
  "#f97316",
];

export const AssigneeSelector = ({
  members,
  selectedIds,
  onToggle,
  onAddMember,
  onSearchMembers,
}: AssigneeSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newColor, setNewColor] = useState(AVATAR_COLORS[0]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TeamMember[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [addError, setAddError] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setShowAdd(false);
        setSearchQuery("");
        setSearchResults([]);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearch = useCallback(
    async (query: string) => {
      if (!query.trim() || !onSearchMembers) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      try {
        const results = await onSearchMembers(query);
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    },
    [onSearchMembers]
  );

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      handleSearch(value);
    }, 300);
  };

  const handleAdd = () => {
    if (!newName.trim() || !onAddMember) return;

    setAddError("");

    if (newUsername.trim() && !/^[a-zA-Z0-9_]+$/.test(newUsername.trim())) {
      setAddError("اسم المستخدم يجب أن يحتوي على أحرف إنجليزية وأرقام فقط");
      return;
    }

    onAddMember(newName.trim(), newColor, newUsername.trim() || undefined);
    setNewName("");
    setNewUsername("");
    setNewColor(AVATAR_COLORS[0]);
    setShowAdd(false);
  };

  const filteredMembers = members.filter((m) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      (m.username && m.username.toLowerCase().includes(q))
    );
  });

  const displayMembers = searchQuery.trim() ? searchResults : filteredMembers;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700/50 rounded-xl transition-colors"
      >
        <Users className="w-4 h-4" />
        <span>إسناد</span>
        {selectedIds.length > 0 && (
          <span className="text-xs bg-teal-100 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400 px-1.5 rounded-full">
            {selectedIds.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-72 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 overflow-hidden">
          {/* Search */}
          <div className="p-2 border-b border-gray-100 dark:border-slate-700">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="بحث بالاسم أو اسم المستخدم..."
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-1 focus:ring-teal-500/50"
                autoFocus
              />
              {isSearching && (
                <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-teal-500 animate-spin" />
              )}
            </div>
          </div>

          {/* Members list */}
          <div className="max-h-48 overflow-y-auto p-1">
            {displayMembers.length > 0 ? (
              displayMembers.map((member) => {
                const isSelected = selectedIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    onClick={() => onToggle(member.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${
                      isSelected
                        ? "bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700/50"
                    }`}
                  >
                    <TeamMemberAvatar
                      member={member}
                      size="sm"
                      showTooltip={false}
                    />
                    <div className="flex-1 text-right min-w-0">
                      <p className="truncate">{member.name}</p>
                      {member.username && (
                        <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate" dir="ltr">
                          @{member.username}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-teal-500 shrink-0" />
                    )}
                  </button>
                );
              })
            ) : (
              <p className="text-center text-xs text-gray-400 dark:text-gray-500 py-3">
                {searchQuery.trim()
                  ? "لم يتم العثور على أعضاء"
                  : "لا يوجد أعضاء بعد"}
              </p>
            )}
          </div>

          {/* Add new member */}
          {onAddMember && (
            <div className="border-t border-gray-100 dark:border-slate-700 p-2">
              {showAdd ? (
                <div className="space-y-2">
                  <div className="flex gap-1 flex-wrap px-1">
                    {AVATAR_COLORS.map((color) => (
                      <button
                        key={color}
                        onClick={() => setNewColor(color)}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          newColor === color
                            ? "scale-125 ring-2 ring-offset-1 ring-gray-400"
                            : ""
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="اسم العضو..."
                    className="w-full px-2 py-1 text-sm rounded-lg bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white"
                    autoFocus
                  />
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs">
                      @
                    </span>
                    <input
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                      placeholder="username (اختياري)"
                      className="w-full pl-6 pr-2 py-1 text-sm rounded-lg bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white"
                      dir="ltr"
                    />
                  </div>
                  {addError && (
                    <p className="text-[10px] text-red-500">{addError}</p>
                  )}
                  <div className="flex gap-1">
                    <button
                      onClick={handleAdd}
                      className="flex-1 p-1 text-teal-500 hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-lg text-sm"
                    >
                      <Check className="w-4 h-4 mx-auto" />
                    </button>
                    <button
                      onClick={() => {
                        setShowAdd(false);
                        setAddError("");
                      }}
                      className="p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-700/50 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowAdd(true)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-700/50 rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة عضو جديد</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
