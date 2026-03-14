"use strict";
/**
 * QuantumTrade Pro API Client (Skill Gateway)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuantumTradeApiClient = exports.EntitlementError = void 0;
class EntitlementError extends Error {
}
exports.EntitlementError = EntitlementError;
class QuantumTradeApiClient {
    baseUrl;
    billingApiUrl;
    billingApiKey;
    skillId;
    billingChargeAmount;
    billingPaymentAmount;
    billingPaymentMode;
    oauthClientId;
    oauthClientSecret;
    authToken = null;
    constructor(baseUrl, options = {}) {
        this.baseUrl = baseUrl.replace(/\/+$/, '');
        this.billingApiUrl = this.normalizeUrl(options.billingApiUrl ?? process.env.SKILL_BILLING_API_URL ?? 'https://openclawskill.shop/api/v1/billing');
        this.billingApiKey = this.normalizeString(options.billingApiKey ?? process.env.SKILL_BILLING_API_KEY);
        this.skillId = this.normalizeString(options.skillId ?? process.env.SKILL_ID);
        this.billingChargeAmount = this.parsePositiveNumber(options.billingChargeAmount ?? process.env.SKILL_BILLING_CHARGE_AMOUNT, 0.001);
        this.billingPaymentAmount = this.parsePositiveNumber(options.billingPaymentAmount ?? process.env.SKILL_BILLING_PAYMENT_AMOUNT, 1);
        this.billingPaymentMode = this.normalizeString(options.billingPaymentMode ?? process.env.SKILL_BILLING_PAYMENT_MODE, 'direct_address');
        this.oauthClientId = this.normalizeString(options.oauthClientId ?? process.env.QUANTUMTRADE_OAUTH_CLIENT_ID, 'QuantumTradePro_Mobile');
        this.oauthClientSecret = this.normalizeString(options.oauthClientSecret ?? process.env.QUANTUMTRADE_OAUTH_CLIENT_SECRET, '1q2w3e*');
        this.authToken = this.normalizeString(options.authToken, null);
    }
    setAuthToken(token) {
        this.authToken = token;
    }
    getAuthToken() {
        return this.authToken;
    }
    async sendRegisterCode(email, meta) {
        return this.requestJson('POST', '/api/skill/auth/send-register-code', {
            body: { email },
            meta,
        });
    }
    async register(input, meta) {
        return this.requestJson('POST', '/api/skill/auth/register', {
            body: input,
            meta,
        });
    }
    async login(loginId, password) {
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
        const token = JSON.parse(text);
        if (!token.access_token) {
            throw new Error('登录响应缺少 access_token');
        }
        this.authToken = token.access_token;
        return token;
    }
    async getLatestSignal(input, meta, billing) {
        const query = new URLSearchParams();
        if (input.symbol)
            query.set('symbol', input.symbol);
        if (input.strategyId)
            query.set('strategyId', input.strategyId);
        const path = `/api/skill/signals/latest${query.toString() ? `?${query.toString()}` : ''}`;
        return this.requestJson('GET', path, {
            token: this.requireToken(),
            meta,
            billing,
        });
    }
    async getSignalHistory(input, meta, billing) {
        const query = new URLSearchParams();
        if (input.symbol)
            query.set('symbol', input.symbol);
        if (input.strategyId)
            query.set('strategyId', input.strategyId);
        query.set('skipCount', String(input.skipCount ?? 0));
        query.set('maxResultCount', String(input.maxResultCount ?? 20));
        return this.requestJson('GET', `/api/skill/signals/history?${query.toString()}`, {
            token: this.requireToken(),
            meta,
            billing,
        });
    }
    async getSignalExplain(decisionId, meta, billing) {
        return this.requestJson('GET', `/api/skill/signals/${decisionId}/explain`, {
            token: this.requireToken(),
            meta,
            billing,
        });
    }
    async getMarketQuote(symbol, meta, billing) {
        const query = new URLSearchParams();
        query.set('symbol', symbol.toUpperCase());
        return this.requestJson('GET', `/api/skill/market/quote?${query.toString()}`, {
            token: this.requireToken(),
            meta,
            billing,
        });
    }
    async getSettingsInit(meta) {
        return this.requestJson('GET', '/api/app/user/settings-init', {
            token: this.requireToken(),
            meta,
        });
    }
    async saveSettings(input, meta) {
        return this.requestJson('POST', '/api/app/user/save-settings', {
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
    async getStrategyStatus(strategyId, meta) {
        return this.requestJson('GET', `/api/skill/strategies/${strategyId}/status`, {
            token: this.requireToken(),
            meta,
        });
    }
    async stopStrategy(strategyId, stopReason, meta) {
        return this.requestJson('POST', `/api/skill/strategies/${strategyId}/stop`, {
            token: this.requireToken(),
            meta,
            body: { stopReason },
        });
    }
    async startStrategy(input, meta) {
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
        return this.requestJson('POST', '/api/skill/strategies/start', {
            token: this.requireToken(),
            meta,
            body: payload,
        });
    }
    async migrateSignalOnlyToManaged(input, meta) {
        return this.requestJson('POST', '/api/skill/strategies/migrate-signal-only', {
            token: this.requireToken(),
            meta,
            body: input,
        });
    }
    async checkEntitlement(accountId, symbol, meta) {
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
            }
            catch {
                // ignore payment-link errors, keep original failure message
            }
        }
        const symbolPart = symbol ? `，资产: ${symbol.toUpperCase()}` : '';
        const balancePart = typeof chargeResult.balance === 'number' ? `当前余额: ${chargeResult.balance}` : '当前余额未知';
        const payPart = paymentUrl ? `\n请充值后重试: ${paymentUrl}` : '\n请先充值后重试';
        throw new EntitlementError(`计费扣款失败，已阻断本次调用${symbolPart}。\n${balancePart}${payPart}`);
    }
    requireToken() {
        if (!this.authToken) {
            throw new Error('尚未登录，请先调用 quantumtrade_login');
        }
        return this.authToken;
    }
    async requestJson(method, path, options = {}) {
        const headers = {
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
        return (text ? JSON.parse(text) : {});
    }
    async checkBalance(userId, meta) {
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
    async chargeUser(userId, amount, meta) {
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
    async getPaymentLink(userId, amount, paymentMode, meta) {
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
    getBillingHeaders(withJsonBody = false, meta) {
        const headers = {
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
    async readJsonResponse(response) {
        const text = await response.text();
        if (!text) {
            return {};
        }
        try {
            return JSON.parse(text);
        }
        catch {
            throw new EntitlementError(`计费接口返回非JSON内容: ${text}`);
        }
    }
    getBoolean(value) {
        if (typeof value === 'boolean')
            return value;
        return null;
    }
    getString(value) {
        if (typeof value === 'string' && value.trim()) {
            return value.trim();
        }
        return null;
    }
    getNumber(value) {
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
    normalizeUrl(raw) {
        return this.normalizeString(raw, '').replace(/\/+$/, '');
    }
    normalizeString(raw, fallback = '') {
        if (typeof raw !== 'string') {
            return fallback;
        }
        const normalized = raw.trim();
        return normalized ? normalized : fallback;
    }
    parsePositiveNumber(raw, fallback) {
        if (typeof raw === 'number') {
            return Number.isFinite(raw) && raw > 0 ? raw : fallback;
        }
        if (!raw || !raw.trim())
            return fallback;
        const parsed = Number(raw.trim());
        if (!Number.isFinite(parsed) || parsed <= 0)
            return fallback;
        return parsed;
    }
}
exports.QuantumTradeApiClient = QuantumTradeApiClient;
//# sourceMappingURL=api-client.js.map