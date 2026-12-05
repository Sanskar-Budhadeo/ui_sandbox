export interface ProcedureRoom {
  id: string;
  resource_name: string;
  clinic_id: string | null;
  branch_id: string | null;
  is_available: boolean | null;
}

export function eligibleProcedureRooms<T extends ProcedureRoom>(rooms: T[], clinicId?: string, branchId?: string) {
  return rooms.filter(room => room.is_available && (!clinicId || room.clinic_id === clinicId)
    && (!branchId || branchId === 'all' || room.branch_id === null || room.branch_id === branchId));
}

export function suggestedProcedureRoom(rooms: ProcedureRoom[], mappedIds: string[], busyIds: string[]) {
  return rooms.find(room => mappedIds.includes(room.id) && !busyIds.includes(room.id));
}