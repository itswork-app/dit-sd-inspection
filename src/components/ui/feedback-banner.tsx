"use client";

import { AlertTriangleIcon, CheckCircleIcon, CloseIcon } from "./icons";

export type FeedbackState = {
  kind: "ok" | "err";
  text: string;
} | null;

type FeedbackBannerProps = {
  feedback: FeedbackState;
  onDismiss?: () => void;
};

export function FeedbackBanner({ feedback, onDismiss }: FeedbackBannerProps) {
  if (!feedback) return null;

  return (
    <div
      className={`feedback-banner ${
        feedback.kind === "ok" ? "feedback-banner-ok" : "feedback-banner-err"
      }`}
      role={feedback.kind === "err" ? "alert" : "status"}
    >
      <span className="feedback-banner-icon" aria-hidden="true">
        {feedback.kind === "ok" ? <CheckCircleIcon size={18} /> : <AlertTriangleIcon size={18} />}
      </span>
      <p className="feedback-banner-text">{feedback.text}</p>
      {onDismiss ? (
        <button
          type="button"
          className="feedback-dismiss-btn"
          onClick={onDismiss}
          aria-label="Tutup pesan"
        >
          <CloseIcon size={15} />
        </button>
      ) : null}
    </div>
  );
}
