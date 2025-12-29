#!/bin/bash

echo "🚀 Setting up Hindi OCR System..."

python3 --version || { echo "❌ Python 3 is required"; exit 1; }

echo "📦 Creating virtual environment..."
cd ..
python3 -m venv venv

echo "🔌 Activating virtual environment..."
source venv/bin/activate

echo "⬆️  Upgrading pip..."
pip install --upgrade pip

echo "📥 Installing dependencies..."
pip install -r fastapi_app/requirements.txt

echo "📁 Creating directories..."
mkdir -p fastapi_app/uploads fastapi_app/processed fastapi_app/results fastapi_app/static
touch fastapi_app/uploads/.gitkeep fastapi_app/processed/.gitkeep fastapi_app/results/.gitkeep

echo "🔍 Checking Tesseract OCR installation..."
if command -v tesseract &> /dev/null; then
    echo "✅ Tesseract is installed"
    tesseract --version
else
    echo "⚠️  Tesseract OCR not found!"
    echo "Please install Tesseract with Hindi language support:"
    echo "  macOS: brew install tesseract tesseract-lang"
    echo "  Ubuntu: sudo apt-get install tesseract-ocr tesseract-ocr-hin"
    echo "  Windows: Download from https://github.com/UB-Mannheim/tesseract/wiki"
fi

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start the server:"
echo "  1. Activate virtual environment: source venv/bin/activate"
echo "  2. Run: cd scripts && ./run.sh"
echo "  3. Open browser: http://localhost:8000/static/index.html"
echo ""
