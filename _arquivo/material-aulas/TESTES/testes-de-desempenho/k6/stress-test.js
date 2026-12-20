import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, randomUser, randomPage } from './helpers.js';

const errorRate = new Rate('error_rate');
const responseTime = new Trend('response_time_by_endpoint', true);

export const options = {
  stages: [
    { duration: '2m', target: 10 },
    { duration: '2m', target: 30 },
    { duration: '2m', target: 60 },
    { duration: '2m', target: 90 },
    //{ duration: '2m', target: 120 },
    { duration: '9m', target: 0 }, // ramp-down para observar recuperação
  ],
  thresholds: {
    http_req_failed: ['rate<0.30'],
    http_req_duration: ['p(95)<3000'],
  },
  tags: { test_type: 'stress' },
};

export default function () {
  // Leitura
  const listRes = http.get(
    `${BASE_URL}/users?page=${randomPage()}&size=20`,
    { tags: { endpoint: 'users_list' } }
  );
  check(listRes, { 'list ok': (r) => r.status === 200 });
  responseTime.add(listRes.timings.duration, { endpoint: 'users_list' });
  errorRate.add(listRes.status >= 500);

  // Escrita — pressiona pool de conexões do banco
  const createRes = http.post(
    `${BASE_URL}/users`,
    JSON.stringify(randomUser()),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'users_create' },
    }
  );
  check(createRes, {
    'create aceito': (r) => [201, 409, 422].includes(r.status),
  });
  responseTime.add(createRes.timings.duration, { endpoint: 'users_create' });
  errorRate.add(createRes.status >= 500);

  sleep(0.3);
}
