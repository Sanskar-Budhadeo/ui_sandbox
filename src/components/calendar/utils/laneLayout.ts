import { SchedulerAppointment } from '../types';

export interface LaneInfo {
  laneIndex: number;
  laneCount: number;
}

/**
 * Assign overlap lanes to appointments so concurrent items render
 * side-by-side instead of on top of each other.
 *
 * Algorithm:
 *  1. Sort by startTime asc, then by longer duration first.
 *  2. Greedy place each appt into the lowest-indexed lane whose
 *     previous appt's endTime <= this startTime.
 *  3. Group appointments into "overlap clusters" (transitive overlap),
 *     and stamp each appt with the cluster's max lane count.
 */
export function assignLanes(
  appointments: SchedulerAppointment[]
): Map<string, LaneInfo> {
  const result = new Map<string, LaneInfo>();
  if (!appointments.length) return result;

  const sorted = [...appointments].sort((a, b) => {
    const s = a.startTime.getTime() - b.startTime.getTime();
    if (s !== 0) return s;
    return b.durationMinutes - a.durationMinutes;
  });

  // Greedy lane assignment + cluster grouping
  const lanes: Date[] = []; // end time of last appt in each lane
  const tmp: { id: string; laneIndex: number; cluster: number }[] = [];
  let currentCluster = 0;
  let currentClusterMaxEnd: Date | null = null;

  for (const a of sorted) {
    // New cluster if this appt starts after every prior end in the current cluster
    if (currentClusterMaxEnd && a.startTime >= currentClusterMaxEnd) {
      currentCluster += 1;
      lanes.length = 0;
      currentClusterMaxEnd = null;
    }

    let placed = -1;
    for (let i = 0; i < lanes.length; i++) {
      if (lanes[i] <= a.startTime) {
        lanes[i] = a.endTime;
        placed = i;
        break;
      }
    }
    if (placed === -1) {
      lanes.push(a.endTime);
      placed = lanes.length - 1;
    }

    if (!currentClusterMaxEnd || a.endTime > currentClusterMaxEnd) {
      currentClusterMaxEnd = a.endTime;
    }

    tmp.push({ id: a.id, laneIndex: placed, cluster: currentCluster });
  }

  // Compute max lanes per cluster
  const clusterMax = new Map<number, number>();
  for (const t of tmp) {
    clusterMax.set(t.cluster, Math.max(clusterMax.get(t.cluster) || 0, t.laneIndex + 1));
  }
  for (const t of tmp) {
    result.set(t.id, { laneIndex: t.laneIndex, laneCount: clusterMax.get(t.cluster) || 1 });
  }
  return result;
}
