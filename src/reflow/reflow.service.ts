// src/reflow/reflow.service.ts
import { DateTime, Interval } from "luxon";
import type {
  ReflowInput,
  ReflowResult,
  ReflowChange,
  WorkOrder,
  WorkCenter,
} from "./types.js";

type ScheduleReason =
  | "dependency"
  | "workCenterConflict"
  | "outsideShift"
  | "maintenanceWindow";

type ScheduleMeta = {
  reasons: Set<ScheduleReason>;
};

type Scheduled = {
  start: DateTime;
  end: DateTime;
  meta: ScheduleMeta;
};

type ConcreteInterval = Interval & { start: DateTime; end: DateTime };

export class ReflowService {
  reflow(input: ReflowInput): ReflowResult {
    const updatedWorkOrders = this.updateWorkOrders(input);
    const { changes, explanations } = this.buildChangesAndExplanations(
      input.workOrders,
      updatedWorkOrders
    );

    return { updatedWorkOrders, changes, explanations };
  }

  updateWorkOrders(input: ReflowInput): WorkOrder[] {
    // Clone so we don't mutate caller input
    const workOrders = input.workOrders.map((wo) => ({ ...wo, data: { ...wo.data } }));

    const wcById = new Map<string, WorkCenter>(
      input.workCenters.map((wc) => [wc.docId, wc])
    );

    const woById = new Map<string, WorkOrder>(workOrders.map((wo) => [wo.docId, wo]));

    // 1) Dependency order (DAG)
    const ordered = this.topoSort(workOrders);

    // 2) Blocked intervals per work center:
    //    - WorkCenter maintenance windows (fixed)
    //    - Maintenance work orders (fixed)
    //    - Already scheduled work orders (we will append as we schedule)
    const blockedByWc = this.buildBlockedIntervals(workOrders, wcById);

    // 3) Track computed end times for dependency constraints
    const computedEndById = new Map<string, DateTime>();

    for (const wo of ordered) {
      const wc = wcById.get(wo.data.workCenterId);
      if (!wc) throw new Error(`Unknown workCenterId: ${wo.data.workCenterId} for ${wo.docId}`);

      // Maintenance work orders cannot move. Keep as-is.
      if (wo.data.isMaintenance) {
        const fixedEnd = this.dt(wo.data.endDate);
        computedEndById.set(wo.docId, fixedEnd);
        continue;
      }

      // Earliest allowed by dependencies
      const depsEnd = this.maxDependencyEnd(wo, computedEndById, woById);

      // Start from max(depsEnd, current startDate) — then scheduling will push forward as needed
      const baseStart = this.maxDateTime(
        depsEnd ?? this.dt(wo.data.startDate),
        this.dt(wo.data.startDate)
      );

      const blocked = blockedByWc.get(wo.data.workCenterId) ?? [];

      const scheduled = this.scheduleWithConstraints({
        workOrder: wo,
        workCenter: wc,
        earliestStart: baseStart,
        blocked,
      });

      wo.data.startDate = scheduled.start
        .toUTC()
        .toISO({ suppressMilliseconds: true })!;
      wo.data.endDate = scheduled.end.toUTC().toISO({ suppressMilliseconds: true })!;
      computedEndById.set(wo.docId, scheduled.end);

      // Store reasons for explanation output
      (wo as any).__meta = scheduled.meta;

      // IMPORTANT: block the scheduled interval so later work orders can't overlap it
      const normalizedBlocked = this.normalizeIntervals([
        ...blocked,
        Interval.fromDateTimes(scheduled.start, scheduled.end),
      ]);
      blockedByWc.set(wo.data.workCenterId, normalizedBlocked);
    }

    return workOrders;
  }

  // -----------------------
  // Scheduling core
  // -----------------------

  private scheduleWithConstraints(args: {
    workOrder: WorkOrder;
    workCenter: WorkCenter;
    earliestStart: DateTime;
    blocked: ConcreteInterval[];
  }): Scheduled {
    const { workOrder, workCenter, blocked } = args;
    const meta: ScheduleMeta = { reasons: new Set() };
    if ((workOrder.data.dependsOnWorkOrderIds ?? []).length > 0) {
      meta.reasons.add("dependency");
    }

    let cursor = args.earliestStart;

    // Move to first valid working time (in shift and not inside a block)
    cursor = this.moveToNextWorkingTime(workCenter, cursor, blocked, meta);
    const start = cursor;

    let remaining = workOrder.data.durationMinutes;

    while (remaining > 0) {
      // Must be in a shift here, but re-check anyway
      const shiftEnd = this.currentShiftEnd(workCenter, cursor);
      if (!shiftEnd) {
        meta.reasons.add("outsideShift");
        cursor = this.moveToNextShiftStart(workCenter, cursor);
        cursor = this.moveToNextWorkingTime(workCenter, cursor, blocked, meta);
        continue;
      }

      // Next block that contains cursor OR starts after cursor
      const nextBlock = this.nextBlockingInterval(blocked, cursor);

      // Work segment ends at min(shiftEnd, nextBlock.start)
      let segmentEnd = shiftEnd;

      if (nextBlock && nextBlock.start < segmentEnd) {
        segmentEnd = nextBlock.start;
      }

      const availableMinutes = Math.max(
        0,
        Math.floor(segmentEnd.diff(cursor, "minutes").minutes)
      );

      if (availableMinutes <= 0) {
        // We can't work now. Jump over the cause.
        if (nextBlock && nextBlock.contains(cursor)) {
          // blocked right now
          cursor = nextBlock.end;

          // classify the reason
          meta.reasons.add(
            this.isFromMaintenanceWindow(workCenter, nextBlock)
              ? "maintenanceWindow"
              : "workCenterConflict"
          );
        } else {
          // likely at shift end
          meta.reasons.add("outsideShift");
          cursor = segmentEnd;
        }

        cursor = this.moveToNextWorkingTime(workCenter, cursor, blocked, meta);
        continue;
      }

      const workNow = Math.min(remaining, availableMinutes);
      remaining -= workNow;
      cursor = cursor.plus({ minutes: workNow });

      if (remaining > 0) {
        cursor = this.moveToNextWorkingTime(workCenter, cursor, blocked, meta);
      }
    }

    return { start, end: cursor, meta };
  }

  private moveToNextWorkingTime(
    workCenter: WorkCenter,
    cursor: DateTime,
    blocked: ConcreteInterval[],
    meta: ScheduleMeta
  ): DateTime {
    // Ensure we're inside a shift
    while (!this.isWithinShift(workCenter, cursor)) {
      meta.reasons.add("outsideShift");
      cursor = this.moveToNextShiftStart(workCenter, cursor);
    }

    // Ensure we're not inside a blocked interval
    while (true) {
      const b = this.blockContaining(blocked, cursor);
      if (!b) break;

      meta.reasons.add(
        this.isFromMaintenanceWindow(workCenter, b) ? "maintenanceWindow" : "workCenterConflict"
      );
      cursor = b.end;

      // After jumping, might land outside shift
      while (!this.isWithinShift(workCenter, cursor)) {
        meta.reasons.add("outsideShift");
        cursor = this.moveToNextShiftStart(workCenter, cursor);
      }
    }

    return cursor;
  }

  // -----------------------
  // Dependency ordering (Topo sort)
  // -----------------------

  private topoSort(workOrders: WorkOrder[]): WorkOrder[] {
    const byId = new Map(workOrders.map((w) => [w.docId, w]));
    const indeg = new Map<string, number>();
    const children = new Map<string, string[]>();

    for (const w of workOrders) {
      indeg.set(w.docId, 0);
      children.set(w.docId, []);
    }

    for (const w of workOrders) {
      for (const p of w.data.dependsOnWorkOrderIds ?? []) {
        if (!byId.has(p)) throw new Error(`WorkOrder ${w.docId} depends on missing ${p}`);
        indeg.set(w.docId, (indeg.get(w.docId) ?? 0) + 1);
        children.get(p)!.push(w.docId);
      }
    }

    const q: string[] = [];
    for (const [id, d] of indeg) if (d === 0) q.push(id);

    const out: WorkOrder[] = [];
    while (q.length) {
      const id = q.shift()!;
      out.push(byId.get(id)!);
      for (const c of children.get(id) ?? []) {
        indeg.set(c, (indeg.get(c) ?? 0) - 1);
        if (indeg.get(c) === 0) q.push(c);
      }
    }

    if (out.length !== workOrders.length) {
      throw new Error("Dependency cycle detected (circular dependsOnWorkOrderIds).");
    }

    return out;
  }

  private maxDependencyEnd(
    wo: WorkOrder,
    computedEndById: Map<string, DateTime>,
    woById: Map<string, WorkOrder>
  ): DateTime | null {
    const deps = wo.data.dependsOnWorkOrderIds ?? [];
    if (deps.length === 0) return null;

    let maxEnd: DateTime | null = null;
    for (const depId of deps) {
      const end = computedEndById.get(depId);
      if (!end) {
        const dep = woById.get(depId);
        throw new Error(
          `Dependency end not computed yet for ${depId} (parent of ${wo.docId}). Found=${!!dep}`
        );
      }
      if (!maxEnd || end > maxEnd) maxEnd = end;
    }
    return maxEnd;
  }

  // -----------------------
  // Work center calendars (shift + maintenance)
  // -----------------------

  private isWithinShift(wc: WorkCenter, t: DateTime): boolean {
    const dow = t.weekday % 7; // Mon=1..Sat=6, Sun=0
    const shift = wc.data.shifts.find((s) => s.dayOfWeek === dow);
    if (!shift) return false;

    const start = t.set({ hour: shift.startHour, minute: 0, second: 0, millisecond: 0 });
    const end = t.set({ hour: shift.endHour, minute: 0, second: 0, millisecond: 0 });

    return t >= start && t < end;
  }

  private currentShiftEnd(wc: WorkCenter, t: DateTime): DateTime | null {
    const dow = t.weekday % 7; // Mon=1..Sat=6, Sun=0
    const shift = wc.data.shifts.find((s) => s.dayOfWeek === dow);
    if (!shift) return null;

    const start = t.set({ hour: shift.startHour, minute: 0, second: 0, millisecond: 0 });
    const end = t.set({ hour: shift.endHour, minute: 0, second: 0, millisecond: 0 });

    if (t < start || t >= end) return null;
    return end;
  }

  private moveToNextShiftStart(wc: WorkCenter, t: DateTime): DateTime {
    // Naive scan forward (timebox-friendly)
    for (let i = 0; i < 14; i++) {
      const day = t.plus({ days: i }).startOf("day");
      const dow = day.weekday % 7; // Mon=1..Sat=6, Sun=0
      const shift = wc.data.shifts.find((s) => s.dayOfWeek === dow);
      if (!shift) continue;

      const start = day.set({ hour: shift.startHour, minute: 0, second: 0, millisecond: 0 });

      if (i === 0 && t < start) return start;
      if (i > 0) return start;
    }
    throw new Error(`No upcoming shift found for work center ${wc.docId}`);
  }

  private buildBlockedIntervals(
    workOrders: WorkOrder[],
    wcById: Map<string, WorkCenter>
  ): Map<string, ConcreteInterval[]> {
    const out = new Map<string, ConcreteInterval[]>();

    // WorkCenter maintenance windows
    for (const [wcId, wc] of wcById) {
      const list: Interval[] = [];
      for (const mw of wc.data.maintenanceWindows ?? []) {
        list.push(Interval.fromDateTimes(this.dt(mw.startDate), this.dt(mw.endDate)));
      }
      out.set(wcId, this.normalizeIntervals(list));
    }

    // Maintenance work orders (fixed)
    for (const wo of workOrders) {
      if (!wo.data.isMaintenance) continue;
      const list = out.get(wo.data.workCenterId) ?? [];
      const next = this.normalizeIntervals([
        ...list,
        Interval.fromDateTimes(this.dt(wo.data.startDate), this.dt(wo.data.endDate)),
      ]);
      out.set(wo.data.workCenterId, next);
    }

    return out;
  }

  private blockContaining(blocked: ConcreteInterval[], t: DateTime): ConcreteInterval | null {
    for (const b of blocked) if (b.contains(t)) return b;
    return null;
  }

  private nextBlockingInterval(
    blocked: ConcreteInterval[],
    t: DateTime
  ): ConcreteInterval | null {
    for (const b of blocked) {
      if (b.contains(t)) return b;
      if (b.start >= t) return b;
    }
    return null;
  }

  private isFromMaintenanceWindow(wc: WorkCenter, interval: ConcreteInterval): boolean {
    // If this interval matches a workCenter maintenanceWindow interval, classify it as maintenanceWindow
    // Otherwise, treat as a workCenterConflict (another work order occupying the center)
    for (const mw of wc.data.maintenanceWindows ?? []) {
      const a = this.dt(mw.startDate);
      const b = this.dt(mw.endDate);
      if (interval.start.equals(a) && interval.end.equals(b)) return true;
    }
    return false;
  }

  // -----------------------
  // Changes + explanation
  // -----------------------

  private buildChangesAndExplanations(
    original: WorkOrder[],
    updated: WorkOrder[]
  ): { changes: ReflowChange[]; explanations: Record<string, string> } {
    const updatedById = new Map(updated.map((wo) => [wo.docId, wo]));
    const changes: ReflowChange[] = [];
    const explanations: Record<string, string> = {};

    for (const o of original) {
      const n = updatedById.get(o.docId);
      if (!n) continue;

      const moved =
        o.data.startDate !== n.data.startDate || o.data.endDate !== n.data.endDate;

      if (!moved) continue;

      const delta = this.diffMinutes(o.data.endDate, n.data.endDate);

      const meta: ScheduleMeta | undefined = (n as any).__meta;
      const reason =
        meta && meta.reasons.size > 0 ? Array.from(meta.reasons).join(", ") : "dependency";

      changes.push({
        workOrderId: o.docId,
        fromStart: o.data.startDate,
        toStart: n.data.startDate,
        fromEnd: o.data.endDate,
        toEnd: n.data.endDate,
        deltaMinutes: delta,
        reason,
      });

      explanations[o.docId] = `Moved because: ${reason}.`;
    }

    return { changes, explanations };
  }

  // -----------------------
  // Small utilities
  // -----------------------

  private dt(iso: string): DateTime {
    return DateTime.fromISO(iso, { zone: "utc" });
  }

  private diffMinutes(fromIso: string, toIso: string): number {
    const from = this.dt(fromIso);
    const to = this.dt(toIso);
    return Math.round(to.diff(from, "minutes").minutes);
  }

  private maxDateTime(a: DateTime, b: DateTime): DateTime {
    return a.toMillis() >= b.toMillis() ? a : b;
  }

  private normalizeIntervals(intervals: Interval[]): ConcreteInterval[] {
    const valid = intervals.filter((interval) => this.isConcreteInterval(interval));
    valid.sort((a, b) => a.start.toMillis() - b.start.toMillis());
    return valid;
  }

  private isConcreteInterval(interval: Interval): interval is ConcreteInterval {
    return interval.start !== null && interval.end !== null;
  }
}
