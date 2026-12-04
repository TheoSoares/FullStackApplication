import os
from psycopg2.extensions import connection
from psycopg2 import pool
# from dotenv import load_dotenv

# Carrega variáveis de ambiente de um arquivo .env - Sem necessidade no momento pois as variáveis são inicializadas no Compose.
# load_dotenv()

# Ajuste com os dados do seu PostgreSQL
DB_URL = os.getenv("DATABASE_URL")

db_pool: pool.SimpleConnectionPool | None = None

def criar_pool() -> pool.SimpleConnectionPool | None:
    global db_pool
    if db_pool is None:
        try:
            db_pool = pool.SimpleConnectionPool(
                1, 20,
                dsn=DB_URL
            )
        except Exception as e:
            print("Erro ao conectar ao banco de dados:", e)
    return db_pool


def get_db_connection() -> connection | None:
    if criar_pool():
        return db_pool.getconn()
    return None

def release_db_connection(conn) -> None:
    if db_pool and conn:
        db_pool.putconn(conn)
