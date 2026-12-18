"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  SeoChecklistRun,
  SeoPlaybookPillar,
  SeoPillarRun,
  SeoRunStatus,
} from "@/lib/api";

// ── Constants & helpers ───────────────────────────────────────────────────────

const CYCLES = ["2026-Q3", "2026-Q4", "2027-Q1"];
const DEFAULT_CYCLE = "2026-Q4";

type Draft = {
  checked: string[];
  notes: Record<string, string>;
};

function statusForScore(score: number): SeoRunStatus {
  if (score >= 80) return "Healthy";
  if (score >= 50) return "Needs Review";
  return "Action Required";
}

function statusStyle(status: SeoRunStatus): {
  color: string;
  background: string;
  border: string;
} {
  if (status === "Healthy") {
    return {
      color: "#34d399",
      background: "rgba(52,211,153,0.12)",
      border: "rgba(52,211,153,0.35)",
    };
  }
  if (status === "Needs Review") {
    return {
      color: "#fbbf24",
      background: "rgba(251,191,36,0.12)",
      border: "rgba(251,191,36,0.35)",
    };
  }
  return {
    color: "#fb7185",
    background: "rgba(251,113,133,0.12)",
    border: "rgba(251,113,133,0.35)",
  };
}

function computeScore(pillar: SeoPlaybookPillar, checked: string[]): number {
  const checkedSet = new Set(checked);
  const total = pillar.items.reduce(
    (sum, item) => (checkedSet.has(item.id) ? sum + item.weight : sum),
    0
  );
  return Math.max(0, Math.min(100, total));
}

function formatTimestamp(value?: string | null): string {
  if (!value) return "Not saved yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function isDirty(
  pillar: SeoPlaybookPillar,
  run: SeoChecklistRun | null,
  draft: Draft | null | undefined
): boolean {
  if (!draft) return false;
  const savedChecked = new Set(run?.checked_item_ids || []);
  const draftChecked = new Set(draft.checked);
  if (savedChecked.size !== draftChecked.size) return true;
  for (const id of draftChecked) {
    if (!savedChecked.has(id)) return true;
  }
  const savedNotes = run?.notes || {};
  for (const item of pillar.items) {
    if ((savedNotes[item.id] || "") !== (draft.notes[item.id] || "")) {
      return true;
    }
  }
  return false;
}

async function copyToClipboard(text: string): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // fall through to execCommand fallback
    }
  }
  if (typeof document === "undefined") {
    throw new Error("Clipboard is unavailable");
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  textarea.style.left = "0";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  try {
    const ok = document.execCommand("copy");
    if (!ok) throw new Error("Copy command failed");
  } finally {
    document.body.removeChild(textarea);
  }
}

// ── Lightweight SOP markdown renderer ─────────────────────────────────────────

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} style={{ color: "var(--text-primary)" }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

function SopMarkdown({ markdown }: { markdown: string }) {
  const lines = markdown.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const flushList = () => {
    if (listItems.length === 0) return;
    const key = `list-${blocks.length}`;
    const items = listItems.map((item, index) => (
      <li
        key={index}
        className={listType === "ol" ? "list-decimal ml-5" : "list-disc ml-5"}
      >
        {renderInline(item)}
      </li>
    ));
    blocks.push(
      listType === "ol" ? (
        <ol key={key} className="space-y-1 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          {items}
        </ol>
      ) : (
        <ul key={key} className="space-y-1 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          {items}
        </ul>
      )
    );
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      return;
    }
    if (line.startsWith("### ")) {
      flushList();
      blocks.push(
        <h4
          key={`h4-${index}`}
          className="text-sm font-bold mt-4 mb-1"
          style={{ color: "var(--text-primary)" }}
        >
          {renderInline(line.slice(4))}
        </h4>
      );
      return;
    }
    if (line.startsWith("## ")) {
      flushList();
      blocks.push(
        <h3
          key={`h3-${index}`}
          className="text-base font-bold mt-4 mb-2"
          style={{ color: "var(--text-primary)" }}
        >
          {renderInline(line.slice(3))}
        </h3>
      );
      return;
    }
    if (line.startsWith("# ")) {
      flushList();
      blocks.push(
        <h2
          key={`h2-${index}`}
          className="text-lg font-bold mb-2"
          style={{ color: "var(--text-primary)" }}
        >
          {renderInline(line.slice(2))}
        </h2>
      );
      return;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listItems.push(line.replace(/^\d+\.\s+/, ""));
      return;
    }
    if (/^[-*]\s+/.test(line)) {
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listItems.push(line.replace(/^[-*]\s+/, ""));
      return;
    }
    flushList();
    blocks.push(
      <p
        key={`p-${index}`}
        className="text-sm leading-relaxed"
        style={{ color: "var(--text-muted)" }}
      >
        {renderInline(line)}
      </p>
    );
  });
  flushList();

  return <div className="space-y-2">{blocks}</div>;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function SeoConsole({ buId }: { buId: string }) {
  const [cycle, setCycle] = useState(DEFAULT_CYCLE);
  const [pillars, setPillars] = useState<SeoPillarRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPillarId, setSelectedPillarId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [sopOpen, setSopOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.seoConsole.getRuns(buId, cycle);
      setPillars(res.pillars);
      const nextDrafts: Record<string, Draft> = {};
      res.pillars.forEach(({ pillar, run }) => {
        nextDrafts[pillar.id] = {
          checked: [...(run.checked_item_ids || [])],
          notes: { ...(run.notes || {}) },
        };
      });
      setDrafts(nextDrafts);
      setSelectedPillarId((prev) => {
        if (prev && res.pillars.some((entry) => entry.pillar.id === prev)) {
          return prev;
        }
        return res.pillars[0]?.pillar.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load SEO Console."
      );
    } finally {
      setLoading(false);
    }
  }, [buId, cycle]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const selectedEntry = useMemo(
    () => pillars.find((entry) => entry.pillar.id === selectedPillarId) ?? null,
    [pillars, selectedPillarId]
  );
  const selectedPillar = selectedEntry?.pillar ?? null;
  const selectedRun = selectedEntry?.run ?? null;
  const selectedDraft = selectedPillar
    ? drafts[selectedPillar.id] ?? {
        checked: selectedRun?.checked_item_ids ?? [],
        notes: selectedRun?.notes ?? {},
      }
    : null;
  const selectedScore =
    selectedPillar && selectedDraft
      ? computeScore(selectedPillar, selectedDraft.checked)
      : 0;
  const selectedStatus = statusForScore(selectedScore);
  const selectedDirty =
    selectedPillar && isDirty(selectedPillar, selectedRun, selectedDraft);

  const cycleOptions = useMemo(
    () => (CYCLES.includes(cycle) ? CYCLES : [cycle, ...CYCLES]),
    [cycle]
  );

  const toggleItem = (pillarId: string, itemId: string) => {
    setDrafts((prev) => {
      const current = prev[pillarId] ?? { checked: [], notes: {} };
      const has = current.checked.includes(itemId);
      const checked = has
        ? current.checked.filter((id) => id !== itemId)
        : [...current.checked, itemId];
      return { ...prev, [pillarId]: { ...current, checked } };
    });
    setNotice(null);
  };

  const updateNote = (pillarId: string, itemId: string, value: string) => {
    setDrafts((prev) => {
      const current = prev[pillarId] ?? { checked: [], notes: {} };
      return {
        ...prev,
        [pillarId]: {
          ...current,
          notes: { ...current.notes, [itemId]: value },
        },
      };
    });
    setNotice(null);
  };

  const handleSave = async () => {
    if (!selectedPillar || !selectedDraft) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await api.seoConsole.saveRun(
        buId,
        selectedPillar.id,
        cycle,
        {
          checked_item_ids: selectedDraft.checked,
          notes: selectedDraft.notes,
        }
      );
      setPillars((prev) =>
        prev.map((entry) =>
          entry.pillar.id === selectedPillar.id
            ? { ...entry, run: saved }
            : entry
        )
      );
      setDrafts((prev) => ({
        ...prev,
        [selectedPillar.id]: {
          checked: [...saved.checked_item_ids],
          notes: { ...saved.notes },
        },
      }));
      setNotice("Progress saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save progress.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyTemplate = async (itemId: string, template: string) => {
    setError(null);
    try {
      await copyToClipboard(template);
      setCopiedItemId(itemId);
      setNotice("Client template copied to clipboard.");
      window.setTimeout(() => {
        setCopiedItemId((prev) => (prev === itemId ? null : prev));
      }, 2000);
    } catch {
      setError("Could not copy the template to the clipboard.");
    }
  };

  const handleCopySummary = async () => {
    if (!selectedPillar) return;
    setSummaryLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.seoConsole.getRecommendation(
        buId,
        selectedPillar.id,
        cycle
      );
      await copyToClipboard(res.recommendation);
      setNotice("Client summary copied to clipboard.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate client summary."
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  return (
    <div className="space-y-6 mt-6">
      {error && (
        <div
          className="rounded-xl border p-3 text-sm"
          style={{
            background: "rgba(251,113,133,0.08)",
            borderColor: "rgba(251,113,133,0.35)",
            color: "#fb7185",
          }}
        >
          {error}
        </div>
      )}

      {/* ── Header & Cycle Selector ──────────────────────────────────────── */}
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              SEO Console
            </h2>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
              Human-in-the-loop playbook execution. Checklist state and evidence
              notes are saved per Business Unit and cycle.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Cycle
            </label>
            <select
              value={cycle}
              onChange={(e) => {
                setCycle(e.target.value);
                setNotice(null);
                setSopOpen(false);
              }}
              className="rounded-lg px-3 py-1.5 text-sm font-medium"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text-primary)",
              }}
            >
              {cycleOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <div
              className="text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              Last updated:{" "}
              <span style={{ color: "var(--text-primary)" }}>
                {formatTimestamp(selectedRun?.updated_at)}
              </span>
            </div>
          </div>
        </div>

        {notice && (
          <div
            className="mt-3 rounded-lg px-3 py-2 text-xs font-medium"
            style={{
              background: "rgba(52,211,153,0.1)",
              color: "#34d399",
              border: "1px solid rgba(52,211,153,0.3)",
            }}
          >
            {notice}
          </div>
        )}
      </div>

      {loading ? (
        <div
          className="card text-center py-10 text-sm"
          style={{ color: "var(--text-muted)" }}
        >
          Loading SEO Console…
        </div>
      ) : pillars.length === 0 ? (
        <div
          className="card text-center py-10 text-sm"
          style={{ color: "var(--text-muted)" }}
        >
          No active playbook pillars are configured yet.
        </div>
      ) : (
        <>
          {/* ── Pillar Selector Cards ───────────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pillars.map(({ pillar, run }) => {
              const draft = drafts[pillar.id] ?? {
                checked: run.checked_item_ids || [],
                notes: run.notes || {},
              };
              const score = computeScore(pillar, draft.checked);
              const status = statusForScore(score);
              const palette = statusStyle(status);
              const isSelected = pillar.id === selectedPillarId;
              const checkedCount = new Set(draft.checked).size;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => {
                    setSelectedPillarId(pillar.id);
                    setSopOpen(false);
                    setNotice(null);
                  }}
                  className="text-left rounded-xl p-4 transition-all"
                  style={{
                    background: "var(--bg-card)",
                    border: isSelected
                      ? `2px solid ${palette.color}`
                      : "1px solid var(--border)",
                    boxShadow: isSelected
                      ? "0 0 0 1px rgba(59,130,246,0.08)"
                      : "none",
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className="text-sm font-bold truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {pillar.title}
                      </p>
                      <p
                        className="text-xs mt-0.5"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {checkedCount}/{pillar.items.length} items completed
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className="text-2xl font-bold font-mono leading-none"
                        style={{ color: palette.color }}
                      >
                        {score}
                        <span
                          className="text-xs font-normal"
                          style={{ color: "var(--text-muted)" }}
                        >
                          /100
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-3">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-2xs font-semibold"
                      style={{
                        color: palette.color,
                        background: palette.background,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      {status}
                    </span>
                    {pillar.id === selectedPillarId && (
                      <span
                        className="text-2xs font-semibold uppercase tracking-wider"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Selected
                      </span>
                    )}
                  </div>
                  <div
                    className="mt-3 h-1.5 rounded-full overflow-hidden"
                    style={{ background: "var(--bg-elevated)" }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${score}%`,
                        background: palette.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* ── Selected Pillar Console ─────────────────────────────────── */}
          {selectedPillar && selectedDraft && (
            <>
              <div className="card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3
                        className="text-base font-bold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {selectedPillar.title}
                      </h3>
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-2xs font-semibold"
                        style={{
                          color: statusStyle(selectedStatus).color,
                          background: statusStyle(selectedStatus).background,
                          border: `1px solid ${statusStyle(selectedStatus).border}`,
                        }}
                      >
                        {selectedStatus}
                      </span>
                      <span
                        className="text-sm font-mono font-bold"
                        style={{ color: statusStyle(selectedStatus).color }}
                      >
                        {selectedScore}/100
                      </span>
                      {selectedDirty && (
                        <span
                          className="text-2xs font-semibold uppercase tracking-wider"
                          style={{ color: "#fbbf24" }}
                        >
                          Unsaved changes
                        </span>
                      )}
                    </div>
                    <p
                      className="text-sm mt-2 leading-relaxed"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {selectedPillar.summary}
                    </p>
                    <p
                      className="text-xs mt-2 leading-relaxed"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span
                        className="font-semibold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        Why it matters:{" "}
                      </span>
                      {selectedPillar.why_it_matters}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setSopOpen((prev) => !prev)}
                    >
                      <span className="material-symbols-outlined text-base">
                        {sopOpen ? "expand_less" : "menu_book"}
                      </span>
                      {sopOpen ? "Hide SOP" : "Read SOP"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleSave}
                      disabled={saving}
                    >
                      <span className="material-symbols-outlined text-base">
                        {saving ? "hourglass_top" : "save"}
                      </span>
                      {saving ? "Saving…" : "Save Progress"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={handleCopySummary}
                      disabled={summaryLoading}
                    >
                      <span className="material-symbols-outlined text-base">
                        {summaryLoading ? "hourglass_top" : "content_copy"}
                      </span>
                      {summaryLoading ? "Building…" : "Copy Client Summary"}
                    </button>
                  </div>
                </div>
              </div>

              <div
                className={
                  sopOpen
                    ? "grid grid-cols-1 xl:grid-cols-3 gap-6 items-start"
                    : "space-y-6"
                }
              >
                {sopOpen && (
                  <div className="card xl:col-span-1 xl:sticky xl:top-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h4
                        className="text-sm font-bold uppercase tracking-wider"
                        style={{ color: "var(--text-primary)" }}
                      >
                        Standard Operating Procedure
                      </h4>
                      <button
                        type="button"
                        className="text-xs font-medium"
                        style={{ color: "var(--text-muted)" }}
                        onClick={() => setSopOpen(false)}
                      >
                        Close
                      </button>
                    </div>
                    <SopMarkdown markdown={selectedPillar.sop_markdown} />
                  </div>
                )}

                <div className={sopOpen ? "xl:col-span-2 space-y-4" : "space-y-4"}>
                  {selectedPillar.items.map((item) => {
                    const isChecked = selectedDraft.checked.includes(item.id);
                    const noteValue = selectedDraft.notes[item.id] || "";
                    return (
                      <div
                        key={item.id}
                        className="card"
                        style={{
                          borderColor: isChecked
                            ? "rgba(52,211,153,0.4)"
                            : "var(--border)",
                          background: isChecked
                            ? "rgba(52,211,153,0.03)"
                            : "var(--bg-card)",
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              toggleItem(selectedPillar.id, item.id)
                            }
                            aria-label={`Mark "${item.label}" complete`}
                            className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-emerald-400"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                className="text-sm font-bold cursor-pointer"
                                style={{
                                  color: "var(--text-primary)",
                                  textDecoration: isChecked
                                    ? "line-through"
                                    : "none",
                                  opacity: isChecked ? 0.75 : 1,
                                }}
                                onClick={() =>
                                  toggleItem(selectedPillar.id, item.id)
                                }
                              >
                                {item.label}
                              </label>
                              <span
                                className="inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold font-mono"
                                style={{
                                  background: "rgba(59,130,246,0.12)",
                                  color: "#60a5fa",
                                  border: "1px solid rgba(59,130,246,0.3)",
                                }}
                              >
                                {item.weight} pts
                              </span>
                            </div>

                            <div className="mt-2">
                              <p
                                className="text-2xs font-semibold uppercase tracking-wider mb-1"
                                style={{ color: "var(--text-muted)" }}
                              >
                                What to check
                              </p>
                              <p
                                className="text-sm leading-relaxed"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {item.agent_instruction}
                              </p>
                            </div>

                            <div
                              className="mt-3 rounded-lg p-3"
                              style={{
                                background: "var(--bg-elevated)",
                                border: "1px solid var(--border)",
                              }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                <p
                                  className="text-2xs font-semibold uppercase tracking-wider"
                                  style={{ color: "var(--text-muted)" }}
                                >
                                  Client recommendation line
                                </p>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-2xs font-semibold transition-all"
                                  style={{
                                    background:
                                      copiedItemId === item.id
                                        ? "rgba(52,211,153,0.12)"
                                        : "rgba(59,130,246,0.12)",
                                    color:
                                      copiedItemId === item.id
                                        ? "#34d399"
                                        : "#60a5fa",
                                    border:
                                      copiedItemId === item.id
                                        ? "1px solid rgba(52,211,153,0.3)"
                                        : "1px solid rgba(59,130,246,0.3)",
                                  }}
                                  onClick={() =>
                                    handleCopyTemplate(
                                      item.id,
                                      item.client_recommendation_template
                                    )
                                  }
                                >
                                  <span className="material-symbols-outlined text-sm">
                                    {copiedItemId === item.id
                                      ? "check"
                                      : "content_copy"}
                                  </span>
                                  {copiedItemId === item.id
                                    ? "Copied"
                                    : "Copy template"}
                                </button>
                              </div>
                              <p
                                className="text-xs italic leading-relaxed"
                                style={{ color: "var(--text-muted)" }}
                              >
                                “{item.client_recommendation_template}”
                              </p>
                            </div>

                            <div className="mt-3">
                              <label
                                htmlFor={`seo-note-${item.id}`}
                                className="block text-2xs font-semibold uppercase tracking-wider mb-1"
                                style={{ color: "var(--text-muted)" }}
                              >
                                Notes / evidence (URLs pruned, 301 targets, dates)
                              </label>
                              <textarea
                                id={`seo-note-${item.id}`}
                                value={noteValue}
                                onChange={(e) =>
                                  updateNote(
                                    selectedPillar.id,
                                    item.id,
                                    e.target.value
                                  )
                                }
                                rows={3}
                                placeholder="e.g. 12 URLs pruned on 2026-12-18; 301 targets logged; GSC check scheduled for 2027-01-08"
                                className="w-full rounded-lg px-3 py-2 text-sm resize-y"
                                style={{
                                  background: "var(--bg-elevated)",
                                  border: "1px solid var(--border)",
                                  color: "var(--text-primary)",
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
