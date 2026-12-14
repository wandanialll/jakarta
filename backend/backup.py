"""Run as the service user with a private state directory."""

import sqlite3
import os
from contextlib import closing
from datetime import date
from pathlib import Path


from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import sys


def cipher():
    return AESGCM((Path(os.environ["CREDENTIALS_DIRECTORY"]) / "snapshot").read_bytes())


def restore(source, dest):
    data = source.read_bytes()
    plain = cipher().decrypt(data[:12], data[12:], None)
    with dest.open("xb") as f:
        f.write(plain)


def backup(root):
    target = root / "backups"
    target.mkdir(mode=0o700, exist_ok=True)
    tmp = target / "pending"
    with (
        closing(
            sqlite3.connect((root / "members.sqlite").as_uri() + "?mode=ro", uri=True)
        ) as src,
        closing(sqlite3.connect(":memory:")) as dst,
    ):
        src.backup(dst)
        dst.execute("pragma journal_mode=delete")
        if (
            dst.execute("pragma integrity_check").fetchall() != [("ok",)]
            or dst.execute("pragma foreign_key_check").fetchall()
        ):
            raise RuntimeError("Snapshot failed integrity check")
        nonce = os.urandom(12)
        tmp.write_bytes(nonce + cipher().encrypt(nonce, dst.serialize(), None))
    tmp.replace(target / f"{date.today()}.enc")
    for old in sorted(target.glob("????-??-??.enc"))[:-7]:
        old.unlink()


if __name__ == "__main__":
    os.umask(0o077)
    if len(sys.argv) == 4 and sys.argv[1] == "restore":
        restore(Path(sys.argv[2]), Path(sys.argv[3]))
    else:
        backup(Path(os.environ.get("JAKARTA_STATE", "/var/lib/jakarta-api")))
