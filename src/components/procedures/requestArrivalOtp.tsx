import React from 'react';
import { createRoot } from 'react-dom/client';
import ArrivalOtpDialog, { ArrivalOtpRequest } from './ArrivalOtpDialog';

/**
 * Opens the "Confirm patient arrival" dialog and resolves true only after the
 * patient's code is verified by the server. Works from any screen.
 */
export function requestArrivalOtp(req: ArrivalOtpRequest): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (ok: boolean) => {
      resolve(ok);
      setTimeout(() => { root.unmount(); host.remove(); }, 200);
    };
    root.render(<ArrivalOtpDialog request={req} onVerified={() => done(true)} onCancel={() => done(false)} />);
  });
}
