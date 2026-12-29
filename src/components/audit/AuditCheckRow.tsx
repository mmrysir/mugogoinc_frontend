"use client";

import { AuditCheck } from "@/lib/api";
import {
  getCheckStatusBadge,
  getMetaCharCount,
  getMetaDescriptionNote,
} from "@/components/audit/checkDisplay";

export default function AuditCheckRow({
  check,
  compact = false,
}: {
  check: AuditCheck;
  compact?: boolean;
}) {
  const badge = getCheckStatusBadge(check);
  const charCount = getMetaCharCount(check);
  const note = getMetaDescriptionNote(check);
  const detail = check.message || check.evidence;

  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex-1 min-w-[200px]">
        <div
          className={compact ? "text-xs font-medium" : "text-sm font-medium"}
          style={{ color: "var(--text-primary)" }}
        >
          {check.title}
        </div>
        {detail && (
          <div
            className={compact ? "text-[10px]" : "text-xs"}
            style={{ color: "var(--text-muted)" }}
          >
            {detail}
          </div>
        )}
        {note && (
          <div
            className="text-[10px] mt-1"
            style={{ color: "var(--text-muted)" }}
          >
            {note}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1.5 flex-shrink-0">
        {charCount !== null && (
          <span
            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
            style={{
              background: "var(--bg-base)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border)",
            }}
          >
            {charCount} chars
          </span>
        )}
        <span
          className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0 whitespace-nowrap"
          style={{ background: badge.background, color: badge.color }}
        >
          {badge.label}
        </span>
      </div>
    </div>
  );
}
