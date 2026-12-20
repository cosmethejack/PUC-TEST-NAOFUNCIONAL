import { sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { DEFAULT_THRESHOLDS, executarJornadaCompra } from './helpers.js';

const DURACAO = __ENV.DURACAO || '40s';
const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '10s', target: 25 },
    { duration: DURACAO, target: 25 },
    { duration: '10s', target: 0 },
  ],
  thresholds: DEFAULT_THRESHOLDS,
  tags: { test_type: 'soak' },
};

export default function () {
  executarJornadaCompra(responseTime, errorRate);
  sleep(1);
}
