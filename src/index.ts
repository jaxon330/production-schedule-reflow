// src/index.ts
import { ReflowService } from "./reflow/reflow.service.js";
import { scenario1 } from "./data/scenario1.js";
import { scenario2 } from "./data/scenario2.js";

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

const service = new ReflowService();

function runScenario(label: string, input: typeof scenario1) {
  console.log(`\n######## ${label} ########`);
  printSchedule("BEFORE", input.workOrders);
  const result = service.reflow(input);
  printSchedule("AFTER", result.updatedWorkOrders);
  console.log("\n=== CHANGES ===");
  console.log(result.changes);
  console.log("\n=== EXPLANATIONS ===");
  console.log(result.explanations);
}

runScenario("SCENARIO 1", scenario1);
runScenario("SCENARIO 2", scenario2);
