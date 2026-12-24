"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api, Lead, DeliveryStatus, SourceChannel } from "@/lib/api";
import Icon from "@/components/Icon";
import Sidebar from "@/components/Sidebar";
import { StatusBadge, ChannelBadge } from "@/components/Badges";

const STATUSES: DeliveryStatus[] = ["PENDING", "DELIVERED", "FAILED"];
const CHANNELS: SourceChannel[] = [
  "LANDING_PAGE",
  "META_LEAD_AD",
  "GOOGLE_ADS",
  "TIKTOK",
  "SMS",
];

// ── Date-range helpers ─────────────────────────────────────────────────────────

type RangeKey = "today" | "1w" | "1m" | "3m" | "6m" | "1y" | "custom" | "all";

const RANGE_LABELS: { key: RangeKey; label: string }[] = [
  { key: "all", label: "All Time" },
  { key: "today", label: "Today" },
  { key: "1w", label: "1 Week" },
  { key: "1m", label: "1 Month" },
  { key: "3m", label: "3 Months" },
  { key: "6m", label: "6 Months" },
  { key: "1y", label: "1 Year" },
  { key: "custom", label: "Custom" },
];

function resolveRange(
  key: RangeKey,
  custom: { from: string; to: string }
): { from?: string; to?: string } {
  if (key === "all") return {};
  if (key === "custom") {
    return {
      from: custom.from ? new Date(custom.from).toISOString() : undefined,
      to: custom.to ? new Date(custom.to + "T23:59:59").toISOString() : undefined,
    };
  }
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const offsets: Record<Exclude<RangeKey, "custom" | "all">, number> = {
    today: 0, "1w": 7, "1m": 30, "3m": 90, "6m": 180, "1y": 365,
  };
  const from = new Date(startOfToday);
  from.setDate(from.getDate() - offsets[key as Exclude<RangeKey, "custom" | "all">]);
  return { from: from.toISOString(), to: now.toISOString() };
}

// ── Lead Detail Modal ──────────────────────────────────────────────────────────

function LeadDetail({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={(e) => e.stopPropagation()}>
      <div className="modal-box" style={{ maxWidth: 600 }}>
        {/* ── Header ── */}
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold break-words" style={{ color: "var(--text-primary)" }}>
              {lead.full_name}
            </h2>
            <span className="font-mono text-xs break-all" style={{ color: "var(--text-muted)" }}>{lead.id}</span>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge value={lead.delivery_status} />
            <button
              id="lead-detail-close-x"
              type="button"
              onClick={onClose}
              aria-label="Close lead detail"
              style={{
                background: "var(--bg-base)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                color: "var(--text-muted)",
                cursor: "pointer",
                padding: "0.25rem 0.5rem",
                fontSize: "1rem",
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* ── Contact Details ── */}
        <div className="space-y-2 mb-4">
          {[
            [<><Icon name="smartphone" className="mr-2" /> Phone</>, lead.phone_number],
            [<><Icon name="email" className="mr-2" /> Email</>, lead.email || "—"],
            [<><Icon name="public" className="mr-2" /> Channel</>, lead.source_channel],
            [<><Icon name="apartment" className="mr-2" /> BU ID</>, lead.business_unit_id],
            [<><Icon name="calendar_today" className="mr-2" /> Received</>, new Date(lead.created_at).toLocaleString()],
            [<><Icon name="settings_phone" className="mr-2" /> CRM Status</>, lead.crm_forward_status],
          ].map(([label, value], idx) => (
            <div key={String(idx)} className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span style={{ color: "var(--text-muted)", minWidth: 120, flexShrink: 0 }}>{label}</span>
              <span className="font-mono min-w-0 break-all" style={{ color: "var(--text-primary)" }}>{value as string}</span>
            </div>
          ))}
        </div>

        {/* ── Visitor Intelligence Card ── */}
        {(lead.ip_address || lead.country || lead.city || lead.user_agent) && (
          <div
            className="rounded-xl p-4 mb-4"
            style={{
              background: "var(--bg-base)",
              border: "1px solid var(--border)",
            }}
          >
            <p
              className="text-xs font-semibold uppercase tracking-widest mb-3 flex items-center gap-2"
              style={{ color: "var(--text-muted)" }}
            >
              <Icon name="travel_explore" size="sm" />
              Visitor Intelligence
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="block text-xs mb-0.5" style={{ color: "var(--text-muted)" }}>IP Address</span>
                <span
                  className="font-mono"
                  style={{
                    color: lead.is_blurred ? "var(--text-muted)" : "var(--accent-cyan)",
                    fontSize: "0.8rem",
                  }}
                >
                  {lead.ip_address || "—"}
                </span>
              </div>
              <div>
                <span className="block text-xs mb-0.5" style={{ color: "var(--text-muted)" }}>Location</span>
                <span className="font-mono" style={{ color: "var(--text-primary)", fontSize: "0.8rem" }}>
                  {lead.city && lead.country
                    ? `${lead.city}, ${lead.country}`
                    : lead.country || lead.city || "—"}
                </span>
              </div>
              {lead.user_agent && (
                <div className="sm:col-span-2">
                  <span className="block text-xs mb-0.5" style={{ color: "var(--text-muted)" }}>User Agent</span>
                  <span
                    className="font-mono"
                    style={{
                      color: "var(--text-muted)",
                      fontSize: "0.7rem",
                      wordBreak: "break-all",
                      lineHeight: 1.5,
                    }}
                  >
                    {lead.user_agent}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Raw Payload Meta ── */}
        {Object.keys(lead.payload_meta).length > 0 && (
          <div className="rounded-xl p-3 text-xs font-mono overflow-auto"
            style={{ background: "var(--bg-base)", color: "var(--accent-cyan)", maxHeight: 160 }}>
            {JSON.stringify(lead.payload_meta, null, 2)}
          </div>
        )}

        {/* ── Footer ── */}
        <div className="flex justify-end mt-4 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
          <button
            id="lead-detail-back-btn"
            type="button"
            onClick={onClose}
            className="btn btn-primary"
            style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.85rem" }}
          >
            <Icon name="arrow_back" size="sm" />
            Back to Lead List
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Inner Component ────────────────────────────────────────────────────────────

function LeadFeedInner() {
  const searchParams = useSearchParams();
  const buIdParam = searchParams.get("business_unit_id") || undefined;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [rangeKey, setRangeKey] = useState<RangeKey>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [filterStatus, setFilterStatus] = useState<DeliveryStatus | "">("");
  const [filterChannel, setFilterChannel] = useState<SourceChannel | "">("");
  const [filterBuId, setFilterBuId] = useState(buIdParam || "");

  const openLead = async (leadId: string) => {
    setDetailLoading(true);
    try {
      const lead = await api.leads.get(leadId);
      setSelectedLead(lead);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to load lead");
    } finally {
      setDetailLoading(false);
    }
  };

  const fetchLeads = useCallback(async () => {
    const range = resolveRange(rangeKey, { from: customFrom, to: customTo });
    try {
      const data = await api.leads.list({
        business_unit_id: filterBuId || undefined,
        delivery_status: (filterStatus as DeliveryStatus) || undefined,
        source_channel: (filterChannel as SourceChannel) || undefined,
        date_from: range.from,
        date_to: range.to,
        limit: 100,
      });
      setLeads(data.items);
      setTotal(data.total);
      setError(null);
    } catch {
      setError("Cannot reach API.");
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterChannel, filterBuId, rangeKey, customFrom, customTo]);

  useEffect(() => {
    setLoading(true);
    const initial = setTimeout(fetchLeads, 0);
    const interval = setInterval(fetchLeads, 15000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [fetchLeads]);

  return (
    <>
      <div className="flex items-center justify-between mb-2 animate-fade-in flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold mb-1" style={{ color: "var(--text-primary)" }}>
            Lead Feed
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
            {total} lead{total !== 1 ? "s" : ""} · live polling every 15s
          </p>
        </div>
      </div>
      <div className="accent-line mb-5" />

      {/* ── Time Range Pills ── */}
      <div className="flex flex-wrap gap-2 mb-4">
        {RANGE_LABELS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            id={`global-range-${key}`}
            className={`range-pill${rangeKey === key ? " active" : ""}`}
            onClick={() => {
              setRangeKey(key);
              setShowCustom(key === "custom");
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Custom date inputs */}
      {showCustom && (
        <div className="flex gap-3 flex-wrap mb-4 animate-fade-in">
          <div>
            <label className="form-label" htmlFor="global-custom-from">From</label>
            <input
              id="global-custom-from"
              type="date"
              className="form-input w-full sm:w-[170px]"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="form-label" htmlFor="global-custom-to">To</label>
            <input
              id="global-custom-to"
              type="date"
              className="form-input w-full sm:w-[170px]"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* ── Secondary Filters ── */}
      <div className="flex gap-2 flex-wrap mb-6">
        <select
          id="filter-status"
          className="form-select"
          style={{ width: "auto", maxWidth: "100%" }}
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as DeliveryStatus | "")}
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          id="filter-channel"
          className="form-select"
          style={{ width: "auto", maxWidth: "100%" }}
          value={filterChannel}
          onChange={(e) => setFilterChannel(e.target.value as SourceChannel | "")}
        >
          <option value="">All Channels</option>
          {CHANNELS.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
        </select>
        <input
          id="filter-bu-id"
          className="form-input w-full sm:w-[220px]"
          value={filterBuId}
          onChange={(e) => setFilterBuId(e.target.value)}
          placeholder="Filter by Business Unit ID"
        />
      </div>

      {error && (
        <div className="card mb-4" style={{ borderColor: "rgba(244,63,94,0.3)", background: "rgba(244,63,94,0.06)" }}>
          <p className="text-sm" style={{ color: "#fb7185" }}><Icon name="warning" className="mr-2" /> {error}</p>
        </div>
      )}

      {loading && <div className="text-center py-16" style={{ color: "var(--text-muted)" }}>Loading leads…</div>}

      {!loading && leads.length === 0 && !error && (
        <div className="card text-center py-16">
          <div className="text-4xl mb-4"><Icon name="flash_on" size="lg" /></div>
          <p className="font-semibold mb-2" style={{ color: "var(--text-primary)" }}>No leads yet</p>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Leads will appear here as they are ingested via POST /api/v1/ingest/&#123;business_unit_id&#125;
          </p>
        </div>
      )}

      {leads.length > 0 && (
        <div className="card animate-slide-up" style={{ padding: 0, overflow: "hidden" }}>
          <div className="table-scroll">
          <table className="data-table min-w-[820px]">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Channel</th>
                <th>Status</th>
                <th>CRM</th>
                <th>Business Unit</th>
                <th>Received</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  style={{ cursor: "pointer" }}
                  onClick={() => openLead(lead.id)}
                >
                  <td>
                    <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      {lead.full_name}
                    </span>
                    {lead.email && (
                      <div className="text-xs" style={{ color: "var(--text-muted)" }}>{lead.email}</div>
                    )}
                  </td>
                  <td><span className="font-mono text-xs">{lead.phone_number}</span></td>
                  <td><ChannelBadge channel={lead.source_channel} /></td>
                  <td><StatusBadge value={lead.delivery_status} /></td>
                  <td><StatusBadge value={lead.crm_forward_status} /></td>
                  <td>
                    <Link
                      href={`/leads/${lead.business_unit_id}`}
                      className="font-mono text-xs hover:underline"
                      style={{ color: "var(--accent-blue)" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {lead.business_unit_id.slice(0, 8)}…
                    </Link>
                  </td>
                  <td>
                    <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      {new Date(lead.created_at).toLocaleString()}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        openLead(lead.id);
                      }}
                    >
                      {detailLoading ? "Loading…" : "View"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {selectedLead && (
        <div className="modal-backdrop" onClick={() => setSelectedLead(null)}>
          <LeadDetail lead={selectedLead} onClose={() => setSelectedLead(null)} />
        </div>
      )}
    </>
  );
}

export default function LeadsPage() {
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <Suspense fallback={<div style={{ color: "var(--text-muted)" }}>Loading…</div>}>
          <LeadFeedInner />
        </Suspense>
      </main>
    </div>
  );
}
