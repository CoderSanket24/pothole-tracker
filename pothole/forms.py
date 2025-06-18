from django import forms
from .models import PotholeReport
from .models import Pothole


class PotholeReportForm(forms.ModelForm):
    latitude = forms.FloatField(widget=forms.HiddenInput())
    longitude = forms.FloatField(widget=forms.HiddenInput())

    class Meta:
        model = PotholeReport
        fields = ['image', 'latitude', 'longitude']

    def clean(self):
        cleaned_data = super().clean()
        image = cleaned_data.get("image")
        if not image:
            raise forms.ValidationError("Please upload an image.")
        return cleaned_data

class PotholeForm(forms.ModelForm):
    class Meta:
        model = Pothole
        fields = ['depth', 'height', 'width', 'latitude', 'longitude']