"""Transport-neutral virtual tag events produced from the school model."""
from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Literal, TYPE_CHECKING

if TYPE_CHECKING:
    from .model import SchoolSimulation


@dataclass(frozen=True)
class TagEvent:
    tag_id: str
    simulation_second: int
    phase: Literal["lesson", "break"]
    floor_id: int | None
    zone_id: str | None
    source: Literal["simulation"]
    status: Literal["inside", "waiting", "moving"]
    transition: dict[str, str] | None = None

    def as_dict(self) -> dict:
        result = asdict(self)
        if self.transition is None:
            result.pop("transition")
        return result


class TagEventAdapter:
    """Convert model state without coupling the model to HTTP or a UI."""

    def snapshot(self, simulation: SchoolSimulation) -> dict:
        return {
            "type": "tag.snapshot",
            "simulation_second": simulation.seconds,
            "phase": simulation.phase,
            "phase_remaining_seconds": simulation.phase_remaining,
            "source": "simulation",
            "tags": [self._event(simulation, person).as_dict()
                     for person in simulation.people],
        }

    def _event(self, simulation: SchoolSimulation, person) -> TagEvent:
        movement = simulation.last_transitions.get(person.id)
        if movement is not None:
            source, destination, kind = movement
            # A stair is between floors and is deliberately not an occupied zone.
            floor_id = None if kind == "stair" else simulation.model.zones[destination].floor
            return TagEvent(
                tag_id=person.id,
                simulation_second=simulation.seconds,
                phase=simulation.phase,
                floor_id=floor_id,
                zone_id=None,
                source="simulation",
                status="moving",
                transition={"from": source, "to": destination, "kind": kind},
            )

        return TagEvent(
            tag_id=person.id,
            simulation_second=simulation.seconds,
            phase=simulation.phase,
            floor_id=simulation.model.zones[person.zone].floor,
            zone_id=person.zone,
            source="simulation",
            status="inside" if person.zone == person.destination else "waiting",
        )
