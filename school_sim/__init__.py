"""Standalone school movement simulation aligned with the graphical source."""
from .model import SchoolModel, SchoolSimulation, Person, Transition, DEFAULT_POPULATION
from .events import TagEvent, TagEventAdapter

__all__ = [
    "SchoolModel", "SchoolSimulation", "Person", "Transition", "DEFAULT_POPULATION",
    "TagEvent", "TagEventAdapter",
]
