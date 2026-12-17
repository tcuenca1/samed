import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.API_URL || 'http://host.docker.internal:3000';
const DURATION = __ENV.DURATION || '45s';
const VUS = Number(__ENV.VUS || 20);

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    http_req_duration: ['p(95)<=500'],
    http_req_failed: ['rate<0.01'],
  },
};

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      username: __ENV.TEST_USER || 'enfermeria.samed',
      password: __ENV.TEST_PASSWORD || 'Samed2026!',
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(loginRes, { 'login 200': (r) => r.status === 200 });
  const body = loginRes.json();
  return { token: body.accessToken };
}

export default function (data) {
  const headers = { Authorization: `Bearer ${data.token}` };

  const h = http.get(`${BASE_URL}/health`);
  check(h, { 'health 200': (r) => r.status === 200 });

  const d = http.get(`${BASE_URL}/doses/pending`, { headers });
  check(d, { 'doses/pending 200': (r) => r.status === 200 });

  const a = http.get(`${BASE_URL}/alerts`, { headers });
  check(a, { 'alerts 200': (r) => r.status === 200 });

  sleep(0.2);
}
