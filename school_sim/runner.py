"""JSON Lines runner for the virtual tag simulation."""
from __future__ import annotations

import argparse
import json
import time

from .events import TagEventAdapter
from .model import SchoolSimulation


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Stream virtual school tag snapshots")
    parser.add_argument("--seed", type=int, default=42,
                        help="seed for reproducible breaks and destinations")
    parser.add_argument("--speed", type=int, choices=(1, 4, 10), default=1,
                        help="simulated seconds per real second")
    parser.add_argument("--duration", type=int, default=60,
                        help="number of simulated seconds to emit")
    parser.add_argument("--start-at-break", action="store_true",
                        help="skip the initial 40-minute lesson before streaming")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.duration < 0:
        raise SystemExit("--duration must be non-negative")

    simulation = SchoolSimulation(seed=args.seed)
    adapter = TagEventAdapter()
    if args.start_at_break:
        simulation.run(40 * 60)

    delay = 1 / args.speed
    try:
        for _ in range(args.duration):
            simulation.step()
            print(json.dumps(adapter.snapshot(simulation), ensure_ascii=False), flush=True)
            time.sleep(delay)
    except KeyboardInterrupt:
        return 130
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
