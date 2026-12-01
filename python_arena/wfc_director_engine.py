"""Deterministic procedural arena generator and lightweight skill metrics."""
from __future__ import annotations
import math
import random
from collections import deque


def generate_level(seed=3501, size=16, wall_probability=0.36):
    rng = random.Random(seed)
    start = (0, size // 2)
    goal = (size - 1, size // 2)
    grid = [[1 if rng.random() < wall_probability else 0 for _ in range(size)] for _ in range(size)]
    x, y = start
    grid[y][x] = 0
    path = [(x, y)]
    while (x, y) != goal:
        if x < goal[0] and (y == goal[1] or rng.random() < 0.68):
            x += 1
        elif y < goal[1]:
            y += 1
        elif y > goal[1]:
            y -= 1
        else:
            x += 1
        grid[y][x] = 0
        path.append((x, y))
    grid[start[1]][start[0]] = 2
    grid[goal[1]][goal[0]] = 3
    return {"seed": seed, "size": size, "grid": grid, "path": path, "solvable": reachable(grid, start, goal)}


def reachable(grid, start, goal):
    size = len(grid)
    queue = deque([start])
    seen = {start}
    while queue:
        x, y = queue.popleft()
        if (x, y) == goal:
            return True
        for dx, dy in ((0, 1), (1, 0), (0, -1), (-1, 0)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < size and 0 <= ny < size and grid[ny][nx] != 1 and (nx, ny) not in seen:
                seen.add((nx, ny))
                queue.append((nx, ny))
    return False


def fitts_throughput(distance, width, movement_seconds):
    difficulty = math.log2(max(1.0, distance / max(1.0, width) + 1.0))
    return difficulty / max(0.001, movement_seconds)


def hick_latency(choices, intercept=0.18, slope=0.12):
    return intercept + slope * math.log2(max(1, choices) + 1)


def adapt_difficulty(hit_rate, timing_variance, path_entropy):
    flow = max(0.0, min(1.0, 0.55 * hit_rate + 0.25 * (1.0 - timing_variance) + 0.20 * path_entropy))
    return {"flow_index": flow, "director_scale": 1.25 if flow < 0.45 else 0.78 if flow > 0.82 else 1.0}
