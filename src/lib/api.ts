const DEFAULT_API_BASE = "http://127.0.0.1:8000/api/v1";
const TOKEN_STORAGE_KEY = "mugogo_access_token";

export function getApiBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    const baseUrl = configured.replace(/\/+$/, "");
    return /\/api\/v1$/i.test(baseUrl) ? baseUrl : `${baseUrl}/api/v1`;
  }
  return DEFAULT_API_BASE;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAccessToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAccessToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}`;
  const token = getAccessToken();

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

    if (!res.ok) {
      const raw = await res.text();
      let detail = raw;
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed.detail === "string") detail = parsed.detail;
      } catch {
        // non-JSON error body; keep raw text
      }
      throw new Error(`API ${res.status}: ${detail}`);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return res.json() as Promise<T>;
  } catch (error) {
    if (typeof window !== "undefined") {
      console.error("API request failed", { url, error });
    }
    if (error instanceof TypeError) {
      throw new Error(
        `Failed to reach the API at ${url}. Ensure the backend is running (uvicorn app.main:app) and NEXT_PUBLIC_API_URL is set correctly.`
      );
    }
    throw error;
  }
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type OrgStatus = "ACTIVE" | "SUSPENDED" | "ONBOARDING";
export type RouteType = "EXPRESS" | "ENTERPRISE";
export type SourceChannel =
  | "LANDING_PAGE"
  | "META_LEAD_AD"
  | "GOOGLE_ADS"
  | "TIKTOK"
  | "SMS";
export type DeliveryStatus = "PENDING" | "DELIVERED" | "FAILED";
export type CrmForwardStatus =
  | "NOT_REQUIRED"
  | "QUEUED"
  | "FORWARDED"
  | "FAILED";

export type UserRole = "SUPER_ADMIN" | "MANAGER" | "AGENT";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  is_approved: boolean;
  is_frozen?: boolean;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Organization {
  id: string;
  name: string;
  slug?: string;
  status: OrgStatus;
  assigned_agent_id: string | null;
  created_at: string;
}

// ── GSC Types ─────────────────────────────────────────────────────────────────

export interface GscQueryRow {
  query: string;
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;       // expressed as a percentage (0–100)
  position: number;
}

export interface GscSummary {
  total_clicks: number;
  total_impressions: number;
  avg_ctr_pct: number;
  avg_position: number;
  rows_returned: number;
  date_range: { start: string; end: string };
}

export interface GscMetrics {
  summary: GscSummary;
  top_queries: GscQueryRow[];
  raw_rows?: GscQueryRow[];
}

// ── Website Audit / Lead Magnet Types ────────────────────────────────────────

export type AuditCheckSeverity = "pass" | "warning" | "fail";

export interface AuditCheck {
  title: string;
  status: "strong" | "needs_work" | "priority";
  evidence: string;
  impact?: string;
  /** Contribution weight used by the weighted pillar average (default: 1). */
  weight?: number;
  /** Tiered severity for checks with graded outcomes (e.g. meta description). */
  severity?: AuditCheckSeverity;
  /** Exact measured character count (meta description checks). */
  length?: number;
  /** Human-readable evaluation message. */
  message?: string;
  /** Optional explanatory copy note. */
  note?: string;
}

export interface AuditPillar {
  name: string;
  score: number;
  grade: string;
  weight: number;
  passed: number;
  failed: number;
  total: number;
  checks: AuditCheck[];
}

export interface AuditFinding {
  pillar: string;
  check: string;
  passed: boolean;
  status?: string;
  severity?: AuditCheckSeverity | null;
  length?: number | null;
  details?: string | null;
  impact?: string;
}

export interface AuditCompetitor {
  name: string;
  rating: number;
  reviews: number;
  address: string;
}

export interface AuditRunResponse {
  id: number;
  business_name: string;
  target_url: string;
  industry?: string | null;
  overall_score: number;
  report_data: {
    url: string;
    business_name: string;
    primary_city: string;
    industry: string;
    status: string;
    grade: string;
    scores: {
      overall: number;
      passed_count: number;
      needs_work_count: number;
      priority_count: number;
      total_count: number;
    };
    metrics: {
      server_response_ms: number;
      mobile_performance?: number | null;
      desktop_performance?: number | null;
      lcp?: string | null;
      fcp?: string | null;
      google_rating?: number | null;
      google_reviews?: number | null;
      competitor_median_reviews?: number | null;
      maps_rank?: number | null;
    };
    competitors: AuditCompetitor[];
    gbp_profile: Record<string, any>;
    pillars: AuditPillar[];
    aeo_score?: number;
    aeo_checks?: AuditCheck[];
    action_plan: Array<{
      priority: string;
      pillar: string;
      title: string;
      evidence: string;
      impact: string;
    }>;
    findings: AuditFinding[];
  };
  created_at: string;
}

// Backwards-compat alias
export type AuditReport = AuditRunResponse;

export interface BusinessUnit {
  id: string;
  organization_id: string;
  name: string;
  route_type: RouteType;
  webhook_url: string | null;
  owner_whatsapp_number: string;
  owner_email: string;
  primary_url?: string | null;
  social_media_links?: string | null;
  social_profiles?: Record<string, any> | null;
  google_ads_customer_id?: string | null;
  google_search_console_site?: string | null;
  google_business_place_id?: string | null;
  google_business_map_url?: string | null;
  google_business_rating?: number | null;
  google_business_review_count?: number | null;
  digital_footprint_metrics?: Record<string, any> | string | null;
  digital_presence_pipeline?: Record<string, any> | null;
  target_country?: string | null;
  target_language?: string | null;
  // GSC OAuth & Telemetry
  gsc_site_url?: string | null;
  gsc_connected?: boolean;
  gsc_metrics?: GscMetrics | null;
  // Audit profile fields
  website_url?: string | null;
  city?: string | null;
  industry?: string | null;
  google_category?: string | null;
  primary_type?: string | null;
  ci_keyword?: string | null;
  country_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  created_at: string;
}

// ── Competitive Intelligence (/ci/latest) ────────────────────────────────────

export interface CiReadiness {
  ready: boolean;
  missing: string[];
  warnings: string[];
}

export interface CiCompetitor {
  name: string;
  place_id?: string | null;
  address?: string | null;
  rating?: number | null;
  reviews_count?: number | null;
  review_count?: number | null;
  distance_m?: number | null;
  distance_meters?: number | null;
  website_uri?: string | null;
  social_links?: Record<string, string> | null;
  top_advantage?: string | null;
  top_vulnerability?: string | null;
  sentiment_compound?: number | null;
  [key: string]: unknown;
}

export interface CiRunPayload {
  run_id?: string;
  status: string;
  params?: { radius_m: number; top_n: number };
  fetched_params?: Record<string, any>;
  fetched_radius_m?: number | null;
  fetched_top_n?: number | null;
  fetched_at?: string | null;
  source?: string | null;
  stale?: boolean;
  stale_reason?: string | null;
  needs_refresh?: boolean;
  stages?: Record<string, string>;
  analysis_source?: "ai" | "heuristic" | null;
  error_code?: string | null;
  message?: string | null;
  client_rating?: number | null;
  client_rating_source?: "live" | "stored" | "missing" | null;
  client_review_count?: number | null;
  market_avg_rating?: number | null;
  market_rated_count?: number | null;
  sentiment_delta?: number | null;
  pillar_grade?: number | null;
  data: CiCompetitor[];
  full: Record<string, any>;
}

export interface Lead {
  id: string;
  business_unit_id: string;
  source_channel: SourceChannel;
  full_name: string;
  phone_number: string;
  email: string | null;
  payload_meta: Record<string, unknown>;
  delivery_status: DeliveryStatus;
  crm_forward_status: CrmForwardStatus;
  dedupe_hash: string;
  // Attribution fields (from LeadResponse)
  gclid: string | null;
  fbclid: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  // Geo / Visitor Intelligence fields
  ip_address: string | null;
  country: string | null;
  city: string | null;
  user_agent: string | null;
  // Returning-lead tracking fields
  submission_count: number;
  is_returning: boolean;
  is_partial?: boolean;
  is_blurred?: boolean;
  last_activity_at: string;
  created_at: string;
}

export interface DashboardStats {
  organizations: number;
  business_units: number;
  leads: {
    total: number;
    today: number;
    this_week: number;
    delivered: number;
    failed: number;
    pending: number;
    delivery_rate_pct: number;
  };
  channels: Record<string, number>;
  daily_volume: Array<{ date: string; count: number }>;
  generated_at: string;
}

export interface OrganizationStats {
  organization_id: string;
  organization_name: string;
  business_units: number;
  leads: {
    total: number;
    today: number;
    this_week: number;
    delivered: number;
    failed: number;
    pending: number;
    delivery_rate_pct: number;
  };
  channels: Record<string, number>;
  daily_volume: Array<{ date: string; count: number }>;
  generated_at: string;
}

export interface PaginatedResponse<T> {
  total: number;
  items: T[];
}

// ── Organizations ─────────────────────────────────────────────────────────────

export type PostStatus = "draft" | "published";

export interface BlogPost {
  id: string;
  organization_id?: string | null;
  business_unit_id?: string | null;
  title: string;
  slug: string;
  excerpt?: string | null;
  content_markdown?: string | null;
  content_html?: string | null;
  content?: string | null;
  featured_image_url?: string | null;
  author_name?: string | null;
  status: PostStatus;
  published_at?: string | null;
  created_at: string;
  updated_at: string;
  meta_title?: string | null;
  meta_description?: string | null;
  target_keywords?: string[] | Record<string, unknown> | null;
}

export interface BlogPostPaginated {
  posts: BlogPost[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface KeywordIdea {
  keyword: string;
  monthly_search_volume: number;
  competition: "LOW" | "MEDIUM" | "HIGH";
  low_top_of_page_bid_usd: number;
  high_top_of_page_bid_usd: number;
  opportunity_score: number;
}

export interface ScrapedMetadata {
  success: boolean;
  url: string;
  title: string;
  meta_description: string;
  headings: string[];
  discovered_socials: Record<string, string>;
  suggested_seeds: string[];
  error?: string;
}

export interface CampaignMetric {
  campaign_name: string;
  daily_spend_usd: number;
  daily_budget_usd: number;
  leads_count: number;
  owner_phone: string;
}

export interface PublicBlogPost {
  id: string;
  business_unit_id?: string | null;
  organization_id?: string | null;
  title: string;
  slug: string;
  summary?: string | null;
  excerpt?: string | null;
  content?: string | null;
  content_markdown?: string | null;
  content_html?: string | null;
  featured_image_url?: string | null;
  target_keyword?: string | null;
  author_name?: string | null;
  published_at?: string | null;
}

export interface PublicBlogFeedResponse {
  status: string;
  business_unit_id: string;
  total_posts: number;
  posts: PublicBlogPost[];
}

// ── SEO Console & Playbook ────────────────────────────────────────────────────

export type SeoRunStatus = "Healthy" | "Needs Review" | "Action Required";
export type SeoPriorityTier = "P0" | "P1" | "P2" | "P3";
export type SeoTrack = "SEO" | "AEO" | "BOTH";
export type SeoWarningCode = "p3_watchlist" | "p3_gate" | "avoid_rule" | string;

export interface SeoPlaybookItem {
  id: string;
  pillar_id: string;
  label: string;
  agent_instruction: string;
  client_recommendation_template: string;
  weight: number;
  sort_order: number;
  avoid_rules: string[];
  is_scored: boolean;
}

export interface SeoPlaybookPillar {
  id: string;
  slug: string;
  title: string;
  summary: string;
  why_it_matters: string;
  sop_markdown: string;
  priority_tier: SeoPriorityTier;
  track: SeoTrack;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  items: SeoPlaybookItem[];
}

export interface SeoRunWarning {
  code: SeoWarningCode;
  item_id: string | null;
  item_label: string | null;
  message: string;
}

export interface SeoChecklistRun {
  id: string | null;
  business_unit_id: string;
  pillar_id: string;
  cycle_label: string;
  score: number;
  status: SeoRunStatus;
  checked_item_ids: string[];
  notes: Record<string, string>;
  warnings: SeoRunWarning[];
  completed_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface SeoPillarRun {
  pillar: SeoPlaybookPillar;
  run: SeoChecklistRun;
}

export interface SeoRunsResponse {
  cycle: string;
  pillars: SeoPillarRun[];
}

export interface SeoRecommendation {
  business_unit_id: string;
  pillar_id: string;
  cycle_label: string;
  score: number;
  status: SeoRunStatus;
  recommendation: string;
}

export interface SeoPlaybookPillarInput {
  id?: string;
  slug: string;
  title: string;
  summary: string;
  why_it_matters: string;
  sop_markdown: string;
  priority_tier?: SeoPriorityTier;
  track?: SeoTrack;
  is_active?: boolean;
  items: Array<{
    id?: string;
    label: string;
    agent_instruction: string;
    client_recommendation_template: string;
    weight: number;
    sort_order: number;
    avoid_rules?: string[];
    is_scored?: boolean;
  }>;
}

export const api = {
  blog: {
    listPublic: (page = 1, limit = 10, orgId?: string, buId?: string) => {
      const q = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (orgId) q.set("org_id", orgId);
      if (buId) q.set("business_unit_id", buId);
      return request<BlogPostPaginated>(`/blog/posts?${q.toString()}`);
    },
    getPublicBySlug: (slug: string, orgId?: string) => {
      const q = orgId ? `?org_id=${orgId}` : "";
      return request<BlogPost>(`/blog/posts/${slug}${q}`);
    },
    listRecentPublic: (limit = 5) =>
      request<BlogPost[]>(`/blog/posts/recent?limit=${limit}`),
    createOrUpdateInternal: (body: Partial<BlogPost>, serviceToken: string) =>
      request<BlogPost>("/internal/blog/posts", {
        method: "POST",
        headers: { "X-Internal-Token": serviceToken },
        body: JSON.stringify(body),
      }),
    approveAndPublish: (idOrSlug: string, serviceToken: string) =>
      request<BlogPost>(`/internal/blog/posts/${idOrSlug}/publish`, {
        method: "PATCH",
        headers: { "X-Internal-Token": serviceToken },
      }),
  },

  publicBlogs: {
    getFeed: (businessUnitId: string, limit = 10, offset = 0) =>
      request<PublicBlogFeedResponse>(
        `/public/blogs?business_unit_id=${encodeURIComponent(businessUnitId)}&limit=${limit}&offset=${offset}`
      ),
    getBySlug: (slug: string, businessUnitId: string) =>
      request<PublicBlogPost>(
        `/public/blogs/${encodeURIComponent(slug)}?business_unit_id=${encodeURIComponent(businessUnitId)}`
      ),
  },

  marketing: {
    searchKeywords: (
      seedKeywords: string[],
      locationNameOrNames?: string | string[],
      languageNameOrNames?: string | string[],
      pageUrl?: string,
      businessUnitId?: string,
      locationId?: string,  // raw numeric fallback (legacy)
      negativeKeywords?: string[],
    ) => {
      const locNames = Array.isArray(locationNameOrNames)
        ? locationNameOrNames
        : locationNameOrNames
        ? [locationNameOrNames]
        : undefined;

      const langNames = Array.isArray(languageNameOrNames)
        ? languageNameOrNames
        : languageNameOrNames
        ? [languageNameOrNames]
        : undefined;

      return request<{ keywords: KeywordIdea[]; count: number }>("/marketing/keywords/search", {
        method: "POST",
        body: JSON.stringify({
          seed_keywords: seedKeywords,
          negative_keywords: negativeKeywords ?? [],
          location_names: locNames,
          language_names: langNames,
          location_name: typeof locationNameOrNames === "string" ? locationNameOrNames : undefined,
          language_name: typeof languageNameOrNames === "string" ? languageNameOrNames : undefined,
          location_id: locationId ?? undefined,
          page_url: pageUrl,
          business_unit_id: businessUnitId,
        }),
      });
    },
    scrapePreview: (url: string) =>
      request<ScrapedMetadata>("/marketing/scrape-preview", {
        method: "POST",
        body: JSON.stringify({ url }),
      }),
    getKeywordLocations: () =>
      request<{ locations: { name: string; id: string }[]; languages: { name: string; id: string }[] }>(
        "/marketing/keywords/locations"
      ),
    getAccountDiagnostics: () =>
      request<{ status: string; data: any }>("/marketing/account/diagnostics"),
    checkCampaignHealth: (campaigns: CampaignMetric[], recipientPhone?: string) =>
      request<{ checked_at: string; total_campaigns_checked: number; alerts_count: number; alerts: string[] }>(
        `/marketing/campaigns/check-health${recipientPhone ? `?recipient_phone=${recipientPhone}` : ""}`,
        {
          method: "POST",
          body: JSON.stringify(campaigns),
        }
      ),
  },

  audit: {
    run: (body: {
      url: string;
      business_name: string;
      email: string;
      industry?: string;
      primary_city?: string;
      phone?: string;
    }) =>
      request<AuditRunResponse>(
        "/audit/run",
        {
          method: "POST",
          body: JSON.stringify(body),
        }
      ),
    get: (auditId: number) => request<AuditReport>(`/audit/${auditId}`),
  },

  organizations: {
    list: (skip = 0, limit = 50) =>
      request<PaginatedResponse<Organization>>(
        `/organizations?skip=${skip}&limit=${limit}`
      ),
    get: (id: string) => request<Organization>(`/organizations/${id}`),
    create: (body: { name: string; status?: OrgStatus; assigned_agent_id?: string }) =>
      request<Organization>("/organizations", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: string, body: Partial<Organization>) =>
      request<Organization>(`/organizations/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    delete: (id: string) =>
      request<void>(`/organizations/${id}`, { method: "DELETE" }),
    assignAgent: (id: string, agentId: string | null) =>
      request<Organization>(`/organizations/${id}/assign-agent`, {
        method: "PATCH",
        body: JSON.stringify({ agent_id: agentId }),
      }),
  },

  onboarding: {
    setup: (body: {
      org_name: string;
      org_slug?: string;
      website_url: string;
      bu_name?: string;
      owner_whatsapp_number: string;
      owner_email: string;
      google_ads_customer_id?: string;
      google_search_console_site?: string;
      social_media_links?: string;
      target_country?: string;
      target_language?: string;
    }) =>
      request<{
        status: string;
        message: string;
        org_id: string;
        org_slug: string;
        bu_id: string;
        data?: any;
      }>("/onboarding/setup", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    analyzeEntity: (body: { org_id: string; website_url: string; customer_id?: string }) =>
      request<any>("/onboarding/analyze-entity", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },

  businessUnits: {
    list: (organizationId?: string, skip = 0, limit = 50) =>
      request<PaginatedResponse<BusinessUnit>>(
        `/business-units?skip=${skip}&limit=${limit}${
          organizationId ? `&organization_id=${organizationId}` : ""
        }`
      ),
    get: (id: string) => request<BusinessUnit>(`/business-units/${id}`),
    create: (body: Omit<BusinessUnit, "id" | "created_at">) =>
      request<BusinessUnit>("/business-units", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: string, body: Partial<BusinessUnit>) =>
      request<BusinessUnit>(`/business-units/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    updateProfile: (id: string, body: Partial<BusinessUnit>) =>
      request<BusinessUnit>(`/business-units/${id}/profile`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    /** Unified tenant-scoped profile save used by the Edit Business Profile modal. */
    updateOrgProfile: (orgId: string, buId: string, body: Partial<BusinessUnit> & { confirm_coordinates?: boolean }) =>
      request<BusinessUnit>(`/organizations/${orgId}/business-units/${buId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    discoverSocials: (id: string) =>
      request<{
        status: string;
        business_unit_id: string;
        social_media_links: Record<string, string>;
        google_business_rating?: number | null;
        google_business_review_count?: number | null;
        google_business_map_url?: string | null;
        digital_footprint_metrics?: Record<string, any> | string | null;
  digital_presence_pipeline?: Record<string, any> | null;
        raw_social_links_str?: string | null;
      }>(`/business-units/${id}/discover-socials`, {
        method: "POST",
      }),
    previewGbp: (buId: string, body: { place_id?: string; maps_url?: string }) =>
      request<{
        place_id: string;
        name: string | null;
        rating: number | null;
        review_count: number | null;
        business_status: string | null;
        map_url: string | null;
      }>(`/business-units/${buId}/gbp/preview`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    confirmGbp: (buId: string, body: {
      place_id: string;
      maps_url?: string;
      name?: string;
      rating?: number;
      review_count?: number;
    }) =>
      request<{
        status: string;
        place_id: string;
        name: string | null;
        rating: number | null;
        review_count: number | null;
        map_url: string | null;
        verified: boolean;
      }>(`/business-units/${buId}/gbp/confirm`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    previewSocial: (buId: string, body: { platform: string; url: string }) =>
      request<{
        platform: string;
        url: string;
        active: boolean;
        followers: number | null;
        description_snippet: string | null;
        source: string | null;
        status_code: number | null;
        error: string | null;
      }>(`/business-units/${buId}/social/preview`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    confirmSocial: (buId: string, body: {
      platform: string;
      url: string;
      handle?: string;
      followers?: number;
      posts_count?: number;
    }) =>
      request<{
        status: string;
        platform: string;
        url: string;
        verified: boolean;
      }>(`/business-units/${buId}/social/confirm`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    refreshCompetitors: (buId: string, body: {
      radius?: number;
      top_n?: number;
      radius_km?: number;
      rivals_count?: number;
      force_refresh?: boolean;
      latitude?: number;
      longitude?: number;
    }) =>
      request<any>(`/business-units/${buId}/competitors/refresh`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    getCiReadiness: (buId: string) =>
      request<CiReadiness>(`/business-units/${buId}/ci/readiness`),
    getCiLatest: (buId: string, params: { radius_m: number; top_n: number }) => {
      const q = new URLSearchParams({
        radius_m: String(params.radius_m),
        top_n: String(params.top_n),
      });
      return request<CiRunPayload>(`/business-units/${buId}/ci/latest?${q.toString()}`);
    },
    createCiRun: (
      buId: string,
      body: { radius_m: number; top_n: number; search_query?: string }
    ) =>
      request<{ run_id: string; status: string; params: Record<string, any> }>(
        `/business-units/${buId}/ci/runs`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    getCiRun: (buId: string, runId: string) =>
      request<CiRunPayload>(`/business-units/${buId}/ci/runs/${runId}`),
    getPipeline: (orgId: string, buId: string) =>
      request<any>(`/organizations/${orgId}/business-units/${buId}/pipeline`),
    updateMilestone: (orgId: string, buId: string, key: string, body: { status: string; detail?: string }) =>
      request<any>(`/organizations/${orgId}/business-units/${buId}/pipeline/milestones/${key}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    dispatchAlert: (orgId: string, buId: string, body: { channels: string[]; recipient_phone?: string; recipient_email?: string }) =>
      request<any>(`/organizations/${orgId}/business-units/${buId}/pipeline/dispatch-alert`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    syncGbp: (id: string) =>
      request<{
        status: string;
        data?: {
          place_id: string;
          name?: string;
          rating?: number;
          review_count?: number;
          business_status?: string;
          map_url?: string;
        };
        business_unit: Partial<BusinessUnit>;
      }>(`/business-units/${id}/sync-gbp`, {
        method: "POST",
      }),
    delete: (id: string) =>
      request<void>(`/business-units/${id}`, { method: "DELETE" }),
  },

  leads: {
    list: (params?: {
      business_unit_id?: string;
      organization_id?: string;
      delivery_status?: DeliveryStatus;
      source_channel?: SourceChannel;
      date_from?: string;
      date_to?: string;
      skip?: number;
      limit?: number;
    }) => {
      const q = new URLSearchParams();
      if (params?.business_unit_id) q.set("business_unit_id", params.business_unit_id);
      if (params?.organization_id) q.set("organization_id", params.organization_id);
      if (params?.delivery_status) q.set("delivery_status", params.delivery_status);
      if (params?.source_channel) q.set("source_channel", params.source_channel);
      if (params?.date_from) q.set("date_from", params.date_from);
      if (params?.date_to) q.set("date_to", params.date_to);
      q.set("skip", String(params?.skip ?? 0));
      q.set("limit", String(params?.limit ?? 50));
      return request<PaginatedResponse<Lead>>(`/leads?${q.toString()}`);
    },
    get: (id: string) => request<Lead>(`/leads/${id}`),
  },

  stats: {
    dashboard: () => request<DashboardStats>("/stats/dashboard"),
    organization: (orgId: string) =>
      request<OrganizationStats>(`/stats/organizations/${orgId}`),
  },
  users: {
    list: (role?: UserRole, approvedOnly?: boolean) => {
      const q = new URLSearchParams();
      if (role) q.set("role", role);
      if (approvedOnly) q.set("approved_only", "true");
      return request<AuthUser[]>(`/users${q.toString() ? `?${q.toString()}` : ""}`);
    },
    create: (body: { name: string; email: string; phone_number?: string; password: string; role: UserRole }) =>
      request<AuthUser>("/users", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateRole: (id: string, role: UserRole) =>
      request<AuthUser>(`/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
    approve: (id: string) =>
      request<AuthUser>(`/users/${id}/approve`, { method: "PATCH" }),
    reject: (id: string) =>
      request<{ message: string }>(`/users/${id}/reject`, { method: "PATCH" }),
    freeze: (id: string) =>
      request<AuthUser>(`/users/${id}/freeze`, { method: "PATCH" }),
    unfreeze: (id: string) =>
      request<AuthUser>(`/users/${id}/unfreeze`, { method: "PATCH" }),
    delete: (id: string) =>
      request<{ message: string }>(`/users/${id}`, { method: "DELETE" }),
  },
  auth: {
    register: (body: { name: string; email: string; phone_number: string; password: string }) =>
      request<Record<string, unknown>>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      request<TokenResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    me: () => request<AuthUser>("/auth/me"),
  },
  businessUnitAudit: {
    runFootprintAudit: (orgId: string, buId: string) =>
      request<{ status: string; snapshot: any }>(
        `/organizations/${orgId}/business-units/${buId}/footprint-audit`,
        { method: "POST" }
      ),
    updateProfile: (orgId: string, buId: string, body: {
      name?: string;
      website_url?: string;
      city?: string;
      industry?: string;
      phone?: string;
    }) =>
      request<BusinessUnit>(`/organizations/${orgId}/business-units/${buId}/audit-profile`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    run: (orgId: string, buId: string, body?: {
      url?: string;
      business_name?: string;
      city?: string;
      industry?: string;
      phone?: string;
      save_to_profile?: boolean;
    }) =>
      request<AuditRunResponse>(`/organizations/${orgId}/business-units/${buId}/audits`, {
        method: "POST",
        body: JSON.stringify(body || {}),
      }),
    list: (orgId: string, buId: string) =>
      request<Array<{ id: number; created_at: string; overall_score: number; grade: string; score_delta: number | null }>>(
        `/organizations/${orgId}/business-units/${buId}/audits`
      ),
    get: (orgId: string, buId: string, auditId: number) =>
      request<{
        id: number;
        business_unit_id: string;
        organization_id: string;
        created_at: string;
        overall_score: number;
        grade: string;
        client_summary: {
          online_visibility: number;
          reputation_and_trust: number;
          lead_capture: number;
          ai_discoverability: number;
          overall_score: number;
          grade: string;
          score_delta: number | null;
          baseline_score?: number | null;
          baseline_delta?: number | null;
          top_priorities: Array<{ title: string; evidence: string; impact: string; priority: string }>;
          competitor_rating: number | null;
          competitor_reviews: number | null;
          competitor_median_reviews: number | null;
        };
        agent_diagnostic?: {
          pillars: any[];
          action_plan: any[];
          metrics: Record<string, any>;
          competitors: any[];
          gbp_profile: Record<string, any>;
          findings: any[];
          scores: Record<string, any>;
          aeo_score?: number;
          aeo_checks?: any[];
        };
      }>(`/organizations/${orgId}/business-units/${buId}/audits/${auditId}`),
  },

  gsc: {
    /** Fetch the Google OAuth consent URL (authenticated), then redirect the browser to it. */
    initiateAuth: async (buId: string): Promise<void> => {
      const data = await request<{ auth_url: string }>(
        `/business-units/${buId}/gsc/auth-url`
      );
      window.location.href = data.auth_url;
    },
    /** Trigger a fresh Search Analytics sync and return updated metrics. */
    sync: (buId: string) =>
      request<{
        status: string;
        business_unit_id: string;
        metrics: GscMetrics;
      }>(`/business-units/${buId}/gsc/sync`, { method: "POST" }),
    /** Get current connection state and cached metrics without triggering a sync. */
    status: (buId: string) =>
      request<{
        business_unit_id: string;
        gsc_connected: boolean;
        gsc_site_url: string | null;
        metrics: GscMetrics | Record<string, never>;
      }>(`/business-units/${buId}/gsc/status`),
    /** Disconnect GSC and clear tokens / cached metrics. */
    disconnect: (buId: string) =>
      request<{ status: string; business_unit_id: string; message: string }>(
        `/business-units/${buId}/gsc/disconnect`,
        { method: "DELETE" }
      ),
  },

  seoConsole: {
    /** Active master playbook pillars with nested items sorted by sort_order. */
    listPillars: () => request<SeoPlaybookPillar[]>("/seo-console/pillars"),
    /** Create or update a pillar + its items (Super Admin only). */
    savePillar: (body: SeoPlaybookPillarInput) =>
      request<SeoPlaybookPillar>("/seo-console/pillars", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    /** Edit pillar metadata or toggle is_active (Super Admin only). */
    patchPillar: (
      pillarId: string,
      body: Partial<
        Pick<
          SeoPlaybookPillar,
          | "slug"
          | "title"
          | "summary"
          | "why_it_matters"
          | "sop_markdown"
          | "priority_tier"
          | "track"
          | "is_active"
        >
      >
    ) =>
      request<SeoPlaybookPillar>(`/seo-console/pillars/${pillarId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    /** Active pillars paired with this BU's run state for a cycle. */
    getRuns: (buId: string, cycle: string) =>
      request<SeoRunsResponse>(
        `/business-units/${buId}/seo-console/runs?cycle=${encodeURIComponent(cycle)}`
      ),
    /** Save checklist state and notes for a BU/pillar/cycle (upsert). */
    saveRun: (
      buId: string,
      pillarId: string,
      cycle: string,
      body: { checked_item_ids: string[]; notes: Record<string, string> }
    ) =>
      request<SeoChecklistRun>(
        `/business-units/${buId}/seo-console/pillars/${pillarId}/runs/${encodeURIComponent(cycle)}`,
        { method: "PUT", body: JSON.stringify(body) }
      ),
    /** Plain-text client summary for a BU/pillar/cycle. */
    getRecommendation: (buId: string, pillarId: string, cycle: string) =>
      request<SeoRecommendation>(
        `/business-units/${buId}/seo-console/pillars/${pillarId}/recommendation?cycle=${encodeURIComponent(cycle)}`
      ),
  },
};
