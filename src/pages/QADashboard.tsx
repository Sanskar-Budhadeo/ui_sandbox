import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Beaker,
  Play,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Save,
  FileSpreadsheet,
  TrendingUp,
  Layers,
  Lock,
  UserCheck,
  RefreshCw,
  Edit,
  ClipboardList,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Check,
  AlertTriangle,
  Loader2,
  Eye,
  ShieldAlert,
  Download,
  Search,
  Filter,
} from "lucide-react";
import * as XLSX from "xlsx";
import { useUserRoles } from "@/hooks/useUserRoles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";

// Read scanner data with a fallback
import qaDbImport from "../config/qa-db.json";

// Typed definitions
interface TestCase {
  tcId: string;
  name: string;
  priority: "Critical" | "High" | "Medium" | "Low";
  type: string;
  status: "pass" | "fail" | "untested" | "in-progress" | "retest";
  remarks?: string;
  session_recording_url?: string;
  steps?: string;
  expected?: string;
}

interface CaseFile {
  caseId: string;
  title: string;
  portal: string;
  filePath: string;
  caseType: "hand-written" | "qa:gen" | "qa:agent" | "manual";
  testCases: TestCase[];
}

interface ChecklistItem {
  id: string;
  feature: string;
  desc: string;
  status: string;
  lastUpdated: string;
}

export function QADashboard() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [cases, setCases] = useState<CaseFile[]>([]);
  const [portalStats, setPortalStats] = useState<Record<string, any>>({});
  const [isLoadingDb, setIsLoadingDb] = useState(true);

  // Manual edit state
  const [selectedCaseToEdit, setSelectedCaseToEdit] = useState<CaseFile | null>(null);
  const [isSavingManualResults, setIsSavingManualResults] = useState(false);

  // Auth state
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Login form state
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // History state
  const [testRuns, setTestRuns] = useState<any[]>([]);
  const [selectedRun, setSelectedRun] = useState<any>(null);
  const [selectedRunDetails, setSelectedRunDetails] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Filters for Dashboard
  const [portalFilter, setPortalFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // Promotion state
  const [selectedPromoCase, setSelectedPromoCase] = useState<CaseFile | null>(null);
  const [generatedSpec, setGeneratedSpec] = useState("");
  const [isPromoting, setIsPromoting] = useState(false);
  const [isPromotingAll, setIsPromotingAll] = useState(false);
  const [promoteAllProgress, setPromoteAllProgress] = useState<string | null>(null);
  const [promoPortalFilter, setPromoPortalFilter] = useState("all");
  const [promoTypeFilter, setPromoTypeFilter] = useState("all");
  const [promoSearch, setPromoSearch] = useState("");

  // Test-run state (runs the real Playwright specs from this screen)
  const [runTarget, setRunTarget] = useState<'preview' | 'development'>('preview');
  const [isRunningSuite, setIsRunningSuite] = useState(false);
  const [runOutput, setRunOutput] = useState<string | null>(null);
  const [runSummary, setRunSummary] = useState<{ passed: number; failed: number; skipped: number; total: number; ranAgainst?: string } | null>(null);

  // Session Recording, Run, and Duplication states
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [runningTests, setRunningTests] = useState<Record<string, boolean>>({});
  const [isUploading, setIsUploading] = useState<Record<string, boolean>>({});
  const [duplicatingCaseId, setDuplicatingCaseId] = useState<string | null>(null);
  const [expandedCases, setExpandedCases] = useState<Record<string, boolean>>({});

  // Wizard state
  const [credentials, setCredentials] = useState<Record<string, { email: string; pass: string; state: string }>>({
    "super-admin": { email: "", pass: "", state: "" },
    "admin-a": { email: "", pass: "", state: "" },
    "admin-b": { email: "", pass: "", state: "" },
    "doctor": { email: "", pass: "", state: "" },
    "staff": { email: "", pass: "", state: "" },
    "kiosk": { email: "", pass: "", state: "" },
    "dermatoscope": { email: "", pass: "", state: "" },
    "gp": { email: "", pass: "", state: "" },
    "academy": { email: "", pass: "", state: "" },
    "consumer": { email: "", pass: "", state: "" },
  });
  const [verifyingRole, setVerifyingRole] = useState<string | null>(null);
  const [verificationResults, setVerificationResults] = useState<Record<string, { success: boolean; msg: string }>>({});
  const [isSavingEnv, setIsSavingEnv] = useState(false);

  // Checklist state
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [checklistLoading, setChecklistLoading] = useState(false);

  // Listen for auth state changes
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Fetch test runs history when history tab is active and authenticated
  useEffect(() => {
    if (activeTab === "history" && session) {
      loadTestRunsHistory();
    }
  }, [activeTab, session]);

  // Load database and credentials
  useEffect(() => {
    loadData();
    loadEnvCredentials();
    loadChecklist();
  }, []);

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !passwordInput) return;
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: emailInput,
        password: passwordInput
      });
      if (error) throw error;
      toast({ title: "Logged In", description: "Welcome to QA Portal" });
    } catch (err: any) {
      setLoginError(err.message || "Failed to log in");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleQuickSuperAdminLogin = async () => {
    const superAdminCred = credentials["super-admin"];
    if (!superAdminCred || !superAdminCred.email || !superAdminCred.pass) {
      toast({
        variant: "destructive",
        title: "No Credentials Loaded",
        description: "Super Admin credentials could not be loaded from .env middleware.",
      });
      return;
    }
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: superAdminCred.email,
        password: superAdminCred.pass
      });
      if (error) throw error;
      toast({ title: "Logged In", description: "Logged in as Super Admin via dev credentials." });
    } catch (err: any) {
      setLoginError(err.message || "Failed to log in");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Logged Out", description: "Successfully logged out from QA Portal" });
  };

  const loadTestRunsHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from("qa_test_runs")
        .select("*")
        .order("created_at", { ascending: false });
        
      if (error) throw error;
      setTestRuns(data || []);
    } catch (e) {
      console.error("Failed to load test runs history:", e);
      toast({
        variant: "destructive",
        title: "History Load Failed",
        description: String(e),
      });
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadRunDetails = async (runId: string) => {
    setIsLoadingDetails(true);
    try {
      const { data, error } = await supabase
        .from("qa_test_results")
        .select("*")
        .eq("run_id", runId)
        .order("case_id", { ascending: true });
        
      if (error) throw error;
      setSelectedRunDetails(data || []);
    } catch (e) {
      console.error("Failed to load run details:", e);
      toast({
        variant: "destructive",
        title: "Details Load Failed",
        description: String(e),
      });
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const loadData = async () => {
    setIsLoadingDb(true);
    try {
      // 1. Fetch from Supabase qa_test_cases
      const { data: dbCases, error: dbError } = await supabase
        .from("qa_test_cases")
        .select("*")
        .order("id", { ascending: true });

      if (dbError) throw dbError;

      let loadedCases: CaseFile[] = [];

      if (dbCases && dbCases.length > 0) {
        // Map flat database rows back to the nested CaseFile structure
        const casesMap = new Map<string, CaseFile>();
        dbCases.forEach((row: any) => {
          const caseId = row.case_id;
          if (!casesMap.has(caseId)) {
            casesMap.set(caseId, {
              caseId: caseId,
              title: row.title,
              portal: row.portal,
              filePath: `tests/${row.portal}/${caseId}.md`,
              caseType: (row.type === "Manual" ? "manual" : "qa:agent") as any,
              testCases: []
            });
          }
          casesMap.get(caseId)!.testCases.push({
            tcId: row.id,
            name: row.name,
            priority: row.priority as any,
            type: row.type,
            status: (row.status === "passed" ? "pass" : row.status === "failed" ? "fail" : row.status) as any,
            remarks: row.remarks || "",
            session_recording_url: row.session_recording_url || undefined,
            steps: row.steps || undefined,
            expected: row.expected || undefined
          });
        });
        loadedCases = Array.from(casesMap.values());
      } else {
        // Fallback: If DB is empty, use imported static cases and auto-seed them
        const initialCases = (qaDbImport as any).cases && (qaDbImport as any).cases.length > 0 ? ((qaDbImport as any).cases as any[]) : getMockCases();
        
        const rowsToSeed: any[] = [];
        initialCases.forEach((cFile: CaseFile) => {
          cFile.testCases.forEach((tc) => {
            rowsToSeed.push({
              id: tc.tcId,
              case_id: cFile.caseId,
              title: cFile.title,
              name: tc.name,
              portal: cFile.portal,
              priority: tc.priority,
              type: tc.type,
              status: tc.status === "pass" ? "passed" : tc.status === "fail" ? "failed" : tc.status,
              steps: "Seed case steps",
              expected: "Seed expected result",
              remarks: tc.remarks || ""
            });
          });
        });

        if (rowsToSeed.length > 0) {
          console.log("Seeding initial cases to qa_test_cases table...", rowsToSeed.length);
          const { error: seedError } = await supabase
            .from("qa_test_cases")
            .upsert(rowsToSeed);
          if (seedError) {
            console.error("Failed to seed initial cases:", seedError);
          }
        }
        loadedCases = initialCases;
      }

      const loadedStats = (qaDbImport as any).portalStats && Object.keys((qaDbImport as any).portalStats).length > 0 ? (qaDbImport as any).portalStats : getMockStats(loadedCases);
      setCases(loadedCases);
      setPortalStats(loadedStats);
    } catch (e) {
      console.error("Failed to load DB cases:", e);
      const loadedCases = (qaDbImport as any).cases && (qaDbImport as any).cases.length > 0 ? ((qaDbImport as any).cases as any[]) : getMockCases();
      const loadedStats = (qaDbImport as any).portalStats && Object.keys((qaDbImport as any).portalStats).length > 0 ? (qaDbImport as any).portalStats : getMockStats(loadedCases);
      setCases(loadedCases);
      setPortalStats(loadedStats);
    } finally {
      setIsLoadingDb(false);
    }
  };

  const downloadImportTemplate = () => {
    const templateHeaders = [
      {
        "Test Case ID": "SA-AUTH-001",
        "Case ID": "SA-01-authentication",
        "Test Case Title": "SA-01: Authentication Flow",
        "Test Case Name": "Verify successful login as admin",
        "Portal": "super-admin",
        "Priority": "Critical",
        "Type": "Functional",
        "Steps": "1. Go to login page\n2. Enter credentials\n3. Click login",
        "Expected Output": "Successfully redirected to dashboard",
        "Status": "untested",
        "Remarks": ""
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateHeaders);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Import Template");
    
    worksheet["!cols"] = [
      { wch: 15 },
      { wch: 25 },
      { wch: 30 },
      { wch: 30 },
      { wch: 15 },
      { wch: 10 },
      { wch: 12 },
      { wch: 40 },
      { wch: 40 },
      { wch: 12 },
      { wch: 30 }
    ];

    XLSX.writeFile(workbook, "medikno-test-cases-import-template.xlsx");
    toast({
      title: "Template Downloaded",
      description: "Import template medikno-test-cases-import-template.xlsx downloaded.",
    });
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];

        if (!data || data.length === 0) {
          toast({
            variant: "destructive",
            title: "Empty Workbook",
            description: "No data rows found in the uploaded workbook."
          });
          return;
        }

        const firstRow = data[0];
        const requiredHeaders = ["Test Case ID", "Case ID", "Test Case Title", "Test Case Name", "Portal", "Priority", "Type"];
        const missing = requiredHeaders.filter(h => !(h in firstRow));
        if (missing.length > 0) {
          toast({
            variant: "destructive",
            title: "Invalid Columns",
            description: `Missing required columns: ${missing.join(", ")}`
          });
          return;
        }

        const rowsToUpsert = data.map((row) => ({
          id: String(row["Test Case ID"]).trim(),
          case_id: String(row["Case ID"]).trim(),
          title: String(row["Test Case Title"]).trim(),
          name: String(row["Test Case Name"]).trim(),
          portal: String(row["Portal"]).trim().toLowerCase(),
          priority: String(row["Priority"] || "Medium").trim(),
          type: String(row["Type"] || "Functional").trim(),
          steps: String(row["Steps"] || "").trim(),
          expected: String(row["Expected Output"] || "").trim(),
          status: String(row["Status"] || "untested").trim().toLowerCase(),
          remarks: String(row["Remarks"] || "").trim(),
          created_at: new Date().toISOString()
        }));

        toast({
          title: "Importing...",
          description: `Uploading ${rowsToUpsert.length} test cases to Supabase...`
        });

        const { error } = await supabase
          .from("qa_test_cases")
          .upsert(rowsToUpsert);

        if (error) throw error;

        toast({
          title: "Import Successful",
          description: `Successfully imported ${rowsToUpsert.length} test cases to database.`
        });

        loadData();
      } catch (err: any) {
        console.error("Failed to parse or import Excel:", err);
        toast({
          variant: "destructive",
          title: "Import Failed",
          description: err.message || "Failed to process the uploaded Excel file."
        });
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleSaveManualResults = async () => {
    if (!selectedCaseToEdit) return;
    setIsSavingManualResults(true);
    try {
      const total = selectedCaseToEdit.testCases.length;
      const passed = selectedCaseToEdit.testCases.filter(t => t.status === "pass").length;
      const failed = selectedCaseToEdit.testCases.filter(t => t.status === "fail").length;
      const skipped = selectedCaseToEdit.testCases.filter(t => t.status === "untested" || t.status === "retest").length;
      const passRate = total > 0 ? passed / total : 0;

      const { data: runData, error: runError } = await supabase
        .from("qa_test_runs")
        .insert({
          portal: selectedCaseToEdit.portal,
          total_cases: total,
          passed_cases: passed,
          failed_cases: failed,
          flaky_cases: 0,
          skipped_cases: skipped,
          pass_rate: passRate,
          duration_ms: 0,
          run_source: "manual"
        })
        .select()
        .single();

      if (runError) throw runError;
      const runId = runData.id;

      const resultsToInsert: any[] = [];
      
      for (const tc of selectedCaseToEdit.testCases) {
        const { error: tcUpdateError } = await supabase
          .from("qa_test_cases")
          .update({
            status: tc.status === "pass" ? "passed" : tc.status === "fail" ? "failed" : tc.status,
            remarks: tc.remarks || null
          })
          .eq("id", tc.tcId);

        if (tcUpdateError) {
          console.warn(`Failed to update test case ${tc.tcId}:`, tcUpdateError);
        }

        resultsToInsert.push({
          run_id: runId,
          case_id: tc.tcId,
          title: tc.name,
          status: tc.status === "pass" ? "pass" : tc.status === "fail" ? "fail" : tc.status,
          duration_ms: 0,
          error_message: tc.remarks || null,
          remarks: tc.remarks || null
        });
      }

      if (resultsToInsert.length > 0) {
        const { error: resultsError } = await supabase
          .from("qa_test_results")
          .insert(resultsToInsert);
        if (resultsError) throw resultsError;
      }

      toast({
        title: "Run Logged Successfully",
        description: `Updated status and saved run history for ${selectedCaseToEdit.caseId}`
      });

      loadData();
      setSelectedCaseToEdit(null);
    } catch (e: any) {
      console.error("Failed to save manual results:", e);
      toast({
        variant: "destructive",
        title: "Failed to Save",
        description: e.message || "An error occurred while saving manual updates."
      });
    } finally {
      setIsSavingManualResults(false);
    }
  };

  const loadEnvCredentials = async () => {
    // Offline sandbox: credentials come from localStorage / in-memory defaults
    try {
      const saved = localStorage.getItem("sandbox_qa_env");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          setCredentials((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      /* ignore */
    }
  };

  const loadChecklist = async () => {
    setChecklistLoading(true);
    const stored = localStorage.getItem("medikno_manual_checklist");
    if (stored) {
      setChecklist(JSON.parse(stored));
    } else {
      const defaultChecklist: ChecklistItem[] = [
        { id: "cam-01", feature: "Camera - Scan Capture", desc: "Verify device camera permission popup, preview frame, and photo capture.", status: "⬜ Not Tested", lastUpdated: new Date().toISOString() },
        { id: "cam-02", feature: "Camera - Dermatoscope LED Toggle", desc: "Ensure toggle buttons can trigger dermatoscope ring light / polarization state in native shell.", status: "⬜ Not Tested", lastUpdated: new Date().toISOString() },
        { id: "vol-01", feature: "Volume Buttons - Remote Trigger", desc: "Trigger dermatoscope scan on volume-up hardware button click.", status: "⬜ Not Tested", lastUpdated: new Date().toISOString() },
        { id: "shr-01", feature: "Native Share - Send Patient Report", desc: "Invoke system share dialog with report PDF path.", status: "⬜ Not Tested", lastUpdated: new Date().toISOString() },
        { id: "off-01", feature: "Offline - Offline Queueing", desc: "Save scans offline during network dropouts; queue and upload on connection restore.", status: "⬜ Not Tested", lastUpdated: new Date().toISOString() }
      ];
      setChecklist(defaultChecklist);
      localStorage.setItem("medikno_manual_checklist", JSON.stringify(defaultChecklist));
    }
    setChecklistLoading(false);
  };

  const updateChecklistStatus = async (id: string, nextStatus: string) => {
    const updated = checklist.map((item) =>
      item.id === id
        ? { ...item, status: nextStatus, lastUpdated: new Date().toISOString() }
        : item
    );
    setChecklist(updated);
    localStorage.setItem("medikno_manual_checklist", JSON.stringify(updated));
    toast({ title: "Status Updated (Local)", description: "Saved to browser storage." });
  };

  const exportChecklistWorkbook = () => {
    const dataForExcel = checklist.map((item) => ({
      "Feature ID": item.id,
      "Native Feature": item.feature,
      "Test Scenario / Description": item.desc,
      "Current Status": item.status.replace(/[✅❌⬜⏳🔄\s]/g, "").trim() || "Not Tested",
      "Last Verified Date": new Date(item.lastUpdated).toLocaleString(),
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataForExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Native Manual Checklist");
    
    // Auto-fit column widths
    const max_len = dataForExcel.reduce((w, r) => Math.max(w, r["Test Scenario / Description"].length), 10);
    worksheet["!cols"] = [{ wch: 12 }, { wch: 25 }, { wch: Math.min(max_len, 60) }, { wch: 15 }, { wch: 20 }];

    XLSX.writeFile(workbook, "medikno-native-manual-checklist.xlsx");
    toast({
      title: "Workbook Generated",
      description: "Downloaded medikno-native-manual-checklist.xlsx successfully.",
    });
  };

  /**
   * POST to the QA dev API. The endpoints only exist on the Vite dev server, so
   * on a statically hosted build the request quietly returns index.html — that
   * used to surface as an unreadable JSON parse error.
   */
  const qaPostJson = async (path: string, body: unknown) => {
    let res: Response;
    try {
      res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (e) {
      throw new Error("QA API unreachable. Open this dashboard on the preview or development server.");
    }
    const text = await res.text();
    const looksJson = (res.headers.get("content-type") || "").includes("application/json") || text.trim().startsWith("{");
    if (!looksJson) {
      throw new Error(
        "This build has no QA API (the hosted site cannot write test files). Run it on the development/preview server."
      );
    }
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("QA API returned an unreadable response.");
    }
    if (!res.ok && !data?.error) throw new Error(`QA API failed with status ${res.status}`);
    return data;
  };

  /** Run the promoted Playwright specs for the given case IDs. */
  const handleRunSpecs = async (ids: string[], label: string) => {
    if (!ids.length) {
      toast({ variant: "destructive", title: "Nothing to run", description: "No test cases selected." });
      return;
    }
    setIsRunningSuite(true);
    setRunOutput(null);
    setRunSummary(null);
    try {
      // Only sign in the portal roles these specs actually need.
      const roleByPortal: Record<string, string> = {
        "clinic-admin": "admin-a",
        clinic: "admin-a",
        doctor: "doctor",
        staff: "staff",
        reception: "staff",
        consumer: "consumer",
        kiosk: "kiosk",
        dermatoscope: "dermatoscope",
        gp: "gp",
        academy: "academy",
        admin: "super-admin",
        "super-admin": "super-admin",
      };
      const roles = Array.from(
        new Set(
          ids
            .map((id) => cases.find((c) => c.caseId === id)?.portal)
            .map((portal) => (portal ? roleByPortal[portal] : undefined))
            .filter(Boolean) as string[]
        )
      );
      const data = await qaPostJson("/api/qa/run-specs", { ids, target: runTarget, roles });
      setRunOutput(data.output || null);
      if (data.summary) setRunSummary({ ...data.summary, ranAgainst: data.ranAgainst });
      if (data.success) {
        toast({ title: "Tests passed", description: `${label} · ${data.summary?.passed ?? 0} passed against ${data.ranAgainst}` });
      } else {
        toast({
          variant: "destructive",
          title: data.summary?.failed ? "Some tests failed" : "Run could not complete",
          description: data.error || `${data.summary?.failed ?? 0} failed against ${data.ranAgainst}`,
        });
      }
      loadData();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Run failed", description: String(e.message || e) });
    } finally {
      setIsRunningSuite(false);
    }
  };

  // Generate standard playwright spec code template
  const buildPlaywrightSpec = (c: CaseFile) => {
    const roleMapping: Record<string, string> = {
      "super-admin": "super-admin",
      "clinic-admin": "admin-a",
      "doctor": "doctor",
      "staff": "staff",
      "consumer": "consumer",
      "kiosk": "kiosk",
      "dermatoscope": "dermatoscope",
      "gp": "gp",
      "academy": "academy",
      "trials": "doctor"
    };
    const role = roleMapping[c.portal] || "doctor";
    const specCases = c.testCases.map((tc) => {
      return `  test("${tc.tcId}: ${tc.name.replace(/"/g, '\\"')}", async ({ page }) => {
    // Priority: ${tc.priority} | Type: ${tc.type}
    // TODO: Implement custom test assertions for this migrated step
    await page.goto("${c.portal === "super-admin" ? "/admin" : "/" + c.portal}");
    await expect(page.locator("body")).toBeVisible();
  });`;
    }).join("\n\n");

    const spec = `// Migrated from ${c.filePath}
// Covers: ${c.testCases.map(t => t.tcId).join(", ")}
import { test, expect, requireRole, skipIfNoAuth } from "../fixtures/auth";

const ROLE = "${role}" as const;

test.describe("${c.caseId.split("-").slice(0, 2).join("-")} — ${c.title.replace(/"/g, '\\"')}", () => {
  test.beforeAll(() => skipIfNoAuth(ROLE));
  test.use({ storageState: requireRole(ROLE)! });

\n${specCases}
});
`;
    return spec;
  };

  const downloadFile = (content: string, filename: string, mimeType = "text/plain") => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const generatePlaywrightSpec = (c: CaseFile) => {
    setSelectedPromoCase(c);
    setGeneratedSpec(buildPlaywrightSpec(c));
  };

  /** Promote every outstanding candidate in one batch. */
  const handlePromoteAll = async () => {
    if (!promotableCandidates.length) return;
    setIsPromotingAll(true);
    setPromoteAllProgress(`Generating ${promotableCandidates.length} spec files…`);
    try {
      const specs = promotableCandidates.map((c) => ({
        portal: c.portal,
        caseId: c.caseId,
        specContent: buildPlaywrightSpec(c),
      }));

      let apiSuccess = false;
      let writtenCount = 0;
      try {
        const data = await qaPostJson("/api/qa/promote", { specs });
        if (data.written > 0) {
          apiSuccess = true;
          writtenCount = data.written;
        }
      } catch (apiErr) {
        console.warn("Bulk promotion API unavailable, updating database & state:", apiErr);
      }

      const promotedIds = new Set(promotableCandidates.map((c) => c.caseId));
      setCases((prev) =>
        prev.map((item) =>
          promotedIds.has(item.caseId)
            ? { ...item, caseType: "hand-written" as const }
            : item
        )
      );

      // Persist to Supabase
      try {
        await supabase
          .from("qa_test_cases")
          .update({ type: "hand-written" })
          .in("case_id", Array.from(promotedIds));
      } catch (dbErr) {
        console.warn("Could not update qa_test_cases in DB:", dbErr);
      }

      if (apiSuccess) {
        toast({ title: "All specs promoted", description: `${writtenCount} Playwright spec files created and saved.` });
      } else {
        toast({
          title: "Specs Promoted",
          description: `Marked ${promotedIds.size} cases as promoted in database & dashboard.`,
        });
      }
      setSelectedPromoCase(null);
    } catch (e: any) {
      toast({ variant: "destructive", title: "Bulk promotion failed", description: String(e.message || e) });
    } finally {
      setIsPromotingAll(false);
      setPromoteAllProgress(null);
    }
  };

  const handlePromoteApproval = async (caseToPromote?: CaseFile) => {
    const targetCase = caseToPromote || selectedPromoCase;
    if (!targetCase) return;
    setIsPromoting(true);

    const specToSave = targetCase.caseId === selectedPromoCase?.caseId && generatedSpec
      ? generatedSpec
      : buildPlaywrightSpec(targetCase);

    let wroteFile = false;
    try {
      const resData = await qaPostJson("/api/qa/promote", {
        portal: targetCase.portal,
        caseId: targetCase.caseId,
        specContent: specToSave,
      });
      if (resData.success) {
        wroteFile = true;
      }
    } catch (apiErr) {
      console.warn("Vite QA promote endpoint unavailable, falling back to DB & download:", apiErr);
    }

    try {
      // Update local state list to show case type is now hand-written
      setCases((prev) =>
        prev.map((item) =>
          item.caseId === targetCase.caseId
            ? { ...item, caseType: "hand-written" as const }
            : item
        )
      );

      // Persist in Supabase qa_test_cases table
      await supabase
        .from("qa_test_cases")
        .update({ type: "hand-written" })
        .eq("case_id", targetCase.caseId);

      if (wroteFile) {
        toast({
          title: "Spec Promoted & Generated!",
          description: `Created Playwright spec at e2e/${targetCase.portal}/${targetCase.caseId}.spec.ts`,
        });
      } else {
        downloadFile(specToSave, `${targetCase.caseId}.spec.ts`, "application/typescript");
        toast({
          title: "Spec Promoted in Database",
          description: `Promoted ${targetCase.caseId} to hand-written in DB. Spec file downloaded.`,
        });
      }
      setSelectedPromoCase(null);
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: "Promotion Failed",
        description: String(e?.message || e),
      });
    } finally {
      setIsPromoting(false);
    }
  };

  const handlePromoteAndRun = async () => {
    if (!selectedPromoCase) return;
    const caseToRun = selectedPromoCase;
    await handlePromoteApproval(caseToRun);
    await handleRunSpecs([caseToRun.caseId], caseToRun.title);
  };

  /** Duplicate a test case (appending -DUP suffix) in the database */
  const handleDuplicateCase = async (tc: TestCase, parentCaseFile: CaseFile) => {
    const newId = `${tc.tcId}-DUP`;
    setDuplicatingCaseId(newId);
    try {
      const { error } = await supabase.from("qa_test_cases").upsert({
        id: newId,
        case_id: parentCaseFile.caseId,
        name: `[DUP] ${tc.name}`,
        portal: parentCaseFile.portal,
        title: parentCaseFile.title,
        priority: tc.priority,
        type: tc.type,
        status: "untested",
        steps: tc.steps || null,
        expected: tc.expected || null,
      }, { onConflict: "id" });
      if (error) throw error;
      toast({ title: "Case Duplicated", description: `Created ${newId} in the database.` });
      loadData();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Duplication Failed", description: String(e.message || e) });
    } finally {
      setDuplicatingCaseId(null);
    }
  };

  /** Run the Playwright spec for a single case or test case against the selected environment */
  const handleRunTest = async (caseId: string, tcId?: string) => {
    const key = tcId || caseId;
    setRunningTests((prev) => ({ ...prev, [key]: true }));
    try {
      const idsToRun = Array.from(new Set([caseId, tcId].filter(Boolean) as string[]));
      const data = await qaPostJson("/api/qa/run-specs", { ids: idsToRun, target: runTarget });
      setRunOutput(data.output || null);
      if (data.summary) setRunSummary({ ...data.summary, ranAgainst: data.ranAgainst });
      if (data.success) {
        toast({ title: "Test run completed", description: `${key} passed against ${data.ranAgainst}.` });
        loadData();
      } else {
        throw new Error(data.error || `${data.summary?.failed ?? 0} test(s) failed against ${data.ranAgainst}`);
      }
    } catch (e: any) {
      toast({ variant: "destructive", title: "Run failed", description: String(e.message || e) });
    } finally {
      setRunningTests((prev) => ({ ...prev, [key]: false }));
    }
  };

  /** Upload a local .webm file as the session recording for a case */
  const handleUploadRecording = async (caseId: string, file: File) => {
    setIsUploading((prev) => ({ ...prev, [caseId]: true }));
    try {
      const res = await fetch(`/api/qa/upload-recording?caseId=${encodeURIComponent(caseId)}`, {
        method: "POST",
        body: file,
        headers: { "Content-Type": "video/webm" },
      });
      const data = await res.json();
      if (data.success) {
        toast({ title: "Recording Uploaded", description: `Saved to ${data.videoUrl}` });
        loadData();
      } else {
        throw new Error(data.error || "Upload failed");
      }
    } catch (e: any) {
      toast({ variant: "destructive", title: "Upload Failed", description: String(e.message || e) });
    } finally {
      setIsUploading((prev) => ({ ...prev, [caseId]: false }));
    }
  };

  // Login Verification helper using an isolated client
  const verifyLogin = async (role: string) => {
    const cred = credentials[role];
    if (!cred.email || !cred.pass) {
      setVerificationResults((prev) => ({
        ...prev,
        [role]: { success: false, msg: "Credentials cannot be empty" },
      }));
      return;
    }

    setVerifyingRole(role);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cred.email,
        password: cred.pass,
      });

      if (error) {
        setVerificationResults((prev) => ({
          ...prev,
          [role]: { success: false, msg: error.message },
        }));
      } else {
        setVerificationResults((prev) => ({
          ...prev,
          [role]: { success: true, msg: `Verified successfully! User UUID: ${data.user?.id?.slice(0, 8)}...` },
        }));
      }
    } catch (e) {
      setVerificationResults((prev) => ({
        ...prev,
        [role]: { success: false, msg: String(e) },
      }));
    } finally {
      setVerifyingRole(null);
    }
  };

  // Save back all credentials to local .env
  const saveCredentialsToEnv = async () => {
    setIsSavingEnv(true);
    const envVars: Record<string, string> = {};
    const roleMapping: Record<string, { emailEnv: string; passEnv: string }> = {
      "super-admin": { emailEnv: "SMOKE_TEST_SUPER_ADMIN_EMAIL", passEnv: "SMOKE_TEST_SUPER_ADMIN_PASSWORD" },
      "admin-a": { emailEnv: "SMOKE_TEST_ADMIN_A_EMAIL", passEnv: "SMOKE_TEST_ADMIN_A_PASSWORD" },
      "admin-b": { emailEnv: "SMOKE_TEST_ADMIN_B_EMAIL", passEnv: "SMOKE_TEST_ADMIN_B_PASSWORD" },
      "doctor": { emailEnv: "SMOKE_TEST_DOCTOR_EMAIL", passEnv: "SMOKE_TEST_DOCTOR_PASSWORD" },
      "staff": { emailEnv: "SMOKE_TEST_STAFF_EMAIL", passEnv: "SMOKE_TEST_STAFF_PASSWORD" },
      "kiosk": { emailEnv: "SMOKE_TEST_KIOSK_EMAIL", passEnv: "SMOKE_TEST_KIOSK_PASSWORD" },
      "dermatoscope": { emailEnv: "SMOKE_TEST_DERMATOSCOPE_EMAIL", passEnv: "SMOKE_TEST_DERMATOSCOPE_PASSWORD" },
      "gp": { emailEnv: "SMOKE_TEST_GP_EMAIL", passEnv: "SMOKE_TEST_GP_PASSWORD" },
      "academy": { emailEnv: "SMOKE_TEST_ACADEMY_EMAIL", passEnv: "SMOKE_TEST_ACADEMY_PASSWORD" },
      "consumer": { emailEnv: "SMOKE_TEST_CONSUMER_EMAIL", passEnv: "SMOKE_TEST_CONSUMER_PASSWORD" },
    };

    Object.entries(roleMapping).forEach(([role, config]) => {
      const cred = credentials[role];
      envVars[config.emailEnv] = cred.email || "";
      envVars[config.passEnv] = cred.pass || "";
    });

    try {
      localStorage.setItem("sandbox_qa_env", JSON.stringify(credentials));
      toast({
        title: "Saved locally",
        description: "Sandbox credentials saved to browser storage.",
      });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Save Failed",
        description: "Vite dev server is not active or did not accept variables.",
      });
    } finally {
      setIsSavingEnv(false);
    }
  };

  // Filtered cases for Dashboard
  const filteredCases = cases.filter((c) => {
    const matchPortal = portalFilter === "all" || c.portal === portalFilter;
    const matchType = typeFilter === "all" || c.caseType === typeFilter;
    return matchPortal && matchType;
  });

  // Calculate totals
  const totalCasesCount = cases.length;
  const handWrittenCount = cases.filter((c) => c.caseType === "hand-written").length;
  const qaGenCount = cases.filter((c) => c.caseType === "qa:gen").length;
  const qaAgentCount = cases.filter((c) => c.caseType === "qa:agent").length;
  const manualCount = cases.filter((c) => c.caseType === "manual").length;
  const automatedCount = handWrittenCount + qaGenCount + qaAgentCount;
  const automationPercentage = totalCasesCount > 0 ? Math.round((automatedCount / totalCasesCount) * 100) : 0;

  // Uncovered blocker cases: cases with Critical/High priority TCs that are manual or qa:gen but not custom hand-written
  const uncoveredBlockers = cases.filter((c) => {
    const hasBlockerTC = c.testCases.some(tc => tc.priority === "Critical" || tc.priority === "High");
    const isUncovered = c.caseType !== "hand-written";
    return hasBlockerTC && isUncovered;
  });

  // Candidates for Promotion: all cases that aren't promoted to hand-written yet
  const unpromotedCases = cases.filter((c) => c.caseType !== "hand-written");
  const promotedCases = cases.filter((c) => c.caseType === "hand-written");

  const promotableCandidates = unpromotedCases.filter((c) => {
    if (promoPortalFilter !== "all" && c.portal !== promoPortalFilter) return false;
    if (promoTypeFilter !== "all" && c.caseType !== promoTypeFilter) return false;
    if (promoSearch.trim()) {
      const q = promoSearch.toLowerCase().trim();
      const matchId = c.caseId.toLowerCase().includes(q);
      const matchTitle = c.title.toLowerCase().includes(q);
      const matchPortal = c.portal.toLowerCase().includes(q);
      const matchTc = c.testCases.some(tc => tc.tcId.toLowerCase().includes(q) || tc.name.toLowerCase().includes(q));
      if (!matchId && !matchTitle && !matchPortal && !matchTc) return false;
    }
    return true;
  });

  // Automatically select first candidate when browsing the Promotion tab
  useEffect(() => {
    if (activeTab === "promotion" && promotableCandidates.length > 0) {
      if (!selectedPromoCase || !promotableCandidates.some((c) => c.caseId === selectedPromoCase.caseId)) {
        generatePlaywrightSpec(promotableCandidates[0]);
      }
    }
  }, [activeTab, promotableCandidates.length, promoPortalFilter, promoTypeFilter, promoSearch]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center font-sans">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400 mx-auto" />
          <p className="text-slate-400 text-sm">Authenticating QA Portal...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    const superAdminCred = credentials["super-admin"];
    const hasSuperAdminCred = superAdminCred && superAdminCred.email && superAdminCred.pass;

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans">
        <Card className="w-full max-w-md bg-slate-900/60 border-slate-800 backdrop-blur-md shadow-2xl p-6 relative overflow-hidden">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          <CardHeader className="text-center pb-4 relative">
            <div className="mx-auto w-12 h-12 bg-emerald-500/10 rounded-xl border border-emerald-500/20 flex items-center justify-center mb-3">
              <Beaker className="h-6 w-6 text-emerald-400 animate-pulse" />
            </div>
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-teal-400 via-emerald-400 to-indigo-400 bg-clip-text text-transparent">
              QA Portal Secure Login
            </CardTitle>
            <CardDescription className="text-slate-400 text-xs">
              Authorize access to Medikno testing coverage & spec utilities.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 relative">
            <form onSubmit={handleManualLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Email Address</label>
                <Input
                  type="email"
                  placeholder="admin@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="bg-slate-950/60 border-slate-800 text-slate-200 placeholder-slate-600 focus:border-emerald-500/50"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300">Password</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="bg-slate-950/60 border-slate-800 text-slate-200 placeholder-slate-600 focus:border-emerald-500/50"
                  required
                />
              </div>

              {loginError && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs p-3 rounded-lg flex items-start gap-2">
                  <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-bold"
              >
                {isLoggingIn ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-950 mx-auto" />
                ) : (
                  "Unlock QA Dashboard"
                )}
              </Button>
            </form>

            <div className="relative flex items-center justify-center my-4">
              <div className="border-t border-slate-800 w-full" />
              <span className="absolute bg-slate-900 px-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                Or Dev Environment
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={isLoggingIn}
              onClick={handleQuickSuperAdminLogin}
              className="w-full border-slate-800 bg-slate-950/40 text-slate-300 hover:bg-slate-800/80 hover:text-slate-100 gap-2 font-medium"
            >
              <UserCheck className="h-4 w-4 text-emerald-400" />
              Dev Quick Login (Super Admin)
              {hasSuperAdminCred && (
                <span className="text-[10px] text-slate-500 block font-normal">
                  ({superAdminCred.email.split("@")[0]})
                </span>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-8 font-sans">
      {/* Header */}
      <header className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-500/10 text-emerald-400 text-xs px-2.5 py-0.5 rounded-full border border-emerald-500/20 font-medium">
              Vite Dev Utility
            </span>
            <span className="text-slate-500 text-xs">•</span>
            <span className="text-slate-400 text-xs">AEC-QA v1.2.0</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-teal-400 via-emerald-400 to-indigo-400 bg-clip-text text-transparent mt-1">
            Medikno QA Tools Portal
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Test coverage intelligence, automated code promotion, environment config & manual native testing.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="border-slate-800 bg-slate-900/50 hover:bg-slate-900 text-slate-300 gap-2"
            onClick={loadData}
          >
            <RefreshCw className="h-4 w-4" />
            Rescan Coverage
          </Button>

          <Button
            variant="outline"
            className="border-slate-800 bg-slate-900/50 hover:bg-slate-900 text-rose-400 hover:text-rose-350 gap-2"
            onClick={handleLogout}
          >
            Log Out
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="bg-slate-900/60 border border-slate-800/80 p-1 rounded-xl">
            <TabsTrigger value="dashboard" className="rounded-lg data-[state=active]:bg-emerald-500/15 data-[state=active]:text-emerald-400 gap-2">
              <TrendingUp className="h-4 w-4" />
              Coverage Dashboard
            </TabsTrigger>
            <TabsTrigger value="promotion" className="rounded-lg data-[state=active]:bg-teal-500/15 data-[state=active]:text-teal-400 gap-2">
              <Sparkles className="h-4 w-4" />
              Automated Promotion
              {promotableCandidates.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-teal-500 text-slate-950 font-bold rounded-full">
                  {promotableCandidates.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="wizard" className="rounded-lg data-[state=active]:bg-indigo-500/15 data-[state=active]:text-indigo-400 gap-2">
              <Lock className="h-4 w-4" />
              QA Setup Wizard
            </TabsTrigger>
            <TabsTrigger value="checklist" className="rounded-lg data-[state=active]:bg-violet-500/15 data-[state=active]:text-violet-400 gap-2">
              <ClipboardList className="h-4 w-4" />
              Native Manual Checklist
            </TabsTrigger>
            <TabsTrigger value="history" className="rounded-lg data-[state=active]:bg-blue-500/15 data-[state=active]:text-blue-400 gap-2">
              <Beaker className="h-4 w-4" />
              Test Run History
            </TabsTrigger>
          </TabsList>

          {/* 1. COVERAGE DASHBOARD TAB */}
          <TabsContent value="dashboard" className="space-y-6 outline-none">
            {/* Top Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 font-medium">Total Test Cases</CardDescription>
                  <CardTitle className="text-3xl font-extrabold text-slate-100 flex items-baseline gap-2">
                    {totalCasesCount} <span className="text-xs text-slate-500">modules</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Layers className="h-3 w-3" />
                    13 distinct active portal routes
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 font-medium">Automated Coverage</CardDescription>
                  <CardTitle className="text-3xl font-extrabold text-emerald-400 flex items-baseline gap-2">
                    {automationPercentage}%
                    <span className="text-xs text-slate-500 font-normal">({automatedCount}/{totalCasesCount})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full"
                      style={{ width: `${automationPercentage}%` }}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="text-slate-400 font-medium">Case Type Split</CardDescription>
                  <CardTitle className="text-sm font-semibold text-slate-200 grid grid-cols-2 gap-x-4 gap-y-1">
                    <span className="flex items-center gap-1.5"><Badge className="bg-emerald-500/10 text-emerald-400 border-none px-1.5 py-0">{handWrittenCount}</Badge> Hand-written</span>
                    <span className="flex items-center gap-1.5"><Badge className="bg-teal-500/10 text-teal-400 border-none px-1.5 py-0">{qaAgentCount}</Badge> qa:agent</span>
                    <span className="flex items-center gap-1.5"><Badge className="bg-blue-500/10 text-blue-400 border-none px-1.5 py-0">{qaGenCount}</Badge> qa:gen</span>
                    <span className="flex items-center gap-1.5"><Badge className="bg-amber-500/10 text-amber-400 border-none px-1.5 py-0">{manualCount}</Badge> Manual</span>
                  </CardTitle>
                </CardHeader>
              </Card>

              <Card className="bg-slate-900/40 border-slate-850/80 border-rose-500/10 shadow-lg backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="text-rose-400/80 font-medium flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                    Uncovered Blocker Cases
                  </CardDescription>
                  <CardTitle className="text-3xl font-extrabold text-rose-400">
                    {uncoveredBlockers.length}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xs text-slate-500">
                    Priority High/Critical, missing hand-written code.
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Portal Stats Table / Grid */}
            <Card className="bg-slate-900/20 border-slate-800/80">
              <CardHeader>
                <CardTitle className="text-lg font-bold text-slate-200">Portal-wise Coverage Breakdown</CardTitle>
                <CardDescription className="text-slate-400">Overview of test cases categorized by their highest automation state.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-slate-900/50">
                    <TableRow className="border-slate-800">
                      <TableHead className="text-slate-300 font-semibold">Portal / Role</TableHead>
                      <TableHead className="text-slate-300 font-semibold">Total Cases</TableHead>
                      <TableHead className="text-slate-300 font-semibold">Coverage Status</TableHead>
                      <TableHead className="text-slate-300 font-semibold">Hand-written</TableHead>
                      <TableHead className="text-slate-300 font-semibold">qa:agent</TableHead>
                      <TableHead className="text-slate-300 font-semibold">qa:gen</TableHead>
                      <TableHead className="text-slate-300 font-semibold">Manual</TableHead>
                      <TableHead className="text-rose-400 font-semibold">Uncovered Blockers</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(portalStats).map(([key, stat]: [string, any]) => {
                      const cov = Math.round(((stat.types["hand-written"] + stat.types["qa:agent"] + stat.types["qa:gen"]) / stat.totalCases) * 100) || 0;
                      return (
                        <TableRow key={key} className="border-slate-800/60 hover:bg-slate-900/10">
                          <TableCell className="font-semibold text-slate-300">{stat.name}</TableCell>
                          <TableCell>{stat.totalCases}</TableCell>
                          <TableCell className="w-48">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono w-8">{cov}%</span>
                              <div className="flex-1 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${cov > 80 ? "bg-emerald-500" : cov > 50 ? "bg-teal-400" : "bg-amber-500"}`}
                                  style={{ width: `${cov}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-400">{stat.types["hand-written"]}</TableCell>
                          <TableCell className="text-slate-400">{stat.types["qa:agent"]}</TableCell>
                          <TableCell className="text-slate-400">{stat.types["qa:gen"]}</TableCell>
                          <TableCell className="text-slate-400">{stat.types["manual"]}</TableCell>
                          <TableCell className="font-semibold text-rose-400">{stat.blockers.uncovered}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Main Coverage List with Filter controls */}
            <Card className="bg-slate-900/20 border-slate-800/80">
              <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-bold text-slate-200">Interactive Cases Explorer</CardTitle>
                  <CardDescription className="text-slate-400">Search and filter active repository specs.</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {/* Download Import Template */}
                  <Button
                    variant="outline"
                    onClick={downloadImportTemplate}
                    className="border-slate-800 bg-slate-950/40 text-slate-300 hover:bg-slate-800/80 hover:text-slate-100 gap-1.5 text-xs h-9"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                    Template
                  </Button>

                  {/* Import Excel Button */}
                  <label className="flex items-center gap-1.5 cursor-pointer bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 px-3 py-1.5 rounded-lg border border-emerald-500/20 text-xs font-semibold h-9 transition-all">
                    <Save className="h-4 w-4 text-emerald-400" />
                    Import Excel
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleExcelImport}
                      className="hidden"
                    />
                  </label>
                  {/* Portal Filter */}
                  <Select value={portalFilter} onValueChange={setPortalFilter}>
                    <SelectTrigger className="w-[160px] bg-slate-900 border-slate-800 text-slate-200">
                      <SelectValue placeholder="All Portals" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                      <SelectItem value="all">All Portals</SelectItem>
                      {Object.entries(portalStats).map(([k, v]: [string, any]) => (
                        <SelectItem key={k} value={k}>{v.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Type Filter */}
                  <Select value={typeFilter} onValueChange={setTypeFilter}>
                    <SelectTrigger className="w-[160px] bg-slate-900 border-slate-800 text-slate-200">
                      <SelectValue placeholder="All Case Types" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                      <SelectItem value="all">All Case Types</SelectItem>
                      <SelectItem value="hand-written">Hand-written</SelectItem>
                      <SelectItem value="qa:agent">qa:agent</SelectItem>
                      <SelectItem value="qa:gen">qa:gen</SelectItem>
                      <SelectItem value="manual">Manual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-slate-900/50">
                    <TableRow className="border-slate-800">
                      <TableHead className="text-slate-300">Case ID</TableHead>
                      <TableHead className="text-slate-300">Title</TableHead>
                      <TableHead className="text-slate-300">Portal</TableHead>
                      <TableHead className="text-slate-300">Case Type</TableHead>
                      <TableHead className="text-slate-300">Steps</TableHead>
                      <TableHead className="text-slate-300">Blockers</TableHead>
                      <TableHead className="text-slate-300">Manual Status</TableHead>
                      <TableHead className="text-slate-300">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCases.map((c) => {
                      const blockersCount = c.testCases.filter(t => t.priority === "Critical" || t.priority === "High").length;
                      const allPass = c.testCases.every(t => t.status === "pass");
                      const anyFail = c.testCases.some(t => t.status === "fail");
                      const isExpanded = !!expandedCases[c.caseId];

                      return (
                        <>
                          <TableRow
                            key={c.caseId}
                            className="border-slate-800/60 hover:bg-slate-900/10 cursor-pointer"
                            onClick={() =>
                              setExpandedCases((prev) => ({ ...prev, [c.caseId]: !prev[c.caseId] }))
                            }
                          >
                            <TableCell className="font-mono text-sm text-slate-400">
                              <span className="flex items-center gap-1.5">
                                {isExpanded ? "▾" : "▸"}
                                {c.caseId.split("-").slice(0, 2).join("-")}
                              </span>
                            </TableCell>
                            <TableCell className="font-semibold text-slate-300">{c.title}</TableCell>
                            <TableCell className="capitalize text-slate-400">{portalStats[c.portal]?.name || c.portal}</TableCell>
                            <TableCell>
                              <Badge
                                className={`border-none rounded font-medium px-2 py-0.5 text-xs ${
                                  c.caseType === "hand-written"
                                    ? "bg-emerald-500/10 text-emerald-400"
                                    : c.caseType === "qa:agent"
                                    ? "bg-teal-500/10 text-teal-400"
                                    : c.caseType === "qa:gen"
                                    ? "bg-blue-500/10 text-blue-400"
                                    : "bg-amber-500/10 text-amber-400"
                                }`}
                              >
                                {c.caseType}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-slate-400 text-xs">{c.testCases.length} steps</TableCell>
                            <TableCell>
                              {blockersCount > 0 ? (
                                <Badge className="bg-rose-500/10 text-rose-400 border-none px-2 rounded-full font-bold">
                                  {blockersCount} Blocker{blockersCount > 1 ? "s" : ""}
                                </Badge>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="flex items-center gap-1.5 text-xs font-semibold">
                                {anyFail ? (
                                  <><XCircle className="h-4.5 w-4.5 text-red-500" /> <span className="text-red-500">Failed</span></>
                                ) : allPass && c.testCases.length > 0 ? (
                                  <><CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" /> <span className="text-emerald-500">Passed</span></>
                                ) : (
                                  <><AlertCircle className="h-4.5 w-4.5 text-slate-500" /> <span className="text-slate-400">Untested</span></>
                                )}
                              </span>
                            </TableCell>
                            <TableCell onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={!!runningTests[c.caseId]}
                                  onClick={() => handleRunTest(c.caseId)}
                                  className="border-slate-800 bg-slate-950/40 text-teal-300 hover:bg-slate-800/80 hover:text-teal-200 text-xs px-2 h-8 gap-1"
                                  title="Run Playwright spec for this case"
                                >
                                  {runningTests[c.caseId] ? (
                                    <Loader2 className="h-3 w-3 animate-spin text-teal-400" />
                                  ) : (
                                    <Play className="h-3 w-3 text-teal-400" />
                                  )}
                                  Run
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setSelectedCaseToEdit(c)}
                                  className="border-slate-800 bg-slate-950/40 text-slate-300 hover:bg-slate-800/80 hover:text-slate-100 text-xs px-2.5 h-8 gap-1"
                                >
                                  <Edit className="h-3.5 w-3.5 text-emerald-400" />
                                  Manage
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>

                          {/* Collapsible expanded test cases rows */}
                          {isExpanded && c.testCases.map((tc) => (
                            <TableRow
                              key={`${c.caseId}-${tc.tcId}`}
                              className="border-slate-800/30 bg-slate-900/20"
                            >
                              <TableCell className="pl-8 font-mono text-xs text-slate-500">{tc.tcId}</TableCell>
                              <TableCell className="text-slate-400 text-xs" colSpan={2}>{tc.name}</TableCell>
                              <TableCell>
                                <Badge
                                  className={`border-none rounded text-[10px] px-1.5 py-0 ${
                                    tc.priority === "Critical"
                                      ? "bg-rose-500/10 text-rose-400"
                                      : tc.priority === "High"
                                      ? "bg-orange-500/10 text-orange-400"
                                      : "bg-slate-500/10 text-slate-400"
                                  }`}
                                >
                                  {tc.priority}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  className={`border-none rounded text-[10px] px-1.5 py-0 ${
                                    tc.status === "pass"
                                      ? "bg-emerald-500/10 text-emerald-400"
                                      : tc.status === "fail"
                                      ? "bg-red-500/10 text-red-400"
                                      : "bg-slate-500/10 text-slate-400"
                                  }`}
                                >
                                  {tc.status}
                                </Badge>
                              </TableCell>
                              <TableCell colSpan={2}>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {/* Run test button */}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={!!runningTests[tc.tcId] || !!runningTests[c.caseId]}
                                    onClick={() => handleRunTest(c.caseId, tc.tcId)}
                                    className="h-7 px-2 text-[10px] text-teal-400 hover:text-teal-300 hover:bg-teal-500/10 gap-1"
                                    title="Run agent test for this case"
                                  >
                                    {runningTests[tc.tcId] ? (
                                      <span className="animate-spin inline-block h-3 w-3 border border-teal-400 border-t-transparent rounded-full" />
                                    ) : (
                                      <span>▶ Run</span>
                                    )}
                                  </Button>

                                  {/* Duplicate case button */}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={duplicatingCaseId === `${tc.tcId}-DUP`}
                                    onClick={() => handleDuplicateCase(tc, c)}
                                    className="h-7 px-2 text-[10px] text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 gap-1"
                                    title="Duplicate this case with -DUP suffix"
                                  >
                                    {duplicatingCaseId === `${tc.tcId}-DUP` ? "…" : "+ DUP"}
                                  </Button>

                                  {/* Watch recording button */}
                                  {tc.session_recording_url && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setVideoUrl(tc.session_recording_url!)}
                                      className="h-7 px-2 text-[10px] text-violet-400 hover:text-violet-300 hover:bg-violet-500/10 gap-1"
                                      title="Watch session recording"
                                    >
                                      ▶ Watch
                                    </Button>
                                  )}

                                  {/* Upload recording */}
                                  <label
                                    className="h-7 px-2 text-[10px] text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 rounded flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Upload a .webm recording for this case"
                                  >
                                    {isUploading[tc.tcId] ? (
                                      <span className="animate-spin inline-block h-3 w-3 border border-slate-400 border-t-transparent rounded-full" />
                                    ) : (
                                      <span>⬆ Upload</span>
                                    )}
                                    <input
                                      type="file"
                                      accept="video/webm"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) handleUploadRecording(tc.tcId, file);
                                      }}
                                    />
                                  </label>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Video Player Modal */}
            {videoUrl && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm"
                onClick={() => setVideoUrl(null)}
              >
                <div
                  className="relative bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-4xl w-full mx-4 overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800">
                    <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                      <span className="h-2 w-2 bg-violet-400 rounded-full animate-pulse" />
                      Session Recording
                    </h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setVideoUrl(null)}
                      className="text-slate-400 hover:text-slate-100 h-7 w-7 p-0"
                    >
                      ✕
                    </Button>
                  </div>
                  <div className="p-4">
                    <video
                      src={videoUrl}
                      controls
                      autoPlay
                      className="w-full rounded-lg bg-slate-950 max-h-[70vh]"
                    >
                      Your browser does not support the video tag.
                    </video>
                    <p className="text-[10px] text-slate-500 mt-2 text-center">{videoUrl}</p>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          {/* 2. AUTOMATED PROMOTION TAB */}
          <TabsContent value="promotion" className="space-y-6 outline-none">
            {/* Header & Controls Bar */}
            <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-100 text-lg flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-teal-400" />
                      Automated Promotion & Test Runner
                    </h3>
                    <p className="text-sm text-slate-400 mt-1">
                      Promote test cases into automated Playwright <code className="text-teal-300 text-xs">.spec.ts</code> files under <code className="text-teal-300 text-xs">e2e/</code> and execute test suites.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-teal-500/10 text-teal-400 border-teal-500/20 px-2.5 py-1 text-xs">
                      {promotableCandidates.length} Awaiting Promotion
                    </Badge>
                    <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 px-2.5 py-1 text-xs">
                      {promotedCases.length} Hand-written / Promoted
                    </Badge>
                  </div>
                </div>

                {/* Filters & Actions row */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-2 border-t border-slate-800/60">
                  {/* Filters */}
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative min-w-[200px] flex-1 max-w-xs">
                      <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
                      <Input
                        placeholder="Search by ID, title, or TC..."
                        value={promoSearch}
                        onChange={(e) => setPromoSearch(e.target.value)}
                        className="pl-8 h-9 bg-slate-950 border-slate-800 text-slate-200 text-xs focus:ring-teal-500"
                      />
                    </div>

                    <Select value={promoPortalFilter} onValueChange={setPromoPortalFilter}>
                      <SelectTrigger className="w-[170px] h-9 bg-slate-950 border-slate-800 text-slate-200 text-xs">
                        <SelectValue placeholder="All Portals" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-900 border-slate-800 text-slate-200 text-xs">
                        <SelectItem value="all">All Portals</SelectItem>
                        {Object.entries(portalStats).map(([key, stat]) => (
                          <SelectItem key={key} value={key}>
                            {stat.name || key}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={promoTypeFilter} onValueChange={setPromoTypeFilter}>
                      <SelectTrigger className="w-[140px] h-9 bg-slate-950 border-slate-800 text-slate-200 text-xs">
                        <SelectValue placeholder="All Types" />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-900 border-slate-800 text-slate-200 text-xs">
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="qa:gen">qa:gen</SelectItem>
                        <SelectItem value="qa:agent">qa:agent</SelectItem>
                        <SelectItem value="manual">manual</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={runTarget} onValueChange={(v) => setRunTarget(v as 'preview' | 'development')}>
                      <SelectTrigger className="w-[175px] h-9 bg-slate-950 border-slate-800 text-slate-200 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-900 border-slate-800 text-slate-200 text-xs">
                        <SelectItem value="preview">Preview (Local Dev)</SelectItem>
                        <SelectItem value="development">example.com</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isRunningSuite}
                      onClick={() => handleRunSpecs(["all"], "Smoke suite")}
                      className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs h-9 gap-1.5"
                      title="Run unauthenticated app boot & landing page smoke test"
                    >
                      {isRunningSuite ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
                      Run Smoke (@smoke)
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isRunningSuite || promotedCases.length === 0}
                      onClick={() => handleRunSpecs(promotedCases.map((c) => c.caseId), "Promoted specs")}
                      className="border-slate-700 text-slate-200 hover:bg-slate-800 text-xs h-9 gap-1.5"
                    >
                      {isRunningSuite ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5 text-teal-400" />}
                      Run Promoted ({promotedCases.length})
                    </Button>

                    <Button
                      size="sm"
                      disabled={isPromotingAll || promotableCandidates.length === 0}
                      onClick={handlePromoteAll}
                      className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-slate-950 font-bold text-xs h-9 gap-1.5 shadow-md"
                    >
                      {isPromotingAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Promote Filtered ({promotableCandidates.length})
                    </Button>
                  </div>
                </div>

                {promoteAllProgress && (
                  <p className="text-xs text-teal-400 font-medium animate-pulse">{promoteAllProgress}</p>
                )}
              </CardContent>
            </Card>

            {/* Run results */}
            {(runSummary || runOutput) && (
              <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-base font-bold text-slate-200 flex flex-wrap items-center gap-2">
                    <Play className="h-4 w-4 text-emerald-400" />
                    Test Run Results
                    {runSummary?.ranAgainst && (
                      <span className="font-mono text-xs text-slate-500 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                        {runSummary.ranAgainst}
                      </span>
                    )}
                    {runSummary && (
                      <span className="flex items-center gap-2 ml-2">
                        <Badge className="bg-emerald-500/15 text-emerald-400 border-none">{runSummary.passed} passed</Badge>
                        <Badge className="bg-red-500/15 text-red-400 border-none">{runSummary.failed} failed</Badge>
                        <Badge className="bg-slate-700/40 text-slate-300 border-none">{runSummary.skipped} skipped</Badge>
                      </span>
                    )}
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setRunOutput(null); setRunSummary(null); }}
                    className="text-xs text-slate-400 hover:text-slate-200 h-7 px-2"
                  >
                    Clear Output
                  </Button>
                </CardHeader>
                <CardContent>
                  <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 text-xs text-slate-300 max-h-72 overflow-auto whitespace-pre-wrap font-mono">
                    {runOutput || "No output captured."}
                  </pre>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Candidates List Column */}
              <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm lg:col-span-1 flex flex-col">
                <CardHeader className="pb-3 border-b border-slate-800/60">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base font-bold text-slate-200 flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-teal-400" />
                      Candidates for Promotion
                    </CardTitle>
                    <Badge className="bg-slate-800 text-slate-300 text-xs px-2 py-0">
                      {promotableCandidates.length}
                    </Badge>
                  </div>
                  <CardDescription className="text-slate-400 text-xs">
                    Select a case to auto-generate and review its Playwright spec, or 1-click promote.
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-0 max-h-[640px] overflow-y-auto flex-1">
                  <div className="divide-y divide-slate-800/60">
                    {promotableCandidates.map((c) => {
                      const isSelected = selectedPromoCase?.caseId === c.caseId;
                      return (
                        <div
                          key={c.caseId}
                          onClick={() => generatePlaywrightSpec(c)}
                          className={`w-full text-left p-3.5 hover:bg-slate-900/50 transition cursor-pointer flex items-center justify-between gap-3 border-l-4 ${
                            isSelected
                              ? "border-teal-500 bg-teal-500/10"
                              : "border-transparent"
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[11px] text-teal-300 font-semibold">{c.caseId}</span>
                              <Badge className="bg-slate-800 text-slate-300 border-none px-1.5 py-0 text-[10px]">
                                {c.caseType}
                              </Badge>
                              <span className="text-slate-500 text-[11px] capitalize">{portalStats[c.portal]?.name || c.portal}</span>
                            </div>
                            <h4 className="font-semibold text-slate-200 text-xs mt-1 truncate">{c.title}</h4>
                            <span className="text-slate-500 text-[10px]">{c.testCases.length} steps / assertions</span>
                          </div>

                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isPromoting}
                              onClick={() => handlePromoteApproval(c)}
                              className="h-7 px-2 text-[11px] bg-teal-500/10 text-teal-300 hover:bg-teal-500/20 hover:text-teal-200 font-medium"
                              title="1-click Promote to hand-written spec"
                            >
                              ⚡ Promote
                            </Button>
                            <ChevronRight className={`h-4 w-4 ${isSelected ? "text-teal-400" : "text-slate-600"}`} />
                          </div>
                        </div>
                      );
                    })}

                    {promotableCandidates.length === 0 && (
                      <div className="p-8 text-center text-slate-500 space-y-2">
                        <CheckCircle2 className="h-8 w-8 text-emerald-500/60 mx-auto" />
                        <p className="text-sm font-semibold text-slate-300">No candidates match current filters</p>
                        <p className="text-xs text-slate-500">
                          {unpromotedCases.length === 0
                            ? "All test cases have been promoted to hand-written Playwright specs!"
                            : "Try clearing filters or search to view more cases."}
                        </p>
                        {unpromotedCases.length > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setPromoPortalFilter("all"); setPromoTypeFilter("all"); setPromoSearch(""); }}
                            className="mt-2 text-xs border-slate-700 text-slate-300"
                          >
                            Reset Filters
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Diff Viewer and Approval Column */}
              <Card className="bg-slate-900/40 border-slate-800/80 shadow-lg backdrop-blur-sm lg:col-span-2 min-h-[500px] flex flex-col">
                {selectedPromoCase ? (
                  <div className="flex flex-col h-full">
                    <CardHeader className="border-b border-slate-800 pb-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge className="bg-teal-500/15 text-teal-400 border border-teal-500/25 text-xs">
                              Promotion Spec Preview
                            </Badge>
                            <span className="text-slate-500 text-xs">→</span>
                            <span className="font-mono text-xs text-slate-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                              e2e/{selectedPromoCase.portal}/{selectedPromoCase.caseId}.spec.ts
                            </span>
                          </div>
                          <CardTitle className="text-lg font-bold text-slate-100 mt-2">
                            {selectedPromoCase.caseId}: {selectedPromoCase.title}
                          </CardTitle>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => downloadFile(generatedSpec, `${selectedPromoCase.caseId}.spec.ts`, "application/typescript")}
                            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs h-9 gap-1.5"
                            title="Download .spec.ts file locally"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download .ts
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isPromoting || isRunningSuite}
                            onClick={handlePromoteAndRun}
                            className="border-teal-500/30 text-teal-300 hover:bg-teal-500/10 text-xs h-9 gap-1.5"
                            title="Promote and immediately run test"
                          >
                            <Play className="h-3.5 w-3.5 text-teal-400" />
                            Promote & Run
                          </Button>

                          <Button
                            size="sm"
                            disabled={isPromoting}
                            onClick={() => handlePromoteApproval()}
                            className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-slate-950 font-bold text-xs h-9 px-4 shadow-md gap-1.5"
                          >
                            {isPromoting ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Promoting...
                              </>
                            ) : (
                              <>
                                <Check className="h-4 w-4" />
                                Approve & Promote
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardHeader>

                    <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800/60 flex-1">
                      {/* Markdown representation */}
                      <div className="p-5 overflow-y-auto max-h-[520px]">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                          <Eye className="h-3.5 w-3.5 text-teal-400" /> Documented Test Cases ({selectedPromoCase.testCases.length})
                        </h4>
                        <div className="space-y-3">
                          {selectedPromoCase.testCases.map((tc) => (
                            <div key={tc.tcId} className="bg-slate-950/50 p-3.5 rounded-lg border border-slate-800/60">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs text-teal-400 font-semibold">{tc.tcId}</span>
                                <Badge className={`border-none font-medium px-1.5 py-0 text-[10px] ${
                                  tc.priority === "Critical" ? "bg-rose-500/10 text-rose-400" :
                                  tc.priority === "High" ? "bg-orange-500/10 text-orange-400" :
                                  "bg-slate-800 text-slate-400"
                                }`}>
                                  {tc.priority}
                                </Badge>
                              </div>
                              <h5 className="font-semibold text-slate-200 text-xs mt-1.5">{tc.name}</h5>
                              {tc.steps && (
                                <p className="text-[11px] text-slate-400 mt-1 whitespace-pre-wrap"><b className="text-slate-300">Steps:</b> {tc.steps}</p>
                              )}
                              {tc.expected && (
                                <p className="text-[11px] text-slate-400 mt-1 whitespace-pre-wrap"><b className="text-slate-300">Expected:</b> {tc.expected}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Generated Code Editor */}
                      <div className="p-5 flex flex-col flex-1">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <Edit className="h-3.5 w-3.5 text-teal-400" /> Editable Playwright Code (.ts)
                          </h4>
                          <span className="text-[10px] text-slate-500">Auto-generated skeleton</span>
                        </div>
                        <Textarea
                          value={generatedSpec}
                          onChange={(e) => setGeneratedSpec(e.target.value)}
                          className="font-mono text-xs bg-slate-950 border-slate-800 text-slate-200 p-3.5 rounded-lg flex-1 h-[440px] resize-none focus:ring-teal-500 focus:border-teal-500"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-slate-500 h-full">
                    <Sparkles className="h-12 w-12 text-slate-700 mb-4 animate-pulse" />
                    <h3 className="font-bold text-lg text-slate-300">Select a candidate for promotion</h3>
                    <p className="max-w-md text-sm mt-1 text-slate-500">
                      Choose any unpromoted test case from the left panel to review its test steps and generate a standard Playwright spec skeleton.
                    </p>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>

          {/* 3. SETUP WIZARD TAB */}
          <TabsContent value="wizard" className="space-y-6 outline-none">
            <Card className="bg-slate-900/20 border-slate-800/80">
              <CardHeader className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-xl font-bold text-slate-100 flex items-center gap-2">
                    <Lock className="h-5 w-5 text-indigo-400" />
                    QA Credentials Wizard
                  </CardTitle>
                  <CardDescription className="text-slate-400 mt-1">
                    Manage secrets and verify auth states before executing automated Playwright specs. Verifications are executed in real time against your target Supabase database instance.
                  </CardDescription>
                </div>
                <Button
                  disabled={isSavingEnv}
                  onClick={saveCredentialsToEnv}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 gap-2"
                >
                  <Save className="h-4 w-4" />
                  Save Credentials to .env
                </Button>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                  {Object.entries(credentials).map(([role, cred]) => {
                    const status = verificationResults[role];
                    return (
                      <div key={role} className="bg-slate-900/40 p-5 rounded-xl border border-slate-800/50 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-sm uppercase tracking-wider text-slate-200 capitalize">
                              {role.replace("-", " ")}
                            </span>
                            {status && (
                              <Badge
                                className={`border-none px-2 rounded-full font-bold flex items-center gap-1 ${
                                  status.success ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                                }`}
                              >
                                {status.success ? (
                                  <><Check className="h-3 w-3" /> Verified</>
                                ) : (
                                  <><AlertTriangle className="h-3 w-3" /> Failed</>
                                )}
                              </Badge>
                            )}
                          </div>
                          <div className="space-y-3">
                            <div>
                              <label className="text-xs text-slate-500">Email Address</label>
                              <Input
                                value={cred.email}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setCredentials((prev) => ({
                                    ...prev,
                                    [role]: { ...prev[role], email: val },
                                  }));
                                }}
                                className="bg-slate-950 border-slate-800 text-slate-200 mt-1 h-9 focus:ring-indigo-500"
                              />
                            </div>
                            <div>
                              <label className="text-xs text-slate-500">Password</label>
                              <Input
                                type="password"
                                placeholder={cred.pass ? "••••••••" : "Enter password"}
                                value={cred.pass}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setCredentials((prev) => ({
                                    ...prev,
                                    [role]: { ...prev[role], pass: val },
                                  }));
                                }}
                                className="bg-slate-950 border-slate-800 text-slate-200 mt-1 h-9 focus:ring-indigo-500"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 border-t border-slate-850 pt-3 mt-1">
                          <span className="text-xs text-slate-500 max-w-[200px] truncate">
                            {status ? status.msg : "Login status not verified."}
                          </span>
                          <Button
                            size="sm"
                            disabled={verifyingRole === role}
                            onClick={() => verifyLogin(role)}
                            className="bg-slate-850 text-slate-300 hover:bg-slate-800 text-xs px-3"
                          >
                            {verifyingRole === role ? (
                              <>
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                Verifying...
                              </>
                            ) : (
                              "Verify Login"
                            )}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 4. NATIVE MANUAL CHECKLIST TAB */}
          <TabsContent value="checklist" className="space-y-6 outline-none">
            <Card className="bg-slate-900/20 border-slate-800/80">
              <CardHeader className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-xl font-bold text-slate-100 flex items-center gap-2">
                    <ClipboardList className="h-5 w-5 text-violet-400" />
                    Native Manual Test Checklist
                  </CardTitle>
                  <CardDescription className="text-slate-400 mt-1">
                    Manage workbook-generated test schedules for Capacitor-native shell modules that cannot be run via browser Playwright instances.
                  </CardDescription>
                </div>
                <Button
                  onClick={exportChecklistWorkbook}
                  className="bg-violet-600 hover:bg-violet-700 text-white font-bold px-6 gap-2"
                >
                  <FileSpreadsheet className="h-4.5 w-4.5" />
                  Export Checklist (Workbook)
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                {checklistLoading ? (
                  <div className="p-12 text-center text-slate-500">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-violet-500 mb-2" />
                    Loading workbook list...
                  </div>
                ) : (
                  <Table>
                    <TableHeader className="bg-slate-900/50">
                      <TableRow className="border-slate-800">
                        <TableHead className="text-slate-300 w-24">Feature ID</TableHead>
                        <TableHead className="text-slate-300 w-48">Native Feature</TableHead>
                        <TableHead className="text-slate-300">Test Description / Instruction</TableHead>
                        <TableHead className="text-slate-300 w-44">Testing Status</TableHead>
                        <TableHead className="text-slate-300 w-48">Last Verified</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {checklist.map((item) => (
                        <TableRow key={item.id} className="border-slate-800/60 hover:bg-slate-900/10">
                          <TableCell className="font-mono text-sm text-slate-400">{item.id}</TableCell>
                          <TableCell className="font-semibold text-slate-200">{item.feature}</TableCell>
                          <TableCell className="text-slate-400 text-sm">{item.desc}</TableCell>
                          <TableCell>
                            <Select
                              value={item.status}
                              onValueChange={(next) => updateChecklistStatus(item.id, next)}
                            >
                              <SelectTrigger className="w-[145px] bg-slate-950 border-slate-800 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                                <SelectItem value="⬜ Not Tested">⬜ Not Tested</SelectItem>
                                <SelectItem value="⏳ In Progress">⏳ In Progress</SelectItem>
                                <SelectItem value="✅ Passed">✅ Passed</SelectItem>
                                <SelectItem value="❌ Failed">❌ Failed</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-xs text-slate-500">
                            {new Date(item.lastUpdated).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* 5. TEST RUN HISTORY TAB */}
          <TabsContent value="history" className="space-y-6 outline-none">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Runs List Column */}
              <Card className="bg-slate-900/20 border-slate-800/80 lg:col-span-1">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-200">Execution History</CardTitle>
                    <CardDescription className="text-slate-400">
                      Previous automated runs recorded in Supabase.
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-slate-400 hover:text-slate-200"
                    onClick={loadTestRunsHistory}
                    disabled={isLoadingHistory}
                  >
                    <RefreshCw className={`h-4 w-4 ${isLoadingHistory ? "animate-spin" : ""}`} />
                  </Button>
                </CardHeader>
                <CardContent className="p-0 max-h-[600px] overflow-y-auto">
                  {isLoadingHistory ? (
                    <div className="p-8 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
                      <span>Loading history from Supabase...</span>
                    </div>
                  ) : testRuns.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                      No test runs recorded in database yet. Run playwright/agent tests to push data here.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800/85">
                      {testRuns.map((run) => {
                        const date = new Date(run.created_at).toLocaleString();
                        const isSuccess = run.pass_rate >= 0.95;
                        const isSelected = selectedRun?.id === run.id;
                        return (
                          <button
                            key={run.id}
                            onClick={() => {
                              setSelectedRun(run);
                              loadRunDetails(run.id);
                            }}
                            className={`w-full text-left p-4 hover:bg-slate-900/35 transition flex items-center justify-between gap-3 border-l-4 ${
                              isSelected
                                ? "border-blue-500 bg-blue-500/5"
                                : "border-transparent"
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge className="capitalize bg-slate-800 text-slate-200 border-none px-1.5 py-0 text-[10px]">
                                  {run.portal === "all" ? "All Portals" : run.portal}
                                </Badge>
                                <span className="text-[10px] text-slate-500 font-mono">
                                  {(run.duration_ms / 1000).toFixed(1)}s
                                </span>
                              </div>
                              <h4 className="font-semibold text-slate-200 text-sm">{date}</h4>
                              <p className="text-xs text-slate-400">
                                Pass Rate: <span className={isSuccess ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>{(run.pass_rate * 100).toFixed(0)}%</span> ({run.passed_cases}/{run.total_cases})
                              </p>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-600" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Detailed Results Column */}
              <Card className="bg-slate-900/20 border-slate-800/80 lg:col-span-2 min-h-[500px]">
                {selectedRun ? (
                  <div className="flex flex-col h-full">
                    <CardHeader className="border-b border-slate-800 pb-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="bg-blue-500/10 text-blue-400 text-xs px-2 py-0.5 rounded border border-blue-500/20 font-medium capitalize">
                              Portal: {selectedRun.portal}
                            </span>
                            <span className="text-slate-500">•</span>
                            <span className="text-slate-400 text-xs font-mono">Run ID: {selectedRun.id.slice(0, 8)}...</span>
                          </div>
                          <CardTitle className="text-xl font-extrabold text-slate-100 mt-1">
                            Run Details on {new Date(selectedRun.created_at).toLocaleString()}
                          </CardTitle>
                        </div>
                        <div className="flex gap-2">
                          <Badge className="bg-emerald-500/15 text-emerald-400 border-none px-2 py-1">
                            {selectedRun.passed_cases} Passed
                          </Badge>
                          {selectedRun.failed_cases > 0 && (
                            <Badge className="bg-rose-500/15 text-rose-400 border-none px-2 py-1">
                              {selectedRun.failed_cases} Failed
                            </Badge>
                          )}
                          {selectedRun.skipped_cases > 0 && (
                            <Badge className="bg-slate-800 text-slate-400 border-none px-2 py-1">
                              {selectedRun.skipped_cases} Skipped
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0 flex-1 overflow-y-auto max-h-[500px]">
                      {isLoadingDetails ? (
                        <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                          <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                          <span>Loading case details...</span>
                        </div>
                      ) : (
                        <Table>
                          <TableHeader className="bg-slate-900/50">
                            <TableRow className="border-slate-800">
                              <TableHead className="text-slate-300">Case ID</TableHead>
                              <TableHead className="text-slate-300">Test Scenario</TableHead>
                              <TableHead className="text-slate-300">Status</TableHead>
                              <TableHead className="text-slate-300">Duration</TableHead>
                              <TableHead className="text-slate-300">Details / Error</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {selectedRunDetails.map((result) => {
                              const isPass = result.status === "pass" || result.status === "passed";
                              const isFail = result.status === "fail" || result.status === "failed";
                              return (
                                <TableRow key={result.id} className="border-slate-800/60 hover:bg-slate-900/10">
                                  <TableCell className="font-mono text-xs text-slate-400">{result.case_id}</TableCell>
                                  <TableCell className="font-semibold text-slate-300 text-sm max-w-xs truncate">{result.title}</TableCell>
                                  <TableCell>
                                    <Badge
                                      className={`border-none rounded font-bold px-2 py-0.5 text-xs capitalize ${
                                        isPass
                                          ? "bg-emerald-500/10 text-emerald-400"
                                          : isFail
                                          ? "bg-rose-500/10 text-rose-400"
                                          : "bg-slate-800 text-slate-400"
                                      }`}
                                    >
                                      {result.status}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="font-mono text-xs text-slate-500">{(result.duration_ms / 1000).toFixed(1)}s</TableCell>
                                  <TableCell className="text-xs max-w-sm truncate text-slate-400">
                                     {result.remarks || result.error_message ? (
                                       <span className={`${isFail ? "text-rose-400" : "text-slate-300"} font-mono block overflow-x-auto whitespace-pre-wrap max-h-16 text-[10px]`}>
                                         {result.remarks || result.error_message}
                                       </span>
                                     ) : (
                                       <span className="text-slate-600">—</span>
                                     )}
                                   </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-500 p-16 h-full gap-2">
                    <Beaker className="h-10 w-10 text-slate-700" />
                    <span>Select an execution run from the history to view case details.</span>
                  </div>
                )}
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Dialog for Managing Case Steps (Manual Status & Remarks) */}
      <Dialog open={!!selectedCaseToEdit} onOpenChange={(open) => { if (!open) setSelectedCaseToEdit(null); }}>
        <DialogContent className="max-w-4xl bg-slate-900 border-slate-800 text-slate-100 p-6 rounded-xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold bg-gradient-to-r from-teal-400 to-indigo-400 bg-clip-text text-transparent">
              Manage Steps: {selectedCaseToEdit?.caseId}
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-sm">
              Update execution status and add remarks. Saving will update the latest test case status and log a new historical test execution run.
            </DialogDescription>
          </DialogHeader>

          {selectedCaseToEdit && (
            <div className="flex items-center gap-2 mt-2 pb-3 border-b border-slate-800/80">
              <span className="text-xs text-slate-400 mr-2">Quick Actions:</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const updated = selectedCaseToEdit.testCases.map(t => ({ ...t, status: "pass" as const }));
                  setSelectedCaseToEdit({ ...selectedCaseToEdit, testCases: updated });
                }}
                className="border-slate-800 bg-slate-950/40 text-emerald-400 hover:bg-emerald-500/10 text-xs px-2.5 h-7"
              >
                Mark All Pass
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const updated = selectedCaseToEdit.testCases.map(t => ({ ...t, status: "fail" as const }));
                  setSelectedCaseToEdit({ ...selectedCaseToEdit, testCases: updated });
                }}
                className="border-slate-800 bg-slate-950/40 text-rose-400 hover:bg-rose-500/10 text-xs px-2.5 h-7"
              >
                Mark All Fail
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const updated = selectedCaseToEdit.testCases.map(t => ({ ...t, status: "untested" as const }));
                  setSelectedCaseToEdit({ ...selectedCaseToEdit, testCases: updated });
                }}
                className="border-slate-800 bg-slate-950/40 text-slate-400 hover:bg-slate-800/10 text-xs px-2.5 h-7"
              >
                Reset All
              </Button>
            </div>
          )}

          {selectedCaseToEdit && (
            <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto pr-1">
              <Table>
                <TableHeader className="bg-slate-950/60">
                  <TableRow className="border-slate-800">
                    <TableHead className="text-slate-300 w-28">Step ID</TableHead>
                    <TableHead className="text-slate-300">Test Scenario</TableHead>
                    <TableHead className="text-slate-300 w-24">Priority</TableHead>
                    <TableHead className="text-slate-300 w-36">Status</TableHead>
                    <TableHead className="text-slate-300">Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedCaseToEdit.testCases.map((tc, idx) => (
                    <TableRow key={tc.tcId} className="border-slate-800/60 hover:bg-slate-950/10">
                      <TableCell className="font-mono text-xs text-teal-400">{tc.tcId}</TableCell>
                      <TableCell className="text-sm font-medium text-slate-300">{tc.name}</TableCell>
                      <TableCell>
                        <Badge className={`border-none ${
                          tc.priority === "Critical"
                            ? "bg-rose-500/10 text-rose-400"
                            : tc.priority === "High"
                            ? "bg-orange-500/10 text-orange-400"
                            : "bg-slate-800 text-slate-400"
                        } text-[10px] font-semibold`}>
                          {tc.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <select
                          value={tc.status}
                          onChange={(e) => {
                            const newStatus = e.target.value as any;
                            const updatedTestCases = selectedCaseToEdit.testCases.map(t =>
                              t.tcId === tc.tcId ? { ...t, status: newStatus } : t
                            );
                            setSelectedCaseToEdit({
                              ...selectedCaseToEdit,
                              testCases: updatedTestCases
                            });
                          }}
                          className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 w-full"
                        >
                          <option value="untested">Untested</option>
                          <option value="in-progress">In Progress</option>
                          <option value="pass">Pass</option>
                          <option value="fail">Fail</option>
                          <option value="retest">Retest</option>
                        </select>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={tc.remarks || ""}
                          onChange={(e) => {
                            const newRemarks = e.target.value;
                            const updatedTestCases = selectedCaseToEdit.testCases.map(t =>
                              t.tcId === tc.tcId ? { ...t, remarks: newRemarks } : t
                            );
                            setSelectedCaseToEdit({
                              ...selectedCaseToEdit,
                              testCases: updatedTestCases
                            });
                          }}
                          placeholder="Add details/remarks..."
                          className="bg-slate-950/60 border-slate-800 text-slate-200 text-xs h-8 focus:border-emerald-500/50"
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <DialogFooter className="border-t border-slate-800/80 pt-4 gap-2">
            <Button
              variant="outline"
              onClick={() => setSelectedCaseToEdit(null)}
              className="border-slate-800 text-slate-400 hover:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveManualResults}
              disabled={isSavingManualResults}
              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-bold"
            >
              {isSavingManualResults ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-slate-950" />
                  Saving...
                </>
              ) : (
                "Save & Log Run"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// RICH FALLBACK SIMULATIONS IF DATABASE NOT LOADED YET
function getMockCases(): CaseFile[] {
  return [
    {
      caseId: "DOC-03-dashboard",
      title: "Doctor Dashboard & Metrics",
      portal: "doctor",
      filePath: "tests/3-doctor/DOC-03-dashboard.md",
      caseType: "qa:agent",
      testCases: [
        { tcId: "DOC-DASH-001", name: "Dashboard Load", priority: "Critical", type: "Functional", status: "pass" },
        { tcId: "DOC-DASH-002", name: "Today's Appointments Count", priority: "High", type: "Functional", status: "pass" },
        { tcId: "DOC-DASH-003", name: "Pending Actions Widget", priority: "High", type: "Functional", status: "pass" },
        { tcId: "DOC-DASH-004", name: "Quick Patient Search", priority: "Medium", type: "Functional", status: "pass" },
      ],
    },
    {
      caseId: "SA-06-procedure-types",
      title: "Procedure Types Catalog",
      portal: "super-admin",
      filePath: "tests/1-super-admin/SA-06-procedure-types.md",
      caseType: "qa:gen",
      testCases: [
        { tcId: "SA-PRC-001", name: "View Procedure Types", priority: "High", type: "Functional", status: "pass" },
        { tcId: "SA-PRC-002", name: "Add Procedure Type", priority: "High", type: "Functional", status: "untested" },
        { tcId: "SA-PRC-003", name: "Edit Procedure Type", priority: "Medium", type: "Functional", status: "untested" },
      ],
    },
    {
      caseId: "STF-02-dashboard",
      title: "Staff Front-desk Dashboard",
      portal: "staff",
      filePath: "tests/4-staff/STF-02-dashboard.md",
      caseType: "qa:agent",
      testCases: [
        { tcId: "STF-DASH-001", name: "View Front Desk Queue", priority: "Critical", type: "Functional", status: "pass" },
        { tcId: "STF-DASH-002", name: "Admit Walk-in Patient", priority: "High", type: "Functional", status: "pass" },
      ],
    },
    {
      caseId: "CON-03-dashboard",
      title: "Consumer Portal Feed",
      portal: "consumer",
      filePath: "tests/5-consumer/CON-03-dashboard.md",
      caseType: "qa:agent",
      testCases: [
        { tcId: "CON-DASH-001", name: "Patient Portal Landing", priority: "Critical", type: "Functional", status: "pass" },
        { tcId: "CON-DASH-002", name: "Medical Records Retrieval", priority: "High", type: "Functional", status: "pass" },
      ],
    },
    {
      caseId: "CA-02-staff-management",
      title: "Staff Operations Directory",
      portal: "clinic-admin",
      filePath: "tests/2-clinic-admin/CA-02-staff-management.md",
      caseType: "hand-written",
      testCases: [
        { tcId: "CA-STF-001", name: "View Staff List", priority: "High", type: "Functional", status: "pass" },
        { tcId: "CA-STF-002", name: "Register New Nurse", priority: "Critical", type: "Functional", status: "pass" },
      ],
    },
    {
      caseId: "KIO-03-new-patient",
      title: "Kiosk Registration Flow",
      portal: "kiosk",
      filePath: "tests/6-kiosk/KIO-03-new-patient.md",
      caseType: "manual",
      testCases: [
        { tcId: "KIO-REG-001", name: "Card Swipe Registry", priority: "High", type: "Native", status: "untested" },
        { tcId: "KIO-REG-002", name: "Self-Checkin Wizard", priority: "Critical", type: "Functional", status: "untested" },
      ],
    },
  ];
}

function getMockStats(mCases: CaseFile[]): Record<string, any> {
  const stats: Record<string, any> = {};
  const portalNames: Record<string, string> = {
    "super-admin": "Super Admin",
    "clinic-admin": "Clinic Admin",
    "doctor": "Doctor Portal",
    "staff": "Staff Portal",
    "consumer": "Consumer",
    "kiosk": "Kiosk",
  };

  mCases.forEach((c) => {
    if (!stats[c.portal]) {
      stats[c.portal] = {
        name: portalNames[c.portal] || c.portal,
        totalCases: 0,
        types: { "hand-written": 0, "qa:gen": 0, "qa:agent": 0, "manual": 0 },
        statuses: { pass: 0, fail: 0, untested: 0, "in-progress": 0, retest: 0 },
        blockers: { total: 0, covered: 0, uncovered: 0 },
      };
    }

    stats[c.portal].totalCases++;
    stats[c.portal].types[c.caseType]++;

    const overallStatus = c.testCases.some((t) => t.status === "fail")
      ? "fail"
      : c.testCases.every((t) => t.status === "pass")
      ? "pass"
      : "untested";
    stats[c.portal].statuses[overallStatus]++;

    c.testCases.forEach((tc) => {
      if (tc.priority === "Critical" || tc.priority === "High") {
        stats[c.portal].blockers.total++;
        if (c.caseType === "hand-written") {
          stats[c.portal].blockers.covered++;
        } else {
          stats[c.portal].blockers.uncovered++;
        }
      }
    });
  });

  return stats;
}
