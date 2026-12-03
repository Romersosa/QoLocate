"""Metro Manila city adjacency map for commute-based scoring."""

from collections import deque
from typing import Optional

# Geographic adjacency for the 17 Metro Manila cities/municipalities
ADJACENT_CITIES = {
    "Caloocan": ["Malabon", "Navotas", "Valenzuela", "Quezon City"],
    "Las Piñas": ["Parañaque", "Muntinlupa"],
    "Makati": ["Mandaluyong", "Pasig", "Taguig", "Manila", "Parañaque", "San Juan", "Pateros"],
    "Malabon": ["Caloocan", "Navotas", "Valenzuela"],
    "Mandaluyong": ["Makati", "Pasig", "Quezon City", "San Juan", "Manila"],
    "Manila": ["Makati", "Mandaluyong", "Pasay", "Quezon City", "San Juan", "Caloocan", "Navotas"],
    "Marikina": ["Quezon City", "Pasig"],
    "Muntinlupa": ["Las Piñas", "Parañaque", "Taguig"],
    "Navotas": ["Caloocan", "Malabon", "Manila"],
    "Parañaque": ["Las Piñas", "Makati", "Muntinlupa", "Pasay", "Taguig"],
    "Pasay": ["Makati", "Manila", "Parañaque", "Taguig"],
    "Pasig": ["Makati", "Mandaluyong", "Marikina", "Quezon City", "Taguig", "Pateros", "San Juan"],
    "Quezon City": ["Caloocan", "Mandaluyong", "Manila", "Marikina", "Pasig", "San Juan", "Valenzuela"],
    "San Juan": ["Makati", "Mandaluyong", "Manila", "Pasig", "Quezon City"],
    "Taguig": ["Makati", "Muntinlupa", "Parañaque", "Pasay", "Pasig", "Pateros"],
    "Valenzuela": ["Caloocan", "Malabon", "Quezon City"],
    "Pateros": ["Makati", "Pasig", "Taguig"],
}


def get_distance_hops(city_a: str, city_b: str) -> Optional[int]:
    """BFS shortest path between two Metro Manila cities. Returns hop count or None if not found."""
    if city_a == city_b:
        return 0
    if city_a not in ADJACENT_CITIES or city_b not in ADJACENT_CITIES:
        return None

    visited = {city_a}
    queue = deque([(city_a, 0)])

    while queue:
        current, hops = queue.popleft()
        for neighbor in ADJACENT_CITIES.get(current, []):
            if neighbor == city_b:
                return hops + 1
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append((neighbor, hops + 1))

    return None
