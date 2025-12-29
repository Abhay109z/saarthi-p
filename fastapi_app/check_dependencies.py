#!/usr/bin/env python3

import sys

missing = []
optional_missing = []

required = {
    'fastapi': 'fastapi',
    'uvicorn': 'uvicorn',
    'cv2': 'opencv-python',
    'PIL': 'Pillow',
    'numpy': 'numpy',
    'pytesseract': 'pytesseract',
    'sqlalchemy': 'sqlalchemy',
}

optional = {
    'paddleocr': 'paddleocr',
    'skimage': 'scikit-image',
    'openpyxl': 'openpyxl',
    'reportlab': 'reportlab',
}

print("Checking dependencies...\n")

for module, package in required.items():
    try:
        __import__(module)
        print(f"✅ {package}")
    except ImportError:
        print(f"❌ {package} - MISSING")
        missing.append(package)

print("\nOptional dependencies:")
for module, package in optional.items():
    try:
        __import__(module)
        print(f"✅ {package}")
    except ImportError:
        print(f"⚠️  {package} - Optional (not critical)")
        optional_missing.append(package)

print("\n" + "="*50)
if missing:
    print(f"\n❌ Missing required dependencies: {', '.join(missing)}")
    print("\nInstall with:")
    print(f"pip install {' '.join(missing)}")
    sys.exit(1)
else:
    print("\n✅ All required dependencies are installed!")
    if optional_missing:
        print(f"\n⚠️  Optional dependencies missing: {', '.join(optional_missing)}")
        print("These are not critical but provide additional features.")
    sys.exit(0)
