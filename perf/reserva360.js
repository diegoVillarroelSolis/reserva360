import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Trend } from "k6/metrics";

const profiles = {
  smoke: {
    executor: "constant-vus",
    vus: 1,
    duration: "1m"
  },
  load: {
    executor: "ramping-vus",
    startVUs: 1,
    stages: [
      { duration: "1m", target: 5 },
      { duration: "2m", target: 10 },
      { duration: "2m", target: 20 },
      { duration: "1m", target: 0 }
    ]
  },
  stress: {
    executor: "ramping-vus",
    startVUs: 1,
    stages: [
      { duration: "1m", target: 5 },
      { duration: "2m", target: 20 },
      { duration: "3m", target: 40 },
      { duration: "2m", target: 40 },
      { duration: "1m", target: 0 }
    ]
  },
  spike: {
    executor: "ramping-vus",
    startVUs: 1,
    stages: [
      { duration: "10s", target: 5 },
      { duration: "20s", target: 40 },
      { duration: "3m", target: 40 },
      { duration: "20s", target: 5 },
      { duration: "30s", target: 0 }
    ]
  },
  soak: {
    executor: "constant-vus",
    vus: 10,
    duration: "15m"
  }
};

const profile = __ENV.PERF_PROFILE || "smoke";
if (!Object.prototype.hasOwnProperty.call(profiles, profile)) {
  throw new Error(`Unknown PERF_PROFILE '${profile}'. Use smoke, load, stress, spike or soak.`);
}

const baseUrl = __ENV.BASE_URL || "http://localhost:3000";
const roomsListDuration = new Trend("rooms_list_duration", true);
const availabilityDuration = new Trend("availability_duration", true);
const bookingDuration = new Trend("booking_duration", true);
const businessFailures = new Counter("business_failures");

const readScenario = { ...profiles[profile], exec: "readJourney" };
const bookingScenario = {
  executor: "shared-iterations",
  exec: "bookingJourney",
  vus: 1,
  iterations: 1,
  startTime: "0s",
  maxDuration: "30s",
  gracefulStop: "5s"
};

export const options = {
  scenarios: {
    read_workload: readScenario,
    single_booking: bookingScenario
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
    rooms_list_duration: ["p(95)<800"],
    availability_duration: ["p(95)<800"],
    booking_duration: ["p(95)<1500"],
    business_failures: ["count<1"]
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "max"]
};

export function setup() {
  if (
    !/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(baseUrl)
  ) {
    throw new Error("Performance tests may only target localhost or loopback.");
  }

  const health = http.get(`${baseUrl}/api/health`, { tags: { endpoint: "gateway_health" } });
  if (health.status !== 200) {
    throw new Error(`Gateway is not ready at ${baseUrl}/api/health (HTTP ${health.status}).`);
  }
  return { baseUrl };
}

export function readJourney(data) {
  const listResponse = http.get(`${data.baseUrl}/api/inventory/rooms`, {
    tags: { endpoint: "rooms_list" }
  });
  roomsListDuration.add(listResponse.timings.duration);
  let listBody;
  try {
    listBody = listResponse.json();
  } catch (_error) {
    listBody = null;
  }
  const listOk = check(listResponse, {
    "room list returns HTTP 200": response => response.status === 200,
    "room list contains three seeded rooms": () =>
      listBody !== null && Array.isArray(listBody.data) && listBody.data.length === 3
  });
  if (!listOk) businessFailures.add(1);

  const availabilityResponse = http.get(
    `${data.baseUrl}/api/inventory/rooms/R101/availability`,
    { tags: { endpoint: "room_availability" } }
  );
  availabilityDuration.add(availabilityResponse.timings.duration);
  let availabilityBody;
  try {
    availabilityBody = availabilityResponse.json();
  } catch (_error) {
    availabilityBody = null;
  }
  const availabilityOk = check(availabilityResponse, {
    "availability returns HTTP 200": response => response.status === 200,
    "availability response has expected room and boolean": () =>
      availabilityBody !== null &&
      availabilityBody.roomId === "R101" &&
      typeof availabilityBody.available === "boolean"
  });
  if (!availabilityOk) businessFailures.add(1);

  sleep(1);
}

export function bookingJourney(data) {
  const response = http.post(
    `${data.baseUrl}/api/bookings/bookings`,
    JSON.stringify({
      customerName: "K6 Performance",
      roomId: "R101",
      nights: 1
    }),
    {
      headers: { "content-type": "application/json" },
      tags: { endpoint: "booking_create" }
    }
  );
  bookingDuration.add(response.timings.duration);
  let body;
  try {
    body = response.json();
  } catch (_error) {
    body = null;
  }
  const bookingOk = check(response, {
    "booking returns HTTP 201": result => result.status === 201,
    "booking response confirms the requested room": () =>
      body !== null &&
      body.data !== undefined &&
      body.data.roomId === "R101" &&
      body.data.status === "CONFIRMED" &&
      body.data.nights === 1 &&
      /^B\d{4}$/.test(body.data.id) &&
      typeof body.data.createdAt === "string"
  });
  if (!bookingOk) businessFailures.add(1);
}
