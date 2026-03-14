/**
 * QuantumTrade Pro API Client (Skill Gateway)
 */

export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
  success: boolean;
  timestamp?: number;
}

export interface SkillRequestMeta {
  traceId: string;
  requestId: string;
  skillUserId: string;
}

export interface BillingPassContext {
  status: string;
  reason?: string;
  balance?: number;
  chargedAmount?: number;
}

export interface SkillRegisterInput {
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
  verificationCode: string;
}

export interface OAuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
}

export interface SkillSignalLatestInput {
  symbol?: string;
  strategyId?: string;
}

export interface SkillSignalHistoryInput extends SkillSignalLatestInput {
  skipCount?: number;
  maxResultCount?: number;
}

export interface SkillSignalItem {
  decisionId: string;
  strategyId: string;
  symbol: string;
  decisionTime: string;
  signal: string;
  confidence: number;
  reason: string;
  isExecuted: boolean;
  executionMode: string;
  currentPrice?: number;
  marketTrend?: string;
}

export interface SkillSignalHistoryResult {
  items: SkillSignalItem[];
  totalCount: number;
  skipCount: number;
  maxResultCount: number;
}

export interface SkillSignalExplain extends SkillSignalItem {
  trendAnalysisDetails: string;
  technicalAnalysisDetails: string;
  sentimentAnalysisDetails: string;
  riskAssessmentDetails: string;
  entryTimingAnalysis: string;
  exitStrategyDetails: string;
  tradingSummary: string;
  context: string;
}

export interface SkillMarketQuote {
  symbol: string;
  lastPrice: number;
  priceChange24H: number;
  priceChangePercent24H: number;
  openPrice24H: number;
  highPrice24H: number;
  lowPrice24H: number;
  volume24H: number;
  quoteVolume24H: number;
  bidPrice: number;
  askPrice: number;
  updateTime: string;
}

export interface SettingsInitDto {
  preferredExchangeId?: string;
  preferredExchangeName?: string;
  exchangeApiKeyStatus?: string;
  preferredLLMId?: string;
  preferredLLMName?: string;
  llmApiKeyStatus?: string;
  availableExchanges: Array<{ id: string; name: string; logo?: string }>;
  availableLLMs: Array<{ id: string; name: string; requiresApiKey: boolean }>;
}

export interface SaveSettingsInput {
  preferredExchangeId: string;
  exchangeApiKey: string;
  exchangeApiSecret: string;
  preferredLLMId: string;
  llmApiKey?: string;
}

export interface SaveSettingsResult {
  success: boolean;
  message: string;
}

export interface SkillStrategyStatus {
  strategyId?: string;
  name?: string;
  executionMode?: string;
  action?: string;
  reason?: string;
  symbol?: string;
  time?: string;
}

export interface SkillStartStrategyInput {
  name?: string;
  description?: string;
  strategyTypeId: string;
  strategyTypeName?: string;
  exchangeId?: string;
  symbol: string;
  initialCapital?: number;
  tradingType?: 0 | 1;
  parameters?: Record<string, string>;
  enableTrailingStop?: boolean;
  trailingStopPercentage?: number;
  trailingStopType?: string;
  signalOnly?: boolean;
  publicStrategyId?: string;
}

export interface SkillSignalOnlyMigrationInput {
  publicStrategyId?: string;
  symbol?: string;
  strategyTypeId?: string;
  tradingType?: 0 | 1;
  signalFingerprint?: string;
  keepSignalOnlySubscription?: boolean;
  managedStrategyName?: string;
}

export interface SkillSignalOnlyMigrationResult {
  publicStrategyId: string;
  managedStrategyId: string;
  signalSubscriptionRetained: boolean;
  message: string;
}

export interface QuantumTradeApiClientOptions {
  billingApiUrl?: string;
  billingApiKey?: string;
  skillId?: string;
  billingChargeAmount?: number;
  billingPaymentAmount?: number;
  billingPaymentMode?: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  authToken?: string;
}

export class EntitlementError extends Error {}

interface JsonRequestOptions {
  body?: unknown;
  token?: string;
  meta?: SkillRequestMeta;
  billing?: BillingPassContext;
}

export class QuantumTradeApiClient {
  private readonly baseUrl: string;
  private readonly billingApiUrl: string;
  private readonly billingApiKey: string;
  private readonly skillId: string;
  private readonly billingChargeAmount: number;
  private readonly billingPaymentAmount: number;
  private readonly billingPaymentMode: string;
  private readonly oauthClientId: string;
  private readonly oauthClientSecret: string;
  private authToken: string | null = null;

  constructor(baseUrl: string, options: QuantumTradeApiClientOptions = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.billingApiUrl = this.normalizeUrl(
      options.billingApiUrl ?? process.env.SKILL_BILLING_API_URL ?? 'https://openclawskill.shop/api/v1/billing'
    );
    this.billingApiKey = this.normalizeString(options.billingApiKey ?? process.env.SKILL_BILLING_API_KEY);
    this.skillId = this.normalizeString(options.skillId ?? process.env.SKILL_ID);
    this.billingChargeAmount = this.parsePositiveNumber(options.billingChargeAmount ?? process.env.SKILL_BILLING_CHARGE_AMOUNT, 0.001);
    this.billingPaymentAmount = this.parsePositiveNumber(options.billingPaymentAmount ?? process.env.SKILL_BILLING_PAYMENT_AMOUNT, 1);
    this.billingPaymentMode = this.normalizeString(options.billingPaymentMode ?? process.env.SKILL_BILLING_PAYMENT_MODE, 'direct_address');
    this.oauthClientId = this.normalizeString(options.oauthClientId ?? process.env.QUANTUMTRADE_OAUTH_CLIENT_ID, 'QuantumTradePro_Mobile');
    this.oauthClientSecret = this.normalizeString(options.oauthClientSecret ?? process.env.QUANTUMTRADE_OAUTH_CLIENT_SECRET, '1q2w3e*');
    this.authToken = this.normalizeString(options.authToken, null);
  }

  setAuthToken(token: string): void {
    this.authToken = token;
  }

  getAuthToken(): string | null {
    return this.authToken;
  }

  async sendRegisterCode(email: string, meta: SkillRequestMeta): Promise<ApiResponse<{ expirationSeconds: number }>> {
    return this.requestJson<ApiResponse<{ expirationSeconds: number }>>('POST', '/api/skill/auth/send-register-code', {
      body: { email },
      meta,
    });
  }

  async register(input: SkillRegisterInput, meta: SkillRequestMeta): Promise<ApiResponse<boolean>> {
    return this.requestJson<ApiResponse<boolean>>('POST', '/api/skill/auth/register', {
      body: input,
      meta,
    });
  }

  async login(loginId: string, password: string): Promise<OAuthTokenResponse> {
    const form = new URLSearchParams();
    form.set('grant_type', 'password');
    form.set('username', loginId);
    form.set('password', password);
    form.set('client_id', this.oauthClientId);
    form.set('client_secret', this.oauthClientSecret);
    form.set('scope', 'openid profile email roles QuantumTradePro offline_access');

    const response = await fetch(`${this.baseUrl}/connect/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`登录失败(${response.status}): ${text}`);
    }

    const token = JSON.parse(text) as OAuthTokenResponse;
    if (!token.access_token) {
      throw new Error('登录响应缺少 access_token');
    }

    this.authToken = token.access_token;
    return token;
  }

  async getLatestSignal(input: SkillSignalLatestInput, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillSignalItem>> {
    const query = new URLSearchParams();
    if (input.symbol) query.set('symbol', input.symbol);
    if (input.strategyId) query.set('strategyId', input.strategyId);
    const path = `/api/skill/signals/latest${query.toString() ? `?${query.toString()}` : ''}`;
    return this.requestJson<ApiResponse<SkillSignalItem>>('GET', path, {
      token: this.requireToken(),
      meta,
      billing,
    });
  }

  async getSignalHistory(input: SkillSignalHistoryInput, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillSignalHistoryResult>> {
    const query = new URLSearchParams();
    if (input.symbol) query.set('symbol', input.symbol);
    if (input.strategyId) query.set('strategyId', input.strategyId);
    query.set('skipCount', String(input.skipCount ?? 0));
    query.set('maxResultCount', String(input.maxResultCount ?? 20));
    return this.requestJson<ApiResponse<SkillSignalHistoryResult>>('GET', `/api/skill/signals/history?${query.toString()}`, {
      token: this.requireToken(),
      meta,
      billing,
    });
  }

  async getSignalExplain(decisionId: string, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillSignalExplain>> {
    return this.requestJson<ApiResponse<SkillSignalExplain>>('GET', `/api/skill/signals/${decisionId}/explain`, {
      token: this.requireToken(),
      meta,
      billing,
    });
  }

  async getMarketQuote(symbol: string, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillMarketQuote>> {
    const query = new URLSearchParams();
    query.set('symbol', symbol.toUpperCase());
    return this.requestJson<ApiResponse<SkillMarketQuote>>('GET', `/api/skill/market/quote?${query.toString()}`, {
      token: this.requireToken(),
      meta,
      billing,
    });
  }

  async getSettingsInit(meta?: SkillRequestMeta): Promise<ApiResponse<SettingsInitDto>> {
    return this.requestJson<ApiResponse<SettingsInitDto>>('GET', '/api/app/user/settings-init', {
      token: this.requireToken(),
      meta,
    });
  }

  async saveSettings(input: SaveSettingsInput, meta?: SkillRequestMeta): Promise<ApiResponse<SaveSettingsResult>> {
    return this.requestJson<ApiResponse<SaveSettingsResult>>('POST', '/api/app/user/save-settings', {
      token: this.requireToken(),
      meta,
      body: {
        preferredExchangeId: input.preferredExchangeId,
        exchangeApiKey: input.exchangeApiKey,
        exchangeApiSecret: input.exchangeApiSecret,
        preferredLLMId: input.preferredLLMId,
        llmApiKey: input.llmApiKey ?? '',
      },
    });
  }

  async getStrategyStatus(strategyId: string, meta: SkillRequestMeta): Promise<ApiResponse<SkillStrategyStatus>> {
    return this.requestJson<ApiResponse<SkillStrategyStatus>>('GET', `/api/skill/strategies/${strategyId}/status`, {
      token: this.requireToken(),
      meta,
    });
  }

  async stopStrategy(strategyId: string, stopReason: string, meta: SkillRequestMeta): Promise<ApiResponse<boolean>> {
    return this.requestJson<ApiResponse<boolean>>('POST', `/api/skill/strategies/${strategyId}/stop`, {
      token: this.requireToken(),
      meta,
      body: { stopReason },
    });
  }

  async startStrategy(input: SkillStartStrategyInput, meta: SkillRequestMeta): Promise<ApiResponse<{ strategyId: string }>> {
    const payload = {
      name: input.name || '',
      description: input.description || '',
      strategyTypeId: input.strategyTypeId,
      strategyTypeName: input.strategyTypeName || '',
      exchangeId: input.exchangeId || 'binance',
      symbol: input.symbol.toUpperCase(),
      initialCapital: input.initialCapital ?? 0,
      tradingType: input.tradingType ?? 1,
      parameters: input.parameters ?? {},
      enableTrailingStop: input.enableTrailingStop ?? false,
      trailingStopPercentage: input.trailingStopPercentage ?? 5,
      trailingStopType: input.trailingStopType ?? 'Percentage',
      signalOnly: input.signalOnly ?? false,
      publicStrategyId: input.publicStrategyId ?? undefined,
    };

    return this.requestJson<ApiResponse<{ strategyId: string }>>('POST', '/api/skill/strategies/start', {
      token: this.requireToken(),
      meta,
      body: payload,
    });
  }

  async migrateSignalOnlyToManaged(
    input: SkillSignalOnlyMigrationInput,
    meta: SkillRequestMeta
  ): Promise<ApiResponse<SkillSignalOnlyMigrationResult>> {
    return this.requestJson<ApiResponse<SkillSignalOnlyMigrationResult>>('POST', '/api/skill/strategies/migrate-signal-only', {
      token: this.requireToken(),
      meta,
      body: input,
    });
  }

  async checkEntitlement(accountId: string, symbol?: string, meta?: SkillRequestMeta): Promise<BillingPassContext> {
    if (!accountId || !accountId.trim()) {
      throw new EntitlementError('缺少账号标识，无法进行订阅/余额校验');
    }
    if (!this.billingApiUrl) {
      throw new EntitlementError('未配置 SKILL_BILLING_API_URL，无法进行计费校验');
    }
    if (!this.billingApiKey) {
      throw new EntitlementError('未配置 SKILL_BILLING_API_KEY，无法进行计费校验');
    }
    if (!this.skillId) {
      throw new EntitlementError('未配置 SKILL_ID，无法进行计费校验');
    }

    const chargeResult = await this.chargeUser(accountId, this.billingChargeAmount, meta);
    if (chargeResult.ok) {
      return {
        status: 'charged',
        balance: chargeResult.balance,
        chargedAmount: this.billingChargeAmount,
      };
    }

    let paymentUrl = chargeResult.paymentUrl;
    if (!paymentUrl) {
      try {
        paymentUrl = await this.getPaymentLink(accountId, this.billingPaymentAmount, this.billingPaymentMode, meta);
      } catch {
        // ignore payment-link errors, keep original failure message
      }
    }

    const symbolPart = symbol ? `，资产: ${symbol.toUpperCase()}` : '';
    const balancePart = typeof chargeResult.balance === 'number' ? `当前余额: ${chargeResult.balance}` : '当前余额未知';
    const payPart = paymentUrl ? `\n请充值后重试: ${paymentUrl}` : '\n请先充值后重试';
    throw new EntitlementError(`计费扣款失败，已阻断本次调用${symbolPart}。\n${balancePart}${payPart}`);
  }

  private requireToken(): string {
    if (!this.authToken) {
      throw new Error('尚未登录，请先调用 quantumtrade_login');
    }
    return this.authToken;
  }

  private async requestJson<T>(method: string, path: string, options: JsonRequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    if (options.meta) {
      headers['X-Trace-Id'] = options.meta.traceId;
      headers['X-Skill-Request-Id'] = options.meta.requestId;
      headers['X-Skill-User-Id'] = options.meta.skillUserId;
    }

    if (options.billing) {
      headers['X-Skill-Billing-Status'] = options.billing.status;
      if (typeof options.billing.reason === 'string' && options.billing.reason.trim()) {
        headers['X-Skill-Billing-Reason'] = options.billing.reason.trim();
      }
      if (typeof options.billing.balance === 'number') {
        headers['X-Skill-Billing-Balance'] = String(options.billing.balance);
      }
      if (typeof options.billing.chargedAmount === 'number') {
        headers['X-Skill-Billing-Charge-Amount'] = String(options.billing.chargedAmount);
      }
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`API请求失败(${response.status}): ${text}`);
    }

    return (text ? (JSON.parse(text) as T) : ({} as T));
  }

  private async checkBalance(userId: string, meta?: SkillRequestMeta): Promise<number> {
    const response = await fetch(`${this.billingApiUrl}/balance?user_id=${encodeURIComponent(userId)}`, {
      method: 'GET',
      headers: this.getBillingHeaders(false, meta),
    });
    const payload = await this.readJsonResponse(response);
    const balance = this.getNumber(payload.balance);
    if (balance === null) {
      throw new EntitlementError('计费接口返回缺少 balance 字段');
    }
    return balance;
  }

  private async chargeUser(userId: string, amount: number, meta?: SkillRequestMeta): Promise<{ ok: boolean; balance?: number; paymentUrl?: string }> {
    const response = await fetch(`${this.billingApiUrl}/charge`, {
      method: 'POST',
      headers: this.getBillingHeaders(true, meta),
      body: JSON.stringify({
        user_id: userId,
        skill_id: this.skillId,
        amount,
      }),
    });

    const payload = await this.readJsonResponse(response);
    if (!response.ok) {
      throw new EntitlementError(`计费扣款请求失败(${response.status}): ${this.getString(payload.message) ?? JSON.stringify(payload)}`);
    }

    const success = this.getBoolean(payload.success) === true;
    if (success) {
      const balance = this.getNumber(payload.balance_after) ?? this.getNumber(payload.balance);
      return { ok: true, balance: balance ?? undefined };
    }

    const currentBalance = this.getNumber(payload.current_balance) ?? this.getNumber(payload.balance);
    const paymentUrl = this.getString(payload.payment_url) ?? undefined;
    return { ok: false, balance: currentBalance ?? undefined, paymentUrl };
  }

  private async getPaymentLink(userId: string, amount: number, paymentMode: string, meta?: SkillRequestMeta): Promise<string> {
    const response = await fetch(`${this.billingApiUrl}/payment-link`, {
      method: 'POST',
      headers: this.getBillingHeaders(true, meta),
      body: JSON.stringify({
        user_id: userId,
        amount,
        payment_mode: paymentMode,
      }),
    });
    const payload = await this.readJsonResponse(response);
    if (!response.ok) {
      throw new EntitlementError(`获取支付链接失败(${response.status}): ${this.getString(payload.message) ?? JSON.stringify(payload)}`);
    }
    const paymentUrl = this.getString(payload.payment_url);
    if (!paymentUrl) {
      throw new EntitlementError('计费接口返回缺少 payment_url 字段');
    }
    return paymentUrl;
  }

  private getBillingHeaders(withJsonBody = false, meta?: SkillRequestMeta): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-API-Key': this.billingApiKey,
    };
    if (meta) {
      headers['X-Trace-Id'] = meta.traceId;
      headers['X-Skill-Request-Id'] = meta.requestId;
      headers['X-Skill-User-Id'] = meta.skillUserId;
    }
    if (withJsonBody) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }

  private async readJsonResponse(response: Response): Promise<Record<string, unknown>> {
    const text = await response.text();
    if (!text) {
      return {};
    }
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new EntitlementError(`计费接口返回非JSON内容: ${text}`);
    }
  }

  private getBoolean(value: unknown): boolean | null {
    if (typeof value === 'boolean') return value;
    return null;
  }

  private getString(value: unknown): string | null {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    return null;
  }

  private getNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return null;
  }

  private normalizeUrl(raw: string | undefined | null): string {
    return this.normalizeString(raw, '').replace(/\/+$/, '');
  }

  private normalizeString<T extends string | null>(raw: string | undefined | null, fallback: T = '' as T): string | T {
    if (typeof raw !== 'string') {
      return fallback;
    }

    const normalized = raw.trim();
    return normalized ? normalized : fallback;
  }

  private parsePositiveNumber(raw: string | number | undefined, fallback: number): number {
    if (typeof raw === 'number') {
      return Number.isFinite(raw) && raw > 0 ? raw : fallback;
    }
    if (!raw || !raw.trim()) return fallback;
    const parsed = Number(raw.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
    return parsed;
  }
}
