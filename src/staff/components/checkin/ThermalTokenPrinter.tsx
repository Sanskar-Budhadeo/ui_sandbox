import React, { useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, QrCode, Sparkles, Check, Clock, Stethoscope } from 'lucide-react';
import { format } from 'date-fns';

export interface TokenSlipData {
  tokenNumber: string;
  patientName: string;
  doctorName: string;
  roomName: string;
  clinicName?: string;
  branchName?: string;
  arrivalTime?: string;
  estimatedWaitMinutes?: number;
  barcodeValue?: string;
  /** Receptionist or practitioner who completed this check-in. */
  checkedInBy?: string;
}

interface ThermalTokenPrinterProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokenData: TokenSlipData | null;
}

export const ThermalTokenPrinter: React.FC<ThermalTokenPrinterProps> = ({
  open,
  onOpenChange,
  tokenData,
}) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!tokenData) return null;

  const clinic = tokenData.clinicName || 'AURORA CLINIC';
  const branch = tokenData.branchName || 'Main Center';
  const time = tokenData.arrivalTime ? format(new Date(tokenData.arrivalTime), 'dd-MMM-yyyy hh:mm a') : format(new Date(), 'dd-MMM-yyyy hh:mm a');

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;

    // Print through a hidden frame on the same page — pop-up windows get blocked (and tablets reload).
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(frame);
    const printWindow = frame.contentWindow;
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Token Slip - ${tokenData.tokenNumber}</title>
          <style>
            @page {
              size: 80mm auto;
              margin: 0;
            }
            body {
              font-family: 'Courier New', Courier, monospace;
              width: 76mm;
              margin: 2mm auto;
              padding: 4mm 2mm;
              color: #000;
              background: #fff;
              text-align: center;
              font-size: 12px;
              line-height: 1.3;
            }
            .header {
              font-weight: bold;
              font-size: 16px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .sub {
              font-size: 11px;
              margin-bottom: 6px;
            }
            .divider {
              border-top: 1px dashed #000;
              margin: 8px 0;
            }
            .token-label {
              font-size: 11px;
              font-weight: bold;
              text-transform: uppercase;
              letter-spacing: 2px;
            }
            .token-number {
              font-size: 42px;
              font-weight: 900;
              margin: 4px 0;
              letter-spacing: 2px;
            }
            .info-table {
              width: 100%;
              text-align: left;
              margin: 6px 0;
              font-size: 11px;
            }
            .info-table td {
              padding: 2px 0;
            }
            .barcode-box {
              margin: 8px 0;
              font-family: monospace;
              letter-spacing: 4px;
              font-size: 13px;
              font-weight: bold;
            }
            .footer {
              font-size: 10px;
              margin-top: 8px;
            }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      setTimeout(() => frame.remove(), 1000);
    }, 250);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Printer className="h-5 w-5 text-primary" />
            <DialogTitle>Thermal Token Slip</DialogTitle>
          </div>
          <DialogDescription className="text-xs">
            Formatted for standard 80mm / 58mm ESC/POS thermal receipt printers.
          </DialogDescription>
        </DialogHeader>

        {/* Realistic Receipt Slip Preview */}
        <div className="flex justify-center p-2 bg-muted/40 rounded-xl">
          <div
            ref={printRef}
            className="w-[280px] bg-white text-slate-900 p-5 rounded shadow-md font-mono text-center border text-xs"
          >
            <div className="header font-bold text-base uppercase tracking-wider">{clinic}</div>
            <div className="sub text-[11px] text-slate-600">{branch}</div>
            <div className="text-[10px] text-slate-500">{time}</div>

            <div className="border-t border-dashed border-slate-400 my-3" />

            <div className="token-label text-[10px] uppercase font-bold text-slate-600 tracking-widest">
              YOUR QUEUE TOKEN
            </div>
            <div className="token-number text-5xl font-black my-1 text-black tracking-tight">
              {tokenData.tokenNumber}
            </div>

            <div className="border-t border-dashed border-slate-400 my-3" />

            <div className="info-table text-left text-xs space-y-1 my-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Patient:</span>
                <span className="font-bold">{tokenData.patientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Physician:</span>
                <span className="font-bold">{tokenData.doctorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Suite / Room:</span>
                <span className="font-bold">{tokenData.roomName}</span>
              </div>
              {tokenData.checkedInBy && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Checked in by:</span>
                  <span className="font-bold">{tokenData.checkedInBy}</span>
                </div>
              )}
              {tokenData.estimatedWaitMinutes !== undefined && (
                <div className="flex justify-between text-cyan-700 font-bold">
                  <span>Est. Wait:</span>
                  <span>~{tokenData.estimatedWaitMinutes} mins</span>
                </div>
              )}
            </div>

            <div className="border-t border-dashed border-slate-400 my-3" />

            {/* Simulated Barcode */}
            <div className="flex flex-col items-center justify-center my-2 space-y-1">
              <div className="h-9 w-44 bg-slate-950 flex items-center justify-around px-2 py-1">
                {Array.from({ length: 28 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-full ${i % 3 === 0 ? 'w-1 bg-white' : i % 2 === 0 ? 'w-0.5 bg-white' : 'w-1.5 bg-white'}`}
                  />
                ))}
              </div>
              <div className="text-[10px] font-bold tracking-widest">
                {tokenData.barcodeValue || tokenData.tokenNumber}
              </div>
            </div>

            <div className="footer text-[10px] text-slate-500 mt-3 pt-2 border-t border-dotted border-slate-300">
              Please watch the waiting lounge TV display.
              <br />
              Free Guest Wi-Fi: <strong>MedscanGuest</strong>
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-between gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
            Close
          </Button>
          <Button size="sm" onClick={handlePrint} className="gap-1.5 text-xs">
            <Printer className="h-4 w-4" />
            Print to Thermal (80mm)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
