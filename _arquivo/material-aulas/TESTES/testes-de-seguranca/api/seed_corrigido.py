import asyncio
import os

import asyncpg
import bcrypt as _bcrypt


def hash_senha(senha: str) -> str:
    return _bcrypt.hashpw(senha.encode(), _bcrypt.gensalt()).decode()


async def seed():
    url = os.getenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/testdb")
    dsn = url.replace("postgresql+asyncpg://", "postgresql://")

    conn = await asyncpg.connect(dsn)
    try:
        await conn.execute("DROP TABLE IF EXISTS pedidos")
        await conn.execute("DROP TABLE IF EXISTS usuarios")

        await conn.execute("""
            CREATE TABLE usuarios (
                id         SERIAL PRIMARY KEY,
                username   VARCHAR(50)  UNIQUE NOT NULL,
                email      VARCHAR(150) UNIQUE NOT NULL,
                password   VARCHAR(100) NOT NULL,
                role       VARCHAR(10)  NOT NULL DEFAULT 'user',
                created_at TIMESTAMP    NOT NULL DEFAULT NOW()
            )
        """)

        await conn.execute("""
            CREATE TABLE pedidos (
                id         SERIAL PRIMARY KEY,
                user_id    INTEGER      NOT NULL REFERENCES usuarios(id),
                pizza      VARCHAR(100) NOT NULL,
                quantidade INTEGER      NOT NULL,
                total      FLOAT        NOT NULL,
                created_at TIMESTAMP    NOT NULL DEFAULT NOW()
            )
        """)

        # Senhas hasheadas com bcrypt — CORREÇÃO V4
        usuarios = [
            ("admin",       "admin@pizzaexpress.com",  hash_senha("admin123"), "admin"),
            ("joao.silva",  "joao@email.com",          hash_senha("pizza123"), "user"),
            ("maria.souza", "maria@email.com",         hash_senha("beatriz42"),"user"),
            ("pedro.alves", "pedro@email.com",         hash_senha("123456"),   "user"),
            ("ana.costa",   "ana@email.com",           hash_senha("senha123"), "user"),
        ]
        await conn.executemany(
            "INSERT INTO usuarios (username, email, password, role) VALUES ($1, $2, $3, $4)",
            usuarios,
        )

        pedidos = [
            (2, "Calabresa",             2, 79.80),
            (2, "Margherita",            1, 35.90),
            (3, "Quatro Queijos",        1, 42.50),
            (3, "Portuguesa",            2, 83.00),
            (4, "Frango com Catupiry",   1, 38.90),
            (4, "Calabresa",             3, 119.70),
            (5, "Margherita",            2, 71.80),
            (5, "Quatro Queijos",        1, 42.50),
            (2, "Portuguesa",            1, 41.50),
            (3, "Frango com Catupiry",   2, 77.80),
        ]
        await conn.executemany(
            "INSERT INTO pedidos (user_id, pizza, quantidade, total) VALUES ($1, $2, $3, $4)",
            pedidos,
        )

        u_count = await conn.fetchval("SELECT COUNT(*) FROM usuarios")
        p_count = await conn.fetchval("SELECT COUNT(*) FROM pedidos")
        print(f"[seed corrigido] Usuarios: {u_count} | Pedidos: {p_count} | Senhas: bcrypt")

        # Mostra o hash para ilustrar que é ilegível (diferente do plaintext do seed original)
        sample = await conn.fetchrow("SELECT username, password FROM usuarios WHERE username='admin'")
        print(f"[seed corrigido] Exemplo de hash: {sample['password'][:29]}...")
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(seed())
