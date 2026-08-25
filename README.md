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

- Orders API: `http://localhost:3000/orders/order-001`
- Orders OpenAPI: `http://localhost:3000/api-docs`
- Orders DevTools API: `http://localhost:3221`
- Warehouse API: `http://localhost:3001/inventory/coffee-beans`
- Warehouse OpenAPI: `http://localhost:3001/api-docs`
- Warehouse DevTools API: `http://localhost:3223`
- DevTools UI: `http://localhost:3222`

## Generated service communication

![Awilixify DevTools UI graph](devtools-ui-graph.png)

The main motivation for DevTools was to automatically build a graph of
synchronous and asynchronous dependencies across the whole system. This gives
developers a clear, big-picture view of how its services and modules work
together.

Generated service communication gives the distributed system **one contract
source of truth** for both HTTP calls and event-driven communication. OpenAPI
defines HTTP contracts, while AsyncAPI defines message and event contracts.
Generated clients carry those contracts into the application, and DevTools uses
their metadata to connect the corresponding parts in the visual graph.

- The service exposing an HTTP endpoint, listening to a queue, or publishing an
  event **owns that operation's payload contract.** Other application parts that
  need to interact with it generate a typed client proxy from that contract
  rather than writing transport code by hand.
- HTTP clients are generated from OpenAPI in two steps. Orval generates the
  request functions and TypeScript types, then `awilixify codegen` wraps those
  functions in a client class and creates its Awilixify module. For example,
  this produces `warehouse-gateway/generated/warehouse-api-client.ts` and
  `warehouse-gateway/warehouse-gateway.module.ts`.
- Async publishers and consumer contracts are generated from AsyncAPI in the
  same way that HTTP clients use OpenAPI. `awilixify codegen` reads the AsyncAPI
  operations and generates typed message definitions, publisher clients where needed, and
  their Awilixify modules. Examples live under `warehouse-messaging/` and
  `warehouse-events/`.
- Generated HTTP and async client methods carry `@callsOperation(...)`
  metadata. HTTP operations are identified by service name and OpenAPI
  `operationId`; async operations are identified by service name and AsyncAPI
  message type.
- Producers mark directly published events with `@publishesOperation(...)`,
  while consumers declare subscriptions with `@onRabbitMessage(...)`.
  DevTools collects this metadata from each service and matches callers,
  publishers, HTTP handlers, and message subscribers to create the links shown
  in the visual graph.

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
