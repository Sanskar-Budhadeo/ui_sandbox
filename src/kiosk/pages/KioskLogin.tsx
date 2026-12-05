import { RememberDeviceCheckbox } from '@/components/auth/RememberDeviceCheckbox';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { Monitor, Lock, Smartphone, QrCode, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Device } from '@capacitor/device';
import { QRScanner } from '@/components/kiosk/QRScanner';
import { useStaffAuth } from '@/shared/hooks';

interface DeviceInfo {
  uuid: string;
  model: string;
  platform: string;
}

type AuthPhase = 'staff' | 'device';

export const KioskLogin = () => {
  const navigate = useNavigate();
  const { login: staffLogin } = useStaffAuth();
  
  // Phase management
  const [authPhase, setAuthPhase] = useState<AuthPhase>('staff');
  
  // Staff credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Device credentials
  const [deviceCode, setDeviceCode] = useState('');
  const [pin, setPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo | null>(null);
  const [isCheckingDevice, setIsCheckingDevice] = useState(true);
  const [showQRScanner, setShowQRScanner] = useState(false);

  // Get device info on mount
  useEffect(() => {
    const getDeviceInfo = async () => {
      try {
        const info = await Device.getId();
        const deviceData = await Device.getInfo();
        
        const deviceInfo: DeviceInfo = {
          uuid: info.identifier,
          model: deviceData.model,
          platform: deviceData.platform
        };
        
        setDeviceInfo(deviceInfo);
        console.log('Device info:', deviceInfo);
        
        // Check if this device is already registered
        const { data: existingDevice } = await supabase
          .from('kiosk_devices')
          .select('device_code, device_name, status')
          .eq('device_uuid', deviceInfo.uuid)
          .eq('status', 'active')
          .single();
        
        if (existingDevice) {
          setDeviceCode(existingDevice.device_code);
          toast.info(`Device recognized: ${existingDevice.device_name}`);
        }
      } catch (error) {
        console.error('Error getting device info:', error);
        // If Capacitor Device API is not available (web), generate a fallback UUID
        const webUuid = localStorage.getItem('web_device_uuid') || `web-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        localStorage.setItem('web_device_uuid', webUuid);
        
        setDeviceInfo({
          uuid: webUuid,
          model: 'Web Browser',
          platform: 'web'
        });
      } finally {
        setIsCheckingDevice(false);
      }
    };
    
    getDeviceInfo();
  }, []);

  const handlePinInput = (digit: string) => {
    if (pin.length < 6) {
      setPin(pin + digit);
    }
  };

  const handlePinDelete = () => {
    setPin(pin.slice(0, -1));
  };

  const handleQRScanSuccess = (scannedDeviceCode: string, scannedPin: string) => {
    setDeviceCode(scannedDeviceCode);
    setPin(scannedPin);
    toast.success('Credentials loaded from QR code');
  };

  // Phase 1: Staff Login
  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email.trim() || !password.trim()) {
      toast.error('Please enter email and password');
      return;
    }

    setIsLoading(true);
    try {
      const { user } = await staffLogin(email, password);
      
      // Verify user is receptionist
      const { data: staffProfile } = await supabase
        .from('branch_staff')
        .select('*')
        .eq('user_id', user.id)
        .limit(1).single();

      if (!staffProfile) {
        await supabase.auth.signOut();
        toast.error('Access denied: Staff profile not found');
        return;
      }

      if (staffProfile.staff_role !== 'receptionist') {
        await supabase.auth.signOut();
        toast.error('Access denied: Only receptionists can use kiosk mode');
        return;
      }

      if (!staffProfile.is_active) {
        await supabase.auth.signOut();
        toast.error('Access denied: Staff account is inactive');
        return;
      }

      toast.success(`Welcome, ${staffProfile.full_name}!`);
      setAuthPhase('device');
    } catch (error: any) {
      console.error('Staff login error:', error);
      toast.error(error.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Phase 2: Device Authentication
  const handleDeviceAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!deviceCode.trim()) {
      toast.error('Please enter device code');
      return;
    }
    
    if (pin.length !== 6) {
      toast.error('PIN must be 6 digits');
      return;
    }

    setIsLoading(true);
    try {
      // Get current staff session
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('Staff session expired. Please login again.');
        setAuthPhase('staff');
        return;
      }

      const { data: staffProfile } = await supabase
        .from('branch_staff')
        .select('*')
        .eq('user_id', user.id)
        .limit(1).single();

      if (!staffProfile) {
        toast.error('Staff profile not found');
        return;
      }

      // Call edge function to authenticate device
      const { data, error } = await supabase.functions.invoke('authenticate-kiosk', {
        body: { 
          device_code: deviceCode, 
          password: pin,
          device_uuid: deviceInfo?.uuid,
          device_model: deviceInfo?.model,
          device_platform: deviceInfo?.platform
        }
      });

      if (error) {
        console.error('Device authentication error:', error);
        throw new Error(error.message || 'Device authentication failed');
      }

      if (!data || !data.success) {
        throw new Error(data?.error || 'Invalid device code or PIN');
      }

      // Store kiosk session with staff info
      const kioskSession = {
        kioskId: data.kiosk.id,
        deviceCode: data.kiosk.device_code,
        deviceName: data.kiosk.device_name,
        doctorId: data.kiosk.doctor_id,
        branchId: data.kiosk.branch_id,
        staffId: staffProfile.id,
        staffUserId: user.id,
        staffName: staffProfile.full_name,
        staffRole: staffProfile.staff_role,
        sessionStart: new Date().toISOString(),
      };
      
      localStorage.setItem('kiosk_session', JSON.stringify(kioskSession));
      toast.success(`Device ${data.kiosk.device_name} authenticated!`);
      navigate('/kiosk/dashboard');
    } catch (error: any) {
      console.error('Device authentication error:', error);
      toast.error(error.message || 'Device authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0a0a0a] relative overflow-hidden flex items-center justify-center p-4 py-8 md:p-8">
      {/* Emerald decorative orbs */}
      <div className="absolute top-20 left-10 w-64 h-64 bg-emerald-500/15 rounded-full blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute bottom-20 right-10 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl animate-pulse pointer-events-none" style={{ animationDelay: '1s' }} />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md mx-auto relative z-10"
      >

        {/* Branding */}
        <div className="text-center mb-4">
          <div className="flex justify-center mb-2">
            <MediKnoLogo size="md" animated />
          </div>
          <h1 className="text-2xl font-bold mb-1 text-white">
            {authPhase === 'staff' ? 'Staff Login' : 'Device Authentication'}
          </h1>
          <p className="text-sm text-white/60">
            {authPhase === 'staff' 
              ? 'Sign in with your staff credentials' 
              : 'Enter device code and PIN'}
          </p>
          
          {/* Device Info Display */}
          {authPhase === 'device' && deviceInfo && !isCheckingDevice && (
            <div className="mt-2 flex items-center justify-center gap-2 text-xs">
              <Smartphone className="h-3 w-3 text-emerald-400" />
              <span className="text-white/50">
                {deviceInfo.model}
              </span>
            </div>
          )}
        </div>

        <Card className="p-4 bg-white/[0.04] backdrop-blur-sm border-white/10 text-white">
          {/* Phase 1: Staff Login */}
          {authPhase === 'staff' && (
            <form onSubmit={handleStaffLogin} className="space-y-3">
              <div className="space-y-1">
                <Label className="flex items-center gap-2 text-sm">
                  <Mail className="h-3 w-3" />
                  Email
                </Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@example.com"
                  disabled={isLoading}
                  autoFocus
                />
              </div>

              <div className="space-y-1">
                <Label className="flex items-center gap-2 text-sm">
                  <Lock className="h-3 w-3" />
                  Password
                </Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  disabled={isLoading}
                />
              </div>

              <RememberDeviceCheckbox />

              <Button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={isLoading || !email.trim() || !password.trim()}
              >
                {isLoading ? 'Signing in...' : 'Continue to Device Login'}
              </Button>
            </form>
          )}

          {/* Phase 2: Device Authentication */}
          {authPhase === 'device' && (
            <form onSubmit={handleDeviceAuth} className="space-y-3">
              {/* Device Code Input */}
              <div className="space-y-1">
                <Label className="flex items-center gap-2 text-sm">
                  <Monitor className="h-3 w-3" />
                  Device Code
                </Label>
                <Input
                  value={deviceCode}
                  onChange={(e) => setDeviceCode(e.target.value.toUpperCase())}
                  placeholder="KIOSK-XXXXX-XXXX"
                  className="text-center font-mono"
                  disabled={isLoading}
                  autoFocus
                />
              </div>

              {/* PIN Display */}
              <div className="space-y-1">
                <Label className="flex items-center gap-2 text-sm">
                  <Lock className="h-3 w-3" />
                  6-Digit PIN
                </Label>
                <div className="flex justify-center gap-1.5 mb-2">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <div
                      key={index}
                      className="w-10 h-10 border-2 rounded-lg flex items-center justify-center text-xl font-bold bg-background"
                    >
                      {pin[index] ? '•' : ''}
                    </div>
                  ))}
                </div>

                {/* PIN Pad */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                    <Button
                      key={num}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePinInput(num.toString())}
                      disabled={isLoading || pin.length >= 6}
                      className="h-12 text-xl font-semibold"
                    >
                      {num}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handlePinDelete}
                    disabled={isLoading || pin.length === 0}
                    className="h-12"
                  >
                    ←
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handlePinInput('0')}
                    disabled={isLoading || pin.length >= 6}
                    className="h-12 text-xl font-semibold"
                  >
                    0
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPin('')}
                    disabled={isLoading || pin.length === 0}
                    className="h-12 text-xs"
                  >
                    Clear
                  </Button>
                </div>
              </div>

              {/* QR Code Scanner Option */}
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowQRScanner(true)}
                disabled={isLoading}
                className="w-full"
                size="sm"
              >
                <QrCode className="h-3 w-3 mr-2" />
                Scan QR Code
              </Button>

              {/* Login Button */}
              <RememberDeviceCheckbox />
              <Button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={isLoading || !deviceCode.trim() || pin.length !== 6}
              >
                {isLoading ? 'Authenticating...' : 'Login to Kiosk'}
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setAuthPhase('staff');
                  setDeviceCode('');
                  setPin('');
                }}
                className="w-full"
                size="sm"
              >
                Back to Staff Login
              </Button>
            </form>
          )}
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-white/40 mt-3">
          Contact administrator for credentials
        </p>
      </motion.div>

      {/* QR Scanner Dialog */}
      <QRScanner
        open={showQRScanner}
        onOpenChange={setShowQRScanner}
        onScanSuccess={handleQRScanSuccess}
      />
    </div>
  );
};
