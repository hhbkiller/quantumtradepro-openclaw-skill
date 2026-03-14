#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const zod_1 = require("zod");
const api_client_js_1 = require("./api-client.js");
const serverUrl = process.env.QUANTUMTRADE_SERVER || 'https://webapi.quantaicoin.cash';
const apiClient = new api_client_js_1.QuantumTradeApiClient(serverUrl);
const guidSchema = zod_1.z
    .string()
    .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/, 'Invalid GUID');
const savedToken = process.env.QUANTUMTRADE_AUTH_TOKEN;
if (savedToken && savedToken.trim()) {
    apiClient.setAuthToken(savedToken.trim());
}
let currentAccountId = (process.env.QUANTUMTRADE_ACCOUNT_ID || '').trim();
const server = new mcp_js_1.McpServer({
    name: 'quantumtrade-pro',
    version: '2.0.0',
});
server.tool('quantumtrade_send_register_code', '向邮箱发送注册验证码。必须先调用此工具。', {
    email: zod_1.z.string().email().describe('用于注册的邮箱地址'),
}, async ({ email }) => {
    const meta = buildMeta(email);
    try {
        const result = await apiClient.sendRegisterCode(email, meta);
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `结果: ${result.message}`,
                        `邮箱: ${email}`,
                        `验证码有效期: ${result.data?.expirationSeconds ?? 300} 秒`,
                        `TraceId: ${meta.traceId}`,
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `发送验证码失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_register', '使用邮箱验证码完成量化账号注册。同一邮箱只能注册一次。', {
    user_name: zod_1.z.string().min(3).max(64).describe('用户名'),
    email: zod_1.z.string().email().describe('注册邮箱'),
    password: zod_1.z.string().min(6).describe('登录密码'),
    verification_code: zod_1.z.string().min(4).max(10).describe('邮箱验证码'),
    confirm_password: zod_1.z.string().min(6).optional().describe('确认密码，不填则与password一致'),
}, async ({ user_name, email, password, verification_code, confirm_password }) => {
    const meta = buildMeta(email);
    try {
        const result = await apiClient.register({
            userName: user_name,
            email,
            password,
            confirmPassword: confirm_password || password,
            verificationCode: verification_code,
        }, meta);
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `结果: ${result.message}`,
                        `注册成功: ${result.data === true ? '是' : '否'}`,
                        `TraceId: ${meta.traceId}`,
                        '下一步: 调用 quantumtrade_login 获取访问令牌。',
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `注册失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_login', '登录量化系统账号，获取并保存访问令牌。', {
    login_id: zod_1.z.string().describe('用户名或邮箱'),
    password: zod_1.z.string().describe('登录密码'),
}, async ({ login_id, password }) => {
    try {
        const token = await apiClient.login(login_id, password);
        currentAccountId = login_id.trim();
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        '登录成功',
                        `Token类型: ${token.token_type}`,
                        `过期秒数: ${token.expires_in}`,
                        `AccessToken前缀: ${token.access_token.slice(0, 24)}...`,
                        '如需跨会话复用，请将 token 配置到 QUANTUMTRADE_AUTH_TOKEN。',
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `登录失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_settings_init', '获取当前账号可用的交易所与 LLM 配置选项，以及当前已保存状态。', {}, async () => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const result = await apiClient.getSettingsInit(meta);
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
        return {
            content: [
                {
                    type: 'text',
                    text: lines.join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `获取设置失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_save_settings', '保存用户交易所 API Key 和 LLM 配置。迁移到 Managed 前必须先成功调用此工具。', {
    exchange: zod_1.z.string().describe('交易所名称或ID，例如 binance 或具体 GUID'),
    exchange_api_key: zod_1.z.string().min(1).describe('交易所 API Key'),
    exchange_api_secret: zod_1.z.string().min(1).describe('交易所 API Secret'),
    llm: zod_1.z.string().optional().describe('LLM 名称或ID；不传时优先沿用当前设置，否则自动选择一个可用项'),
    llm_api_key: zod_1.z.string().optional().describe('如果目标 LLM 需要自定义 Key，则传入对应 API Key'),
}, async ({ exchange, exchange_api_key, exchange_api_secret, llm, llm_api_key }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const settings = ensureApiSuccess(await apiClient.getSettingsInit(meta), '获取设置初始化');
        const exchangeItem = resolveExchange(settings, exchange);
        const llmItem = resolveLlm(settings, llm);
        if (llmItem.requiresApiKey && !(llm_api_key && llm_api_key.trim())) {
            throw new Error(`LLM ${llmItem.name} 需要 llm_api_key`);
        }
        const result = await apiClient.saveSettings({
            preferredExchangeId: exchangeItem.id,
            exchangeApiKey: exchange_api_key.trim(),
            exchangeApiSecret: exchange_api_secret.trim(),
            preferredLLMId: llmItem.id,
            llmApiKey: llm_api_key?.trim() || '',
        }, meta);
        const data = ensureApiSuccess(result, '保存设置');
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `结果: ${result.message}`,
                        `保存成功: ${data.success ? '是' : '否'}`,
                        `交易所: ${exchangeItem.name} (${exchangeItem.id})`,
                        `LLM: ${llmItem.name} (${llmItem.id})`,
                        `TraceId: ${meta.traceId}`,
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `保存设置失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_signal_latest', '查询当前用户某资产或某策略的最新交易信号。调用前会执行订阅/余额校验（失败即终止）。', {
    symbol: zod_1.z.string().optional().describe('资产代码，例如 BTCUSDT'),
    strategy_id: guidSchema.optional().describe('策略ID，可替代symbol'),
}, async ({ symbol, strategy_id }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const billing = await apiClient.checkEntitlement(accountId, symbol, meta);
        const input = {
            symbol: symbol?.toUpperCase(),
            strategyId: strategy_id,
        };
        const result = await apiClient.getLatestSignal(input, meta, billing);
        const signal = ensureApiSuccess(result, '获取最新信号');
        return {
            content: [
                {
                    type: 'text',
                    text: [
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
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: formatSignalError(error) }] };
    }
});
server.tool('quantumtrade_market_quote', '查询指定资产最新行情和24小时统计。调用前会执行订阅/余额校验（失败即终止）。', {
    symbol: zod_1.z.string().describe('资产代码，例如 BTCUSDT'),
}, async ({ symbol }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const normalizedSymbol = symbol.toUpperCase();
        const meta = buildMeta(accountId);
        const billing = await apiClient.checkEntitlement(accountId, normalizedSymbol, meta);
        const result = await apiClient.getMarketQuote(normalizedSymbol, meta, billing);
        const quote = ensureApiSuccess(result, '获取行情');
        return {
            content: [
                {
                    type: 'text',
                    text: [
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
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: formatSignalError(error) }] };
    }
});
server.tool('quantumtrade_signal_history', '查询交易信号历史。调用前会执行订阅/余额校验（失败即终止）。', {
    symbol: zod_1.z.string().optional().describe('资产代码，例如 BTCUSDT'),
    strategy_id: guidSchema.optional().describe('策略ID，可替代symbol'),
    skip_count: zod_1.z.number().int().min(0).default(0).describe('跳过条数'),
    max_result_count: zod_1.z.number().int().min(1).max(100).default(20).describe('返回条数'),
}, async ({ symbol, strategy_id, skip_count, max_result_count }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const billing = await apiClient.checkEntitlement(accountId, symbol, meta);
        const input = {
            symbol: symbol?.toUpperCase(),
            strategyId: strategy_id,
            skipCount: skip_count,
            maxResultCount: max_result_count,
        };
        const result = await apiClient.getSignalHistory(input, meta, billing);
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
        return { content: [{ type: 'text', text: lines.join('\n') }] };
    }
    catch (error) {
        return { content: [{ type: 'text', text: formatSignalError(error) }] };
    }
});
server.tool('quantumtrade_signal_explain', '查看指定决策ID的完整分析解释。', {
    decision_id: guidSchema.describe('决策记录ID'),
}, async ({ decision_id }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const billing = await apiClient.checkEntitlement(accountId, undefined, meta);
        const result = await apiClient.getSignalExplain(decision_id, meta, billing);
        const data = ensureApiSuccess(result, '获取信号解释');
        return {
            content: [
                {
                    type: 'text',
                    text: [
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
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: formatSignalError(error) }] };
    }
});
server.tool('quantumtrade_strategy_start', '启动策略。支持 Managed 自动交易或 SignalOnly 信号订阅。', {
    strategy_type_id: guidSchema.describe('策略类型ID'),
    strategy_type_name: zod_1.z.string().default('LLM趋势短线策略').describe('策略类型名称'),
    symbol: zod_1.z.string().describe('交易对，例如 BTCUSDT'),
    exchange_id: zod_1.z.string().default('binance').describe('交易所标识，例如 binance'),
    trading_type: zod_1.z.enum(['futures', 'spot']).default('futures').describe('交易类型'),
    parameters: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional().describe('策略参数（键值对）'),
    name: zod_1.z.string().optional().describe('策略名称，不传则自动生成'),
    description: zod_1.z.string().optional().describe('策略描述'),
    signal_only: zod_1.z.boolean().default(false).describe('是否仅信号模式（不下单）'),
    public_strategy_id: guidSchema.optional().describe('可选：指定公共信号策略ID（SignalOnly时使用）'),
}, async ({ strategy_type_id, strategy_type_name, symbol, exchange_id, trading_type, parameters, name, description, signal_only, public_strategy_id }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const defaultParameters = trading_type === 'futures'
            ? { 准备投入总保证金: '100', 杠杆倍数: '20' }
            : { 准备投入总保证金: '100' };
        const result = await apiClient.startStrategy({
            name,
            description,
            strategyTypeId: strategy_type_id,
            strategyTypeName: strategy_type_name,
            exchangeId: exchange_id,
            symbol: symbol.toUpperCase(),
            tradingType: trading_type === 'futures' ? 1 : 0,
            parameters: parameters && Object.keys(parameters).length > 0 ? parameters : defaultParameters,
            signalOnly: signal_only,
            publicStrategyId: public_strategy_id,
        }, meta);
        const data = ensureApiSuccess(result, '启动策略');
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `结果: ${result.message}`,
                        `StrategyId: ${data.strategyId ?? ''}`,
                        `Symbol: ${symbol.toUpperCase()}`,
                        `TradingType: ${trading_type}`,
                        `Mode: ${signal_only ? 'SignalOnly' : 'Managed'}`,
                        `TraceId: ${meta.traceId}`,
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `启动策略失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_signal_migrate_to_managed', '将当前 SignalOnly 订阅一键迁移为 Managed 托管策略。', {
    public_strategy_id: guidSchema.optional().describe('优先使用：SignalOnly公共策略ID'),
    symbol: zod_1.z.string().optional().describe('可选：交易对，例如 BTCUSDT'),
    strategy_type_id: guidSchema.optional().describe('可选：策略类型ID'),
    trading_type: zod_1.z.enum(['futures', 'spot']).optional().describe('可选：交易类型'),
    keep_signal_subscription: zod_1.z.boolean().default(false).describe('迁移后是否保留SignalOnly订阅'),
    managed_strategy_name: zod_1.z.string().optional().describe('可选：新Managed策略名称'),
}, async ({ public_strategy_id, symbol, strategy_type_id, trading_type, keep_signal_subscription, managed_strategy_name }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const result = await apiClient.migrateSignalOnlyToManaged({
            publicStrategyId: public_strategy_id,
            symbol: symbol?.toUpperCase(),
            strategyTypeId: strategy_type_id,
            tradingType: trading_type ? (trading_type === 'futures' ? 1 : 0) : undefined,
            keepSignalOnlySubscription: keep_signal_subscription,
            managedStrategyName: managed_strategy_name,
        }, meta);
        const data = ensureApiSuccess(result, '迁移SignalOnly到Managed');
        return {
            content: [
                {
                    type: 'text',
                    text: [
                        `结果: ${result.message}`,
                        `PublicStrategyId: ${data.publicStrategyId ?? ''}`,
                        `ManagedStrategyId: ${data.managedStrategyId ?? ''}`,
                        `保留SignalOnly订阅: ${data.signalSubscriptionRetained ? '是' : '否'}`,
                        `TraceId: ${meta.traceId}`,
                    ].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `迁移失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_strategy_status', '获取指定策略的实时状态。', {
    strategy_id: guidSchema.describe('策略ID'),
}, async ({ strategy_id }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const result = await apiClient.getStrategyStatus(strategy_id, meta);
        ensureApiSuccess(result, '获取策略状态');
        return {
            content: [
                {
                    type: 'text',
                    text: [`结果: ${result.message}`, `数据: ${JSON.stringify(result.data, null, 2)}`, `TraceId: ${meta.traceId}`].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `获取策略状态失败: ${stringifyError(error)}` }] };
    }
});
server.tool('quantumtrade_strategy_stop', '停止指定策略。', {
    strategy_id: guidSchema.describe('策略ID'),
    stop_reason: zod_1.z.string().default('Skill requested stop').describe('停止原因'),
}, async ({ strategy_id, stop_reason }) => {
    try {
        ensureLoggedIn();
        const accountId = ensureAccountId();
        const meta = buildMeta(accountId);
        const result = await apiClient.stopStrategy(strategy_id, stop_reason, meta);
        const stopped = ensureApiSuccess(result, '停止策略', false);
        return {
            content: [
                {
                    type: 'text',
                    text: [`结果: ${result.message}`, `成功: ${stopped ? '是' : '否'}`, `TraceId: ${meta.traceId}`].join('\n'),
                },
            ],
        };
    }
    catch (error) {
        return { content: [{ type: 'text', text: `停止策略失败: ${stringifyError(error)}` }] };
    }
});
function buildMeta(skillUserId) {
    return {
        traceId: randomId(),
        requestId: randomId(),
        skillUserId: skillUserId.trim(),
    };
}
function randomId() {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
function ensureLoggedIn() {
    if (!apiClient.getAuthToken()) {
        throw new Error('请先调用 quantumtrade_login 完成登录');
    }
}
function ensureAccountId() {
    if (!currentAccountId) {
        throw new Error('缺少账号标识，请先调用 quantumtrade_login（或配置 QUANTUMTRADE_ACCOUNT_ID）');
    }
    return currentAccountId;
}
function formatSignalError(error) {
    if (error instanceof api_client_js_1.EntitlementError) {
        return `订阅校验失败（调用已终止）: ${error.message}`;
    }
    return `信号调用失败: ${stringifyError(error)}`;
}
function stringifyError(error) {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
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
    const normalized = input?.trim().toLowerCase();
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
function ensureApiSuccess(result, action, requireData = true) {
    if (!result || result.code !== 200) {
        throw new Error(`${action}失败: code=${result?.code ?? 'unknown'}, message=${result?.message ?? 'empty response'}`);
    }
    if (requireData && (result.data === null || result.data === undefined)) {
        throw new Error(`${action}失败: message=${result.message}, data is empty`);
    }
    return result.data;
}
async function main() {
    const transport = new stdio_js_1.StdioServerTransport();
    await server.connect(transport);
}
main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map