export type PoliticalBiasRisk = "low" | "medium" | "high" | "unknown";

export type UserPreferences = {
  id?: string;
  name: string;
  topics: [string, string, string];
  deliveryTime: string;
  isActive: boolean;
};

export type CreatePreferencesResponse = {
  user: UserPreferences & {
    id: string;
  };
  authToken: string;
};

export type DigestItem = {
  articleId?: string | null;
  title: string | null;
  neutralTitle?: string | null;
  lead?: string | null;
  neutralLead?: string | null;
  summary: string | null;
  neutralSummary?: string | null;
  originalTitle?: string | null;
  topic: string;
  category?: string | null;
  region?: string | null;
  section?: string | null;
  url?: string | null;
  imageUrl?: string | null;  
  tags?: string[];
  cached?: boolean;
  fallback?: boolean;
  curationFallback?: boolean;
  usedFallback?: boolean;
  fallbackCategory?: string | null;
  neutralityScore?: number | null;
  politicalBiasRisk?: PoliticalBiasRisk;
  score?: number | null;
  finalScore?: number | null;
};

export type DigestResponse = {
  user: {
    id: string;
    name: string;
    deliveryTime: string;
    topics: string[];
  };
  digest: {
    items: DigestItem[];
    audioUrl?: string | null;
    audioStorageKey?: string | null;
    audioGeneratedAt?: string | null;
  };
};

/** Motivos del pulgar ABAJO. El de arriba va pelado a propósito (ver README del backend). */
export const VOTE_DOWN_REASONS = [
  "aburrida",
  "no_es_del_tema",
  "ya_la_sabia",
  "vieja",
] as const;

export type VoteDownReason = (typeof VOTE_DOWN_REASONS)[number];

/** Etiquetas que ve el usuario para cada motivo. */
export const VOTE_DOWN_REASON_LABELS: Record<VoteDownReason, string> = {
  aburrida: "Aburrida",
  no_es_del_tema: "No es del tema",
  ya_la_sabia: "Ya la sabía",
  vieja: "Vieja",
};

export type ArticleVote = {
  articleId: string;
  vote: 1 | -1;
  reason: VoteDownReason | null;
};

export type ShownArticle = {
  articleId?: string;
  title?: string;
  summary?: string;
  topic: string;
  region?: string;
  section?: string;
  articleUrl?: string;
  shownDate?: string;
  shownAt: string;
};

type ApiError = Error & {
  status?: number;
  code?: string;
  shouldClearLocalSession?: boolean;
};

let authToken: string | null = null;

function setAuthToken(token: string | null) {
  authToken = token;
}

/**
 * El backend renueva el token de sesión en el header X-Auth-Token cuando el que mandamos tiene más de unos días
 * (middleware/auth.js del backend). Sin esto el token vence a los 180 días y, como no hay login, el usuario pierde
 * la cuenta. UserContext se suscribe para guardarlo en el teléfono.
 */
const REFRESHED_TOKEN_HEADER = "x-auth-token";
type TokenListener = (token: string) => void;
let tokenListener: TokenListener | null = null;

function onTokenRefreshed(listener: TokenListener | null) {
  tokenListener = listener;
}

function takeRefreshedToken(response: Response, sentToken: string | null) {
  const fresh = response.headers?.get?.(REFRESHED_TOKEN_HEADER)?.trim();
  // Solo si el pedido salió con la sesión actual: una respuesta tardía de una sesión borrada no la revive.
  if (!fresh || !sentToken || sentToken !== authToken || fresh === authToken) return;

  authToken = fresh;
  try {
    tokenListener?.(fresh);
  } catch {
    // guardar el token es lo mejor posible: en memoria ya quedó el nuevo
  }
}

const rawApiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

if (!rawApiBaseUrl) {
  throw new Error("Missing EXPO_PUBLIC_API_URL");
}

const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, "");

function normalizeTopics(value: unknown): [string, string, string] {
  const topics = Array.isArray(value)
    ? value.map((topic) => String(topic ?? "").trim()).slice(0, 3)
    : [];

  while (topics.length < 3) topics.push("");

  return [topics[0], topics[1], topics[2]];
}

function normalizePoliticalBiasRisk(value: unknown): PoliticalBiasRisk {
  if (value === "low" || value === "medium" || value === "high") {
    return value;
  }

  return "unknown";
}

async function request<T = unknown>(
  path: string,
  init?: RequestInit
): Promise<T> {
  let response: Response;
  const sentToken = authToken;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new Error("No se pudo conectar al backend.");
  }

  takeRefreshedToken(response, sentToken);

  const text = await response.text();
  let data: any = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const message =
      data?.error || data?.message || `Error HTTP ${response.status}`;

    const error = new Error(message) as ApiError;
    error.status = response.status;
    error.code = data?.code;
    error.shouldClearLocalSession = 
      Boolean(data?.shouldClearLocalSession) || 
      response.status === 404;
    throw error;
  }

  return data as T;
}

function mapPreferences(raw: any): UserPreferences {
  const source = raw?.user ?? raw ?? {};

  return {
    id: String(source._id ?? source.id ?? ""),
    name: String(source.name ?? ""),
    topics: normalizeTopics(source.topics),
    deliveryTime: String(source.deliveryTime ?? "08:00"),
    isActive: Boolean(source.isActive ?? true),
  };
}

function toNullableNumber(value: unknown): number | null {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return null;
  }

  return numeric;
}

type RawDigest = {
  user?: {
    id?: string;
    name?: string;
    deliveryTime?: unknown;
    topics?: unknown;
  };
  digest?: {
    items?: Array<{
      articleId?: string | null;
      title?: string | null;
      neutralTitle?: string | null;
      lead?: string | null;
      neutralLead?: string | null;
      summary?: string | null;
      neutralSummary?: string | null;
      originalTitle?: string | null;
      topic?: unknown;
      category?: string | null;
      region?: string | null;
      section?: string | null;
      url?: string | null;
      tags?: unknown;
      cached?: unknown;
      fallback?: unknown;
      curationFallback?: unknown;
      usedFallback?: unknown;
      fallbackCategory?: unknown;
      neutralityScore?: unknown;
      politicalBiasRisk?: unknown;
      score?: unknown;
      finalScore?: unknown;
    }>;
    audioUrl?: unknown;
    audioStorageKey?: unknown;
    audioGeneratedAt?: unknown;
  };
};

function mapDigest(raw: RawDigest): DigestResponse {
  return {
    user: {
      id: String(raw.user?.id ?? ""),
      name: String(raw.user?.name ?? ""),
      deliveryTime: String(raw.user?.deliveryTime ?? "08:00"),
      topics: Array.isArray(raw.user?.topics)
        ? raw.user.topics.map((topic) => String(topic ?? ""))
        : [],
    },
    digest: {
      items: Array.isArray(raw.digest?.items)
        ? raw.digest.items.map((item) => ({
            articleId: item.articleId ?? undefined,
            title: item.title ?? item.neutralTitle ?? "",
            neutralTitle: item.neutralTitle ?? item.title ?? "",
            lead: item.lead ?? item.neutralLead ?? "",
            neutralLead: item.neutralLead ?? item.lead ?? "",
            summary: item.summary ?? item.neutralSummary ?? "",
            neutralSummary: item.neutralSummary ?? item.summary ?? "",
            originalTitle: item.originalTitle ?? undefined,
            topic: String(item.topic ?? ""),
            category: item.category ?? undefined,
            imageUrl: (item as any).imageUrl ?? undefined,
            region: item.region ?? undefined,
            section: item.section ?? undefined,
            url: item.url ?? undefined,
            tags: Array.isArray(item.tags)
              ? item.tags.map((tag) => String(tag ?? "")).filter(Boolean)
              : [],
            cached: Boolean(item.cached),
            fallback: Boolean(item.fallback),
            curationFallback: Boolean(item.curationFallback),
            usedFallback: Boolean(item.usedFallback),
            fallbackCategory: item.fallbackCategory ? String(item.fallbackCategory) : undefined,
            neutralityScore: toNullableNumber(item.neutralityScore),
            politicalBiasRisk: normalizePoliticalBiasRisk(
              item.politicalBiasRisk
            ),
            score: toNullableNumber(item.score),
            finalScore: toNullableNumber(item.finalScore),
          }))
        : [],
      audioUrl: raw.digest?.audioUrl ? String(raw.digest.audioUrl) : null,
      audioStorageKey: raw.digest?.audioStorageKey
        ? String(raw.digest.audioStorageKey)
        : null,
      audioGeneratedAt: raw.digest?.audioGeneratedAt
        ? String(raw.digest.audioGeneratedAt)
        : null,
    },
  };
}

function mapShownArticle(raw: any): ShownArticle {
  return {
    articleId: raw.articleId ? String(raw.articleId) : undefined,
    title: raw.title ? String(raw.title) : undefined,
    summary: raw.summary ? String(raw.summary) : undefined,
    topic: String(raw.topic ?? ""),
    region: raw.region ? String(raw.region) : undefined,
    section: raw.section ? String(raw.section) : undefined,
    articleUrl: raw.articleUrl ? String(raw.articleUrl) : undefined,
    shownDate: raw.shownDate ? String(raw.shownDate) : undefined,
    shownAt: String(raw.shownAt ?? ""),
  };
}

export const api = {
  setAuthToken,
  onTokenRefreshed,

  async createPreferences(
    prefs: Omit<UserPreferences, "id">
  ): Promise<CreatePreferencesResponse> {
    const created = await request<{
      user?: {
        _id?: string;
        id?: string;
        name?: string;
        topics?: unknown;
        deliveryTime?: unknown;
        isActive?: unknown;
      };
      authToken?: string;
    }>("/users/preferences", {
      method: "POST",
      body: JSON.stringify(prefs),
    });

    const mapped = mapPreferences(created);

    if (!mapped.id) {
      throw new Error("El backend no devolvió un id de usuario válido.");
    }

    if (!created.authToken) {
      throw new Error("El backend no devolvió un token de sesión válido.");
    }

    return {
      user: {
        ...mapped,
        id: mapped.id,
      },
      authToken: created.authToken,
    };
  },
  async getPreferences(userId: string): Promise<UserPreferences> {
    const raw = await request(`/users/preferences/${userId}`);
    return mapPreferences(raw);
  },

  async deleteAccount(userId: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/users/${userId}`, {
      method: "DELETE",
    });
  },

  async updatePreferences(
    userId: string,
    next: Omit<UserPreferences, "id">
  ): Promise<UserPreferences> {
    const raw = await request(`/users/preferences/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(next),
    });

    return mapPreferences(raw);
  },

  async getDigest(userId: string): Promise<DigestResponse> {
    const raw = await request<RawDigest>(`/users/${userId}/digest`);
    return mapDigest(raw);
  },

  async refreshDigest(userId: string): Promise<DigestResponse> {
    const raw = await request<RawDigest>(`/users/${userId}/digest/refresh`, {
      method: "POST",
    });

    return mapDigest(raw);
  },

  async markDigestShown(
    userId: string,
    payload: { items: DigestItem[] }
  ): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/users/${userId}/digest/mark-shown`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getShownArticles(userId: string): Promise<ShownArticle[]> {
    const raw = await request<{
      items?: any[];
    }>(`/users/${userId}/shown-articles`);

    const items = Array.isArray(raw?.items) ? raw.items : [];

    return items.map(mapShownArticle);
  },

  async updatePushToken(
    userId: string,
    expoPushToken: string
  ): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(
      `/users/preferences/${userId}/push-token`,
      {
        method: "PATCH",
        body: JSON.stringify({ expoPushToken }),
      }
    );
  },

  async playDigest(userId: string): Promise<{ success: boolean; playlist: string[] }> {
    return request<{ success: boolean; playlist: string[] }>(`/users/${userId}/digest/play`, {
      method: "POST",
    });
  },

  /**
   * El pulgar de una nota. Se manda solo la nota, el pulgar y el motivo: el contexto de la decisión del motor
   * (edad, importancia, puntaje, zona) lo completa el backend desde el digest que ya tiene guardado.
   * Votar de nuevo la misma nota cambia el voto, no suma otro.
   */
  async voteArticle(
    userId: string,
    payload: { articleId: string; vote: 1 | -1; reason?: VoteDownReason | null }
  ): Promise<{ ok: boolean; vote: ArticleVote }> {
    return request<{ ok: boolean; vote: ArticleVote }>(`/users/${userId}/digest/vote`, {
      method: "POST",
      body: JSON.stringify({
        articleId: payload.articleId,
        vote: payload.vote,
        // el backend rechaza un motivo junto a un pulgar arriba
        reason: payload.vote === -1 ? payload.reason ?? null : null,
      }),
    });
  },

  /** Saca el voto de una nota (el usuario toca de nuevo el pulgar que tenía marcado). */
  async deleteArticleVote(userId: string, articleId: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(
      `/users/${userId}/digest/vote/${encodeURIComponent(articleId)}`,
      { method: "DELETE" }
    );
  },

  /**
   * La encuesta semanal: una cara de 1 a 3 y un comentario opcional. Las notas que el usuario tenía en el digest
   * las agrega el backend desde la corrida guardada; acá se manda solo la respuesta.
   */
  async sendFeedback(
    userId: string,
    payload: { rating: 1 | 2 | 3; comment?: string }
  ): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>(`/users/${userId}/feedback`, {
      method: "POST",
      body: JSON.stringify({
        rating: payload.rating,
        comment: payload.comment?.trim() || "",
      }),
    });
  },

  /** Los votos ya emitidos, para pintar los pulgares al abrir el digest. */
  async getArticleVotes(userId: string): Promise<ArticleVote[]> {
    const raw = await request<{ items?: any[] }>(`/users/${userId}/digest/votes`);
    const items = Array.isArray(raw?.items) ? raw.items : [];

    return items
      .filter((item) => item?.articleId && (item.vote === 1 || item.vote === -1))
      .map((item) => ({
        articleId: String(item.articleId),
        vote: item.vote as 1 | -1,
        reason: VOTE_DOWN_REASONS.includes(item.reason) ? (item.reason as VoteDownReason) : null,
      }));
  },
};