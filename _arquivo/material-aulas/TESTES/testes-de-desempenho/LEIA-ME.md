# Testes de Desempenho — Laboratório (Encontro 2)

Este pacote sobe na sua máquina a mesma API e o mesmo ambiente de monitoramento usados em aula, para você rodar os testes de carga, estresse e pico com o k6 e ver o resultado no Grafana.

## O que tem aqui

```
testes-de-desempenho/
├── LEIA-ME.md      ← este arquivo
├── slides-encontro-2.pptx ← slides da aula
├── guia.md         ← roteiro completo do laboratório
├── api/            ← API FastAPI + Postgres (o sistema que vamos testar)
├── infra/          ← docker-compose, setup.sh, teardown.sh, Grafana, Prometheus
├── k6/             ← os quatro testes prontos (load, stress, spike, soak) + helpers.js
└── relatorio/      ← template-laudo.docx para o Trabalho Orientado
```

## 1. Instale

| Ferramenta | Como instalar | Para conferir |
|---|---|---|
| **Docker Desktop** | https://docs.docker.com/get-docker/ | `docker compose version` |
| **k6** | Mac: `brew install k6` · Windows: `winget install k6 --source winget` (ou `choco install k6`) · Linux: https://grafana.com/docs/k6/latest/set-up/install-k6/ | `k6 version` |

No **Windows**, rode os comandos `.sh` no **Git Bash** ou no **WSL 2**.
Reserve pelo menos **3 GB de memória** para o Docker (Docker Desktop → Settings → Resources).

## 2. Suba o ambiente

```bash
cd infra
./setup.sh
```

Na primeira vez demora uns 2 a 3 minutos: constrói a API, sobe 6 contêineres e popula o banco com 100 mil usuários. Quando terminar, confira no navegador:

| O quê | Endereço |
|---|---|
| API (Swagger) | http://localhost:8000/docs |
| Grafana (dashboards) | http://localhost:3001 (usuário `admin`, senha `admin`) |
| cAdvisor (CPU/RAM dos contêineres) | http://localhost:8081 |

No Grafana: **Dashboards → k6 — Resultados dos Testes** e **Containers — CPU, RAM e Disco**.

## 3. Rode os testes

```bash
cd ../k6
k6 run --out influxdb=http://localhost:8086/k6 load-test.js     # Carga   — 5 min
k6 run --out influxdb=http://localhost:8086/k6 stress-test.js   # Estresse — 12 min
k6 run --out influxdb=http://localhost:8086/k6 spike-test.js    # Pico     — ~4 min
k6 run --out influxdb=http://localhost:8086/k6 soak-test.js     # Resistência — 11 min (para horas: -e DURACAO=2h)
```

Acompanhe no Grafana enquanto o teste roda. No fim, o k6 imprime um resumo no terminal: `✓` significa que o critério (threshold) foi atendido, `✗` que foi reprovado.

Sem o `--out influxdb=...` o teste roda igual, só não aparece no Grafana.

## 4. Desligue quando terminar

```bash
cd ../infra
./teardown.sh
```

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `port is already allocated` | Outro programa usa a porta 8000, 3001, 8081, 8086 ou 9090 | Feche o programa ou pare o contêiner que está nela (`docker ps`) |
| `setup.sh: Permission denied` | Arquivo sem permissão de execução | `chmod +x infra/*.sh` |
| Contêineres reiniciando ou muito lentos | Pouca memória para o Docker | Aumente a memória no Docker Desktop |
| Grafana sem dados | Teste rodado sem `--out influxdb=...` | Rode de novo com o parâmetro |

Os números da sua máquina não vão ser iguais aos da aula: depende de CPU e memória. O que deve se repetir é o comportamento (carga tranquila, estresse degradando a partir de ~60 usuários, pico com latência alta mas sem derrubar a API, resistência estável).

No dashboard de contêineres, o Docker Desktop mostra cada contêiner pelo ID, não pelo nome. Para saber quem é quem: `docker ps --format '{{.ID}}  {{.Names}}'`.
