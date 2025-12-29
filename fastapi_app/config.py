import os
from pathlib import Path

BASE_DIR = Path(__file__).parent
UPLOADS_DIR = BASE_DIR / "uploads"
PROCESSED_DIR = BASE_DIR / "processed"
RESULTS_DIR = BASE_DIR / "results"

UPLOADS_DIR.mkdir(exist_ok=True)
PROCESSED_DIR.mkdir(exist_ok=True)
RESULTS_DIR.mkdir(exist_ok=True)

TESSERACT_CONFIG = r'--oem 3 --psm 6 -l hin+eng'
TESSERACT_LANG = 'hin+eng'

DEFAULT_DPI = 300
MIN_IMAGE_WIDTH = 1000
MIN_IMAGE_HEIGHT = 1000

USE_PADDLEOCR = True
PADDLEOCR_LANG = 'hi'
PADDLEOCR_USE_GPU = False

ENABLE_DENOISE = True
ENABLE_DESKEW = True
ENABLE_ENHANCEMENT = True
ENABLE_CROP = False

DATABASE_PATH = BASE_DIR / "ocr_results.db"

API_HOST = os.getenv("API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("API_PORT", 8000))
MAX_UPLOAD_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.tif', '.webp'}

HIGH_CONFIDENCE = 70
MEDIUM_CONFIDENCE = 50
LOW_CONFIDENCE = 0

DOCUMENT_TYPES = [
    'general',
    'FIR',
    'witness_statement',
    'court_order',
    'field_report'
]

EXPORT_FORMATS = ['json', 'excel', 'pdf', 'txt']
