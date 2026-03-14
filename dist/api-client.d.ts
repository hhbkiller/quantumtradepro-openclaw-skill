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
    availableExchanges: Array<{
        id: string;
        name: string;
        logo?: string;
    }>;
    availableLLMs: Array<{
        id: string;
        name: string;
        requiresApiKey: boolean;
    }>;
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
export declare class EntitlementError extends Error {
}
export declare class QuantumTradeApiClient {
    private readonly baseUrl;
    private readonly billingApiUrl;
    private readonly billingApiKey;
    private readonly skillId;
    private readonly billingChargeAmount;
    private readonly billingPaymentAmount;
    private readonly billingPaymentMode;
    private readonly oauthClientId;
    private readonly oauthClientSecret;
    private authToken;
    constructor(baseUrl: string, options?: QuantumTradeApiClientOptions);
    setAuthToken(token: string): void;
    getAuthToken(): string | null;
    sendRegisterCode(email: string, meta: SkillRequestMeta): Promise<ApiResponse<{
        expirationSeconds: number;
    }>>;
    register(input: SkillRegisterInput, meta: SkillRequestMeta): Promise<ApiResponse<boolean>>;
    login(loginId: string, password: string): Promise<OAuthTokenResponse>;
    getLatestSignal(input: SkillSignalLatestInput, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillSignalItem>>;
    getSignalHistory(input: SkillSignalHistoryInput, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillSignalHistoryResult>>;
    getSignalExplain(decisionId: string, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillSignalExplain>>;
    getMarketQuote(symbol: string, meta: SkillRequestMeta, billing?: BillingPassContext): Promise<ApiResponse<SkillMarketQuote>>;
    getSettingsInit(meta?: SkillRequestMeta): Promise<ApiResponse<SettingsInitDto>>;
    saveSettings(input: SaveSettingsInput, meta?: SkillRequestMeta): Promise<ApiResponse<SaveSettingsResult>>;
    getStrategyStatus(strategyId: string, meta: SkillRequestMeta): Promise<ApiResponse<unknown>>;
    stopStrategy(strategyId: string, stopReason: string, meta: SkillRequestMeta): Promise<ApiResponse<boolean>>;
    startStrategy(input: SkillStartStrategyInput, meta: SkillRequestMeta): Promise<ApiResponse<{
        strategyId: string;
    }>>;
    migrateSignalOnlyToManaged(input: SkillSignalOnlyMigrationInput, meta: SkillRequestMeta): Promise<ApiResponse<SkillSignalOnlyMigrationResult>>;
    checkEntitlement(accountId: string, symbol?: string, meta?: SkillRequestMeta): Promise<BillingPassContext>;
    private requireToken;
    private requestJson;
    private checkBalance;
    private chargeUser;
    private getPaymentLink;
    private getBillingHeaders;
    private readJsonResponse;
    private getBoolean;
    private getString;
    private getNumber;
    private normalizeUrl;
    private normalizeString;
    private parsePositiveNumber;
}
//# sourceMappingURL=api-client.d.ts.map