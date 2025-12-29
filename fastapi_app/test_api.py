import requests
import os
from pathlib import Path

API_BASE = "http://localhost:5000"

def test_health():
    print("Testing health endpoint...")
    response = requests.get(f"{API_BASE}/api/health")
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}\n")

def test_upload(image_path: str):
    print(f"Testing upload with {image_path}...")
    
    if not os.path.exists(image_path):
        print(f"❌ Image file not found: {image_path}")
        return
    
    with open(image_path, 'rb') as f:
        files = {'file': (os.path.basename(image_path), f, 'image/jpeg')}
        data = {
            'documentType': 'general',
            'enhance': 'true',
            'ocrMethod': 'tesseract'
        }
        
        response = requests.post(f"{API_BASE}/api/upload", files=files, data=data)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            print(f"✅ Success!")
            print(f"Job ID: {result.get('jobId')}")
            print(f"Message: {result.get('message')}")
            return result.get('jobId')
        else:
            print(f"❌ Error: {response.text}\n")
            return None

def test_get_results():
    print("Testing get all results...")
    response = requests.get(f"{API_BASE}/api/results")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        data = response.json()
        print(f"✅ Found {data.get('count', 0)} results\n")
    else:
        print(f"❌ Error: {response.text}\n")

def test_get_result(job_id: str):
    print(f"Testing get result {job_id}...")
    response = requests.get(f"{API_BASE}/api/results/{job_id}")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        result = response.json()
        print(f"✅ Success!\n")
        return True
    else:
        print(f"❌ Error: {response.text}\n")
        return False

def test_export(job_id: str, format: str = 'json'):
    print(f"Testing export result {job_id} as {format}...")
    response = requests.get(f"{API_BASE}/api/export/{job_id}?format={format}")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        print(f"✅ Export successful! Content-Type: {response.headers.get('content-type')}\n")
        return True
    else:
        print(f"❌ Error: {response.text}\n")
        return False

if __name__ == "__main__":
    print("🧪 Testing Hindi OCR API\n")
    print("=" * 50)
    
    test_health()
    
    test_get_results()
    
    print("=" * 50)
    print("✅ Testing complete!")
