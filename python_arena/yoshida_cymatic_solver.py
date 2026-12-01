"""Numerical reference routines used to sanity-check selected client calculations."""
from __future__ import annotations
import math

W1 = 1.0 / (2.0 - 2.0 ** (1.0 / 3.0))
W0 = -2.0 ** (1.0 / 3.0) / (2.0 - 2.0 ** (1.0 / 3.0))


def acceleration(position, velocity, bodies, gravitational_constant=1.0, softening=1e-8):
    ax = ay = 0.0
    x, y = position
    vx, vy = velocity
    for bx, by, mass in bodies:
        dx, dy = bx - x, by - y
        r2 = dx * dx + dy * dy + softening
        inv_r3 = 1.0 / (r2 * math.sqrt(r2))
        ax += gravitational_constant * mass * dx * inv_r3
        ay += gravitational_constant * mass * dy * inv_r3
    return ax, ay


def leapfrog(position, velocity, bodies, dt):
    x, y = position
    vx, vy = velocity
    ax, ay = acceleration((x, y), (vx, vy), bodies)
    vx += 0.5 * dt * ax
    vy += 0.5 * dt * ay
    x += dt * vx
    y += dt * vy
    ax, ay = acceleration((x, y), (vx, vy), bodies)
    vx += 0.5 * dt * ax
    vy += 0.5 * dt * ay
    return (x, y), (vx, vy)


def yoshida_step(position, velocity, bodies, dt):
    for weight in (W1, W0, W1):
        position, velocity = leapfrog(position, velocity, bodies, weight * dt)
    return position, velocity


def chladni_mode(x, y, n=3, m=4, phase=0.0):
    return (math.cos(n * 2 * math.pi * x) * math.cos(m * 2 * math.pi * y + phase)
            - 0.72 * math.cos(m * 2 * math.pi * x) * math.cos(n * 2 * math.pi * y - phase))


def chladni_gradient(x, y, n=3, m=4, phase=0.0, eps=1e-5):
    dx = (chladni_mode(x + eps, y, n, m, phase) - chladni_mode(x - eps, y, n, m, phase)) / (2 * eps)
    dy = (chladni_mode(x, y + eps, n, m, phase) - chladni_mode(x, y - eps, n, m, phase)) / (2 * eps)
    return dx, dy


def energy(position, velocity, bodies, gravitational_constant=1.0):
    kinetic = 0.5 * (velocity[0] ** 2 + velocity[1] ** 2)
    potential = 0.0
    for bx, by, mass in bodies:
        radius = max(1e-9, math.hypot(position[0] - bx, position[1] - by))
        potential -= gravitational_constant * mass / radius
    return kinetic + potential
