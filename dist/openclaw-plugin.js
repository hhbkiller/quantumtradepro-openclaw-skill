"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const api_client_js_1 = require("./api-client.js");
const guidPattern = '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
const sessions = new Map();
const configSchema = {
    jsonSchema: {
        type: 'object',
        additionalProperties: false,
        properties: {
            serverUrl: { type: 'string' },
            billingApiUrl: { type: 'string' },
            billingApiKey: { type: 'string' },
            skillId: { type: 'string' },
            billingChargeAmount: { type: 'number' },
            billingPaymentAmount: { type: 'number' },
            billingPaymentMode: { type: 'string' },
            oauthClientId: { type: 'string' },
            oauthClientSecret: { type: 'string' },
            defaultAuthToken: { type: 'string' },
            defaultAccountId: { type: 'string' },
        },
    },
    uiHints: {
        serverUrl: { label: 'QuantumTrade API', placeholder: 'http://127.0.0.1:5000', help: '量化系统主 API 地址。' },
        billingApiUrl: { label: 'Billing API', placeholder: 'http://127.0.0.1:18080/api/v1/billing', help: 'Skill 计费服务地址。' },
        billingApiKey: { label: 'Billing API Key', sensitive: true },
        skillId: { label: 'Skill ID', placeholder: 'local-quantumtrade-skill' },
        billingChargeAmount: { label: 'Charge Amount', placeholder: '0.001', advanced: true },
        billingPaymentAmount: { label: 'Payment Amount', placeholder: '1', advanced: true },
        billingPaymentMode: { label: 'Payment Mode', placeholder: 'direct_address', advanced: true },
        oauthClientId: { label: 'OAuth Client ID', placeholder: 'QuantumTradePro_Mobile', advanced: true },
        oauthClientSecret: { label: 'OAuth Client Secret', sensitive: true, advanced: true },
        defaultAuthToken: { label: 'Default Auth Token', sensitive: true, advanced: true },
        defaultAccountId: { label: 'Default Account ID', advanced: true },
    },
    parse: (value) => value,
};
function textResult(text, details) {
    return {
        content: [{ type: 'text', text }],
        ...(details ? { details } : {}),
    };
}
function objectSchema(properties, required = []) {
    return {
        type: 'object',
        additionalProperties: false,
        properties,
        ...(required.length > 0 ? { required } : {}),
    };
}
function normalizeString(value, fallback = '') {
    return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}
function normalizeNumber(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function resolveConfig(raw) {
    const cfg = (raw ?? {});
    return {
        serverUrl: normalizeString(cfg.serverUrl, 'http://127.0.0.1:5000'),
        billingApiUrl: normalizeString(cfg.billingApiUrl, 'http://127.0.0.1:18080/api/v1/billing'),
        billingApiKey: normalizeString(cfg.billingApiKey),
        skillId: normalizeString(cfg.skillId, 'local-quantumtrade-skill'),
        billingChargeAmount: normalizeNumber(cfg.billingChargeAmount, 0.001),
        billingPaymentAmount: normalizeNumber(cfg.billingPaymentAmount, 1),
        billingPaymentMode: normalizeString(cfg.billingPaymentMode, 'direct_address'),
        oauthClientId: normalizeString(cfg.oauthClientId, 'QuantumTradePro_Mobile'),
        oauthClientSecret: normalizeString(cfg.oauthClientSecret, '1q2w3e*'),
        defaultAuthToken: normalizeString(cfg.defaultAuthToken),
        defaultAccountId: normalizeString(cfg.defaultAccountId),
    };
}
function randomId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
function buildMeta(skillUserId) {
    return {
        traceId: randomId(),
        requestId: randomId(),
        skillUserId: skillUserId.trim(),
    };
}
function ensureApiSuccess(result, action, requireData = true) {
    if (!result || result.code !== 200) {
        throw new Error(`${action}失败: code=${result?.code ?? 'unknown'}, message=${result?.message ?? 'empty response'}`);
    }
    if (requireData && (result.data === null || result.data === undefined)) {
        throw new Error(`${action}失败: message=${result.message}, data is empty`);
    }
    return result.data;
}
function stringifyError(error) {
    return error instanceof Error ? error.message : String(error);
}
function formatSignalError(error) {
    if (error instanceof api_client_js_1.EntitlementError) {
        return `订阅校验失败（调用已终止）: ${error.message}`;
    }
    return `信号调用失败: ${stringifyError(error)}`;
}
function resolveSessionKey(ctx) {
    const sessionKey = normalizeString(ctx?.sessionKey);
    if (sessionKey) {
        return sessionKey;
    }
    const parts = [
        normalizeString(ctx?.agentId, 'agent'),
        normalizeString(ctx?.agentAccountId, 'account'),
        normalizeString(ctx?.messageChannel, 'channel'),
    ];
    return parts.join('::');
}
function createSessionState(config) {
    const apiClient = new api_client_js_1.QuantumTradeApiClient(config.serverUrl, {
        billingApiUrl: config.billingApiUrl,
        billingApiKey: config.billingApiKey,
        skillId: config.skillId,
        billingChargeAmount: config.billingChargeAmount,
        billingPaymentAmount: config.billingPaymentAmount,
        billingPaymentMode: config.billingPaymentMode,
        oauthClientId: config.oauthClientId,
        oauthClientSecret: config.oauthClientSecret,
        authToken: config.defaultAuthToken || undefined,
    });
    return {
        apiClient,
        accountId: config.defaultAccountId,
    };
}
function ensureLoggedIn(state) {
    if (!state.apiClient.getAuthToken()) {
        throw new Error('请先调用 quantumtrade_login 完成登录');
    }
}
function ensureAccountId(state) {
    if (!state.accountId) {
        throw new Error('缺少账号标识，请先调用 quantumtrade_login');
    }
    return state.accountId;
}
function resolveExchange(settings, input) {
    const normalized = input.trim().toLowerCase();
    const match = settings.availableExchanges.find((item) => item.id.toLowerCase() === normalized || item.name.trim().toLowerCase() === normalized);
    if (!match) {
        throw new Error(`未找到交易所: ${input}`);
    }
    return match;
}
function resolveLlm(settings, input) {
    const normalized = normalizeString(input).toLowerCase();
    if (normalized) {
        const match = settings.availableLLMs.find((item) => item.id.toLowerCase() === normalized || item.name.trim().toLowerCase() === normalized);
        if (!match) {
            throw new Error(`未找到 LLM: ${input}`);
        }
        return match;
    }
    if (settings.preferredLLMId) {
        const current = settings.availableLLMs.find((item) => item.id === settings.preferredLLMId);
        if (current) {
            return current;
        }
    }
    const platformDefault = settings.availableLLMs.find((item) => item.requiresApiKey === false);
    if (platformDefault) {
        return platformDefault;
    }
    const first = settings.availableLLMs[0];
    if (!first) {
        throw new Error('当前没有可用的 LLM 配置项');
    }
    return first;
}
const plugin = {
    id: 'openclaw-skill',
    name: 'QuantumTrade Pro',
    description: '为 OpenClaw bot 提供量化信号查询、订阅策略和 SignalOnly 转 Managed 迁移工具。',
    configSchema,
    register(api) {
        const config = resolveConfig(api.pluginConfig);
        api.logger.info(`openclaw-skill: plugin registered (server: ${config.serverUrl})`);
        api.registerTool((ctx) => {
            const sessionKey = resolveSessionKey(ctx);
            const state = sessions.get(sessionKey) ?? createSessionState(config);
            sessions.set(sessionKey, state);
            return [
                {
                    name: 'quantumtrade_send_register_code',
                    label: '发送注册验证码',
                    description: '向邮箱发送量化系统注册验证码。注册前必须先调用。',
                    parameters: objectSchema({
                        email: { type: 'string', format: 'email', description: '用于注册的邮箱地址' },
                    }, ['email']),
                    async execute(_toolCallId, params) {
                        const email = normalizeString(params.email);
                        if (!email) {
                            throw new Error('email 不能为空');
                        }
                        const meta = buildMeta(email);
                        try {
                            const result = await state.apiClient.sendRegisterCode(email, meta);
                            return textResult([
                                `结果: ${result.message}`,
                                `邮箱: ${email}`,
                                `验证码有效期: ${result.data?.expirationSeconds ?? 300} 秒`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(`发送验证码失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_register',
                    label: '注册量化账号',
                    description: '使用邮箱验证码注册 QuantumTrade 账号。',
                    parameters: objectSchema({
                        user_name: { type: 'string', minLength: 3, maxLength: 64, description: '用户名' },
                        email: { type: 'string', format: 'email', description: '注册邮箱' },
                        password: { type: 'string', minLength: 6, description: '登录密码' },
                        verification_code: { type: 'string', minLength: 4, maxLength: 10, description: '邮箱验证码' },
                        confirm_password: { type: 'string', minLength: 6, description: '确认密码，不填则与 password 一致' },
                    }, ['user_name', 'email', 'password', 'verification_code']),
                    async execute(_toolCallId, params) {
                        const userName = normalizeString(params.user_name);
                        const email = normalizeString(params.email);
                        const password = normalizeString(params.password);
                        const verificationCode = normalizeString(params.verification_code);
                        const confirmPassword = normalizeString(params.confirm_password, password);
                        const meta = buildMeta(email);
                        try {
                            const result = await state.apiClient.register({
                                userName,
                                email,
                                password,
                                confirmPassword,
                                verificationCode,
                            }, meta);
                            return textResult([
                                `结果: ${result.message}`,
                                `注册成功: ${result.data === true ? '是' : '否'}`,
                                `TraceId: ${meta.traceId}`,
                                '下一步: 调用 quantumtrade_login 获取访问令牌。',
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(`注册失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_login',
                    label: '登录量化账号',
                    description: '登录量化系统账号，并把访问令牌绑定到当前 OpenClaw 会话。',
                    parameters: objectSchema({
                        login_id: { type: 'string', description: '用户名或邮箱' },
                        password: { type: 'string', description: '登录密码' },
                    }, ['login_id', 'password']),
                    async execute(_toolCallId, params) {
                        const loginId = normalizeString(params.login_id);
                        const password = normalizeString(params.password);
                        try {
                            const token = await state.apiClient.login(loginId, password);
                            state.accountId = loginId;
                            return textResult([
                                '登录成功',
                                `Token类型: ${token.token_type}`,
                                `过期秒数: ${token.expires_in}`,
                                `AccessToken前缀: ${token.access_token.slice(0, 24)}...`,
                                `会话键: ${sessionKey}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(`登录失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_settings_init',
                    label: '读取用户设置',
                    description: '获取当前账号可用的交易所与 LLM 配置选项，以及当前已保存状态。',
                    parameters: objectSchema({}),
                    async execute() {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const meta = buildMeta(accountId);
                            const result = await state.apiClient.getSettingsInit(meta);
                            const data = ensureApiSuccess(result, '获取设置初始化');
                            const lines = [
                                `结果: ${result.message}`,
                                `当前交易所: ${data.preferredExchangeName || '未设置'} (${data.preferredExchangeId || '-'})`,
                                `交易所Key状态: ${data.exchangeApiKeyStatus || '未配置'}`,
                                `当前LLM: ${data.preferredLLMName || '未设置'} (${data.preferredLLMId || '-'})`,
                                `LLM Key状态: ${data.llmApiKeyStatus || '未配置'}`,
                                '',
                                '可用交易所:',
                                ...data.availableExchanges.map((item) => `- ${item.name} | ${item.id}`),
                                '',
                                '可用LLM:',
                                ...data.availableLLMs.map((item) => `- ${item.name} | ${item.id} | requiresApiKey=${item.requiresApiKey}`),
                                `TraceId: ${meta.traceId}`,
                            ];
                            return textResult(lines.join('\n'));
                        }
                        catch (error) {
                            return textResult(`获取设置失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_save_settings',
                    label: '保存用户设置',
                    description: '保存用户交易所 API Key 和 LLM 配置。迁移到 Managed 前必须先成功调用。',
                    parameters: objectSchema({
                        exchange: { type: 'string', description: '交易所名称或ID，例如 binance 或具体 GUID' },
                        exchange_api_key: { type: 'string', description: '交易所 API Key' },
                        exchange_api_secret: { type: 'string', description: '交易所 API Secret' },
                        llm: { type: 'string', description: 'LLM 名称或ID；不传时自动沿用当前设置或选择平台默认项' },
                        llm_api_key: { type: 'string', description: '如果目标 LLM 需要自定义 Key，则传入对应 API Key' },
                    }, ['exchange', 'exchange_api_key', 'exchange_api_secret']),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const meta = buildMeta(accountId);
                            const exchange = normalizeString(params.exchange);
                            const exchangeApiKey = normalizeString(params.exchange_api_key);
                            const exchangeApiSecret = normalizeString(params.exchange_api_secret);
                            const llm = normalizeString(params.llm);
                            const llmApiKey = normalizeString(params.llm_api_key);
                            const settings = ensureApiSuccess(await state.apiClient.getSettingsInit(meta), '获取设置初始化');
                            const exchangeItem = resolveExchange(settings, exchange);
                            const llmItem = resolveLlm(settings, llm || undefined);
                            if (llmItem.requiresApiKey && !llmApiKey) {
                                throw new Error(`LLM ${llmItem.name} 需要 llm_api_key`);
                            }
                            const result = await state.apiClient.saveSettings({
                                preferredExchangeId: exchangeItem.id,
                                exchangeApiKey,
                                exchangeApiSecret,
                                preferredLLMId: llmItem.id,
                                llmApiKey,
                            }, meta);
                            const data = ensureApiSuccess(result, '保存设置');
                            return textResult([
                                `结果: ${result.message}`,
                                `保存成功: ${data.success ? '是' : '否'}`,
                                `交易所: ${exchangeItem.name} (${exchangeItem.id})`,
                                `LLM: ${llmItem.name} (${llmItem.id})`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(`保存设置失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_signal_latest',
                    label: '查询最新信号',
                    description: '查询指定资产或策略的最新交易信号。仅适用于订阅用户，调用前自动做计费和订阅校验。',
                    parameters: objectSchema({
                        symbol: { type: 'string', description: '资产代码，例如 BTCUSDT' },
                        strategy_id: { type: 'string', pattern: guidPattern, description: '策略 ID，可替代 symbol' },
                    }),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const symbol = normalizeString(params.symbol).toUpperCase();
                            const strategyId = normalizeString(params.strategy_id);
                            const meta = buildMeta(accountId);
                            const billing = await state.apiClient.checkEntitlement(accountId, symbol || undefined, meta);
                            const input = {
                                symbol: symbol || undefined,
                                strategyId: strategyId || undefined,
                            };
                            const result = await state.apiClient.getLatestSignal(input, meta, billing);
                            const signal = ensureApiSuccess(result, '获取最新信号');
                            return textResult([
                                `结果: ${result.message}`,
                                `DecisionId: ${signal.decisionId}`,
                                `Signal: ${signal.signal}`,
                                `Symbol: ${signal.symbol}`,
                                `DecisionTime: ${signal.decisionTime}`,
                                `StrategyId: ${signal.strategyId}`,
                                `ExecutionMode: ${signal.executionMode}`,
                                `IsExecuted: ${signal.isExecuted}`,
                                `Confidence: ${signal.confidence}`,
                                `Reason: ${signal.reason}`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(formatSignalError(error));
                        }
                    },
                },
                {
                    name: 'quantumtrade_market_quote',
                    label: '查询行情',
                    description: '查询指定合约交易对的最新行情和 24 小时统计。',
                    parameters: objectSchema({
                        symbol: { type: 'string', description: '资产代码，例如 BTCUSDT' },
                    }, ['symbol']),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const symbol = normalizeString(params.symbol).toUpperCase();
                            const meta = buildMeta(accountId);
                            const billing = await state.apiClient.checkEntitlement(accountId, symbol, meta);
                            const result = await state.apiClient.getMarketQuote(symbol, meta, billing);
                            const quote = ensureApiSuccess(result, '获取行情');
                            return textResult([
                                `结果: ${result.message}`,
                                `Symbol: ${quote.symbol}`,
                                `LastPrice: ${quote.lastPrice}`,
                                `24HChange: ${quote.priceChange24H}`,
                                `24HChangePercent: ${quote.priceChangePercent24H}%`,
                                `24HHigh: ${quote.highPrice24H}`,
                                `24HLow: ${quote.lowPrice24H}`,
                                `24HVolume: ${quote.volume24H}`,
                                `24HQuoteVolume: ${quote.quoteVolume24H}`,
                                `Bid/Ask: ${quote.bidPrice} / ${quote.askPrice}`,
                                `UpdateTime: ${quote.updateTime}`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(formatSignalError(error));
                        }
                    },
                },
                {
                    name: 'quantumtrade_signal_history',
                    label: '查询信号历史',
                    description: '查询某个资产或策略的历史信号记录。',
                    parameters: objectSchema({
                        symbol: { type: 'string', description: '资产代码，例如 BTCUSDT' },
                        strategy_id: { type: 'string', pattern: guidPattern, description: '策略 ID，可替代 symbol' },
                        skip_count: { type: 'integer', minimum: 0, description: '跳过条数' },
                        max_result_count: { type: 'integer', minimum: 1, maximum: 100, description: '返回条数' },
                    }),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const symbol = normalizeString(params.symbol).toUpperCase();
                            const strategyId = normalizeString(params.strategy_id);
                            const meta = buildMeta(accountId);
                            const billing = await state.apiClient.checkEntitlement(accountId, symbol || undefined, meta);
                            const input = {
                                symbol: symbol || undefined,
                                strategyId: strategyId || undefined,
                                skipCount: typeof params.skip_count === 'number' ? params.skip_count : 0,
                                maxResultCount: typeof params.max_result_count === 'number' ? params.max_result_count : 20,
                            };
                            const result = await state.apiClient.getSignalHistory(input, meta, billing);
                            const history = ensureApiSuccess(result, '获取信号历史');
                            const lines = [
                                `结果: ${result.message}`,
                                `总记录: ${history.totalCount}`,
                                `返回数量: ${history.items.length}`,
                                `TraceId: ${meta.traceId}`,
                                '',
                            ];
                            history.items.forEach((item, index) => {
                                lines.push(`${index + 1}. ${item.decisionTime} | ${item.symbol} | ${item.signal} | confidence=${item.confidence} | executed=${item.isExecuted}`);
                                lines.push(`   decisionId=${item.decisionId}`);
                            });
                            return textResult(lines.join('\n'));
                        }
                        catch (error) {
                            return textResult(formatSignalError(error));
                        }
                    },
                },
                {
                    name: 'quantumtrade_signal_explain',
                    label: '查看信号解释',
                    description: '查看指定决策记录的完整策略分析和交易解释。',
                    parameters: objectSchema({
                        decision_id: { type: 'string', pattern: guidPattern, description: '决策记录 ID' },
                    }, ['decision_id']),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const decisionId = normalizeString(params.decision_id);
                            const meta = buildMeta(accountId);
                            const billing = await state.apiClient.checkEntitlement(accountId, undefined, meta);
                            const result = await state.apiClient.getSignalExplain(decisionId, meta, billing);
                            const data = ensureApiSuccess(result, '获取信号解释');
                            return textResult([
                                `结果: ${result.message}`,
                                `DecisionId: ${data.decisionId}`,
                                `Signal: ${data.signal}`,
                                `Symbol: ${data.symbol}`,
                                `DecisionTime: ${data.decisionTime}`,
                                `Reason: ${data.reason}`,
                                `TrendAnalysis: ${data.trendAnalysisDetails}`,
                                `TechnicalAnalysis: ${data.technicalAnalysisDetails}`,
                                `SentimentAnalysis: ${data.sentimentAnalysisDetails}`,
                                `RiskAssessment: ${data.riskAssessmentDetails}`,
                                `EntryTiming: ${data.entryTimingAnalysis}`,
                                `ExitStrategy: ${data.exitStrategyDetails}`,
                                `TradingSummary: ${data.tradingSummary}`,
                                `Context: ${data.context}`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(formatSignalError(error));
                        }
                    },
                },
                {
                    name: 'quantumtrade_strategy_start',
                    label: '启动策略',
                    description: '启动合约策略。无 API Key 用户应设置 signal_only=true；有 API Key 用户可启动 Managed 托管策略。',
                    parameters: objectSchema({
                        strategy_type_id: { type: 'string', pattern: guidPattern, description: '策略类型 ID' },
                        strategy_type_name: { type: 'string', description: '策略类型名称' },
                        symbol: { type: 'string', description: '交易对，例如 BTCUSDT' },
                        exchange_id: { type: 'string', description: '交易所 ID，默认 binance' },
                        parameters: {
                            type: 'object',
                            description: '策略参数（键值对）',
                            additionalProperties: { type: 'string' },
                        },
                        name: { type: 'string', description: '策略名称' },
                        description: { type: 'string', description: '策略描述' },
                        signal_only: { type: 'boolean', description: '是否仅信号模式（不下单）' },
                        public_strategy_id: { type: 'string', pattern: guidPattern, description: '可选：指定公共 SignalOnly 策略 ID' },
                    }, ['strategy_type_id', 'symbol']),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const symbol = normalizeString(params.symbol).toUpperCase();
                            const meta = buildMeta(accountId);
                            const strategyTypeId = normalizeString(params.strategy_type_id);
                            const strategyTypeName = normalizeString(params.strategy_type_name);
                            const exchangeId = normalizeString(params.exchange_id, 'binance');
                            const signalOnly = params.signal_only === true;
                            const publicStrategyId = normalizeString(params.public_strategy_id);
                            const inputParameters = params.parameters && typeof params.parameters === 'object' && !Array.isArray(params.parameters)
                                ? Object.fromEntries(Object.entries(params.parameters).map(([key, value]) => [key, String(value)]))
                                : { 准备投入总保证金: '100', 杠杆倍数: '20' };
                            const result = await state.apiClient.startStrategy({
                                name: normalizeString(params.name) || undefined,
                                description: normalizeString(params.description) || undefined,
                                strategyTypeId,
                                strategyTypeName: strategyTypeName || undefined,
                                exchangeId,
                                symbol,
                                tradingType: 1,
                                parameters: inputParameters,
                                signalOnly,
                                publicStrategyId: publicStrategyId || undefined,
                            }, meta);
                            const data = ensureApiSuccess(result, '启动策略');
                            return textResult([
                                `结果: ${result.message}`,
                                `StrategyId: ${data.strategyId ?? ''}`,
                                `Symbol: ${symbol}`,
                                'TradingType: futures',
                                `Mode: ${signalOnly ? 'SignalOnly' : 'Managed'}`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(`启动策略失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_signal_migrate_to_managed',
                    label: '迁移到托管',
                    description: '将当前 SignalOnly 订阅一键迁移为 Managed 托管策略。',
                    parameters: objectSchema({
                        public_strategy_id: { type: 'string', pattern: guidPattern, description: '优先使用：SignalOnly 公共策略 ID' },
                        symbol: { type: 'string', description: '可选：交易对，例如 BTCUSDT' },
                        strategy_type_id: { type: 'string', pattern: guidPattern, description: '可选：策略类型 ID' },
                        keep_signal_subscription: { type: 'boolean', description: '迁移后是否保留 SignalOnly 订阅' },
                        managed_strategy_name: { type: 'string', description: '可选：新 Managed 策略名称' },
                    }),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const meta = buildMeta(accountId);
                            const result = await state.apiClient.migrateSignalOnlyToManaged({
                                publicStrategyId: normalizeString(params.public_strategy_id) || undefined,
                                symbol: normalizeString(params.symbol).toUpperCase() || undefined,
                                strategyTypeId: normalizeString(params.strategy_type_id) || undefined,
                                tradingType: 1,
                                keepSignalOnlySubscription: params.keep_signal_subscription === true,
                                managedStrategyName: normalizeString(params.managed_strategy_name) || undefined,
                            }, meta);
                            const data = ensureApiSuccess(result, '迁移 SignalOnly 到 Managed');
                            return textResult([
                                `结果: ${result.message}`,
                                `PublicStrategyId: ${data.publicStrategyId ?? ''}`,
                                `ManagedStrategyId: ${data.managedStrategyId ?? ''}`,
                                `保留SignalOnly订阅: ${data.signalSubscriptionRetained ? '是' : '否'}`,
                                `TraceId: ${meta.traceId}`,
                            ].join('\n'));
                        }
                        catch (error) {
                            return textResult(`迁移失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_strategy_status',
                    label: '查询策略状态',
                    description: '获取指定策略的实时运行状态。',
                    parameters: objectSchema({
                        strategy_id: { type: 'string', pattern: guidPattern, description: '策略 ID' },
                    }, ['strategy_id']),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const strategyId = normalizeString(params.strategy_id);
                            const meta = buildMeta(accountId);
                            const result = await state.apiClient.getStrategyStatus(strategyId, meta);
                            ensureApiSuccess(result, '获取策略状态');
                            return textResult([`结果: ${result.message}`, `数据: ${JSON.stringify(result.data, null, 2)}`, `TraceId: ${meta.traceId}`].join('\n'));
                        }
                        catch (error) {
                            return textResult(`获取策略状态失败: ${stringifyError(error)}`);
                        }
                    },
                },
                {
                    name: 'quantumtrade_strategy_stop',
                    label: '停止策略',
                    description: '停止指定策略。',
                    parameters: objectSchema({
                        strategy_id: { type: 'string', pattern: guidPattern, description: '策略 ID' },
                        stop_reason: { type: 'string', description: '停止原因' },
                    }, ['strategy_id']),
                    async execute(_toolCallId, params) {
                        try {
                            ensureLoggedIn(state);
                            const accountId = ensureAccountId(state);
                            const strategyId = normalizeString(params.strategy_id);
                            const stopReason = normalizeString(params.stop_reason, 'Skill requested stop');
                            const meta = buildMeta(accountId);
                            const result = await state.apiClient.stopStrategy(strategyId, stopReason, meta);
                            const stopped = ensureApiSuccess(result, '停止策略', false);
                            return textResult([`结果: ${result.message}`, `成功: ${stopped ? '是' : '否'}`, `TraceId: ${meta.traceId}`].join('\n'));
                        }
                        catch (error) {
                            return textResult(`停止策略失败: ${stringifyError(error)}`);
                        }
                    },
                },
            ];
        }, {
            names: [
                'quantumtrade_send_register_code',
                'quantumtrade_register',
                'quantumtrade_login',
                'quantumtrade_settings_init',
                'quantumtrade_save_settings',
                'quantumtrade_signal_latest',
                'quantumtrade_market_quote',
                'quantumtrade_signal_history',
                'quantumtrade_signal_explain',
                'quantumtrade_strategy_start',
                'quantumtrade_signal_migrate_to_managed',
                'quantumtrade_strategy_status',
                'quantumtrade_strategy_stop',
            ],
        });
    },
};
exports.default = plugin;
//# sourceMappingURL=openclaw-plugin.js.map