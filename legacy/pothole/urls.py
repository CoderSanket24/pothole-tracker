from django.urls import path
from .views import report_view, success_view
from . import views


urlpatterns = [
    path('', views.index, name='index'),
    path('index/', views.index, name='index'),
    path('email_login/', views.email_login, name='email_login'),
    path('report/', report_view, name='report'),
    path('success/', success_view, name='success'),
    path('officer_dashboard/', views.officer_dashboard, name='officer_dashboard'),
    path('home/', views.home, name='home'),
    path('mobile_verification/', views.mobile_view, name='mobile_verification'),
    path('new/', views.pothole_create, name='pothole_create'),
    path('<int:pk>/', views.pothole_detail, name='pothole_detail'),
]
