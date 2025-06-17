from django.shortcuts import render, redirect
from django.http import HttpResponse
from .forms import PotholeReportForm
from .utils import reverse_geocode, classify_pothole
from django.core.mail import send_mail
from django.conf import settings
from .nagarsevak_data import nagarsevak_info
from .forms import PotholeForm
from .utils import classify_pothole
from .models import Pothole
from django.shortcuts import get_object_or_404
from ultralytics import YOLO
from django.core.files.storage import default_storage
import os
from datetime import datetime
from pymongo import MongoClient
import shutil


client = MongoClient("mongodb://localhost:27017/")
db = client["pothole_db"]
collection = db["pothole_reports"]

model = YOLO("yolov8/model1_50epoch.pt")

def home(request):
    return render(request, 'home.html')

def index(request):
    return render(request, 'index.html')

def mobile_view(request):
    if request.method == 'POST':
        mobile = request.POST.get('mobile')
        otp = request.POST.get('otp')
        if otp == '1234' and mobile == '9167013874':
            return redirect('report')
    return render(request, 'mobile_verification.html')

def email_login(request):
    if request.method == 'POST':
        email = request.POST.get('email')
        password = request.POST.get('password')
        if email == 'sanket.botre24@vit.edu' and password == 'password123':
            return redirect('officer_dashboard')
        else:
            return render(request, 'email_login.html', {'error': 'Invalid email or password.'})
    return render(request, 'email_login.html')

def officer_dashboard(request):
    # Fetch all detection reports from MongoDB
    reports = list(collection.find())  # newest first

    # Adjust path for template rendering
    for report in reports:
        # Show only filename from full path (optional, depends on media setup)
        if "annotated_image_path" in report:
            report["annotated_image"] = settings.MEDIA_URL + report["annotated_image_path"]

    return render(request, "officer_dashboard.html", {"reports": reports})

def report_view(request):
    if request.method == 'POST':
        form = PotholeReportForm(request.POST, request.FILES)
        if form.is_valid():
            report = form.save(commit=False)
            lat = form.cleaned_data['latitude']
            lon = form.cleaned_data['longitude']
            report.latitude = lat
            report.longitude = lon
            
            address, area = reverse_geocode(lat, lon)  # Assuming area is something like 'Kothrud', 'Hadapsar'
            report.address = address
            report.area = area
            print(f"Address: {address}, Area: {area}")
            print(f"Latitude: {lat}, Longitude: {lon}")

            uploaded_file = request.FILES['image']
            image_path = default_storage.save(f"media_images/{uploaded_file.name}", uploaded_file)
            abs_image_path = default_storage.path(image_path)

            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            output_folder = f"predict_{timestamp}"
            output_dir = os.path.join("runs", "detect", output_folder)

            results = model.predict(
            source=abs_image_path,
            save=True,
            project="runs/detect",
            name=output_folder
            )

            # Move prediction output to media folder so Django can serve it
            media_output_dir = os.path.join('media', "runs", "detect", output_folder)
            os.makedirs(os.path.dirname(media_output_dir), exist_ok=True)
            shutil.move(output_dir, media_output_dir)


            # Final web-accessible path
            saved_filename = os.path.basename(image_path)
            predicted_filename = os.path.splitext(saved_filename)[0] + ".jpg"
            output_image_path = os.path.join("runs", "detect", output_folder, predicted_filename)

            document = {
            "original_image_path": image_path,
            "annotated_image_path": output_image_path,
            "latitude": lat,
            "longitude": lon,
            "area": area,
            }

            collection.insert_one(document)
            print("Saved to MongoDB")

            if len(results[0].boxes) > 0:
                    print(" Pothole detected!")
                    if area is None:
                            area = "none"
                    if area:
                        
                        nagarsevak = nagarsevak_info.get(area.lower())  # assuming keys in lowercase

                        if nagarsevak:
                            subject = f"Pothole Reported in {area}"
                            message = f"""Dear {'sanket'},

                                    A pothole has been reported in your area.

                                    📍 Address:
                                    {address} 

                                    📌 Google Maps: https://www.google.com/maps?q={lat},{lon}

                                    Best regards,
                                    Pothole Detection System
                                    """
                            try:
                                    send_mail(subject, message, 'sanketbotre24@gmail.com', [nagarsevak['email']], fail_silently=False)
                                    report.notified = True
                            except Exception as e:
                                print(f"Error sending email: {e}")
                                report.notified = False
            else:
                print("❌ No pothole detected.")
                report.notified = False
            report.save()
            return redirect('success')
    else:
        form = PotholeReportForm()
    return render(request, 'report.html', {'form': form})


def success_view(request):
    return render(request, 'success.html')

def pothole_detail(request, pk):
    pothole = get_object_or_404(Pothole, pk=pk)
    return render(request, 'pothole/pothole_detail.html', {'pothole': pothole})

def pothole_create(request):
    if request.method == 'POST':
        form = PotholeForm(request.POST)
        if form.is_valid():
            pothole = form.save(commit=False)
            pothole.alert_level = classify_pothole(pothole.depth, pothole.height, pothole.width)
            pothole.save()
            return render(request, 'success.html')
    else:
        form = PotholeForm()
    return render(request, 'success.html', {'form': form})