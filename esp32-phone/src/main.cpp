#include <Arduino.h>
#include <WiFi.h>
#include <esp_wifi.h>
#include <WebServer.h>
#include <Preferences.h>
#include "matcher.h"
#include "cloud.h"

namespace {
constexpr char ssid[] = "ESP32-Rooms";
constexpr int capacity = 24;
constexpr uint32_t period = 5000;
Room rooms[capacity], incoming[capacity];
int roomCount = 0, expected = 0, received = 0, result = -1, found = 0;
uint32_t boot, seq = 0, started, completed;
bool scanning = false;
wifi_ap_record_t records[96];
QueueHandle_t scanDone;
TaskHandle_t scanner;

void scanWorker(void *) {
    wifi_scan_config_t config{};
    config.show_hidden = true;
    config.scan_type = WIFI_SCAN_TYPE_PASSIVE;
    config.scan_time.passive = 180;
    config.home_chan_dwell_time = 50;
    for (;;) {
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
        WiFi.scanDelete();
        uint16_t count = 0, limit = 0;
        int n = -2;
        esp_err_t err = esp_wifi_scan_start(&config, true);
        if (err == ESP_OK) err = esp_wifi_scan_get_ap_num(&count);
        if (err == ESP_OK && count) {
            limit = count > 96 ? 96 : count;
            memset(records, 0, sizeof(records));
            err = esp_wifi_scan_get_ap_records(&limit, records);
            if (err == ESP_OK && limit && records[0].primary) n = limit;
        }
        if (n < 0) {
            vTaskDelay(pdMS_TO_TICKS(100));
            int cached = WiFi.scanComplete();
            Serial.printf("SCAN err=%d count=%d limit=%d cached=%d heap=%u\n",
                          err, count, limit, cached, ESP.getFreeHeap());
            if (cached > 0) {
                n = min(cached, 96);
                for (int i=0; i<n; ++i)
                    records[i] = *static_cast<wifi_ap_record_t*>(WiFi.getScanInfoByIndex(i));
            } else if (count == 0 && err == ESP_OK) n = 0;
            esp_wifi_clear_ap_list();
        }
        xQueueSend(scanDone, &n, portMAX_DELAY);
    }
}
String session = "0", scanSession;
WebServer web(80);
Preferences prefs;

const char page[] PROGMEM = R"HTML(<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Где я?</title><style>body{font:18px system-ui;margin:12vh auto;max-width:420px;padding:24px;color:#182641;background:#f2f4f7}h1{font-size:32px;overflow-wrap:anywhere}p{color:#465977}</style>
<div>ESP32 · Текущая комната</div><h1 id="room">Ожидание…</h1><p id="info"></p>
<script>
async function poll(){
 const title=document.getElementById('room'),info=document.getElementById('info')
 try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000)
  const r=await fetch('/status',{cache:'no-store',signal:c.signal})
  const [rooms,seq,points,age,name]=(await r.text()).split('\n')
  clearTimeout(timer)
  title.textContent=+rooms<2?'Нет модели комнат':!+seq?'Идёт сканирование':+age>15?'Нет свежих данных':name||'Комната не определена'
  info.textContent=+rooms<2?'Запишите минимум две комнаты на ноутбуке и передайте модель по USB.':
    'Комнат в модели: '+rooms+' · '+(+points<0?'Ошибка скана':'Точек: '+points)+' · '+age+' с назад'
 }catch{title.textContent='Нет связи с платой';info.textContent='Проверьте подключение к ESP32-Rooms'}
 setTimeout(poll,1500)
}
poll()
</script></html>)HTML";

bool decodeRoom(const String &line, Room &r) {
    if (line.length() != 1 + 2 * sizeof(Room)) return false;
    auto bytes = reinterpret_cast<uint8_t*>(&r);
    for (size_t i = 0; i < sizeof(Room); ++i) {
        char hex[] = {line[1+2*i], line[2+2*i], 0};
        if (!isxdigit(hex[0]) || !isxdigit(hex[1])) return false;
        bytes[i] = strtol(hex, nullptr, 16);
    }
    return r.name[0] && !r.name[80] && r.count >= 3 && r.count <= 16;
}

void command(const String &line) {
    if (line.startsWith("S ") && (line.length() == 34 || line == "S 0")) {
        for (size_t i=2; i<line.length(); ++i) if (!isxdigit(line[i])) return;
        session = line.substring(2);
        return;
    }
    if (line.startsWith("BEGIN ")) {
        expected = line.substring(6).toInt();
        received = 0;
        if (expected >= 2 && expected <= capacity) { Serial.println("READY"); return; }
    } else if (line.startsWith("R") && received < expected && received < capacity
               && decodeRoom(line, incoming[received])) {
        Serial.printf("ROW %d\n", ++received);
        return;
    } else if (line == "END" && received >= 2 && received == expected) {
        size_t size = received * sizeof(Room);
        if (prefs.putBytes("model1", incoming, size) == size) {
            memcpy(rooms, incoming, size);
            roomCount = received;
            result = -1;
            expected = 0;
            Serial.println("SAVED");
            return;
        }
    }
    expected = 0;
    Serial.println("ERROR");
}

void serialInput() {
    static String line;
    while (Serial.available()) {
        char c = Serial.read();
        if (c == '\n') {
            command(line);
            line = "";
        } else if (c != '\r' && line.length() < 400) line += c;
    }
}

void finishScan(int count) {
    found = count;
    completed = millis();
    Point scan[96];
    int size = constrain(count, 0, 96);
    Serial.printf("{\"session\":\"%s\",\"boot\":%u,\"seq\":%u,\"ms\":%u,\"found\":%d,\"points\":[",
                  scanSession.c_str(), boot, ++seq, started, count);
    for (int i=0; i<size; ++i) {
        const auto &ap = records[i];
        memcpy(scan[i].mac, ap.bssid, 6);
        scan[i].dbm = ap.rssi;
        Serial.printf("%s[\"" MACSTR "\",%d,%d]", i ? "," : "", MAC2STR(ap.bssid),
                      int(ap.rssi), int(ap.primary));
    }
    Serial.println("]}");
    result = predict(rooms, roomCount, scan, size);

    if (reports) {
        Report report = {"", -128, millis()};
        if (result >= 0) {
            const Room &room = rooms[result];
            strlcpy(report.zone, room.name, sizeof(report.zone));
            for (int j=0; j<room.count; ++j)
                for (int i=0; i<size; ++i)
                    if (!memcmp(room.points[j].mac,scan[i].mac,6) && scan[i].dbm > report.rssi)
                        report.rssi=scan[i].dbm;
        }
        xQueueOverwrite(reports,&report);
    }
    scanning = false;
}
}

void setup() {
    Serial.setRxBufferSize(1024);
    Serial.begin(115200);
    prefs.begin("rooms", false);
    size_t size = prefs.getBytesLength("model1");
    if (size && size <= sizeof(rooms) && size % sizeof(Room) == 0 &&
        prefs.getBytes("model1", rooms, size) == size) roomCount = size / sizeof(Room);
    WiFi.persistent(false);
    WiFi.mode(WIFI_AP_STA);
    WiFi.setSleep(false);
    if (!WiFi.softAP(ssid, password)) Serial.println("AP FAILED");
    boot = esp_random();
    web.on("/", [](){web.send_P(200, "text/html; charset=utf-8", page);});
    web.on("/status", [](){
        String body = String(roomCount) + "\n" + seq + "\n" + found + "\n"
                    + (millis()-completed)/1000 + "\n";
        if (result >= 0) body += rooms[result].name;
        web.sendHeader("Cache-Control", "no-store");
        web.send(200, "text/plain; charset=utf-8", body);
    });
    scanDone = xQueueCreate(1, sizeof(int));
    if (!scanDone || xTaskCreate(scanWorker, "scan", 4096, nullptr, 1, &scanner) != pdPASS)
        ESP.restart();
    web.begin();
    if (hotspot[0]) {
        reports = xQueueCreate(1,sizeof(Report));
        if (!reports || xTaskCreate(sender,"cloud",12288,nullptr,1,nullptr)!=pdPASS)
            Serial.println("CLOUD startup failed");
    }
    Serial.println(WiFi.softAPIP());
}

void loop() {
    serialInput();
    web.handleClient();
    if (scanning) {
        int count;
        if (xQueueReceive(scanDone, &count, 0) == pdTRUE) finishScan(count);
    } else if (!seq || millis() - started >= period) {
        started = millis();
        scanSession = session;
        scanning = true;
        xTaskNotifyGive(scanner);
    }
    delay(2);
}
