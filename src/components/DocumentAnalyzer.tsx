"use client";

import { useState, useRef, useCallback } from "react";
import { SubTask, Attachment } from "@/types/todo";
import { useDocumentAnalyzer } from "@/hooks/useDocumentAnalyzer";
import { supabase } from "@/lib/supabase";
import {
  Upload,
  FileText,
  Code,
  File,
  Trash2,
  Loader2,
  Sparkles,
  CheckCircle,
  X,
  Clipboard,
  ArrowDownToLine,
  Image,
} from "lucide-react";

interface DocumentAnalyzerProps {
  todoId: string;
  onAddSubTasks: (subTasks: SubTask[]) => Promise<void>;
  onSaveAttachment: (attachment: Attachment) => Promise<void>;
}

interface AttachedFile {
  name: string;
  type: string;
  content: string;
  size: number;
  rawFile?: File;
}

const FILE_ICONS: Record<string, typeof FileText> = {
  pdf: FileText,
  txt: FileText,
  md: FileText,
  js: Code,
  ts: Code,
  tsx: Code,
  jsx: Code,
  py: Code,
  java: Code,
  cpp: Code,
  c: Code,
  html: Code,
  css: Code,
  json: Code,
  png: Image,
  jpg: Image,
  jpeg: Image,
  gif: Image,
  svg: Image,
};

function getFileIcon(fileName: string): typeof FileText {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  return FILE_ICONS[ext] || File;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ACCEPTED_EXTENSIONS = [
  "txt",
  "md",
  "pdf",
  "js",
  "ts",
  "tsx",
  "jsx",
  "py",
  "java",
  "cpp",
  "c",
  "html",
  "css",
  "json",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "svg",
];

export const DocumentAnalyzer = ({
  todoId,
  onAddSubTasks,
  onSaveAttachment,
}: DocumentAnalyzerProps) => {
  const [attachedFile, setAttachedFile] = useState<AttachedFile | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [showTextArea, setShowTextArea] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    isAnalyzing,
    analysisError,
    analysisResult,
    analyze,
    clearResult,
    clearError,
    reset,
  } = useDocumentAnalyzer();

  const hasContent = attachedFile || pastedText.trim().length > 0;

  const uploadToStorage = useCallback(
    async (file: File): Promise<Attachment | null> => {
      try {
        const fileExt = file.name.split(".").pop();
        const filePath = `${todoId}/${crypto.randomUUID()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("task-attachments")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          console.error("Upload error:", uploadError);
          return null;
        }

        const { data: urlData } = supabase.storage
          .from("task-attachments")
          .getPublicUrl(filePath);

        const attachment: Attachment = {
          id: crypto.randomUUID(),
          name: file.name,
          url: urlData.publicUrl,
          type: file.type,
          size: file.size,
          created_at: new Date().toISOString(),
        };

        return attachment;
      } catch (err) {
        console.error("Storage upload failed:", err);
        return null;
      }
    },
    [todoId]
  );

  const handleFileRead = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setAttachedFile({
          name: file.name,
          type: file.type,
          content,
          size: file.size,
          rawFile: file,
        });
        setShowTextArea(false);
        setPastedText("");
        clearResult();
      };
      reader.readAsText(file);
    },
    [clearResult]
  );

  const handleFileDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFileRead(file);
    },
    [handleFileRead]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFileRead(file);
    },
    [handleFileRead]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const text = e.clipboardData.getData("text");
      if (text && !attachedFile) {
        setPastedText(text);
        setShowTextArea(true);
        clearResult();
      }
    },
    [attachedFile, clearResult]
  );

  const handleRemoveFile = useCallback(() => {
    setAttachedFile(null);
    setPastedText("");
    setShowTextArea(false);
    reset();
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [reset]);

  const handleUploadAndAnalyze = useCallback(async () => {
    if (attachedFile?.rawFile) {
      setIsUploading(true);
      try {
        const attachment = await uploadToStorage(attachedFile.rawFile);
        if (attachment) {
          await onSaveAttachment(attachment);
        }
      } catch (err) {
        console.error("Failed to upload file:", err);
      } finally {
        setIsUploading(false);
      }
    }

    if (attachedFile) {
      await analyze(attachedFile.content, attachedFile.name, attachedFile.type);
    } else if (pastedText.trim()) {
      await analyze(pastedText.trim());
    }
  }, [attachedFile, pastedText, uploadToStorage, onSaveAttachment, analyze]);

  const handleAddSubTasks = useCallback(async () => {
    if (analysisResult?.subTasks) {
      await onAddSubTasks(analysisResult.subTasks);
      clearResult();
      handleRemoveFile();
    }
  }, [analysisResult, onAddSubTasks, clearResult, handleRemoveFile]);

  return (
    <div className="mt-3 border-t border-gray-100 dark:border-slate-700/50 pt-3 transition-colors">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS.map((e) => `.${e}`).join(",")}
        onChange={handleFileSelect}
        className="hidden"
      />

      {!attachedFile && !showTextArea ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleFileDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
            isDragOver
              ? "border-teal-400 bg-teal-50 dark:bg-teal-500/10 scale-[1.01]"
              : "border-gray-200 dark:border-slate-600/50 hover:border-teal-300 dark:hover:border-teal-500/30 hover:bg-gray-50 dark:hover:bg-slate-700/30"
          }`}
        >
          <Upload
            className={`w-5 h-5 ${
              isDragOver
                ? "text-teal-500"
                : "text-gray-400 dark:text-gray-500"
            }`}
          />
          <div className="text-center">
            <p className="text-xs font-medium text-gray-600 dark:text-gray-300">
              اسحب ملفاً هنا أو انقر للرفع
            </p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">
              PDF, TXT, كود, أو صور
            </p>
          </div>
        </div>
      ) : attachedFile ? (
        <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-teal-50 to-cyan-50 dark:from-teal-500/10 dark:to-cyan-500/10 border border-teal-200 dark:border-teal-500/20 rounded-xl transition-colors">
          {(() => {
            const FileIcon = getFileIcon(attachedFile.name);
            return (
              <div className="p-2 bg-teal-100 dark:bg-teal-500/20 rounded-lg">
                <FileIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
            );
          })()}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-800 dark:text-white truncate">
              {attachedFile.name}
            </p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500">
              {formatFileSize(attachedFile.size)}
            </p>
          </div>
          <button
            onClick={handleRemoveFile}
            className="p-1.5 text-red-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
            title="إزالة الملف"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Clipboard className="w-3.5 h-3.5 text-teal-500" />
              <span className="text-[10px] font-medium text-gray-500 dark:text-gray-400">
                نص ملصق
              </span>
            </div>
            <button
              onClick={handleRemoveFile}
              className="p-1 text-gray-400 hover:text-red-400 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            onPaste={handlePaste}
            rows={4}
            className="w-full px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-slate-700/50 border border-gray-200 dark:border-slate-600/50 text-gray-800 dark:text-white resize-none transition-colors placeholder-gray-400 dark:placeholder-gray-500"
            placeholder="الصق نصاً هنا للتحليل..."
          />
        </div>
      )}

      {attachedFile && !showTextArea && (
        <button
          onClick={() => {
            setShowTextArea(true);
            setAttachedFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
          }}
          className="flex items-center gap-1.5 mt-2 text-[10px] text-gray-400 dark:text-gray-500 hover:text-teal-500 dark:hover:text-teal-400 transition-colors"
        >
          <Clipboard className="w-3 h-3" />
          لصق نص بدلاً من الملف
        </button>
      )}

      {hasContent && !analysisResult && (
        <button
          onClick={handleUploadAndAnalyze}
          disabled={isAnalyzing || isUploading}
          className="w-full mt-3 py-2.5 bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 text-white rounded-xl flex items-center justify-center gap-2 text-xs font-medium transition-all disabled:opacity-60 shadow-lg shadow-teal-500/20"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري رفع الملف...</span>
            </>
          ) : isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري التحليل...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>تحليل بالذكاء الاصطناعي ✨</span>
            </>
          )}
        </button>
      )}

      {analysisError && (
        <div className="mt-3 p-2.5 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl flex items-center justify-between transition-colors">
          <span className="text-[11px] text-red-500 dark:text-red-400">
            {analysisError}
          </span>
          <button
            onClick={clearError}
            className="text-red-400 hover:text-red-300"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {analysisResult && (
        <div className="mt-3 space-y-3 animate-fadeIn">
          <div className="p-3 bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-500/10 dark:to-cyan-500/10 border border-teal-200 dark:border-teal-500/20 rounded-xl transition-colors">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-1 bg-teal-100 dark:bg-teal-500/20 rounded-md">
                <CheckCircle className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              </div>
              <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">
                ملخص التحليل
              </span>
            </div>
            <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed">
              {analysisResult.summary}
            </p>
          </div>

          {analysisResult.subTasks.length > 0 && (
            <div className="p-3 bg-gray-50 dark:bg-slate-700/30 border border-gray-200 dark:border-slate-600/30 rounded-xl transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                  مهام مستخرجة ({analysisResult.subTasks.length})
                </span>
              </div>
              <div className="space-y-1.5">
                {analysisResult.subTasks.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center gap-2 text-[11px] text-gray-600 dark:text-gray-400"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
                    {st.title}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleAddSubTasks}
              className="flex-1 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium transition-colors"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              إضافة المهام الفرعية
            </button>
            <button
              onClick={() => {
                clearResult();
                handleRemoveFile();
              }}
              className="px-3 py-2 bg-gray-200 dark:bg-slate-600 hover:bg-gray-300 dark:hover:bg-slate-500 text-gray-600 dark:text-gray-300 rounded-xl flex items-center justify-center gap-1 text-xs transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
