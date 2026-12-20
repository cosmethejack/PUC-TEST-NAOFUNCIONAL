// Teste de Confiabilidade — o banco cai no meio do uso normal do TicketLab.
//
// A carga é nominal (15 VUs). Enquanto este teste roda, o script demo-falha-banco.ps1
// derruba o PostgreSQL (ingressos-db) por N segundos (padrão 15s) e depois religa.
//
// Requisitos verificados (guia.md de Confiabilidade):
//   - Disponibilidade mínima na janela (SLA)
//   - /health (superficial) vs /health/deep (profundo: deve retornar 503 com banco fora)
//   - Tratamento educado (503) vs falha interna (500) em /api/eventos
//   - Degradação graciosa em /api/recomendacoes
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8010';

const disponibilidadeEventos = new Rate('disponibilidade_eventos');
const respostas500 = new Counter('respostas_500');
const respostas503 = new Counter('respostas_503');
const healthSuperficialMentiu = new Counter('health_superficial_mentiu');
const healthDeepFalhouDeteccao = new Counter('health_deep_falhou_deteccao');
const recomendacoesDegradadas = new Counter('recomendacoes_degradadas');

export const options = {
  stages: [
    { duration: '15s', target: 15 },
    { duration: '2m', target: 15 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    // Em janela curta com queda provocada de 15s (~10% da janela), espera-se reprovar o SLA de 99,5%
    // para evidenciar o impacto no laudo e medir o MTTR real.
    disponibilidade_eventos: ['rate>=0.995'],
  },
  tags: { test_type: 'confiabilidade', tag: 'confiabilidade' },
};

export default function () {
  // 1) Rota essencial dependente do banco
  const eventos = http.get(`${BASE_URL}/api/eventos`, {
    tags: { endpoint: 'eventos' },
    timeout: '5s',
  });
  const ok = eventos.status === 200;
  disponibilidadeEventos.add(ok);
  if (eventos.status === 500) respostas500.add(1);
  if (eventos.status === 503) respostas503.add(1);
  check(eventos, { 'eventos 200': (r) => r.status === 200 });

  // 2) Health check superficial (usado para comparar comportamento)
  const health = http.get(`${BASE_URL}/health`, {
    tags: { endpoint: 'health' },
    timeout: '5s',
  });
  check(health, { 'health 200': (r) => r.status === 200 });
  if (!ok && health.status === 200) healthSuperficialMentiu.add(1);

  // 3) Health check profundo (deve retornar 503 quando o banco estiver fora)
  const healthDeep = http.get(`${BASE_URL}/health/deep`, {
    tags: { endpoint: 'health_deep' },
    timeout: '5s',
  });
  check(healthDeep, {
    'health/deep coerente (200 ou 503)': (r) => r.status === 200 || r.status === 503,
  });
  if (!ok && healthDeep.status === 200) healthDeepFalhouDeteccao.add(1);

  // 4) Funcionalidade não-essencial (degradação graciosa)
  const rec = http.get(`${BASE_URL}/api/recomendacoes`, {
    tags: { endpoint: 'recomendacoes' },
    timeout: '5s',
  });
  if (rec.status === 200) {
    try {
      const body = rec.json();
      if (body && body.degraded === true) recomendacoesDegradadas.add(1);
    } catch (_) {
      // ignora erro de parse
    }
  }

  sleep(0.5);
}
