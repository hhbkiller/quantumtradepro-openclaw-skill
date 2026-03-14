# QuantumTradePro OpenClaw Skill

English | [中文](#中文说明)

QuantumTradePro OpenClaw Skill connects OpenClaw to `https://api.quantaicoin.cash` and exposes registration, login, market quote, latest signal, signal history, signal explanation, and strategy control tools.

This repository is public so users can install the skill directly from GitHub and test it with their own OpenClaw client.

## Features

- Email verification registration
- OAuth login against QuantumTradePro
- Market quote query
- Latest signal query
- Signal history query
- Signal explanation query
- Strategy start, status, and stop

## Install

### Option 1: install from GitHub repo

Use this repository URL in OpenClaw:

```text
https://github.com/hhbkiller/quantumtradepro-openclaw-skill
```

### Option 2: install with npm from GitHub

```bash
npm install github:hhbkiller/quantumtradepro-openclaw-skill
```

## Configuration

Core settings:

- `serverUrl`: `https://api.quantaicoin.cash`
- `oauthClientId`: `QuantumTradePro_Mobile`
- `oauthClientSecret`: `1q2w3e*`

Billing settings for signal tools:

- `billingApiUrl`
- `billingApiKey`
- `skillId`

If `billingApiKey` is not configured, registration and login can still be tested, but signal-related tools will be blocked by entitlement checking.

See [.env.example](./.env.example) for a full example.

## Quick Start

1. Install the skill in OpenClaw.
2. Set `serverUrl` to `https://api.quantaicoin.cash`.
3. If you have a billing key, configure `billingApiUrl`, `billingApiKey`, and `skillId`.
4. Call `quantumtrade_send_register_code`.
5. Call `quantumtrade_register`.
6. Call `quantumtrade_login`.
7. Start using signal and strategy tools.

## Recommended First Test

- `quantumtrade_send_register_code`
- `quantumtrade_register`
- `quantumtrade_login`
- `quantumtrade_market_quote`
- `quantumtrade_signal_latest`
- `quantumtrade_signal_explain`

## Notes

- Signal tools require entitlement and billing checks.
- Automatic exchange execution still requires the user to configure exchange API keys inside QuantumTradePro.
- Manual signal following works without exchange API keys after login and entitlement are ready.

---

## 中文说明

QuantumTradePro OpenClaw Skill 用于把 OpenClaw 接到 `https://api.quantaicoin.cash`，并提供注册、登录、行情查询、最新信号、历史信号、信号解释、策略控制等能力。

这个仓库已经做成公开仓库，用户可以直接通过 GitHub 安装到自己的 OpenClaw 里进行测试。

## 功能

- 邮箱验证码注册
- QuantumTradePro OAuth 登录
- 行情查询
- 最新策略信号查询
- 历史信号查询
- 信号解释查询
- 策略启动、状态查询、停止

## 安装方式

### 方式一：在 OpenClaw 中直接使用 GitHub 仓库地址

```text
https://github.com/hhbkiller/quantumtradepro-openclaw-skill
```

### 方式二：通过 npm 从 GitHub 安装

```bash
npm install github:hhbkiller/quantumtradepro-openclaw-skill
```

## 配置项

核心配置：

- `serverUrl`: `https://api.quantaicoin.cash`
- `oauthClientId`: `QuantumTradePro_Mobile`
- `oauthClientSecret`: `1q2w3e*`

信号类工具需要的计费配置：

- `billingApiUrl`
- `billingApiKey`
- `skillId`

如果没有配置 `billingApiKey`，用户仍然可以测试注册和登录，但涉及信号的工具会被订阅/计费校验拦住。

完整配置示例见 [.env.example](./.env.example)。

## 快速开始

1. 在 OpenClaw 安装这个 skill。
2. 将 `serverUrl` 配置为 `https://api.quantaicoin.cash`。
3. 如果你有计费 key，再配置 `billingApiUrl`、`billingApiKey`、`skillId`。
4. 调用 `quantumtrade_send_register_code`。
5. 调用 `quantumtrade_register`。
6. 调用 `quantumtrade_login`。
7. 然后再测试信号查询和策略工具。

## 推荐先测的指令

- `quantumtrade_send_register_code`
- `quantumtrade_register`
- `quantumtrade_login`
- `quantumtrade_market_quote`
- `quantumtrade_signal_latest`
- `quantumtrade_signal_explain`

## 说明

- 信号类工具会经过订阅和计费校验。
- 如果要让系统自动代用户下单，用户仍然需要先在 QuantumTradePro 里配置自己的交易所 API Key。
- 如果只是登录后查看信号、跟着信号手动下单，不需要交易所 API Key。
