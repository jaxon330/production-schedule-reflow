// src/index.ts
import { ReflowService } from "./reflow/reflow.service.js";
import { scenario1 } from "./data/scenario1.js";
import { scenario2 } from "./data/scenario2.js";
import { scenario3 } from "./data/scenario3.js";
import type { ReflowInput } from "./reflow/types.js";

function printSchedule(title: string, workOrders: any[]) {
  console.log(`\n=== ${title} ===`);
  for (const wo of workOrders) {
    console.log(
      `${wo.docId} (${wo.data.workCenterId}) ${wo.data.startDate} -> ${wo.data.endDate} ` +
        `dur=${wo.data.durationMinutes}m dep=[${wo.data.dependsOnWorkOrderIds.join(",")}]` +
        (wo.data.isMaintenance ? " [MAINT]" : "")
    );
  }
}

function printWorkCenters(title: string, workCenters: ReflowInput["workCenters"]) {
  console.log(`\n=== ${title} ===`);
  for (const wc of workCenters) {
    const shifts = wc.data.shifts
      .map((s) => `D${s.dayOfWeek} ${s.startHour}:00-${s.endHour}:00`)
      .join(", ");
    const maintenance = (wc.data.maintenanceWindows ?? [])
      .map((m) => `${m.startDate} -> ${m.endDate}`)
      .join(", ");
    console.log(`${wc.docId} ${wc.data.name}`);
    console.log(`  shifts: ${shifts || "none"}`);
    console.log(`  maintenance: ${maintenance || "none"}`);
  }
}

const service = new ReflowService();

function runScenario(label: string, input: ReflowInput) {
  console.log(`\n######## ${label} ########`);
  printWorkCenters("WORK CENTERS", input.workCenters);
  printSchedule("BEFORE", input.workOrders);
  const result = service.reflow(input);
  printSchedule("AFTER", result.updatedWorkOrders);
  console.log("\n=== CHANGES ===");
  console.log(result.changes);
  console.log("\n=== EXPLANATIONS ===");
  console.log(result.explanations);
}

runScenario("SCENARIO 1: Dependency + shift pause/resume", scenario1);
runScenario("SCENARIO 2: WorkCenter maintenance window", scenario2);
runScenario("SCENARIO 3: Fixed maintenance work order", scenario3);
