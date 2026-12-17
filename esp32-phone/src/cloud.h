#pragma once
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include "private.h"
#include "roots.h"

struct Report {
    char zone[81];
    int rssi;
    uint32_t timestamp;
};
static QueueHandle_t reports;
static void sender(void*) {
    WiFi.setAutoReconnect(true);
    WiFi.begin(hotspot, hotspotPassword);
    configTime(0,0,"pool.ntp.org","time.google.com");
    const uint64_t chip = ESP.getEfuseMac();
    char id[24];
    snprintf(id,sizeof(id),"ESP-%012llX",(unsigned long long)chip);
    Serial.printf("TAG %s\n",id);
    uint32_t attempt = millis();
    for (;;) {
        Report r;
        if (!WiFi.isConnected()) {
            if (millis()-attempt > 20000) {
                WiFi.reconnect();
                attempt = millis();
            }
            delay(1000);
            continue;
        }
        if (time(nullptr)<1700000000) {delay(1000);continue;}
        if (!xQueueReceive(reports,&r,pdMS_TO_TICKS(1000)) || millis()-r.timestamp>15000) continue;
        String zone="null";
        for (const char* name : {"826","917","Коридор А1","Коридор А2"})
            if (!strcmp(name,r.zone)) zone=String("\"")+name+"\"";
        String json=String("{\"id\":\"")+id+"\",\"zone\":"+zone+",\"rssi\":"+
                    (r.rssi==-128 ? String("null") : String(r.rssi))+"}";
        WiFiClientSecure tls;
        tls.setCACert(roots);
        HTTPClient http;
        http.setTimeout(15000);
        if (http.begin(tls,"https://school-presence-map.onrender.com/api/events")) {
            http.addHeader("Authorization",String("Bearer ")+uploadKey);
            http.addHeader("Content-Type","application/json");
            int code=http.POST(json);
            Serial.printf("CLOUD %d %s\n",code,zone.c_str());
            http.end();
        }
        delay(4000);
    }
}
