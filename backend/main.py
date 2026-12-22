"""Deployment entry point (Vercel, `uvicorn backend.main:app`). The app lives in backend/spokes/admin/main.py.

Vercel's Root Directory is `backend`, so this folder is deployed as /var/task and no `backend` package
exists there. The code imports `backend.spokes...`, so register this folder under the name `backend` first.
"""

import importlib.util
import sys
from pathlib import Path

if importlib.util.find_spec("backend") is None:
    _backend_dir = Path(__file__).resolve().parent
    _spec = importlib.util.spec_from_file_location(
        "backend", _backend_dir / "__init__.py", submodule_search_locations=[str(_backend_dir)]
    )
    _module = importlib.util.module_from_spec(_spec)
    sys.modules["backend"] = _module
    _spec.loader.exec_module(_module)

from backend.spokes.admin.main import app  # noqa: E402

__all__ = ["app"]


class Main:
    def __init__(self):
        pass
