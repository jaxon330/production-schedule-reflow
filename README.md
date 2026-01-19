# Production Schedule Reflow

## Overview
This project implements a production schedule reflow algorithm for manufacturing work orders.
Given work orders, work centers, and constraints, it produces an updated schedule with changes
and explanations when disruptions occur.

## Demo Video
Loom demo (5-8 min): https://www.loom.com/share/209bea9c4e3a4ab4b3d9a1ef00deb1ac

## How to Run
```bash
npm install
npm start
```

## Algorithm Approach
- Topological sort for dependencies
- Greedy scheduling per work center
- Shift-aware work execution (pause/resume)
- Blocked time handling (maintenance windows + fixed maintenance work orders)

## Scenarios
- Scenario 1: Dependency + shift boundary pause/resume
- Scenario 2: WorkCenter maintenance window interruption
- Scenario 3: Fixed maintenance work order conflict + downstream push

## Output Format
The runner prints:
- `updatedWorkOrders` (new schedule)
- `changes` (what moved and by how much)
- `explanations` (why it moved)

## Timebox & Trade-offs
Built to a ~6-hour scope. Use `@upgrade` comments to mark future improvements.

## @upgrade Ideas
- Richer constraint checker
- Automated tests
- DAG optimization and cycle diagnostics
- Objective metrics (delay/utilization)
