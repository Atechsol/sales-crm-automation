#!/bin/bash
set -e
cd "$(dirname "$0")"
.venv/bin/python -m uvicorn backend.main:app --reload --port 8000
