from django.urls import path
from .views import report_view, success_view
from . import views


urlpatterns = [
    path('report/', report_view, name='report'),
    path('success/', success_view, name='success'),
    path('officer_dashboard/', views.officer_dashboard, name='officer_dashboard'),
    path('new/', views.pothole_create, name='pothole_create'),
    path('<int:pk>/', views.pothole_detail, name='pothole_detail'),
]
