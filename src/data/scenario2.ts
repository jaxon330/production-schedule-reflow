import type { ReflowInput } from "../reflow/types.js";

export const scenario2: ReflowInput = {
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
            reason: "Line service"
          }
        ]
      }
    }
  ],
  workOrders: [
    {
      docId: "wo-C",
      docType: "workOrder",
      data: {
        workOrderNumber: "C",
        manufacturingOrderId: "mo-2",
        workCenterId: "wc-1",
        startDate: "2026-01-06T11:30:00Z",
        endDate: "2026-01-06T13:30:00Z",
        durationMinutes: 120,
        isMaintenance: false,
        dependsOnWorkOrderIds: []
      }
    },
    {
      docId: "wo-D",
      docType: "workOrder",
      data: {
        workOrderNumber: "D",
        manufacturingOrderId: "mo-2",
        workCenterId: "wc-1",
        startDate: "2026-01-06T13:30:00Z",
        endDate: "2026-01-06T14:30:00Z",
        durationMinutes: 60,
        isMaintenance: false,
        dependsOnWorkOrderIds: []
      }
    }
  ],
  manufacturingOrders: [
    {
      docId: "mo-2",
      docType: "manufacturingOrder",
      data: {
        manufacturingOrderNumber: "MO-2",
        itemId: "pipe-6in",
        quantity: 80,
        dueDate: "2026-01-12T00:00:00Z"
      }
    }
  ]
};
