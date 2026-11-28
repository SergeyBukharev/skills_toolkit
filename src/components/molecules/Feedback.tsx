import type { ReactNode } from "react";
import { CircleCheck, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import "./Feedback.css";

export type FeedbackTone = "info" | "success" | "warning" | "error";
export const feedbackIcons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
};

export function Notice({
  tone = "info",
  children,
  className,
  role,
  id,
  onDismiss,
  dismissLabel = "Закрыть сообщение",
}: {
  tone?: FeedbackTone;
  children: ReactNode;
  className?: string;
  role?: "status" | "alert";
  id?: string;
  onDismiss?: () => void;
  dismissLabel?: string;
}) {
  const Icon = feedbackIcons[tone];
  return (
    <div
      id={id}
      className={className ? `notice ${className}` : "notice"}
      data-tone={tone}
      role={role}
    >
      <span className="notice__icon">
        <Icon size={16} aria-hidden="true" />
      </span>
      <div className="notice__body">{children}</div>
      {onDismiss && (
        <button className="notice__close" type="button" aria-label={dismissLabel} onClick={onDismiss}>
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={className ? `skeleton ${className}` : "skeleton"} aria-hidden="true" />;
}

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="page-skeleton" role="status" aria-label={label}>
      <Skeleton className="page-skeleton__title" />
      <Skeleton className="page-skeleton__line" />
      <div className="page-skeleton__cards">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  );
}
