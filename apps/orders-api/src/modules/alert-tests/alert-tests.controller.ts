import { setTimeout } from "node:timers/promises";

import { GET } from "awilixify/http";

const TEST_LATENCY_MS = 9_000;

export class AlertTestsController {
	@GET("/internal/alert-tests/latency")
	async latency() {
		await setTimeout(TEST_LATENCY_MS);

		return { delayedMs: TEST_LATENCY_MS };
	}
}
