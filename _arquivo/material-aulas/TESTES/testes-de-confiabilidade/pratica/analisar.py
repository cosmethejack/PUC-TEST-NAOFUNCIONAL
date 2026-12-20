"""Lê a saída bruta do k6 (JSON) e calcula os números de confiabilidade para o laudo.

Uso: python3 analisar.py resultados/
Gera: resultados/resumo.md
"""
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

pasta = Path(sys.argv[1] if len(sys.argv) > 1 else "resultados")
inicio_falha = int((pasta / "inicio-falha.txt").read_text().strip())
fim_falha = int((pasta / "fim-falha.txt").read_text().strip())

reqs = []  # (instante, endpoint, status)
with open(pasta / "k6-bruto.json") as f:
    for linha in f:
        p = json.loads(linha)
        if p.get("type") != "Point" or p.get("metric") != "http_reqs":
            continue
        t = datetime.fromisoformat(p["data"]["time"].replace("Z", "+00:00")).timestamp()
        tags = p["data"]["tags"]
        reqs.append((t, tags.get("endpoint"), tags.get("status", "0")))

reqs.sort()
users = [(t, s) for t, e, s in reqs if e == "users"]
health = [(t, s) for t, e, s in reqs if e == "health"]

total = len(users)
ok = sum(1 for _, s in users if s == "200")
falhas = [(t, s) for t, s in users if s != "200"]
disp = ok / total * 100 if total else 0
status = Counter(s for _, s in falhas)

primeira_falha = falhas[0][0] if falhas else None
ultima_falha = falhas[-1][0] if falhas else None
volta = next((t for t, s in users if s == "200" and ultima_falha and t > ultima_falha), None)

janela_falha = [s for t, s in health if inicio_falha <= t <= fim_falha]
health_ok_na_falha = sum(1 for s in janela_falha if s == "200")

t0 = users[0][0]
dur_janela = users[-1][0] - t0
fmt = lambda x: f"{x:.1f}".replace(".", ",")

linhas = [
    "# Resultado — teste de falha do banco",
    "",
    f"- Janela observada: {fmt(dur_janela)} s · requisições a `/users`: {total}",
    f"- Banco fora do ar (provocado): {fim_falha - inicio_falha} s",
    "",
    "| Métrica | Valor |",
    "|---|---|",
    f"| Disponibilidade de `/users` na janela | {disp:.2f}%".replace(".", ",") + " |",
    f"| Requisições que falharam | {len(falhas)} de {total} |",
    f"| Status das falhas | {', '.join(f'{k}: {v}' for k, v in sorted(status.items())) or '—'} |",
]
if falhas:
    linhas += [
        f"| Primeira falha percebida | {fmt(primeira_falha - inicio_falha)} s depois de derrubar o banco |",
        f"| Tempo com falhas (1ª → última falha) | {fmt(ultima_falha - primeira_falha)} s |",
        f"| Recuperação depois que o banco voltou | {fmt(volta - fim_falha) if volta else 'não voltou'} s |",
        f"| MTTR percebido pelo usuário (1ª falha → 1ª resposta boa) | {fmt(volta - primeira_falha) if volta else 'não voltou'} s |",
    ]
linhas += [
    f"| `/health` respondeu 200 com o banco fora | {health_ok_na_falha} de {len(janela_falha)} vezes |",
]
saida = "\n".join(linhas) + "\n"
(pasta / "resumo.md").write_text(saida)
print(saida)
