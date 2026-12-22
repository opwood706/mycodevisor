"""Deployment entry point (Vercel, `uvicorn backend.main:app`). The app lives in backend/spokes/admin/main.py."""

from backend.spokes.admin.main import app

__all__ = ["app"]


class Main:
    def __init__(self):
        pass
