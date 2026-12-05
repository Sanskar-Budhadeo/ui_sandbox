import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Syringe,
  FlaskConical,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Plus,
  ShieldAlert,
  Search,
  History,
  ThermometerSnowflake,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { format, differenceInHours, differenceInMinutes } from 'date-fns';

export interface ToxinDraw {
  id: string;
  patientName: string;
  unitsDrawn: number;
  treatmentZone: string;
  drawnAt: string;
  doctorName: string;
}

export interface ReconstitutedVial {
  id: string;
  brand: string;
  lotNumber: string;
  totalUnits: number;
  salineAddedMl: number;
  reconstitutedAt: string;
  reconstitutedBy: string;
  storageLocation: string;
  remainingUnits: number;
  status: 'active' | 'empty' | 'discarded' | 'expired';
  discardReason?: string;
  draws: ToxinDraw[];
}

const INITIAL_VIALS: ReconstitutedVial[] = [
  {
    id: 'vial-1',
    brand: 'Botox Cosmetic (Allergan)',
    lotNumber: 'C7829A',
    totalUnits: 100,
    salineAddedMl: 2.5,
    reconstitutedAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(), // 6 hours ago
    reconstitutedBy: 'Nurse Meena P.',
    storageLocation: 'Aesthetics Fridge A · Shelf 1',
    remainingUnits: 56,
    status: 'active',
    draws: [
      {
        id: 'draw-1',
        patientName: 'Pooja Verma',
        unitsDrawn: 24,
        treatmentZone: 'Glabella & Forehead',
        drawnAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        doctorName: 'Dr. Alex M.',
      },
      {
        id: 'draw-2',
        patientName: 'Anil Gupta',
        unitsDrawn: 20,
        treatmentZone: 'Crow’s Feet Bilateral',
        drawnAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        doctorName: 'Dr. Rohan V.',
      },
    ],
  },
  {
    id: 'vial-2',
    brand: 'Dysport (Galderma)',
    lotNumber: 'DY-9021',
    totalUnits: 300,
    salineAddedMl: 3.0,
    reconstitutedAt: new Date(Date.now() - 52 * 3600 * 1000).toISOString(), // 52 hours ago (near 72h)
    reconstitutedBy: 'Dr. Alex M.',
    storageLocation: 'Procedure Room Fridge B',
    remainingUnits: 60,
    status: 'active',
    draws: [
      {
        id: 'draw-3',
        patientName: 'Karan Mehra',
        unitsDrawn: 120,
        treatmentZone: 'Masseter Hypertrophy',
        drawnAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
        doctorName: 'Dr. Alex M.',
      },
      {
        id: 'draw-4',
        patientName: 'Simran Kaur',
        unitsDrawn: 120,
        treatmentZone: 'Forehead & Platysma',
        drawnAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        doctorName: 'Dr. Rohan V.',
      },
    ],
  },
];

export const ToxinReconstitutionManager: React.FC = () => {
  const [vials, setVials] = useState<ReconstitutedVial[]>(INITIAL_VIALS);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'near_expiry' | 'retired'>('all');

  // New vial modal
  const [newVialOpen, setNewVialOpen] = useState(false);
  const [brand, setBrand] = useState('Botox Cosmetic (Allergan)');
  const [lotNumber, setLotNumber] = useState('');
  const [totalUnits, setTotalUnits] = useState(100);
  const [salineMl, setSalineMl] = useState(2.5);
  const [reconstitutedBy, setReconstitutedBy] = useState('Nurse Specialist');
  const [storageLocation, setStorageLocation] = useState('Aesthetics Fridge A · Shelf 1');

  // Draw units modal
  const [drawModalOpen, setDrawModalOpen] = useState(false);
  const [selectedVial, setSelectedVial] = useState<ReconstitutedVial | null>(null);
  const [patientName, setPatientName] = useState('');
  const [unitsToDraw, setUnitsToDraw] = useState(20);
  const [treatmentZone, setTreatmentZone] = useState('Glabella & Forehead');
  const [attendingDoctor, setAttendingDoctor] = useState('Dr. Alex M.');

  // Discard modal
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [discardVial, setDiscardVial] = useState<ReconstitutedVial | null>(null);
  const [discardReason, setDiscardReason] = useState('Exceeded 72-hour cold-chain limit');

  // History view modal
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyVial, setHistoryVial] = useState<ReconstitutedVial | null>(null);

  const getVialAgeHours = (isoDate: string) => {
    return differenceInHours(new Date(), new Date(isoDate));
  };

  const getVialAgeString = (isoDate: string) => {
    const totalMinutes = differenceInMinutes(new Date(), new Date(isoDate));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours === 0) return `${mins}m ago`;
    return `${hours}h ${mins}m ago`;
  };

  const handleCreateVial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lotNumber.trim()) {
      toast.error('Vial Lot / Batch number is mandatory for clinical traceability');
      return;
    }

    const newVial: ReconstitutedVial = {
      id: `vial-${Date.now()}`,
      brand,
      lotNumber: lotNumber.trim().toUpperCase(),
      totalUnits: Number(totalUnits),
      salineAddedMl: Number(salineMl),
      reconstitutedAt: new Date().toISOString(),
      reconstitutedBy,
      storageLocation,
      remainingUnits: Number(totalUnits),
      status: 'active',
      draws: [],
    };

    setVials([newVial, ...vials]);
    toast.success(`Vial ${newVial.lotNumber} (${newVial.brand}) reconstituted with ${newVial.salineAddedMl}mL saline`);
    setNewVialOpen(false);
    setLotNumber('');
  };

  const handleDrawUnits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVial) return;

    const qty = Number(unitsToDraw);
    if (qty <= 0 || qty > selectedVial.remainingUnits) {
      toast.error(`Invalid units. Maximum available is ${selectedVial.remainingUnits} units`);
      return;
    }

    if (!patientName.trim()) {
      toast.error('Patient name is required for consumption logging');
      return;
    }

    const newDraw: ToxinDraw = {
      id: `draw-${Date.now()}`,
      patientName: patientName.trim(),
      unitsDrawn: qty,
      treatmentZone,
      drawnAt: new Date().toISOString(),
      doctorName: attendingDoctor,
    };

    const nextRemaining = selectedVial.remainingUnits - qty;
    const nextStatus = nextRemaining === 0 ? 'empty' : 'active';

    setVials((prev) =>
      prev.map((v) =>
        v.id === selectedVial.id
          ? {
              ...v,
              remainingUnits: nextRemaining,
              status: nextStatus,
              draws: [newDraw, ...v.draws],
            }
          : v
      )
    );

    toast.success(`${qty} units drawn for ${newDraw.patientName} (${nextRemaining} units remaining)`);
    setDrawModalOpen(false);
    setPatientName('');
    setSelectedVial(null);
  };

  const handleDiscardVial = () => {
    if (!discardVial) return;

    setVials((prev) =>
      prev.map((v) =>
        v.id === discardVial.id
          ? {
              ...v,
              status: 'discarded',
              discardReason,
            }
          : v
      )
    );

    toast.info(`Vial ${discardVial.lotNumber} retired & discarded (${discardReason})`);
    setDiscardModalOpen(false);
    setDiscardVial(null);
  };

  // Aggregates
  const stats = useMemo(() => {
    const activeVials = vials.filter((v) => v.status === 'active');
    const totalRemaining = activeVials.reduce((sum, v) => sum + v.remainingUnits, 0);
    const expiringSoon = activeVials.filter((v) => {
      const age = getVialAgeHours(v.reconstitutedAt);
      return age >= 48;
    }).length;
    const totalDraws = vials.reduce((sum, v) => sum + v.draws.length, 0);

    return {
      activeCount: activeVials.length,
      totalUnitsAvailable: totalRemaining,
      expiringSoon,
      totalDraws,
    };
  }, [vials]);

  const filteredVials = useMemo(() => {
    return vials.filter((v) => {
      const matchesSearch =
        v.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.lotNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.storageLocation.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (filterStatus === 'active') return v.status === 'active';
      if (filterStatus === 'near_expiry') {
        return v.status === 'active' && getVialAgeHours(v.reconstitutedAt) >= 48;
      }
      if (filterStatus === 'retired') return v.status === 'empty' || v.status === 'discarded';

      return true;
    });
  }, [vials, searchQuery, filterStatus]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <FlaskConical className="h-6 w-6 text-primary" />
            Toxin Dilution & Reconstitution Safety Ledger
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time multi-patient vial tracking, concentration ratios, and cold-chain 72-hour discard safeguards.
          </p>
        </div>
        <Button onClick={() => setNewVialOpen(true)} className="gap-1.5 text-xs">
          <Plus className="h-4 w-4" /> Reconstitute New Vial
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="bg-card/50">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.activeCount}</div>
              <div className="text-xs text-muted-foreground">Active Vials in Fridge</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <Syringe className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.totalUnitsAvailable} U</div>
              <div className="text-xs text-muted-foreground">Total Units Ready to Inject</div>
            </div>
          </CardContent>
        </Card>

        <Card className={`bg-card/50 ${stats.expiringSoon > 0 ? 'border-amber-500/40 bg-amber-500/5' : ''}`}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${stats.expiringSoon > 0 ? 'bg-amber-500/20 text-amber-600' : 'bg-muted text-muted-foreground'}`}>
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.expiringSoon}</div>
              <div className="text-xs text-muted-foreground">Nearing 72h Expiry (&gt;48h)</div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-scoring-excellent/10 text-scoring-excellent">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.totalDraws}</div>
              <div className="text-xs text-muted-foreground">Doses Administered</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Search */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative w-full">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by lot number, brand, or location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 text-xs h-9"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border text-xs">
          <Button
            size="sm"
            variant={filterStatus === 'all' ? 'default' : 'ghost'}
            className="h-7 text-xs"
            onClick={() => setFilterStatus('all')}
          >
            All Vials
          </Button>
          <Button
            size="sm"
            variant={filterStatus === 'active' ? 'default' : 'ghost'}
            className="h-7 text-xs"
            onClick={() => setFilterStatus('active')}
          >
            Active Ready
          </Button>
          <Button
            size="sm"
            variant={filterStatus === 'near_expiry' ? 'default' : 'ghost'}
            className="h-7 text-xs"
            onClick={() => setFilterStatus('near_expiry')}
          >
            Near Expiry
          </Button>
          <Button
            size="sm"
            variant={filterStatus === 'retired' ? 'default' : 'ghost'}
            className="h-7 text-xs"
            onClick={() => setFilterStatus('retired')}
          >
            Empty / Retired
          </Button>
        </div>
      </div>

      {/* Vials Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredVials.map((vial) => {
          const ageHours = getVialAgeHours(vial.reconstitutedAt);
          const percentLeft = Math.round((vial.remainingUnits / vial.totalUnits) * 100);
          const isExpired = ageHours >= 72;
          const isUrgent = ageHours >= 48 && ageHours < 72;

          return (
            <Card
              key={vial.id}
              className={`p-5 space-y-4 border transition-all ${
                vial.status === 'discarded' || vial.status === 'empty'
                  ? 'opacity-60 bg-muted/20'
                  : isExpired
                  ? 'border-destructive/60 bg-destructive/5'
                  : isUrgent
                  ? 'border-amber-500/50 bg-amber-500/5'
                  : 'bg-card hover:border-primary/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground">{vial.brand}</span>
                    <Badge variant="outline" className="font-mono text-[11px] font-bold">
                      LOT: {vial.lotNumber}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
                    <ThermometerSnowflake className="h-3.5 w-3.5 text-cyan-500" />
                    {vial.storageLocation}
                  </p>
                </div>

                <div>
                  {vial.status === 'empty' && (
                    <Badge variant="secondary" className="text-[10px]">Depleted</Badge>
                  )}
                  {vial.status === 'discarded' && (
                    <Badge variant="destructive" className="text-[10px]">Discarded</Badge>
                  )}
                  {vial.status === 'active' && isExpired && (
                    <Badge className="bg-destructive text-white text-[10px] uppercase font-bold animate-pulse">
                      Expired &gt;72h
                    </Badge>
                  )}
                  {vial.status === 'active' && isUrgent && (
                    <Badge className="bg-amber-500 text-slate-950 text-[10px] font-bold">
                      Near Expiry ({72 - ageHours}h left)
                    </Badge>
                  )}
                  {vial.status === 'active' && !isExpired && !isUrgent && (
                    <Badge className="bg-scoring-excellent text-white text-[10px]">
                      Active & Fresh
                    </Badge>
                  )}
                </div>
              </div>

              {/* Progress & Units Gauge */}
              <div className="space-y-1.5 bg-muted/40 p-3 rounded-lg">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-muted-foreground">Remaining in Vial</span>
                  <span className="font-mono font-bold text-sm text-foreground">
                    {vial.remainingUnits} / {vial.totalUnits} Units ({percentLeft}%)
                  </span>
                </div>
                <Progress value={percentLeft} className="h-2" />
                <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                  <span>Dilution: {vial.salineAddedMl} mL Bacteriostatic NaCl</span>
                  <span>Ratio: {(vial.totalUnits / vial.salineAddedMl).toFixed(1)} U/mL</span>
                </div>
              </div>

              {/* Reconstitution & Age details */}
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground border-t pt-2">
                <div className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Reconstituted: <strong>{getVialAgeString(vial.reconstitutedAt)}</strong></span>
                </div>
                <div className="flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  <span className="truncate">By: {vial.reconstitutedBy}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-1 border-t">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs gap-1 text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setHistoryVial(vial);
                    setHistoryModalOpen(true);
                  }}
                >
                  <History className="h-3.5 w-3.5" />
                  Log ({vial.draws.length})
                </Button>

                <div className="flex items-center gap-2">
                  {vial.status === 'active' && !isExpired && (
                    <Button
                      size="sm"
                      className="h-8 text-xs gap-1"
                      onClick={() => {
                        setSelectedVial(vial);
                        setUnitsToDraw(Math.min(20, vial.remainingUnits));
                        setDrawModalOpen(true);
                      }}
                    >
                      <Syringe className="h-3.5 w-3.5" />
                      Draw Dose
                    </Button>
                  )}

                  {vial.status === 'active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs text-destructive border-destructive/30 hover:bg-destructive/10"
                      onClick={() => {
                        setDiscardVial(vial);
                        setDiscardReason(isExpired ? 'Exceeded 72-hour clinical safety limit' : 'Cloudiness / Particulate');
                        setDiscardModalOpen(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Discard
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Modal: Reconstitute New Vial */}
      <Dialog open={newVialOpen} onOpenChange={setNewVialOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-primary" />
              Reconstitute New Toxin Vial
            </DialogTitle>
            <DialogDescription className="text-xs">
              Record new lyophilized powder reconstitution to begin the 72-hour cold-chain audit trail.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateVial} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Product Brand</Label>
              <select
                className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              >
                <option value="Botox Cosmetic (Allergan)">Botox Cosmetic 100U (Allergan)</option>
                <option value="Botox Cosmetic 50U (Allergan)">Botox Cosmetic 50U (Allergan)</option>
                <option value="Dysport 300U (Galderma)">Dysport 300U (Galderma)</option>
                <option value="Dysport 500U (Galderma)">Dysport 500U (Galderma)</option>
                <option value="Xeomin 100U (Merz)">Xeomin 100U (Merz)</option>
                <option value="Daxxify 100U (Revance)">Daxxify 100U (Revance)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Vial Lot Number</Label>
                <Input
                  required
                  placeholder="e.g. C8942A"
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  className="h-8 text-xs uppercase font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Total Units</Label>
                <Input
                  type="number"
                  required
                  value={totalUnits}
                  onChange={(e) => setTotalUnits(Number(e.target.value))}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Saline Added (mL)</Label>
                <Input
                  type="number"
                  step="0.1"
                  required
                  value={salineMl}
                  onChange={(e) => setSalineMl(Number(e.target.value))}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Storage Location</Label>
                <Input
                  value={storageLocation}
                  onChange={(e) => setStorageLocation(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Reconstituted By (Nurse / Doctor)</Label>
              <Input
                value={reconstitutedBy}
                onChange={(e) => setReconstitutedBy(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <DialogFooter className="pt-3 border-t">
              <Button type="button" variant="outline" size="sm" onClick={() => setNewVialOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Save & Start 72h Timer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Draw Units */}
      <Dialog open={drawModalOpen} onOpenChange={setDrawModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Syringe className="h-5 w-5 text-primary" />
              Draw Units for Patient
            </DialogTitle>
            <DialogDescription className="text-xs">
              Deduct dose from Lot <strong>{selectedVial?.lotNumber}</strong> ({selectedVial?.remainingUnits}U available).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDrawUnits} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Patient Full Name</Label>
              <Input
                required
                placeholder="e.g. Rohini Sen"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Units to Draw</Label>
                <Input
                  type="number"
                  min="1"
                  max={selectedVial?.remainingUnits || 100}
                  required
                  value={unitsToDraw}
                  onChange={(e) => setUnitsToDraw(Number(e.target.value))}
                  className="h-8 text-xs font-mono font-bold"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Treatment Zone</Label>
                <Input
                  value={treatmentZone}
                  onChange={(e) => setTreatmentZone(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Injecting Physician</Label>
              <Input
                value={attendingDoctor}
                onChange={(e) => setAttendingDoctor(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <DialogFooter className="pt-3 border-t">
              <Button type="button" variant="outline" size="sm" onClick={() => setDrawModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Confirm Dose Extraction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Discard Vial */}
      <Dialog open={discardModalOpen} onOpenChange={setDiscardModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Discard & Retire Toxin Vial
            </DialogTitle>
            <DialogDescription className="text-xs">
              Confirm discarding remaining <strong>{discardVial?.remainingUnits}U</strong> from Lot {discardVial?.lotNumber}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Discard Reason</Label>
              <Input
                value={discardReason}
                onChange={(e) => setDiscardReason(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              This action permanently retires the vial in compliance with pharmaceutical cold-chain disposal standards.
            </p>
          </div>

          <DialogFooter className="pt-3 border-t">
            <Button variant="outline" size="sm" onClick={() => setDiscardModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDiscardVial}>
              Confirm Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Draw History Log */}
      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Dose Extraction Audit Trail — Lot {historyVial?.lotNumber}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {historyVial?.brand} · Reconstituted on {historyVial && format(new Date(historyVial.reconstitutedAt), 'PP p')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2 max-h-[60vh] overflow-y-auto">
            {historyVial?.draws.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No doses drawn from this vial yet.</p>
            ) : (
              historyVial?.draws.map((d) => (
                <div key={d.id} className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1">
                  <div className="flex justify-between items-center font-semibold">
                    <span>{d.patientName}</span>
                    <Badge variant="outline" className="font-mono text-primary font-bold">
                      {d.unitsDrawn} Units
                    </Badge>
                  </div>
                  <div className="text-muted-foreground flex justify-between">
                    <span>Zone: {d.treatmentZone}</span>
                    <span>{d.doctorName}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {format(new Date(d.drawnAt), 'PP p')}
                  </div>
                </div>
              ))
            )}
          </div>

          <DialogFooter className="border-t pt-2">
            <Button size="sm" variant="outline" onClick={() => setHistoryModalOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
