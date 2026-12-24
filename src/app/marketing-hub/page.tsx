"use client";

import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Icon from "@/components/Icon";
import { api, KeywordIdea, CampaignMetric } from "@/lib/api";

export default function MarketingHubPage() {
  // Keyword Planner states
  const [seedInput, setSeedInput] = useState("3 day masai mara safari, tax compliance kenya");
  const [pageUrl, setPageUrl] = useState("");
  const [locationId, setLocationId] = useState("2404");
  const [languageId, setLanguageId] = useState("1000");
  const [keywords, setKeywords] = useState<KeywordIdea[]>([]);
  const [searchingKw, setSearchingKw] = useState(false);
  const [diagnostics, setDiagnostics] = useState<any>(null);

  useEffect(() => {
    // Fetch diagnostics on mount
    api.marketing.getAccountDiagnostics().then((res) => {
      setDiagnostics(res.data);
    }).catch(console.error);
  }, []);

  // Campaign Monitor states
  const [campaigns, setCampaigns] = useState<CampaignMetric[]>([
    {
      campaign_name: "Kenya Safari Search Ads (Google)",
      daily_spend_usd: 150.0,
      daily_budget_usd: 150.0,
      leads_count: 2,
      owner_phone: "+254712345678",
    },
    {
      campaign_name: "Meta Retargeting Lead Gen",
      daily_spend_usd: 45.0,
      daily_budget_usd: 100.0,
      leads_count: 6,
      owner_phone: "+254712345678",
    },
  ]);
  const [auditResult, setAuditResult] = useState<any>(null);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleKeywordSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const seeds = seedInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (seeds.length === 0) return;

    try {
      setSearchingKw(true);
      setError(null);
      const res = await api.marketing.searchKeywords(seeds, locationId, languageId, pageUrl || undefined);
      setKeywords(res.keywords);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Keyword search failed: ${msg}`);
    } finally {
      setSearchingKw(false);
    }
  };

  const handleCheckHealth = async () => {
    try {
      setAuditing(true);
      setError(null);
      const res = await api.marketing.checkCampaignHealth(campaigns);
      setAuditResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Campaign audit failed: ${msg}`);
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        {/* Header */}
        <div className="mb-8 animate-fade-in">
          <h1 className="text-2xl font-bold mb-1" style={{ color: "var(--text-primary)" }}>
            Keyword Research & Ad Campaign Health Monitor
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.875rem" }}>
            Google Ads Keyword Planner insights, CPL threshold watcher, and automated WhatsApp alert dispatch.
          </p>
          <div className="accent-line mt-4" />
        </div>

        {diagnostics && diagnostics.alerts && diagnostics.alerts.map((alert: any, idx: number) => (
          <div key={`alert-${idx}`} className="card mb-6 animate-fade-in border-blue-500/30 bg-blue-500/10 text-blue-300 py-3">
             <p className="text-sm flex items-center gap-2">
               <Icon name="info" /> {alert.message}
             </p>
          </div>
        ))}

        {error && (
          <div className="card mb-6 animate-fade-in border-rose-500/30 bg-rose-500/10 text-rose-300 py-3">
            <p className="text-sm flex items-center gap-2">
              <Icon name="warning" /> {error}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
          {/* Left Panel: Input & Controls */}
          <div className="xl:col-span-1 space-y-6">
            <div className="card animate-slide-up">
              <h2 className="font-semibold mb-4 text-sm flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                <Icon name="tune" /> TARGETING & INPUTS
              </h2>
              <form onSubmit={handleKeywordSearch} className="space-y-4">
                <div>
                  <label className="block text-xs mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Seed Keywords (comma-separated)</label>
                  <textarea value={seedInput} onChange={(e) => setSeedInput(e.target.value)} rows={3} className="w-full px-3 py-2 text-sm rounded-lg border font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500" style={{ backgroundColor: "var(--bg-base)", borderColor: "var(--border)", color: "var(--text-primary)" }} />
                </div>
                <div>
                  <label className="block text-xs mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Target URL (Optional)</label>
                  <input type="url" value={pageUrl} onChange={(e) => setPageUrl(e.target.value)} placeholder="https://example.com" className="w-full px-3 py-2 text-sm rounded-lg border focus:outline-none focus:ring-1 focus:ring-cyan-500" style={{ backgroundColor: "var(--bg-base)", borderColor: "var(--border)", color: "var(--text-primary)" }} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Location</label>
                    <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border" style={{ backgroundColor: "var(--bg-base)", borderColor: "var(--border)", color: "var(--text-primary)" }}>
                      <option value="2840">United States</option>
                      <option value="2404">Kenya</option>
                      <option value="2834">Tanzania</option>
                      <option value="2800">Uganda</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs mb-1 font-medium" style={{ color: "var(--text-muted)" }}>Language</label>
                    <select value={languageId} onChange={(e) => setLanguageId(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border" style={{ backgroundColor: "var(--bg-base)", borderColor: "var(--border)", color: "var(--text-primary)" }}>
                      <option value="1000">English</option>
                      <option value="1014">Swahili</option>
                    </select>
                  </div>
                </div>
                <button type="submit" disabled={searchingKw} className="btn btn-primary w-full text-xs font-semibold px-4 py-3 flex items-center justify-center gap-2 mt-4">
                  <Icon name="search" /> {searchingKw ? "Analyzing..." : "Generate Keyword Ideas"}
                </button>
              </form>
            </div>
          </div>

          {/* Right Panel: Dynamic Results */}
          <div className="xl:col-span-2 space-y-6">
            <div className="card animate-slide-up h-full">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-semibold text-sm flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                  <Icon name="analytics" /> KEYWORD IDEAS &amp; METRICS
                </h2>
                {keywords.length > 0 && (
                  <span className="text-xs px-2 py-1 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 rounded-full font-mono border border-cyan-500/20 font-bold">
                    {keywords.length} Results
                  </span>
                )}
              </div>

              {keywords.length === 0 ? (
                <div className="text-center py-12" style={{ color: "var(--text-muted)" }}>
                  <Icon name="travel_explore" />
                  <p className="mt-2 text-sm">Run an analysis to see keyword ideas.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="border-b uppercase font-mono" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                      <tr>
                        <th className="pb-3 font-semibold">Keyword Phrase</th>
                        <th className="pb-3 font-semibold">Monthly Searches</th>
                        <th className="pb-3 font-semibold">Competition</th>
                        <th className="pb-3 font-semibold">Low Bid (USD)</th>
                        <th className="pb-3 font-semibold">High Bid (USD)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                      {keywords.map((kw, i) => (
                        <tr key={i} className="hover:bg-black/5 dark:hover:bg-white/5">
                          <td className="py-3 font-semibold" style={{ color: "var(--text-primary)" }}>{kw.keyword}</td>
                          <td className="py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">{kw.monthly_search_volume.toLocaleString()}</td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded text-2xs font-mono font-bold ${
                                kw.competition === "HIGH"
                                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                                  : kw.competition === "MEDIUM"
                                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                                  : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30"
                              }`}
                            >
                              {kw.competition}
                            </span>
                          </td>
                          <td className="py-3 font-mono font-medium" style={{ color: "var(--text-secondary)" }}>${kw.low_top_of_page_bid_usd}</td>
                          <td className="py-3 font-mono font-medium" style={{ color: "var(--text-secondary)" }}>${kw.high_top_of_page_bid_usd}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Module 3.2: Campaign Health & Budget Burn Monitor */}
        <div className="card animate-slide-up">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-semibold text-sm flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
              <Icon name="campaign" /> CAMPAIGN BUDGET BURN &amp; CPL MONITOR
            </h2>
            <button
              onClick={handleCheckHealth}
              disabled={auditing}
              className="btn btn-primary text-xs font-semibold px-4 py-2 flex items-center gap-2"
            >
              <Icon name="notifications_active" /> {auditing ? "Auditing..." : "Audit Campaigns & Send Alerts"}
            </button>
          </div>

          <div className="overflow-x-auto mb-6">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b uppercase font-mono" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}>
                <tr>
                  <th className="pb-3 font-semibold">Campaign Name</th>
                  <th className="pb-3 font-semibold">Daily Spend</th>
                  <th className="pb-3 font-semibold">Daily Budget</th>
                  <th className="pb-3 font-semibold">Leads Captured</th>
                  <th className="pb-3 font-semibold">Calculated CPL</th>
                  <th className="pb-3 font-semibold">Burn Status</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                {campaigns.map((c, i) => {
                  const cpl = c.leads_count > 0 ? (c.daily_spend_usd / c.leads_count).toFixed(2) : "N/A";
                  const isExhausted = c.daily_spend_usd >= c.daily_budget_usd * 0.95;
                  const isHighCpl = c.leads_count > 0 && parseFloat(cpl as string) > 15.0;

                  return (
                    <tr key={i} className="hover:bg-black/5 dark:hover:bg-white/5">
                      <td className="py-3 font-semibold" style={{ color: "var(--text-primary)" }}>{c.campaign_name}</td>
                      <td className="py-3 font-mono font-medium" style={{ color: "var(--text-secondary)" }}>${c.daily_spend_usd.toFixed(2)}</td>
                      <td className="py-3 font-mono" style={{ color: "var(--text-muted)" }}>${c.daily_budget_usd.toFixed(2)}</td>
                      <td className="py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">{c.leads_count}</td>
                      <td className="py-3 font-mono">
                        <span className={isHighCpl ? "text-rose-600 dark:text-rose-400 font-bold" : "text-emerald-600 dark:text-emerald-400 font-bold"}>
                          ${cpl}
                        </span>
                      </td>
                      <td className="py-3">
                        {isExhausted ? (
                          <span className="px-2 py-0.5 rounded text-2xs font-mono font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                            BUDGET EXHAUSTED EARLY
                          </span>
                        ) : isHighCpl ? (
                          <span className="px-2 py-0.5 rounded text-2xs font-mono font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                            HIGH CPL ALERT
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-2xs font-mono font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                            HEALTHY
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Audit Results Log */}
          {auditResult && (
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 font-mono text-xs text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-emerald-400 font-bold">
                <span>AUDIT LOG SUMMARY ({auditResult.checked_at})</span>
                <span>{auditResult.alerts_count} ALERT(S) TRIGGERED</span>
              </div>
              {auditResult.alerts.map((alt: string, idx: number) => (
                <pre key={idx} className="whitespace-pre-wrap break-words text-slate-300 mb-2 p-3 bg-slate-950/60 rounded border border-slate-800">
                  {alt}
                </pre>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
