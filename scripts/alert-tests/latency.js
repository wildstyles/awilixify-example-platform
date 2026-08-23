import { check } from "k6";
import http from "k6/http";

const apiUrl = (__ENV.API_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

export const options = {
	discardResponseBodies: true,
	duration: __ENV.DURATION || "3m",
	vus: 1,
};

export default function () {
	const response = http.get(`${apiUrl}/internal/alert-tests/latency`, {
		tags: { endpoint: "alert-test-latency" },
	});

	check(response, {
		"latency test endpoint responded after about nine seconds": ({
			status,
			timings,
		}) => status === 200 && timings.duration >= 8_500,
	});
}
