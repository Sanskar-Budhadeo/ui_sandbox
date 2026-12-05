import React, { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  AlertTriangle, 
  Search, 
  RefreshCw, 
  Calendar,
  Phone,
  User,
  Clock,
  Filter,
  BarChart3,
  ShieldAlert,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useClinic } from "@/hooks/useClinic";
import { useNoShowPredictions, getRiskColor, getRiskLabel } from "@/hooks/useNoShowPredictions";
import { NoShowRiskBadge } from "@/components/ai-insights/NoShowRiskBadge";
import { useClinicAdminHeaderActions } from "../hooks/useClinicAdminHeaderActions";
import { format, formatDistanceToNow } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const NoShowPredictions = () => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const navigate = useNavigate();
  const [filter, setFilter] = React.useState<"all" | "high" | "critical">("all");
  const [search, setSearch] = React.useState("");

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/clinic-admin/ai-insights");
  };

  const { predictions, isLoading, refetch, predictBatch } = useNoShowPredictions(clinicId);

  const filteredPredictions = React.useMemo(() => {
    let filtered = predictions || [];
    
    if (filter === "high") {
      filtered = filtered.filter(p => p.risk_level === "high");
    } else if (filter === "critical") {
      filtered = filtered.filter(p => p.risk_level === "critical");
    }
    
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(p => 
        p.appointment?.patient?.full_name?.toLowerCase().includes(searchLower)
      );
    }
    
    return filtered;
  }, [predictions, filter, search]);

  const handleRunPredictions = () => {
    if (clinicId) {
      predictBatch.mutate(clinicId);
    }
  };

  const criticalCount = predictions?.filter(p => p.risk_level === "critical").length || 0;
  const highCount = predictions?.filter(p => p.risk_level === "high").length || 0;

  const { setActions, clearActions } = useClinicAdminHeaderActions();

  useEffect(() => {
    setActions(
      <Button 
        onClick={handleRunPredictions}
        disabled={predictBatch.isPending}
      >
        <RefreshCw className={`h-4 w-4 mr-2 ${predictBatch.isPending ? 'animate-spin' : ''}`} />
        Analyze All
      </Button>
    );
    return () => clearActions();
  }, [setActions, clearActions, predictBatch.isPending]);
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" onClick={handleBack} aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="sr-only">No-Show Risk Predictions</h1>
            <p className="text-sm text-muted-foreground">Identify and follow up on high-risk appointments</p>
          </div>
        </div>
        <Button onClick={handleRunPredictions} disabled={predictBatch.isPending}>
          <RefreshCw className={`h-4 w-4 mr-2 ${predictBatch.isPending ? 'animate-spin' : ''}`} />
          Analyze All
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Analyzed', value: predictions?.length || 0, sub: 'Appointments scanned', icon: BarChart3, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Critical Risk', value: criticalCount, sub: 'Immediate attention', icon: ShieldAlert, gradient: 'from-scoring-critical/15 to-scoring-critical/5', border: 'border-t-scoring-critical', iconBg: 'bg-scoring-critical/15', iconColor: 'text-scoring-critical' },
          { label: 'High Risk', value: highCount, sub: 'Needs follow-up', icon: AlertTriangle, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
          { label: 'Low/Medium Risk', value: (predictions?.length || 0) - criticalCount - highCount, sub: 'Likely to show up', icon: ShieldCheck, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by patient name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filter} onValueChange={(v) => setFilter(v as any)}>
              <SelectTrigger className="w-[180px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Filter by risk" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Risk Levels</SelectItem>
                <SelectItem value="critical">Critical Only</SelectItem>
                <SelectItem value="high">High Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Predictions List */}
      <Card>
        <CardHeader>
          <CardTitle>High-Risk Appointments</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Loading predictions...</p>
            </div>
          ) : filteredPredictions.length === 0 ? (
            <div className="text-center py-8">
              <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                {search || filter !== "all" 
                  ? "No predictions match your filters" 
                  : "No high-risk appointments detected"}
              </p>
              <Button className="mt-4" onClick={handleRunPredictions}>
                Run Risk Analysis
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPredictions.map((prediction) => (
                <div 
                  key={prediction.id}
                  className={`p-4 border rounded-lg ${getRiskColor(prediction.risk_level)}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        <span className="font-medium">
                          {prediction.appointment?.patient?.full_name || "Unknown Patient"}
                        </span>
                        <NoShowRiskBadge 
                          riskLevel={prediction.risk_level}
                          riskScore={prediction.risk_score}
                        />
                      </div>
                      
                      <div className="flex flex-wrap gap-4 text-sm">
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Calendar className="h-4 w-4" />
                          {prediction.appointment?.appointment_date 
                            ? format(new Date(prediction.appointment.appointment_date), "MMM d, yyyy 'at' h:mm a")
                            : "Unknown date"}
                        </div>
                        {prediction.appointment?.patient?.phone && (
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Phone className="h-4 w-4" />
                            {prediction.appointment.patient.phone}
                          </div>
                        )}
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <Clock className="h-4 w-4" />
                          {prediction.days_until_appointment} days away
                        </div>
                      </div>
                    </div>

                    <div className="text-right space-y-1">
                      <p className="text-2xl font-bold">
                        {Math.round(prediction.risk_score * 100)}%
                      </p>
                      <p className="text-xs text-muted-foreground">Risk Score</p>
                    </div>
                  </div>

                  {/* Risk Factors */}
                  <div className="mt-4 pt-4 border-t border-current/10">
                    <p className="text-xs font-medium mb-2">Risk Factors:</p>
                    <div className="flex flex-wrap gap-2">
                      {prediction.historical_no_show_rate > 0.2 && (
                        <Badge variant="outline" className="text-xs">
                          {Math.round(prediction.historical_no_show_rate * 100)}% historical no-show rate
                        </Badge>
                      )}
                      {prediction.days_until_appointment > 7 && (
                        <Badge variant="outline" className="text-xs">
                          Booked {prediction.days_until_appointment} days ahead
                        </Badge>
                      )}
                      {!prediction.is_prepaid && (
                        <Badge variant="outline" className="text-xs">
                          Not prepaid
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="outline">
                      <Phone className="h-4 w-4 mr-1" />
                      Send Reminder
                    </Button>
                    <Button size="sm" variant="outline">
                      Request Prepayment
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default NoShowPredictions;
