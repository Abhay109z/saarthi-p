import os
import json
from pathlib import Path
from typing import Dict, List
from datetime import datetime

try:
    import openpyxl
    from openpyxl.styles import Font, Alignment
    OPENPYXL_AVAILABLE = True
except ImportError:
    OPENPYXL_AVAILABLE = False

try:
    from reportlab.lib.pagesizes import letter, A4
    from reportlab.pdfgen import canvas
    from reportlab.lib.units import inch
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False


def ensure_directories():
    dirs = ['uploads', 'processed', 'results']
    for dir_name in dirs:
        Path(dir_name).mkdir(exist_ok=True)
        gitkeep = Path(dir_name) / '.gitkeep'
        if not gitkeep.exists():
            gitkeep.touch()


def get_file_extension(filename: str) -> str:
    return Path(filename).suffix.lower()


def is_image_file(filename: str) -> bool:
    valid_extensions = ['.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.tif', '.webp']
    return get_file_extension(filename) in valid_extensions


def save_text_to_file(text: str, output_path: str):
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(text)


def export_to_json(data: Dict, output_path: str):
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def export_to_excel(data: Dict, output_path: str):
    if not OPENPYXL_AVAILABLE:
        raise ImportError("openpyxl is required for Excel export. Install with: pip install openpyxl")
    
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "OCR Result"
    
    headers = ['Field', 'Value']
    ws.append(headers)
    
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.alignment = Alignment(horizontal='center')
    
    ws.append(['Filename', data.get('filename', '')])
    ws.append(['Document Type', data.get('document_type', '')])
    ws.append(['Confidence', f"{data.get('confidence', 0):.2f}%"])
    ws.append(['OCR Method', data.get('ocr_method', '')])
    ws.append(['Word Count', data.get('word_count', 0)])
    ws.append(['Processing Time', f"{data.get('processing_time', 0):.2f}s"])
    ws.append(['Created At', data.get('created_at', '')])
    ws.append([])
    ws.append(['Extracted Text'])
    ws.append([data.get('extracted_text', '')])
    
    ws.column_dimensions['A'].width = 20
    ws.column_dimensions['B'].width = 80
    
    wb.save(output_path)


def export_to_pdf(data: Dict, output_path: str):
    if not REPORTLAB_AVAILABLE:
        raise ImportError("reportlab is required for PDF export. Install with: pip install reportlab")
    
    c = canvas.Canvas(output_path, pagesize=A4)
    width, height = A4
    
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, "Hindi OCR Extraction Result")
    
    y_position = height - 100
    
    c.setFont("Helvetica", 10)
    metadata = [
        f"Filename: {data.get('filename', 'N/A')}",
        f"Document Type: {data.get('document_type', 'N/A')}",
        f"Confidence: {data.get('confidence', 0):.2f}%",
        f"OCR Method: {data.get('ocr_method', 'N/A')}",
        f"Word Count: {data.get('word_count', 0)}",
        f"Processing Time: {data.get('processing_time', 0):.2f}s",
        f"Created At: {data.get('created_at', 'N/A')}",
    ]
    
    for line in metadata:
        c.drawString(50, y_position, line)
        y_position -= 20
    
    y_position -= 20
    
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y_position, "Extracted Text:")
    y_position -= 20
    
    c.setFont("Helvetica", 10)
    text = data.get('extracted_text', '')
    
    lines = text.split('\n')
    for line in lines:
        words = line.split()
        current_line = ""
        for word in words:
            test_line = current_line + " " + word if current_line else word
            if c.stringWidth(test_line, "Helvetica", 10) < width - 100:
                current_line = test_line
            else:
                if current_line:
                    c.drawString(50, y_position, current_line)
                    y_position -= 15
                    if y_position < 50:
                        c.showPage()
                        y_position = height - 50
                current_line = word
        
        if current_line:
            c.drawString(50, y_position, current_line)
            y_position -= 15
        
        if y_position < 50:
            c.showPage()
            y_position = height - 50
    
    c.save()


def get_export_path(result_id: int, format: str, base_dir: str = 'results') -> str:
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"result_{result_id}_{timestamp}.{format}"
    return os.path.join(base_dir, filename)
