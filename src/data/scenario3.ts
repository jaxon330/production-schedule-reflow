import type { ReflowInput } from "../reflow/types.js";

export const scenario3: ReflowInput = {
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
        maintenanceWindows: []
      }
    }
  ],
  workOrders: [
    {
      docId: "wo-M",
      docType: "workOrder",
      data: {
        workOrderNumber: "M",
        manufacturingOrderId: "mo-3",
        workCenterId: "wc-1",
        startDate: "2026-01-06T10:00:00Z",
        endDate: "2026-01-06T11:00:00Z",
        durationMinutes: 60,
        isMaintenance: true,
        dependsOnWorkOrderIds: []
      }
    },
    {
      docId: "wo-C",
      docType: "workOrder",
      data: {
        workOrderNumber: "C",
        manufacturingOrderId: "mo-3",
        workCenterId: "wc-1",
        startDate: "2026-01-06T09:30:00Z",
        endDate: "2026-01-06T11:30:00Z",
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
        manufacturingOrderId: "mo-3",
        workCenterId: "wc-1",
        startDate: "2026-01-06T11:00:00Z",
        endDate: "2026-01-06T12:00:00Z",
        durationMinutes: 60,
        isMaintenance: false,
        dependsOnWorkOrderIds: []
      }
    }
  ],
  manufacturingOrders: [
    {
      docId: "mo-3",
      docType: "manufacturingOrder",
      data: {
        manufacturingOrderNumber: "MO-3",
        itemId: "pipe-8in",
        quantity: 50,
        dueDate: "2026-01-12T00:00:00Z"
      }
    }
  ]
};
