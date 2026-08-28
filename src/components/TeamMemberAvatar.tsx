"use client";

import { TeamMember } from "@/types/team";

interface TeamMemberAvatarProps {
  member: TeamMember;
  size?: "sm" | "md" | "lg";
  showTooltip?: boolean;
}

export const TeamMemberAvatar = ({
  member,
  size = "sm",
  showTooltip = true,
}: TeamMemberAvatarProps) => {
  const sizeClasses = {
    sm: "w-6 h-6 text-[10px]",
    md: "w-8 h-8 text-xs",
    lg: "w-10 h-10 text-sm",
  };

  return (
    <div className="relative group inline-flex">
      <div
        className={`${sizeClasses[size]} rounded-full flex items-center justify-center text-white font-bold shadow-sm ring-2 ring-white dark:ring-slate-800 transition-transform hover:scale-110`}
        style={{ backgroundColor: member.color }}
        title={member.name}
      >
        {member.name[0]}
      </div>
      {showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 bg-gray-800 dark:bg-gray-700 text-white text-[10px] rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
          {member.name}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-800 dark:border-t-gray-700" />
        </div>
      )}
    </div>
  );
};
