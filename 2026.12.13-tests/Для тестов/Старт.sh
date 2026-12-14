#!/usr/bin/env bash
set -eu
here="$(cd -- "$(dirname -- "$0")" && pwd)"
if [[ ! -t 1 && -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" && -x /usr/bin/konsole ]]; then
    exec /usr/bin/konsole --hold -e /bin/bash "$here/Старт.sh"
fi
python="$HOME/.platformio/penv/bin/python"
if [[ ! -x "$python" ]]; then
    echo "Не найден Python из PlatformIO в $python"
    exit 1
fi
port=/dev/serial/by-id/usb-Silicon_Labs_CP2102_USB_to_UART_Bridge_Controller_0001-if00-port0
echo "Сбор по USB · Общежитие"
echo "Оставь окно открытым до конца сбора. Для остановки нажми Ctrl+C."
if [[ ! -e "$port" ]]; then
    echo "Плата пока не видна. Подключи ESP32 по USB."
fi
exec "$python" "$here/../backend/server.py" --site dorm --port "$port" --open
