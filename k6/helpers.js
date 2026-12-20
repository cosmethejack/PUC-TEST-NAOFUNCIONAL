import http from 'k6/http';
import { check } from 'k6';

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:8010';

export const DEFAULT_THRESHOLDS = {
  http_req_failed: ['rate<0.05'], // Tolera até 2% de recusa simulada do mock de pagamento + margem
  http_req_duration: ['p(95)<800', 'p(99)<1500'],
};

export function gerarDadosComprador() {
  const rand = Math.floor(10000000000 + Math.random() * 89999999999);
  const cpf = String(rand);
  const suffix = Math.random().toString(36).substring(2, 8);
  return {
    nome: `Cliente Teste ${suffix}`,
    cpf: cpf,
    email: `comprador_${suffix}_${Date.now()}@teste.com.br`,
    telefone: `(11) 9${Math.floor(10000000 + Math.random() * 89999999)}`,
    endereco: `Rua das Acacias, ${Math.floor(Math.random() * 999)} - Sao Paulo/SP`,
    dados_extras: { origem: 'k6_perf_test', dispositivo: 'desktop' }
  };
}

export function executarJornadaCompra(responseTimeTrend, errorRateMetric) {
  const headers = { 'Content-Type': 'application/json' };

  // 1. Vitrine: Listar eventos
  const resEventos = http.get(`${BASE_URL}/api/eventos`, { tags: { endpoint: '1_vitrine_eventos' } });
  check(resEventos, { 'vitrine 200': (r) => r.status === 200 });
  responseTimeTrend.add(resEventos.timings.duration, { endpoint: '1_vitrine_eventos' });
  errorRateMetric.add(resEventos.status >= 500);

  if (resEventos.status !== 200) return;
  const eventos = resEventos.json();
  if (!eventos || eventos.length === 0) return;

  const eventoEscolhido = eventos[Math.floor(Math.random() * eventos.length)];

  // 2. Detalhe do Evento
  const resDetalhe = http.get(`${BASE_URL}/api/eventos/${eventoEscolhido.id}`, { tags: { endpoint: '2_detalhe_evento', name: 'GET /api/eventos/{id}' } });
  check(resDetalhe, { 'detalhe 200': (r) => r.status === 200 });
  responseTimeTrend.add(resDetalhe.timings.duration, { endpoint: '2_detalhe_evento' });
  errorRateMetric.add(resDetalhe.status >= 500);

  // 3. Reserva (Botão Comprar)
  const resReserva = http.post(
    `${BASE_URL}/api/reservas`,
    JSON.stringify({ evento_id: eventoEscolhido.id, quantidade: 1 }),
    { headers, tags: { endpoint: '3_criar_reserva' } }
  );
  check(resReserva, { 'reserva 201': (r) => r.status === 201 });
  responseTimeTrend.add(resReserva.timings.duration, { endpoint: '3_criar_reserva' });
  errorRateMetric.add(resReserva.status >= 500);

  if (resReserva.status !== 201) return;
  const reservaId = resReserva.json().reserva_id;

  // 4. Cadastro Comprador + Envio OTP
  const comprador = gerarDadosComprador();
  const resComprador = http.post(
    `${BASE_URL}/api/reservas/${reservaId}/comprador`,
    JSON.stringify(comprador),
    { headers, tags: { endpoint: '4_dados_comprador_otp', name: 'POST /api/reservas/{id}/comprador' } }
  );
  check(resComprador, { 'comprador 200': (r) => r.status === 200 });
  responseTimeTrend.add(resComprador.timings.duration, { endpoint: '4_dados_comprador_otp' });
  errorRateMetric.add(resComprador.status >= 500);

  if (resComprador.status !== 200) return;
  const otp = resComprador.json().otp_hml_preview;

  // 5. Validação OTP
  const resOtp = http.post(
    `${BASE_URL}/api/reservas/${reservaId}/validar-otp`,
    JSON.stringify({ codigo_otp: otp }),
    { headers, tags: { endpoint: '5_validar_otp', name: 'POST /api/reservas/{id}/validar-otp' } }
  );
  check(resOtp, { 'otp 200': (r) => r.status === 200 });
  responseTimeTrend.add(resOtp.timings.duration, { endpoint: '5_validar_otp' });
  errorRateMetric.add(resOtp.status >= 500);

  if (resOtp.status !== 200) return;

  // 6. Pagamento Mock (PIX ou Cartão)
  const metodo = Math.random() > 0.5 ? 'PIX' : 'CARTAO_CREDITO';
  const resPag = http.post(
    `${BASE_URL}/api/reservas/${reservaId}/pagar`,
    JSON.stringify({ metodo_pagamento: metodo }),
    { headers, tags: { endpoint: '6_pagamento_mock', name: 'POST /api/reservas/{id}/pagar' } }
  );
  check(resPag, { 'pagamento processado (200 ou 402)': (r) => [200, 402].includes(r.status) });
  responseTimeTrend.add(resPag.timings.duration, { endpoint: '6_pagamento_mock' });
  errorRateMetric.add(resPag.status >= 500);

  // 7. Login Pós-Compra (se pagamento aprovado)
  if (resPag.status === 200) {
    const cred = resPag.json().credenciais_acesso;
    const resLogin = http.post(
      `${BASE_URL}/api/login`,
      JSON.stringify({ email: cred.login_email, senha: cred.senha_inicial }),
      { headers, tags: { endpoint: '7_login_meus_ingressos' } }
    );
    check(resLogin, { 'login 200': (r) => r.status === 200 });
    responseTimeTrend.add(resLogin.timings.duration, { endpoint: '7_login_meus_ingressos' });
    errorRateMetric.add(resLogin.status >= 500);
  }
}
