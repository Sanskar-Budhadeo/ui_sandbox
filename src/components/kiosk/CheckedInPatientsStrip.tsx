import { Clock, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

interface CheckedInAppt {
  appointment_id: string;
  patient_id: string;
  full_name: string;
  email?: string;
  phone?: string;
  scheduled_at: string;
  service?: string;
}

interface Props {
  patients: CheckedInAppt[];
  onSelect: (appt: CheckedInAppt) => void;
  title?: string;
}

export const CheckedInPatientsStrip = ({ patients, onSelect, title = 'Waiting now' }: Props) => {
  if (!patients.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-2"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-scoring-excellent animate-pulse" />
          {title}
          <span className="text-xs text-muted-foreground font-normal">
            ({patients.length})
          </span>
        </h3>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
        {patients.map((p) => {
          const time = new Date(p.scheduled_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <button
              key={p.appointment_id}
              onClick={() => onSelect(p)}
              className="group flex-shrink-0 w-56 text-left bg-card border border-border hover:border-scoring-excellent rounded-lg p-3 transition-all hover:shadow-md"
            >
              <div className="flex items-start justify-between mb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-scoring-excellent/10 text-scoring-excellent">
                  Checked in
                </span>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-scoring-excellent transition-colors" />
              </div>
              <p className="font-semibold text-sm text-foreground truncate">
                {p.full_name}
              </p>
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Clock className="w-3 h-3" />
                <span>{time}</span>
                {p.service && (
                  <>
                    <span>·</span>
                    <span className="truncate">{p.service}</span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
};
