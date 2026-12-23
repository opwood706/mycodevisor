from getpass import getpass

import psycopg

password = getpass("DB 비밀번호: ")

with psycopg.connect(
    host="127.0.0.1",
    port=5432,
    user="devuser",
    password=password,
    dbname="devdb",
    connect_timeout=5,
) as conn:
    print("연결 성공:", conn.execute("SELECT version()").fetchone()[0])