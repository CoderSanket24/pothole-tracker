package com.potholetracker.dto;

public record ReverseGeocodeResponse(String address, String areaName, boolean available) {}
