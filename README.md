# Zentrovest System Architecture

Zentrovest is a microservices-based agentic trading guardrail platform that sits between AI agents and broker or exchange APIs. Its purpose is to make autonomous trading safer, more auditable, budget-aware, and more sustainable by enforcing scoped permissions, validating fresh external data, and exposing deep operational visibility through dashboards and alerts.

The platform uses Grantex-style delegated authorization so each trading action is checked against explicit constraints such as trade frequency, fee budgets, and allowed scopes instead of relying on broad API keys or vague user mandates. It also uses Bright Data MCP Server as a real-time public web data layer and Splunk for observability, dashboards, and alerting workflows.

## What the System Does

Zentrovest converts a user mandate such as "manage my Reliance position" into a constrained machine-readable grant. That grant can include permissions like `trades:execute`, limits like `max_trades_per_day`, fee ceilings, portfolio constraints, and optional sustainability preferences such as low-turnover or ESG-tilted strategies.

Every action requested by an AI agent is routed through a policy enforcement layer before it reaches the broker. The system checks authorization, validates risk and budget rules, enriches decisions with fresh market and ESG context, stores audit logs, and emits dashboards and alerts for operators and compliance teams.

## Core Architecture

```mermaid
flowchart TB

    %% ===== Client & Delivery Layer =====
    subgraph Client["Client Layer"]
        USER[User Browser]
    end

    subgraph Edge["Edge & Delivery"]
        CDN[CDN / WAF]
        RATELIM[API Gateway + Rate Limiter]
    end

    USER --> CDN --> RATELIM

    %% ===== Frontend =====
    subgraph FE["Frontend (Next.js + TypeScript)"]
        NEXT[Next.js App]
        REDUX[Redux Store]
        ERR_FE[Error Tracking SDK]
    end

    RATELIM --> NEXT
    NEXT --> REDUX
    NEXT -->|REST/GraphQL API calls| API_AGG[API Client Layer]
    NEXT --> ERR_FE

    %% ===== Backend Microservices =====
    subgraph BE["Backend Microservices"]
        subgraph AuthMS["Auth Service (Node/Python/Java)"]
            AUTH[Auth API<br/>JWT issuance]
        end

        subgraph TradeMS["Zentrovest Core (Python/Java)"]
            POLICY[Policy & Budget Engine]
            GRANT[Grantex Grant Validator]
        end

        subgraph DataMS["Data & Enrichment (Python)"]
            ENRICH[Market & ESG Enrichment Service]
        end

        subgraph NotifMS["Notification Service (Node)"]
            NOTIF[Email/SMS/Webhook Sender]
        end

        subgraph InfraMS["Infra Helpers"]
            CACHE[(Redis Cache)]
            ERR_SVC[Error Tracking Service]
        end
    end

    API_AGG --> AUTH
    API_AGG --> POLICY
    API_AGG --> NOTIF

    POLICY --> GRANT
    POLICY --> CACHE
    AUTH --> CACHE

    %% ===== Data Layer =====
    subgraph DataLayer["Data Layer (Neon / Postgres)"]
        PG[(Postgres / Neon DB)]
    end

    AUTH --> PG
    POLICY --> PG
    ENRICH --> PG

    %% ===== External Integrations =====
    subgraph External["External Systems"]
        BRIGHT[Bright Data MCP Server]
        BROKER[Broker / Exchange APIs]
    end

    ENRICH -->|real-time web & ESG data| BRIGHT
    POLICY --> BROKER

    %% ===== Observability & Logging =====
    subgraph Observability["Observability & Logs"]
        SPLUNK[Splunk<br/>Logs + Dashboards]
    end

    AUTH --> SPLUNK
    POLICY --> SPLUNK
    ENRICH --> SPLUNK
    NOTIF --> SPLUNK
    RATELIM --> SPLUNK
    ERR_FE --> SPLUNK
    ERR_SVC --> SPLUNK

    %% ===== Error Tracking =====
    POLICY --> ERR_SVC
    AUTH --> ERR_SVC
    ENRICH --> ERR_SVC
    NOTIF --> ERR_SVC

```

### Frontend

The frontend is built with Next.js, TypeScript, and Redux. It provides investor, operator, and compliance views for grants, portfolios, blocked trades, fee budget usage, sustainability indicators, and live incident status. Frontend errors are captured through an error tracking SDK and forwarded into centralized observability pipelines for troubleshooting.

### Edge and API Layer

Traffic first passes through a CDN or WAF layer and then an API gateway with rate limiting. This layer protects the microservices from abuse, smooths traffic, and provides a single controlled ingress for web clients, partner systems, and internal agents.

### Backend Microservices

The backend is split into language-appropriate microservices:

- Auth service: issues and validates JWT-based sessions and agent-facing access controls.
- Grant validation service: validates Grantex grants, scope usage, expiry, revocation status, and delegation chains.
- Policy and budget engine: evaluates trade requests against user mandates, fee limits, trade quotas, and green strategy constraints.
- Market and ESG enrichment service: fetches live public market data, news, and basic sustainability context through Bright Data MCP Server before the system allows a sensitive action.
- Broker integration service: standardizes outbound order placement and status polling for broker or exchange APIs.
- Notification and alerts service: sends platform messages, email or webhook notifications, and P2A-style alerts for high-priority events.

### Data Layer

Zentrovest uses PostgreSQL as the system of record and can run on Neon for managed Postgres. The database stores grants, users, portfolios, trade attempts, audit chains, fee budget state, and sustainability metrics. Redis is used for caching hot reads, rate-limit counters, session-adjacent ephemeral state, and idempotency keys for sensitive workflows.

### Observability and Logs

Splunk is the main observability plane for logs, metrics, dashboards, and investigations. Service logs, blocked-trade events, rate-limit breaches, stale-data checks, and alert traces are streamed into Splunk dashboards so risk, SRE, and compliance teams can monitor the platform in real time. Splunk also supports dashboard grouping and can drive notification workflows, including Slack or webhook-based alerts.

### P2A Alerts Layer

Zentrovest includes a P2A (Platform-to-Agent / Platform-to-Action) alerts layer that behaves like a Slack-style alerting rail for critical operational messages. Instead of relying only on dashboards, the system pushes actionable alerts to channels used by operators, support teams, and compliance teams the moment a risky condition appears.

Typical P2A alerts include:

- Repeated trade denials for the same user grant.
- Fee budget nearing or exceeding threshold.
- Trade attempted using stale or missing external data.
- Bright Data MCP fetch failure during a sensitive decision path.
- Suspicious surge in blocked orders from one agent or portfolio strategy.
- Broker API timeout or reconciliation mismatch.
- Revocation of a high-risk grant with pending downstream attempts.

Implementation-wise, the alerts service emits structured events from the policy engine and observability layer, then formats those into Slack-compatible webhook payloads or similar chat messages. Incoming webhooks are a standard pattern for sending operational notifications into Slack channels.

## End-to-End Request Flow

1. User onboarding and grant creation

   A user signs in through the frontend and defines a mandate such as "rebalance monthly with max two trades per day and keep brokerage under 0.5% of position." The auth and grant services issue a scoped, time-limited grant encoded in JWT-compatible form and persist it to Postgres.

2. Agent requests an action

   An AI agent proposes a trade. The request hits the API gateway, passes rate limiting, and is forwarded to the policy engine along with the active grant and context.

3. Authorization and policy evaluation

   The grant validator checks signature, scope, expiry, revocation, and delegation chain. The policy engine then evaluates business logic: trade frequency, fee headroom, restricted assets, turnover limits, sustainability preferences, and any platform risk rules.

4. Fresh data enrichment

   Before allowing a sensitive action, the enrichment service fetches the latest relevant public web data through Bright Data MCP Server, such as news, market context, or sustainability-linked inputs. This helps prevent the agent from acting on stale, inferred, or hallucinated values.

5. Execution or denial

   If the action passes policy, the broker integration service submits the order and records the result. If the action is denied, the denial reason is logged with enough structured metadata for downstream analysis.

6. Logging, dashboards, and alerts

   All services emit logs and metrics to Splunk. If the event is high severity, the P2A alerts layer sends a chat-style alert into Slack or an equivalent channel with enough context for fast triage.

## Suggested Implementation Plan

### Phase 1: Core MVP

- Build Next.js frontend for grant and portfolio views.
- Stand up auth service, grant validator, and policy engine.
- Add Postgres or Neon schema for grants, trade attempts, and audit logs.
- Add Redis for idempotency keys and rate counters.
- Implement one broker API integration.
- Stream logs and metrics into Splunk dashboards.

### Phase 2: External Data and Safety Hardening

- Connect Bright Data MCP Server for fresh market, news, and ESG context.
- Add stale-data guardrails and mandatory pre-trade enrichment checks.
- Add richer budget controls like max daily trades, max monthly fees, and turnover thresholds.
- Add revocation handling and replay-safe request IDs.

### Phase 3: P2A Alerts and Compliance Workflows

- Add a structured event bus or queue between the policy engine and alerts service.
- Push high-priority events to Slack-compatible incoming webhooks.
- Create Splunk incident dashboards and severity-based alert routing.
- Add operator acknowledgment flows and escalation rules.

## Example Database Entities

| Entity | Purpose |
| --- | --- |
| users | Investor, operator, and compliance identities |
| grants | Scoped authorization objects with limits and expiry |
| portfolios | Holdings, strategy preferences, green constraints |
| trade_requests | Proposed actions from agents |
| trade_decisions | Allow or deny outcomes with reasons |
| market_enrichment | Bright Data lookup results and freshness timestamps |
| audit_log | Append-only action chain for traceability |
| alerts | P2A events, delivery status, severity, channel |
| rate_limit_counters | Abuse and quota control |

## Example Tech Stack

| Layer | Suggested Stack |
| --- | --- |
| Frontend | Next.js, TypeScript, Redux |
| Auth / API | Node.js or TypeScript |
| Risk and policy | Python and/or Java |
| Data enrichment | Python + Bright Data MCP Server |
| Notifications | Node.js webhooks service |
| Database | PostgreSQL on Neon |
| Cache | Redis |
| Observability | Splunk dashboards, logs, metrics, alerting |
| Delivery edge | CDN, WAF, API gateway, rate limiting |

## Why This Architecture Works

This design keeps the product modular, observable, and realistic for a hackathon demo while still resembling production architecture. Microservices let each concern evolve independently, Bright Data adds real-time external grounding, Splunk makes failures visible, and the P2A alerts layer ensures that critical events do not stay buried in dashboards.

Most importantly, the system turns agentic trading from a black box into a controlled workflow with explicit authorization, measurable limits, live enrichment, and operational response paths. That combination is what makes Zentrovest credible as both a hackathon project and a longer-term business platform.
