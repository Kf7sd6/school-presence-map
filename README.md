# School Presence Map

В репозитории находятся две независимые части:

- существующий статический интерфейс карты — `index.html`, `app.js`, `styles.css`;
- серверный прототип виртуальных меток — каталог `simulator`.

Симулятор не импортирует код интерфейса и не использует SVG-координаты. Он отдаёт
положения в метрах через REST и WebSocket, поэтому в будущем его можно заменить
адаптером реальных меток с тем же контрактом.

## Быстрый запуск симулятора

```bash
npm install
npm run simulator
```

- REST: `http://localhost:8080/api/v1/tags`
- WebSocket: `ws://localhost:8080/ws/v1/tags`
- документация: [`simulator/README.md`](simulator/README.md)
- план и границы итерации: [`docs/SIMULATOR_PLAN.md`](docs/SIMULATOR_PLAN.md)

## Тесты

```bash
npm test
```
