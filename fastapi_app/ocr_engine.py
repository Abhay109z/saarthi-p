
import pytesseract
import cv2
import numpy as np
from typing import Dict, List, Optional, Tuple
import logging
from pathlib import Path
import json

try:
    from paddleocr import PaddleOCR
    PADDLEOCR_AVAILABLE = True
except ImportError:
    PADDLEOCR_AVAILABLE = False
    logging.warning("PaddleOCR not available. Install with: pip install paddleocr")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class HindiOCREngine:
    
    def __init__(self, use_paddle: bool = True):
        self.use_paddle = use_paddle and PADDLEOCR_AVAILABLE
        
        if self.use_paddle:
            try:
                self.paddle_ocr = PaddleOCR(
                    use_angle_cls=True,
                    lang='hi',
                    use_gpu=False
                )
                logger.info("PaddleOCR initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize PaddleOCR: {e}")
                self.use_paddle = False
        
        self.tesseract_config = r'--oem 3 --psm 6 -l hin+eng'
        
        logger.info(f"OCR Engine initialized (PaddleOCR: {self.use_paddle})")
    
    def extract_text(self, image_path: str, method: str = 'auto') -> Dict:
        image = cv2.imread(image_path)
        if image is None:
            raise ValueError(f"Could not load image: {image_path}")
        
        results = {}
        
        if method == 'auto':
            tesseract_result = self._extract_tesseract(image)
            if self.use_paddle:
                paddle_result = self._extract_paddle(image)
                if paddle_result.get('confidence', 0) > tesseract_result.get('confidence', 0):
                    results = paddle_result
                    results['method'] = 'paddle'
                else:
                    results = tesseract_result
                    results['method'] = 'tesseract'
            else:
                results = tesseract_result
                results['method'] = 'tesseract'
        
        elif method == 'paddle' and self.use_paddle:
            results = self._extract_paddle(image)
            results['method'] = 'paddle'
        
        elif method == 'tesseract':
            results = self._extract_tesseract(image)
            results['method'] = 'tesseract'
        
        else:
            raise ValueError(f"Invalid method: {method}")
        
        results['image_path'] = image_path
        return results
    
    def _extract_tesseract(self, image: np.ndarray) -> Dict:
        try:
            from PIL import Image
            pil_image = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
            
            data = pytesseract.image_to_data(
                pil_image,
                lang='hin+eng',
                config=self.tesseract_config,
                output_type=pytesseract.Output.DICT
            )
            
            text = pytesseract.image_to_string(
                pil_image,
                lang='hin+eng',
                config=self.tesseract_config
            )
            
            confidences = [int(conf) for conf in data['conf'] if int(conf) > 0]
            avg_confidence = sum(confidences) / len(confidences) if confidences else 0
            
            words = []
            n_boxes = len(data['text'])
            for i in range(n_boxes):
                if int(data['conf'][i]) > 0:
                    words.append({
                        'text': data['text'][i],
                        'confidence': int(data['conf'][i]),
                        'bbox': {
                            'x': data['left'][i],
                            'y': data['top'][i],
                            'w': data['width'][i],
                            'h': data['height'][i]
                        }
                    })
            
            return {
                'text': text.strip(),
                'confidence': avg_confidence,
                'words': words,
                'word_count': len(words)
            }
        
        except Exception as e:
            logger.error(f"Tesseract OCR error: {e}")
            return {
                'text': '',
                'confidence': 0,
                'words': [],
                'word_count': 0,
                'error': str(e)
            }
    
    def _extract_paddle(self, image: np.ndarray) -> Dict:
        if not self.use_paddle:
            raise RuntimeError("PaddleOCR not available")
        
        try:
            rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            
            result = self.paddle_ocr.ocr(rgb_image, cls=True)
            
            if not result or not result[0]:
                return {
                    'text': '',
                    'confidence': 0,
                    'words': [],
                    'word_count': 0
                }
            
            text_lines = []
            words = []
            confidences = []
            
            for line in result[0]:
                if line:
                    text_info = line[1]
                    text = text_info[0]
                    confidence = text_info[1]
                    
                    text_lines.append(text)
                    confidences.append(confidence)
                    
                    bbox = line[0]
                    x_coords = [point[0] for point in bbox]
                    y_coords = [point[1] for point in bbox]
                    
                    words.append({
                        'text': text,
                        'confidence': round(confidence * 100, 2),
                        'bbox': {
                            'x': int(min(x_coords)),
                            'y': int(min(y_coords)),
                            'w': int(max(x_coords) - min(x_coords)),
                            'h': int(max(y_coords) - min(y_coords))
                        }
                    })
            
            full_text = '\n'.join(text_lines)
            avg_confidence = sum(confidences) / len(confidences) * 100 if confidences else 0
            
            return {
                'text': full_text,
                'confidence': round(avg_confidence, 2),
                'words': words,
                'word_count': len(words)
            }
        
        except Exception as e:
            logger.error(f"PaddleOCR error: {e}")
            return {
                'text': '',
                'confidence': 0,
                'words': [],
                'word_count': 0,
                'error': str(e)
            }
    
    def extract_structured_data(self, text: str, document_type: str = 'general') -> Dict:
        structured = {
            'raw_text': text,
            'document_type': document_type,
            'fields': {}
        }
        
        lines = text.split('\n')
        
        if document_type == 'FIR':
            structured['fields'] = self._extract_fir_fields(lines)
        
        elif document_type == 'witness_statement':
            structured['fields'] = self._extract_witness_fields(lines)
        
        elif document_type == 'court_order':
            structured['fields'] = self._extract_court_fields(lines)
        
        return structured
    
    def _extract_fir_fields(self, lines: List[str]) -> Dict:
        fields = {}
        
        keywords = {
            'fir_number': ['एफआईआर', 'FIR', 'संख्या'],
            'date': ['दिनांक', 'Date', 'तारीख'],
            'police_station': ['थाना', 'Police Station'],
            'complainant': ['शिकायतकर्ता', 'Complainant']
        }
        
        for i, line in enumerate(lines):
            line_lower = line.lower()
            for field, keywords_list in keywords.items():
                for keyword in keywords_list:
                    if keyword.lower() in line_lower:
                        if i + 1 < len(lines):
                            fields[field] = lines[i + 1].strip()
                        break
        
        return fields
    
    def _extract_witness_fields(self, lines: List[str]) -> Dict:
        return {'statement': '\n'.join(lines)}
    
    def _extract_court_fields(self, lines: List[str]) -> Dict:
        return {'order_text': '\n'.join(lines)}
