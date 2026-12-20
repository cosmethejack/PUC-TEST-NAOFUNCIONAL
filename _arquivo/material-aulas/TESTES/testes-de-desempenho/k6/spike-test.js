import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, randomPage } from './helpers.js';

const errorRate = new Rate('error_rate');
const responseTime = new Trend('response_time_spike', true);

export const options = {
  stages: [
    { duration: '30s', target: 5   }, // linha de base
    { duration: '10s', target: 200 }, // PICO — aumento abrupto
    { duration: '1m',  target: 200 }, // sustentação do pico
    { duration: '10s', target: 5   }, // queda repentina
    { duration: '2m', target: 5   }, // observação da recuperação
  ],
  thresholds: {
    // Aceitamos degradação — a análise é qualitativa
    http_req_failed: ['rate<0.40'],
    http_req_duration: ['p(95)<6000'],
  },
  tags: { test_type: 'spike' },
};

export default function () {
  const res = http.get(
    `${BASE_URL}/users?page=${randomPage(10)}&size=20`,
    { tags: { endpoint: 'users' } }
  );

  check(res, {
    'nao e 5xx': (r) => r.status < 500,
    'respondeu':  (r) => r.status !== 0,
  });

  responseTime.add(res.timings.duration);
  errorRate.add(res.status >= 500);

  sleep(0.05);
}
