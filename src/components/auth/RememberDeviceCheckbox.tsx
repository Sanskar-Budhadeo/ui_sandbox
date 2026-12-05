import React, { useEffect, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { getRememberDevice, setRememberDevice } from '@/lib/deviceSession';

/** "Remember this device" — when off, the login is dropped next time the app is opened. */
export const RememberDeviceCheckbox: React.FC<{ className?: string }> = ({ className }) => {
  const [checked, setChecked] = useState(true);
  useEffect(() => {
    const v = getRememberDevice();
    setChecked(v);
    setRememberDevice(v);
  }, []);
  return (
    <label className={`flex items-center gap-2 text-body-sm text-muted-foreground cursor-pointer select-none ${className ?? ''}`}>
      <Checkbox
        checked={checked}
        onCheckedChange={v => {
          const next = v === true;
          setChecked(next);
          setRememberDevice(next);
        }}
        aria-label="Remember this device"
      />
      Remember this device (stay signed in)
    </label>
  );
};

export default RememberDeviceCheckbox;
