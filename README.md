# Awilixify Example Platform

Example platform for Awilixify and Awilixify DevTools, managed as a pnpm
workspace with Turborepo. Its goal is to demonstrate how the Awilixify DevTools
UI works in a realistic microservice project.

## Development

The platform installs Awilixify, its CLI, and DevTools from npm. The DevTools UI
is pulled as a versioned image from GHCR, so no sibling repositories are
required.

Install dependencies and start both services, their DevTools APIs, and the
DevTools UI container:

```sh
pnpm install
pnpm dev
```

Open `http://localhost:3222` to view the DevTools UI.

![Awilixify DevTools UI graph](devtools-ui-graph.png)

- Orders API: `http://localhost:3000/orders/order-001`
- Orders OpenAPI: `http://localhost:3000/api-docs`
- Orders DevTools API: `http://localhost:3221`
- Warehouse API: `http://localhost:3001/inventory/coffee-beans`
- Warehouse OpenAPI: `http://localhost:3001/api-docs`
- Warehouse DevTools API: `http://localhost:3223`
- DevTools UI: `http://localhost:3222`

## Load testing

Run a one-minute load test against the deployed Orders API to produce metrics,
traces, and logs for the monitoring dashboards (requires `k6`):

```sh
pnpm load:test
```

Override the target or load when needed:

```sh
API_URL=http://localhost:3000 ORDER_ID=order-1001 VUS=5 DURATION=30s pnpm load:test
```
