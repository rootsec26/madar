"use client";

import { useState, useRef, useEffect } from "react";
import { TaskComment, TeamMember } from "@/types/team";
import { useTaskComments } from "@/hooks/useTeam";
import { TeamMemberAvatar } from "./TeamMemberAvatar";
import { MessageCircle, Send, Trash2, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";

interface TaskCommentsProps {
  taskId: string;
  currentMember: TeamMember | null;
}

export const TaskComments = ({ taskId, currentMember }: TaskCommentsProps) => {
  const { comments, isLoading, addComment, deleteComment } =
    useTaskComments(taskId);
  const [newComment, setNewComment] = useState("");
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments.length]);

  const handleSend = async () => {
    if (!newComment.trim() || !currentMember || isSending) return;
    setIsSending(true);
    try {
      await addComment(newComment.trim(), currentMember);
      setNewComment("");
    } catch (err) {
      console.error("Failed to add comment:", err);
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await deleteComment(commentId);
    } catch (err) {
      console.error("Failed to delete comment:", err);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 mb-3">
        <MessageCircle className="w-4 h-4 text-gray-400" />
        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
          التعليقات ({comments.length})
        </span>
      </div>

      {/* Comments list */}
      <div className="flex-1 overflow-y-auto space-y-3 max-h-64 min-h-[120px] pr-1">
        {isLoading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 text-teal-500 animate-spin" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-6">
            <MessageCircle className="w-8 h-8 mx-auto text-gray-200 dark:text-slate-700 mb-2" />
            <p className="text-xs text-gray-400 dark:text-gray-500">
              لا توجد تعليقات بعد. كن أول من يعلّق!
            </p>
          </div>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="group flex gap-2.5">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0 mt-0.5"
                style={{ backgroundColor: comment.author_color }}
              >
                {comment.author_name[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    {comment.author_name}
                  </span>
                  <span className="text-[10px] text-gray-400 dark:text-gray-500">
                    {formatDistanceToNow(new Date(comment.created_at), {
                      addSuffix: true,
                      locale: ar,
                    })}
                  </span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 break-words leading-relaxed">
                  {comment.content}
                </p>
              </div>
              {currentMember && comment.author_id === currentMember.id && (
                <button
                  onClick={() => handleDelete(comment.id)}
                  className="p-1 text-red-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5"
                  title="حذف التعليق"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Comment input */}
      {currentMember && (
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-slate-700/50">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
            style={{ backgroundColor: currentMember.color }}
          >
            {currentMember.name[0]}
          </div>
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="اكتب تعليقاً..."
            className="flex-1 px-3 py-1.5 text-sm rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
          />
          <button
            onClick={handleSend}
            disabled={!newComment.trim() || isSending}
            className="p-1.5 text-teal-500 hover:bg-teal-50 dark:hover:bg-teal-500/10 rounded-xl transition-colors disabled:opacity-50"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      )}

      {!currentMember && (
        <p className="text-[11px] text-gray-400 dark:text-gray-500 text-center mt-3 pt-3 border-t border-gray-100 dark:border-slate-700/50">
          يرجى إنشاء اسم مستخدم من الإعدادات للكتابة في التعليقات
        </p>
      )}
    </div>
  );
};
