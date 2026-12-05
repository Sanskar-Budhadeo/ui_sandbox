import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { z } from 'zod';
import { format } from 'date-fns';
import { CalendarIcon, Loader2, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { HiCalendarDays } from 'react-icons/hi2';
import { PiSparkle } from 'react-icons/pi';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { BrandHeader } from '@/components/landing/BrandHeader';
import { cn } from '@/lib/utils';

const demoSchema = z.object({
  full_name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email required').max(255),
  phone: z.string().trim().min(7, 'Valid phone required').max(20),
  clinic_name: z.string().trim().max(150).optional().or(z.literal('')),
  role: z.string().max(80).optional().or(z.literal('')),
  team_size: z.string().max(50).optional().or(z.literal('')),
  preferred_time: z.string().max(50).optional().or(z.literal('')),
  message: z.string().max(1000).optional().or(z.literal('')),
});

const ROLES = ['Doctor / Dermatologist', 'Clinic Owner', 'Clinic Manager', 'Hospital Admin', 'Other'];
const TEAM_SIZES = ['Solo Practice', '2-5 staff', '6-20 staff', '21-50 staff', '50+'];
const TIME_SLOTS = ['Morning (9-12)', 'Afternoon (12-4)', 'Evening (4-7)', 'Flexible'];

export default function ScheduleDemo() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [date, setDate] = useState<Date | undefined>();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    clinic_name: '',
    role: '',
    team_size: '',
    preferred_time: '',
    message: '',
  });

  const update = (k: keyof typeof form, v: string) =>
    setForm((s) => ({ ...s, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = demoSchema.safeParse(form);
    if (!parsed.success) {
      const first = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
      toast({ variant: 'destructive', title: 'Check your details', description: first ?? 'Invalid input' });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('demo_requests').insert({
        full_name: parsed.data.full_name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        clinic_name: parsed.data.clinic_name || null,
        role: parsed.data.role || null,
        team_size: parsed.data.team_size || null,
        preferred_date: date ? format(date, 'yyyy-MM-dd') : null,
        preferred_time: parsed.data.preferred_time || null,
        message: parsed.data.message || null,
        source: 'landing_page',
      });

      if (error) throw error;

      setSubmitted(true);
      toast({ title: 'Request received', description: 'Our team will contact you shortly.' });
    } catch (err: any) {
      console.error('Demo request failed', err);
      toast({ variant: 'destructive', title: 'Submission failed', description: err.message ?? 'Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-[#0a0a0a] flex flex-col">
      <BrandHeader />

      <div className="flex-1 min-h-0 pt-12 grid grid-cols-1 lg:grid-cols-2">
        {/* Left hero */}
        <div className="relative hidden lg:flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0a]">
          <div className="absolute top-20 left-10 w-56 h-56 bg-emerald-500/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-40 h-40 bg-emerald-500/15 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/3 w-28 h-28 bg-emerald-500/10 rounded-full blur-xl animate-pulse" style={{ animationDelay: '2s' }} />

          <div className="relative z-10 px-8 max-w-md text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="mb-2 flex justify-center"
            >
              <MediKnoLogo size="xs" animated />
            </motion.div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-medium mb-2">
              <PiSparkle className="w-3 h-3" />
              Free 30-min Demo
            </div>

            <h1 className="text-2xl font-bold text-white mb-2">
              See <span className="text-emerald-400">MediKno</span> in action
            </h1>

            <p className="text-xs text-white/70 mb-4">
              AI-powered dermatology scans, EHR integration & clinical workflows — tailored to your practice.
            </p>

            <ul className="space-y-1.5 text-left">
              {[
                'Personalized walkthrough of features',
                'Pricing & deployment options',
                'Q&A with our medical AI team',
                'Free pilot for qualifying clinics',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span className="text-white/80 text-xs">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right form panel */}
        <div className="flex items-center justify-center px-4 py-2 lg:px-6 lg:py-2 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-md"
          >
            <button
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-2 text-white/60 hover:text-emerald-400 text-[11px] mb-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to home
            </button>

            <div className="bg-white/[0.04] backdrop-blur-sm border border-white/10 rounded-xl shadow-2xl overflow-hidden">
              {submitted ? (
                <div className="p-5 text-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <h2 className="text-lg font-bold text-white mb-2">Thank you!</h2>
                  <p className="text-white/70 mb-4 text-sm">
                    Your demo request has been received. Our team will reach out within 1 business day.
                  </p>
                  <Button
                    onClick={() => navigate('/')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white h-9"
                  >
                    Back to home
                  </Button>
                </div>
              ) : (
                <>
                  <div className="px-4 pt-2.5 pb-1.5 text-center border-b border-white/10">
                    <h2 className="text-sm font-bold text-white flex items-center justify-center gap-2">
                      <HiCalendarDays className="w-3.5 h-3.5 text-emerald-400" />
                      Schedule Your Demo
                    </h2>
                  </div>

                  <form onSubmit={handleSubmit} className="p-3 space-y-1">
                    <FormField label="Full Name *">
                      <Input
                        required
                        value={form.full_name}
                        onChange={(e) => update('full_name', e.target.value)}
                        placeholder="Dr. Jane Smith"
                        className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-emerald-500 h-8 text-xs"
                      />
                    </FormField>

                    <div className="grid grid-cols-2 gap-3">
                      <FormField label="Email *">
                        <Input
                          required
                          type="email"
                          value={form.email}
                          onChange={(e) => update('email', e.target.value)}
                          placeholder="you@clinic.com"
                          className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-emerald-500 h-8 text-xs"
                        />
                      </FormField>
                      <FormField label="Phone *">
                        <Input
                          required
                          type="tel"
                          value={form.phone}
                          onChange={(e) => update('phone', e.target.value)}
                          placeholder="+91 98XXX XXXXX"
                          className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-emerald-500 h-8 text-xs"
                        />
                      </FormField>
                    </div>

                    <FormField label="Clinic / Hospital Name">
                      <Input
                        value={form.clinic_name}
                        onChange={(e) => update('clinic_name', e.target.value)}
                        placeholder="Optional"
                        className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-emerald-500 h-8 text-xs"
                      />
                    </FormField>

                    <div className="grid grid-cols-2 gap-3">
                      <FormField label="Your Role">
                        <Select value={form.role} onValueChange={(v) => update('role', v)}>
                          <SelectTrigger className="bg-white/5 border-white/10 text-white h-8 text-xs">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLES.map((r) => (
                              <SelectItem key={r} value={r}>{r}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormField>
                      <FormField label="Team Size">
                        <Select value={form.team_size} onValueChange={(v) => update('team_size', v)}>
                          <SelectTrigger className="bg-white/5 border-white/10 text-white h-8 text-xs">
                            <SelectValue placeholder="Select size" />
                          </SelectTrigger>
                          <SelectContent>
                            {TEAM_SIZES.map((s) => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormField>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <FormField label="Preferred Date">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              className={cn(
                                'w-full h-8 justify-start text-left font-normal text-xs bg-white/5 border-white/10 text-white hover:bg-white/10 hover:text-white',
                                !date && 'text-white/40'
                              )}
                            >
                              <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                              {date ? format(date, 'PP') : 'Pick a date'}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={date}
                              onSelect={setDate}
                              disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                              initialFocus
                              className={cn('p-3 pointer-events-auto')}
                            />
                          </PopoverContent>
                        </Popover>
                      </FormField>
                      <FormField label="Preferred Time">
                        <Select value={form.preferred_time} onValueChange={(v) => update('preferred_time', v)}>
                          <SelectTrigger className="bg-white/5 border-white/10 text-white h-8 text-xs">
                            <SelectValue placeholder="Select slot" />
                          </SelectTrigger>
                          <SelectContent>
                            {TIME_SLOTS.map((s) => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormField>
                    </div>

                    <FormField label="Tell us about your needs">
                      <Textarea
                        value={form.message}
                        onChange={(e) => update('message', e.target.value)}
                        placeholder="What problems are you trying to solve?"
                        rows={1}
                        className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-emerald-500 resize-none min-h-0 h-9"
                      />
                    </FormField>

                    <Button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold mt-1"
                    >
                      {submitting ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting…</>
                      ) : (
                        <>Schedule My Demo</>
                      )}
                    </Button>
                  </form>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

const FormField = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-0.5">
    <Label className="text-[10px] text-white/70">{label}</Label>
    {children}
  </div>
);
