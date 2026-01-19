
export type Doc<TDocType extends string, TData> = {
  docId: string;
  docType: TDocType;
  data: TData;
};

export type WorkOrder = Doc<
  "workOrder",
  {
    workOrderNumber: string;
    manufacturingOrderId: string;
    workCenterId: string;

    // Timing (ISO UTC)
    startDate: string;
    endDate: string;
    durationMinutes: number;

    // Constraints
    isMaintenance: boolean; // if true: cannot move
    dependsOnWorkOrderIds: string[]; // all must finish before this starts
  }
>;

export type WorkCenter = Doc<
  "workCenter",
  {
    name: string;

    shifts: Array<{
      dayOfWeek: number; // 0-6, Sunday=0
      startHour: number; // 0-23
      endHour: number; // 0-23
    }>;

    maintenanceWindows: Array<{
      startDate: string; // ISO UTC
      endDate: string; // ISO UTC
      reason?: string;
    }>;
  }
>;

export type ManufacturingOrder = Doc<
  "manufacturingOrder",
  {
    manufacturingOrderNumber: string;
    itemId: string;
    quantity: number;
    dueDate: string; // ISO UTC
  }
>;

export type ReflowInput = {
  workOrders: WorkOrder[];
  workCenters: WorkCenter[];
  manufacturingOrders?: ManufacturingOrder[];
};

export type ReflowChange = {
  workOrderId: string;
  fromStart: string;
  toStart: string;
  fromEnd: string;
  toEnd: string;
  deltaMinutes: number;
  reason: string;
};

export type ReflowResult = {
  updatedWorkOrders: WorkOrder[];
  changes: ReflowChange[];
  explanations: Record<string, string>;
};