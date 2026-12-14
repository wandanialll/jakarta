"""Local same-origin preview. Run from repo root with JAKARTA_STATE outside git."""

import os
from pathlib import Path

import uvicorn
from fastapi.staticfiles import StaticFiles

if __name__ == "__main__":
    state = Path(os.environ["JAKARTA_STATE"]).resolve()
    if state.is_relative_to(Path(__file__).resolve().parents[1]) or state == Path(
        "/var/lib/jakarta-api"
    ):
        raise SystemExit("Choose a private local test directory outside the checkout.")
    os.environ["JAKARTA_ORIGIN"] = "http://localhost:8766"
    import api

    api.app.mount("/preview", StaticFiles(directory="site/preview", html=True))
    uvicorn.run(api.app, host="127.0.0.1", port=8766, access_log=False)
