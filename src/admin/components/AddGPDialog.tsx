import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Copy, CheckCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AddGPDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const AddGPDialog: React.FC<AddGPDialogProps> = ({ open, onOpenChange, onSuccess }) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    medical_license_number: '',
    specialization: 'General Physician',
    address: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.full_name) return;

    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('register-gp', {
        body: formData,
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setResult({
        email: formData.email,
        password: data.temporary_password,
      });

      toast({ title: 'GP Registered', description: `${formData.full_name} has been added successfully.` });
      onSuccess?.();
    } catch (err: any) {
      console.error('Error registering GP:', err);
      toast({ title: 'Error', description: err.message || 'Failed to register GP', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(`Email: ${result.email}\nPassword: ${result.password}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClose = () => {
    setResult(null);
    setFormData({ full_name: '', email: '', phone: '', medical_license_number: '', specialization: 'General Physician', address: '' });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{result ? 'GP Registered Successfully' : 'Add New GP'}</DialogTitle>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="bg-scoring-excellent/10 border border-scoring-excellent/30 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-scoring-excellent" />
                <span className="font-medium">Credentials</span>
              </div>
              <div className="space-y-1 text-sm font-mono">
                <p>Email: {result.email}</p>
                <p>Password: {result.password}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleCopy}>
                {copied ? <CheckCircle className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                {copied ? 'Copied!' : 'Copy Credentials'}
              </Button>
              <Button className="flex-1" onClick={handleClose}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>Full Name *</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                placeholder="Dr. Full Name"
                required
              />
            </div>
            <div>
              <Label>Email *</Label>
              <Input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="gp@email.com"
                required
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+91..."
              />
            </div>
            <div>
              <Label>Medical License Number</Label>
              <Input
                value={formData.medical_license_number}
                onChange={(e) => setFormData(prev => ({ ...prev, medical_license_number: e.target.value }))}
                placeholder="License #"
              />
            </div>
            <div>
              <Label>Specialization</Label>
              <Input
                value={formData.specialization}
                onChange={(e) => setFormData(prev => ({ ...prev, specialization: e.target.value }))}
              />
            </div>
            <div>
              <Label>Address</Label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                placeholder="Clinic/Office address"
              />
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</> : 'Register GP'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
