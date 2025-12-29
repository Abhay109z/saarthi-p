#!/bin/bash

if [ -d "../venv" ]; then
    source ../venv/bin/activate
fi

cd ../fastapi_app

echo "🚀 Starting Hindi OCR System..."
echo "📡 Server will be available at: http://localhost:8000"
echo "📚 API Documentation: http://localhost:8000/docs"
echo "🌐 Web Interface: http://localhost:8000/static/index.html"
echo ""

uvicorn main:app --reload --host 0.0.0.0 --port 8000
