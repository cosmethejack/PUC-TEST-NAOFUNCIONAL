code = """import { sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { executarJornadaCompra } from './helpers.js';

const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  scenarios: {
    mil_compras: {
      executor: 'shared-iterations',
      vus: 50,
      iterations: 1000,
      maxDuration: '5m',
    },
  },
  thresholds: {
    error_rate: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
  tags: { test_type: 'volume_1000' },
};

export default function () {
  executarJornadaCompra(responseTime, errorRate);
  sleep(0.1);
}
"""

with open("k6/volume-1000-compras.js", "w", encoding="utf-8", newline="\n") as f:
    f.write(code)

print("[OK] Arquivo k6/volume-1000-compras.js reescrito em UTF-8 puro!")