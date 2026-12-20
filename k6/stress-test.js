import { sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { executarJornadaCompra } from './helpers.js';

const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '15s', target: 30 },
    { duration: '15s', target: 75 },
    { duration: '15s', target: 150 },
    { duration: '20s', target: 250 }, // Pressiona o limite de 100 conexões e 1.0 CPU
    { duration: '15s', target: 0 },   // Ramp-down para observar recuperação
  ],
  thresholds: {
    error_rate: ['rate<0.25'],
    http_req_duration: ['p(95)<1600'],
  },
  tags: { test_type: 'stress' },
};

export default function () {
  executarJornadaCompra(responseTime, errorRate);
  sleep(0.3);
}
