import type { ReflowInput } from "../reflow/types.js";

export const scenario1: ReflowInput = {
  workCenters: [
    {
      docId: "wc-1",
      docType: "workCenter",
      data: {
        name: "Extrusion Line 1",
        shifts: [
          { dayOfWeek: 1, startHour: 8, endHour: 17 },
          { dayOfWeek: 2, startHour: 8, endHour: 17 },
          { dayOfWeek: 3, startHour: 8, endHour: 17 },
          { dayOfWeek: 4, startHour: 8, endHour: 17 },
          { dayOfWeek: 5, startHour: 8, endHour: 17 }
        ],
        maintenanceWindows: [
          {
            startDate: "2026-01-06T12:00:00Z",
            endDate: "2026-01-06T13:00:00Z",
            reason: "Planned maintenance"
          }
        ]
      }
    }
  ],
  workOrders: [
    {
      docId: "wo-A",
      docType: "workOrder",
      data: {
        workOrderNumber: "A",
        manufacturingOrderId: "mo-1",
        workCenterId: "wc-1",
        startDate: "2026-01-06T16:00:00Z",
        endDate: "2026-01-06T18:00:00Z", // (will be recomputed)
        durationMinutes: 120,
        isMaintenance: false,
        dependsOnWorkOrderIds: []
      }
    },
    {
      docId: "wo-B",
      docType: "workOrder",
      data: {
        workOrderNumber: "B",
        manufacturingOrderId: "mo-1",
        workCenterId: "wc-1",
        startDate: "2026-01-06T17:00:00Z",
        endDate: "2026-01-06T19:00:00Z",
        durationMinutes: 120,
        isMaintenance: false,
        dependsOnWorkOrderIds: ["wo-A"] // dependency
      }
    }
  ],
  manufacturingOrders: [
    {
      docId: "mo-1",
      docType: "manufacturingOrder",
      data: {
        manufacturingOrderNumber: "MO-1",
        itemId: "pipe-4in",
        quantity: 100,
        dueDate: "2026-01-10T00:00:00Z"
      }
    }
  ]
};