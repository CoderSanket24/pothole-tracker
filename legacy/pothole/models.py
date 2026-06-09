from django.db import models


class PotholeReport(models.Model):
    image = models.ImageField(upload_to='uploads/images/', null=True, blank=True)
    video = models.FileField(upload_to='uploads/videos/', null=True, blank=True)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    address = models.TextField(null=True, blank=True)
    area = models.CharField(max_length=100, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    notified = models.BooleanField(default=False)

class Pothole(models.Model):
    depth = models.FloatField()
    height = models.FloatField()
    width = models.FloatField()
    latitude = models.FloatField()
    longitude = models.FloatField()
    alert_level = models.CharField(max_length=10)  # 'red', 'yellow', 'green'
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Pothole {self.id} - {self.alert_level}"