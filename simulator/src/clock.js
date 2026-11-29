export class SimulationClock {
  constructor(engine, { speed = 1, realMillisecondsPerVirtualMinute = 1000 } = {}) {
    this.engine = engine;
    this.speed = speed;
    this.realMillisecondsPerVirtualMinute = realMillisecondsPerVirtualMinute;
    this.timer = null;
  }

  get running() {
    return this.timer !== null;
  }

  start() {
    if (this.running) return;
    this.timer = setInterval(() => this.engine.tick(), this.#interval());
  }

  pause() {
    if (!this.running) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  setSpeed(speed) {
    const value = Number(speed);
    if (![1, 4, 10].includes(value)) throw new Error("speed must be 1, 4 or 10");
    const wasRunning = this.running;
    this.pause();
    this.speed = value;
    if (wasRunning) this.start();
  }

  state() {
    return {
      ...this.engine.state(),
      running: this.running,
      speed: this.speed,
      tick_interval_ms: this.#interval()
    };
  }

  #interval() {
    return this.realMillisecondsPerVirtualMinute / this.speed;
  }
}
