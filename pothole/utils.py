import requests

def reverse_geocode(lat, lon):
    url = "https://nominatim.openstreetmap.org/reverse"
    params = {'lat': lat, 'lon': lon, 'format': 'json', 'zoom': 18}
    headers = {'User-Agent': 'pothole-detection-app'}
    response = requests.get(url, params=params, headers=headers)
    if response.status_code == 200:
        data = response.json()
        address = data.get('display_name', '')
        area = data.get('address', {}).get('suburb') or data.get('address', {}).get('locality')
        return address, area
    return "", ""

def classify_pothole(height, width, depth=None):
    # Example thresholds
    if height > 20 or width > 30:
        return "High Alert"
    elif height > 10 or width > 15:
        return "Medium Alert"
    else:
        return "Low Alert"