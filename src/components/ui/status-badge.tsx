import { getStatusMeta, type StatusTone } from "@/lib/ui/status-meta";
import { AlertTriangleIcon, CheckCircleIcon, ClockIcon, InfoIcon } from "./icons";

type StatusBadgeProps = {
  status: string;
  label?: string;
  tone?: StatusTone;
  suffix?: string;
  className?: string;
};

const TONE_CLASS: Record<StatusTone, string> = {
  success: "status-badge-approved",
  warning: "status-badge-pending",
  danger: "status-badge-rejected",
  info: "status-badge-info",
  neutral: "status-badge-neutral"
};

export function StatusBadge({ status, label, tone, suffix, className = "" }: StatusBadgeProps) {
  const meta = getStatusMeta(status);
  const resolvedTone = tone ?? meta.tone;
  const resolvedLabel = label ?? meta.label;

  return (
    <span className={`status-badge ${TONE_CLASS[resolvedTone]} ${className}`.trim()}>
      <span className="status-badge-icon" aria-hidden="true">
        {meta.icon === "check" && resolvedTone !== "danger" ? (
          <CheckCircleIcon size={12} />
        ) : meta.icon === "alert" || resolvedTone === "danger" ? (
          <AlertTriangleIcon size={12} />
        ) : meta.icon === "clock" ? (
          <ClockIcon size={12} />
        ) : meta.icon === "info" ? (
          <InfoIcon size={12} />
        ) : (
          <span className="status-badge-dot" />
        )}
      </span>
      <span>{resolvedLabel}</span>
      {suffix ? <span className="status-badge-suffix">{suffix}</span> : null}
    </span>
  );
}
