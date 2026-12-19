import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { Toast } from "../hooks";

export function ToastStack({ toasts }: { toasts: Toast[] }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-item ${t.kind}`}>
          {t.kind === "ok" ? (
            <CheckCircle2 size={16} />
          ) : t.kind === "error" ? (
            <AlertCircle size={16} />
          ) : (
            <Info size={16} />
          )}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}
