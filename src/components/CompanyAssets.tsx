import { useState, useEffect, useMemo } from "react";
import {
  CompanyAsset,
  AssetIssue, AssetIssueInput, AssetIssueStatus, isAssetAssignable,
  defaultAssetCategories,
  assetLocations,
  towerLocation,
  AssetAssignment,
  AssetActivityLog,
  AssetCategory,
  AssetOwnership,
  AssetStatus,
  AssetCondition,
  TeamMember,
  getTeamMemberRank,
  getRentalAlertInfo,
} from "../types";
import {
  Download,
  Upload,
  Laptop,
  Monitor,
  Smartphone,
  Router,
  Package,
  Plus,
  Search,
  Filter,
  UserCheck,
  RotateCcw,
  Truck,
  Edit2,
  Trash2,
  Archive,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  Clock,
  X,
  History,
  FileText,
  ShieldAlert,
  MapPin,
  Hash,
  Calendar,
  Users,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Settings2,
} from "lucide-react";
import {
  AssetFormModal,
  AssignAssetModal,
  ReturnAssetModal,
  ReturnToSupplierModal,
  RetireOrDeleteModal,
} from "./AssetActionModals";

import EquipmentIssues, { ReportIssueModal } from "./EquipmentIssues";
import AssetCategories from "./AssetCategories";
import { subscribeCategories } from "../firebase";
import AssetImport from "./AssetImport";
import { downloadInventory } from "../utils/assetCsv";

interface CompanyAssetsProps {
  user: { email: string; name: string };
  isAdmin: boolean;
  isLive: boolean;
  assets: CompanyAsset[];
  assignments: AssetAssignment[];
  assetLogs: AssetActivityLog[];
  issues: AssetIssue[];
  loadingIssues: boolean;
  issueError: string | null;
  onRetryIssues: () => void;
  onCreateIssue: (input: AssetIssueInput) => Promise<void>;
  onUpdateIssue: (issue: AssetIssue, status: AssetIssueStatus, response: string) => Promise<void>;
  focusedIssueId?: string | null;
  onClearFocusedIssue?: () => void;
  teamMembers: TeamMember[];
  loadingAssets: boolean;
  assetError: string | null;
  onRetry: () => void;
  onImportAssets: (rows: import("../utils/assetCsv").NewAsset[]) => Promise<void>;
  onCreateAsset: (payload: Omit<CompanyAsset, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  onUpdateAsset: (assetId: string, updates: Partial<Omit<CompanyAsset, "id" | "createdAt">>) => Promise<void>;
  onAssignAsset: (params: {
    assetId: string;
    employee: TeamMember;
    assignedDate: string;
    expectedReturnDate?: string;
    conditionAtHandover: AssetCondition;
    accessoriesHandedOver: string[];
    assignmentNotes?: string;
  }) => Promise<void>;
  onReturnAsset: (params: {
    assetId: string;
    returnedDate: string;
    conditionAtReturn: AssetCondition;
    accessoriesReturned: string[];
    missingOrDamagedItems?: string;
    returnNotes?: string;
    postReturnStatus: "Available" | "Under Maintenance";
  }) => Promise<void>;
  onReturnToSupplier: (params: {
    assetId: string;
    returnedToSupplierDate: string;
    returnedToSupplierNotes?: string;
  }) => Promise<void>;
  onRetireAsset: (assetId: string, reason: string) => Promise<void>;
  onDeleteAsset: (asset: CompanyAsset) => Promise<void>;
  focusedAssetId?: string | null;
  onClearFocusedAsset?: () => void;
  onNavigateToEmployee?: (memberId: string) => void;
}

function getCategoryIcon(category: AssetCategory) {
  switch (category) {
    case "Laptop":
      return <Laptop className="w-4 h-4" />;
    case "Monitor":
      return <Monitor className="w-4 h-4" />;
    case "Phone":
      return <Smartphone className="w-4 h-4" />;
    case "Network Equipment":
      return <Router className="w-4 h-4" />;
    default:
      return <Package className="w-4 h-4" />;
  }
}

function formatTimestamp(ts: any): string {
  if (!ts) return "—";
  try {
    const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export default function CompanyAssets({
  user,
  isAdmin,
  assets,
  assignments,
  assetLogs,
  issues, loadingIssues, issueError, onRetryIssues, onCreateIssue, onUpdateIssue, focusedIssueId, onClearFocusedIssue,
  teamMembers,
  loadingAssets,
  assetError,
  onRetry,
  onImportAssets,
  onCreateAsset,
  onUpdateAsset,
  onAssignAsset,
  onReturnAsset,
  onReturnToSupplier,
  onRetireAsset,
  onDeleteAsset,
  focusedAssetId = null,
  onClearFocusedAsset,
  onNavigateToEmployee,
}: CompanyAssetsProps) {
  const [categories, setCategories] = useState<string[]>(defaultAssetCategories);
  const [categoryError, setCategoryError] = useState("");
  const [categoryRetry, setCategoryRetry] = useState(0);
  const [manageCategories, setManageCategories] = useState(false);
  useEffect(() => {
    if (!isAdmin) return;
    setCategoryError("");
    return subscribeCategories(setCategories, () => {
      setCategoryError("Could not load asset categories. Check the published Firestore rules and retry.");
    });
  }, [isAdmin, categoryRetry]);
  // Search and Filter States
  const [section, setSection] = useState<"inventory" | "assignments" | "issues">("inventory");
  const [assignmentView, setAssignmentView] = useState<"active" | "history">("active");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [reportAsset, setReportAsset] = useState<CompanyAsset | null>(null);
  useEffect(() => {
    if (focusedIssueId) { setSection("issues"); setSelectedAssetId(null); }
  }, [focusedIssueId]);
  const [search, setSearch] = useState("");
  const [inventoryLayout, setInventoryLayout] = useState<"list" | "cards">(() => {
    try { return localStorage.getItem("codebyte_inventory_layout") === "cards" ? "cards" : "list"; } catch { return "list"; }
  });
  const chooseInventoryLayout = (layout: "list" | "cards") => {
    setInventoryLayout(layout);
    try { localStorage.setItem("codebyte_inventory_layout", layout); } catch { /* preference only */ }
  };
  const [locationFilter, setLocationFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [ownershipFilter, setOwnershipFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showTools, setShowTools] = useState(false);

  // Selected Asset for Details Panel
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [detailsTab, setDetailsTab] = useState<"overview" | "history" | "issues" | "logs">("overview");

  useEffect(() => {
    if (focusedAssetId) {
      setSection("inventory");
      setSelectedAssetId(focusedAssetId);
      setDetailsTab("overview");
      onClearFocusedAsset?.();
    }
  }, [focusedAssetId, onClearFocusedAsset]);

  // Helper to resolve a TeamMember from assignment info (if clickable for current user)
  const resolveLinkedEmployee = (
    employeeId?: string | null,
    employeeEmail?: string | null,
    employeeName?: string | null
  ): TeamMember | undefined => {
    const member = teamMembers.find((m) => {
      if (employeeId && m.id === employeeId) return true;
      if (
        employeeEmail &&
        !employeeEmail.endsWith("@noemail.local") &&
        m.email.toLowerCase().trim() === employeeEmail.toLowerCase().trim()
      ) {
        return true;
      }
      if (
        employeeName &&
        m.name.toLowerCase().trim() === employeeName.toLowerCase().trim()
      ) {
        return true;
      }
      return false;
    });
    if (!member) return undefined;
    if (isAdmin) return member;
    const currentEmail = (user?.email || "").toLowerCase().trim();
    const currentName = (user?.name || "").toLowerCase().trim();
    const mEmail = (member.email || "").toLowerCase().trim();
    const mName = (member.name || "").toLowerCase().trim();
    if (
      (currentEmail && !mEmail.endsWith("@noemail.local") && mEmail === currentEmail) ||
      (currentName && mName === currentName)
    ) {
      return member;
    }
    return undefined;
  };

  const [importOpen, setImportOpen] = useState(false);

  // Action Modals State
  const [isAssetFormOpen, setIsAssetFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<CompanyAsset | null>(null);
  const [assignModalAsset, setAssignModalAsset] = useState<CompanyAsset | null>(null);
  const [returnModalAsset, setReturnModalAsset] = useState<CompanyAsset | null>(null);
  const [supplierModalAsset, setSupplierModalAsset] = useState<CompanyAsset | null>(null);
  const [retireOrDeleteTarget, setRetireOrDeleteTarget] = useState<{
    asset: CompanyAsset;
    mode: "retire" | "delete";
  } | null>(null);

  const currentUserEmail = user.email.toLowerCase().trim();

  // Enforce permission scope on visible assets
  const visibleAssets = useMemo(() => {
    if (isAdmin) return assets;
    return assets.filter(
      (a) =>
        a.status === "Assigned" &&
        (a.assignedEmployeeEmail || "").toLowerCase().trim() === currentUserEmail
    );
  }, [assets, isAdmin, currentUserEmail]);

  // Rented assets needing attention (due within 30 days or overdue, excluding Returned to Supplier / Retired)
  const rentalAlerts = useMemo(() => {
    return visibleAssets.filter((a) => {
      const alert = getRentalAlertInfo(a);
      return alert.level === "overdue" || alert.level === "due-today" || alert.level === "due-soon";
    });
  }, [visibleAssets]);

  // Deactivated or removed employees still holding assets
  const deactivatedEmployeeAssets = useMemo(() => {
    if (!isAdmin) return [];
    const activeMemberIds = new Set(
      teamMembers.filter((m) => m.status !== "Deactivated").map((m) => m.id)
    );
    const activeMemberEmails = new Set(
      teamMembers
        .filter((m) => m.status !== "Deactivated")
        .map((m) => m.email.toLowerCase().trim())
    );

    return visibleAssets.filter((a) => {
      if (a.status !== "Assigned") return false;
      if (a.assignedEmployeeDeactivated) return true;
      const empId = a.assignedEmployeeId || "";
      const empEmail = (a.assignedEmployeeEmail || "").toLowerCase().trim();
      const idActive = empId && activeMemberIds.has(empId);
      const emailActive = empEmail && activeMemberEmails.has(empEmail);
      return !idActive && !emailActive;
    });
  }, [visibleAssets, teamMembers, isAdmin]);

  // Filtered assets for the table
  const matchingAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleAssets.filter((asset) => {
      if (q) {
        const matchCode = (asset.assetCode || "").toLowerCase().includes(q);
        const matchName = (asset.assetName || "").toLowerCase().includes(q);
        const matchSerial = (asset.serialNumber || "").toLowerCase().includes(q);
        const matchBrand = (asset.brandModel || "").toLowerCase().includes(q);
        const matchEmpName = (asset.assignedEmployeeName || "").toLowerCase().includes(q);
        const matchEmpEmail = (asset.assignedEmployeeEmail || "").toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchSerial && !matchBrand && !matchEmpName && !matchEmpEmail) {
          return false;
        }
      }
      if (isAdmin && categoryFilter !== "" && asset.category !== categoryFilter) return false;
      if (isAdmin && ownershipFilter !== "all" && asset.ownershipType !== ownershipFilter) return false;
      if (isAdmin && locationFilter !== "all" && towerLocation(asset.location) !== locationFilter) return false;
      if (isAdmin && employeeFilter !== "all") {
        if (employeeFilter === "unassigned") {
          if (asset.status === "Assigned" || asset.assignedEmployeeId) return false;
        } else {
          const matchesId = asset.assignedEmployeeId === employeeFilter;
          const targetMember = teamMembers.find((m) => m.id === employeeFilter);
          const matchesEmail =
            targetMember &&
            (asset.assignedEmployeeEmail || "").toLowerCase().trim() ===
              targetMember.email.toLowerCase().trim();
          if (!matchesId && !matchesEmail) return false;
        }
      }
      return true;
    });
  }, [
    visibleAssets,
    search,
    categoryFilter,
    ownershipFilter,
    locationFilter,
    employeeFilter,
    isAdmin,
    teamMembers,
  ]);

  const activeIssues = useMemo(() => issues.filter(i => i.status !== "Resolved"), [issues]);
  const heldAssetIds = useMemo(() => new Set(activeIssues.filter(i => i.priority !== "Minor").map(i => i.assetId)), [activeIssues]);
  const readyToAssign = (a: CompanyAsset) => isAssetAssignable(a) && !heldAssetIds.has(a.id);
  const filteredAssets = matchingAssets.filter(a => !isAdmin || statusFilter === "all" || (statusFilter === "Available" ? readyToAssign(a) : statusFilter === "Under Maintenance" ? a.status === "Under Maintenance" || (a.status === "Available" && !readyToAssign(a)) : a.status === statusFilter));
  const activeRecordFor = (a: CompanyAsset) => assignments.find(r => r.assetId === a.id && r.status === "Active" && (!a.activeAssignmentId || r.id === a.activeAssignmentId) && (isAdmin || (r.employeeEmail || "").toLowerCase().trim() === currentUserEmail));
  const openDetails = (id: string) => {setSelectedAssetId(id); setDetailsTab("overview");};
  const aq = assignmentSearch.trim().toLowerCase();
  const matchesAssignmentSearch = (...values: (string | null | undefined)[]) => !aq || values.some(v => v?.toLowerCase().includes(aq));
  const shownAssignments = assignments.filter(a => (assignmentView === "active" ? a.status === "Active" : a.status !== "Active") && matchesAssignmentSearch(a.employeeName, a.employeeEmail, a.assetName, a.assetCode));
  const legacyAssignments = visibleAssets.filter(a => a.status === "Assigned" && !activeRecordFor(a) && matchesAssignmentSearch(a.assignedEmployeeName, a.assetCode, a.assetName));

  const sortedTeamMembers = useMemo(() => {
    return [...teamMembers].sort((a, b) => {
      const rA = getTeamMemberRank(a);
      const rB = getTeamMemberRank(b);
      if (rA !== rB) return rA - rB;
      return a.name.localeCompare(b.name);
    });
  }, [teamMembers]);

  const selectedAsset = useMemo(
    () => visibleAssets.find((a) => a.id === selectedAssetId) || null,
    [visibleAssets, selectedAssetId]
  );

  const selectedAssetAssignments = useMemo(() => {
    if (!selectedAsset) return [];
    return assignments.filter((asgn) => asgn.assetId === selectedAsset.id);
  }, [assignments, selectedAsset]);

  const filterCategories = [...new Set([...categories, ...visibleAssets.map(asset => asset.category)])];
  const selectedAssetLogs = useMemo(() => {
    if (!selectedAsset) return [];
    return assetLogs.filter((log) => log.assetId === selectedAsset.id);
  }, [assetLogs, selectedAsset]);

  const availableAssets = visibleAssets.filter(readyToAssign);

  const handleSaveAssetForm = async (
    payload: Omit<CompanyAsset, "id" | "createdAt" | "updatedAt">,
    assetId?: string
  ) => {
    if (assetId) {
      await onUpdateAsset(assetId, payload);
    } else {
      await onCreateAsset(payload);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setLocationFilter("all");
    setCategoryFilter("");
    setOwnershipFilter("all");
    setStatusFilter("all");
    setEmployeeFilter("all");
  };

  const advancedFilterCount = isAdmin ? [
    locationFilter !== "all", categoryFilter !== "", ownershipFilter !== "all", employeeFilter !== "all", statusFilter !== "all",
  ].filter(Boolean).length : 0;
  const hasActiveFilters = search.trim() !== "" || advancedFilterCount > 0;

  if (assetError) {
    return (
      <section className="p-6 space-y-3" role="alert">
        <h1 className="text-2xl font-bold">{isAdmin ? "Company Assets" : "My Equipment"}</h1>
        <p>{assetError}</p>
        <button type="button" className="rounded-lg px-4 py-2 bg-indigo-600 text-white" onClick={onRetry}>Retry</button>
      </section>
    );
  }

  return (
    <div className="cb-page cb-assets-page min-w-0 p-4 sm:p-6 xl:p-8 space-y-5 sm:space-y-6 flex-1 max-w-7xl mx-auto w-full">
      <header className="cb-page-heading flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">{isAdmin ? "Company Assets" : "My Equipment"}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{isAdmin ? "Equipment, assignments and maintenance — all in one place." : "Your assigned equipment and any problems you have reported."}</p>
        </div>
        {isAdmin && <button type="button" className="cb-primary rounded-lg px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0" onClick={() => {setEditingAsset(null); setIsAssetFormOpen(true);}}><Plus size={18}/> Add asset</button>}
      </header>

      {isAdmin && <>
        <nav aria-label="Equipment management sections" className="cb-equipment-nav grid grid-cols-3 gap-1 rounded-xl p-1 bg-slate-100 dark:bg-slate-800">
          {([['inventory','Inventory',Package],['assignments','Assignments',Users],['issues','Issues',Wrench]] as const).map(([key,label,Icon]) => <button type="button" key={key} aria-pressed={section === key} onClick={() => {setSection(key); onClearFocusedIssue?.();}} className={`min-w-0 min-h-12 px-1.5 sm:px-3 py-2 rounded-lg flex flex-col sm:flex-row justify-center items-center gap-1.5 text-xs sm:text-sm font-semibold ${section === key ? "bg-white dark:bg-slate-900 shadow-sm text-indigo-700 dark:text-indigo-300" : "text-slate-600 dark:text-slate-300 hover:text-indigo-600"}`}><Icon size={17} className="shrink-0"/><span>{label}{key === 'issues' && activeIssues.length > 0 && <span className="ml-1 text-rose-600 dark:text-rose-400">({activeIssues.length})</span>}</span></button>)}
        </nav>
        {issueError && section !== "issues" && <div role="alert" className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-800 dark:text-amber-200">Equipment reports could not be loaded. Publish the updated Firestore rules and retry. <button type="button" className="underline font-semibold" onClick={onRetryIssues}>Retry</button></div>}
      </>}

      {isAdmin && section === "inventory" && <>
        <section className="cb-inventory-summary grid grid-cols-2 xl:grid-cols-4 gap-2.5" aria-label="Inventory summary">
          {([['all','Total assets',visibleAssets.length],['Available','Ready to assign',visibleAssets.filter(readyToAssign).length],['Assigned','Assigned',visibleAssets.filter(a => a.status === 'Assigned').length],['Under Maintenance','Maintenance / hold',visibleAssets.filter(a => a.status === 'Under Maintenance' || (a.status === 'Available' && !readyToAssign(a))).length]] as const).map(([value,label,count]) => <button key={value} type="button" aria-pressed={statusFilter === value} onClick={() => {resetFilters(); setStatusFilter(value);}} className={`min-w-0 text-left rounded-xl border p-3 sm:p-4 bg-white dark:bg-slate-900 ${statusFilter === value ? "border-indigo-400 dark:border-indigo-500 ring-1 ring-indigo-300 dark:ring-indigo-700" : "border-slate-200 dark:border-slate-800"}`}><span className="block text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span><span className="block mt-1 text-2xl sm:text-3xl tabular-nums font-bold">{loadingAssets ? '—' : count}</span></button>)}
        </section>
        {(rentalAlerts.length > 0 || deactivatedEmployeeAssets.length > 0) && <details className="cb-equipment-alert rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 sm:p-4"><summary className="cursor-pointer font-semibold text-sm text-amber-900 dark:text-amber-200">{rentalAlerts.length + deactivatedEmployeeAssets.length} inventory alerts · View details</summary><div className="mt-3 space-y-2 text-xs">{rentalAlerts.map(a => <button type="button" className="block text-left underline" key={`rental-${a.id}`} onClick={() => openDetails(a.id)}>{a.assetCode} · {a.assetName} · {getRentalAlertInfo(a).label}</button>)}{deactivatedEmployeeAssets.map(a => <button type="button" className="block text-left underline" key={`former-${a.id}`} onClick={() => openDetails(a.id)}>{a.assetCode} · Held by former/deactivated employee: {a.assignedEmployeeName || 'Unknown'}</button>)}</div></details>}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[min(100%,14rem)]"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search inventory" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, asset ID, employee…" className="w-full min-w-0 pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"/></div>
            <button type="button" onClick={() => setShowFilters(v => !v)} aria-expanded={showFilters} className="cb-equipment-button"><Filter size={16}/> Filters{advancedFilterCount ? ` (${advancedFilterCount})` : ''}</button>
            <button type="button" onClick={() => setShowTools(v => !v)} aria-expanded={showTools} className="cb-equipment-button"><Settings2 size={16}/> Tools</button>
          </div>
          {showFilters && <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
            <label className="space-y-1 font-semibold">Category<select className="cb-equipment-select" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="">All categories</option>{filterCategories.map(c => <option key={c}>{c}</option>)}</select></label>
            <label className="space-y-1 font-semibold">Office<select className="cb-equipment-select" value={locationFilter} onChange={e => setLocationFilter(e.target.value)}><option value="all">All locations</option>{assetLocations.map(c => <option key={c}>{c}</option>)}</select></label>
            <label className="space-y-1 font-semibold">Status<select className="cb-equipment-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="Available">Ready to assign</option><option value="Assigned">Assigned</option><option value="Under Maintenance">Maintenance / hold</option><option>Returned to Supplier</option><option>Retired</option></select></label>
            <label className="space-y-1 font-semibold">Ownership<select className="cb-equipment-select" value={ownershipFilter} onChange={e => setOwnershipFilter(e.target.value)}><option value="all">All ownership types</option><option>Company-owned</option><option>Rented</option></select></label>
            <label className="space-y-1 font-semibold">Employee<select className="cb-equipment-select" value={employeeFilter} onChange={e => setEmployeeFilter(e.target.value)}><option value="all">All employees</option><option value="unassigned">Unassigned</option>{sortedTeamMembers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          </div>}
          {showTools && <div className="grid sm:grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800"><button type="button" disabled={!!categoryError} className="cb-equipment-button" onClick={() => setManageCategories(true)}>Manage categories</button><button type="button" className="cb-equipment-button" disabled={loadingAssets || !!categoryError} onClick={() => setImportOpen(true)}><Upload size={16}/> Import CSV</button><button type="button" className="cb-equipment-button" disabled={loadingAssets || (assets.length > 0 && !filteredAssets.length)} onClick={() => downloadInventory(filteredAssets)}><Download size={16}/> {assets.length ? `Export CSV (${filteredAssets.length})` : 'CSV template'}</button><p className="sm:col-span-3 text-xs text-slate-500 dark:text-slate-400">Exports use the current inventory filters.</p></div>}
          {hasActiveFilters && <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500 dark:text-slate-400"><span>{filteredAssets.length} matching assets</span><button type="button" className="text-indigo-600 dark:text-indigo-400 font-semibold underline" onClick={resetFilters}>Clear filters</button></div>}
          {categoryError && <p role="alert" className="text-xs">{categoryError} <button type="button" className="underline" onClick={() => setCategoryRetry(n => n + 1)}>Retry</button></p>}
        </section>
      </>}

      {(!isAdmin || section === "inventory") && <section className="space-y-3 min-w-0" aria-label={isAdmin ? "Asset inventory" : "My equipment"}>
        <div className="cb-inventory-heading flex flex-wrap items-center justify-between gap-2"><div className="flex items-baseline gap-2"><h2 className="text-base font-bold">{isAdmin ? 'Inventory' : 'Your equipment'}</h2>{!loadingAssets && <span className="text-xs text-slate-500 dark:text-slate-400">{filteredAssets.length} {filteredAssets.length === 1 ? 'item' : 'items'}</span>}</div><div className="cb-view-toggle" role="group" aria-label="Inventory display"><button type="button" aria-pressed={inventoryLayout === "list"} onClick={() => chooseInventoryLayout("list")}>List</button><button type="button" aria-pressed={inventoryLayout === "cards"} onClick={() => chooseInventoryLayout("cards")}>Cards</button></div></div>
        {loadingAssets ? <p role="status" className="cb-equipment-empty">Loading equipment…</p> : !filteredAssets.length ? <div className="cb-equipment-empty space-y-2"><Package className="mx-auto text-slate-400" size={30}/><p className="font-semibold">{isAdmin ? hasActiveFilters ? 'No matching equipment' : 'No assets registered yet' : 'No equipment assigned to you'}</p><p className="text-sm text-slate-500 dark:text-slate-400">{isAdmin ? 'Use Add asset to register equipment or change your filters.' : 'Your equipment will appear here when an administrator assigns it to you.'}</p>{hasActiveFilters && <button type="button" onClick={resetFilters} className="text-sm text-indigo-600 dark:text-indigo-400 underline">Clear filters</button>}</div> : <div className={`cb-inventory-grid ${inventoryLayout === "list" ? "cb-inventory-list" : "cb-inventory-cards"} min-w-0`}>
          {filteredAssets.map(asset => {
            const record = activeRecordFor(asset);
            const accessories = record?.accessoriesHandedOver ?? asset.accessories ?? [];
            const due = getRentalAlertInfo(asset);
            const open = activeIssues.filter(i => i.assetId === asset.id);
            const isHeld = asset.status === 'Available' && !readyToAssign(asset);
            return <article key={asset.id} className="cb-asset-card cb-equipment-card min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
              <div className="cb-inventory-item-name flex items-start gap-3 min-w-0"><div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 shrink-0 flex justify-center items-center">{getCategoryIcon(asset.category)}</div><div className="flex-1 min-w-0"><h3 className="font-bold text-base leading-snug">{asset.assetName}</h3><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{asset.assetCode} · {asset.category}</p></div></div>
              <div className="cb-inventory-item-status flex flex-wrap gap-2 text-xs font-medium"><span className={`px-2 py-1 rounded-md ${isHeld || asset.status === 'Under Maintenance' ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' : asset.status === 'Available' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : asset.status === 'Assigned' ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{isAdmin ? isHeld ? 'On hold · Inspect' : asset.status : 'Assigned to you'}</span>{open.length > 0 && <span className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">{open.length} active {open.length === 1 ? 'issue' : 'issues'}</span>}{asset.ownershipType === 'Rented' && <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1">Rented</span>}</div>
              <dl className="cb-inventory-item-data grid grid-cols-2 gap-x-3 gap-y-2 text-sm pt-3 border-t border-slate-100 dark:border-slate-800">
                {isAdmin && <div className="col-span-2 min-w-0"><dt className="cb-equipment-label">Assigned to</dt><dd className="font-semibold">{asset.status === 'Assigned' ? asset.assignedEmployeeName || 'Unknown employee' : 'Unassigned'}{asset.assignedEmployeeDeactivated && asset.status === 'Assigned' ? ' (Deactivated)' : ''}</dd></div>}
                <div className="min-w-0"><dt className="cb-equipment-label">Condition</dt><dd className={`font-semibold ${asset.condition === 'Damaged' ? 'text-rose-600 dark:text-rose-400' : ''}`}>{asset.condition || 'Not specified'}</dd></div><div className="min-w-0"><dt className="cb-equipment-label">Office</dt><dd className="font-medium">{asset.location || 'Not specified'}</dd></div>
                {asset.status === 'Assigned' && <><div><dt className="cb-equipment-label">Assigned since</dt><dd className="font-medium">{record?.assignedDate || asset.assignedDate || '—'}</dd></div><div><dt className="cb-equipment-label">Expected return</dt><dd className="font-medium">{record?.expectedReturnDate || 'Not specified'}</dd></div></>}
                {asset.ownershipType === 'Rented' && asset.rentalEndDate && <div className="col-span-2"><dt className="cb-equipment-label">Rental ends</dt><dd className="font-medium">{asset.rentalEndDate}{['overdue','due-today','due-soon'].includes(due.level) && <span className="block text-amber-700 dark:text-amber-300">{due.label}</span>}</dd></div>}
              </dl>
              <div className="cb-inventory-item-accessories space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3"><p className="cb-equipment-label">{asset.status === 'Assigned' ? 'Accessories handed over' : 'Registered accessories'}</p>{accessories.length ? <div className="flex flex-wrap gap-1.5">{accessories.map((a,i) => <span key={`${a}-${i}`} className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-medium"><CheckCircle2 className="shrink-0 text-emerald-600 dark:text-emerald-400" size={13}/>{a}</span>)}</div> : <p className="text-xs text-slate-500 dark:text-slate-400">None recorded</p>}</div>
              <div className="cb-inventory-item-actions mt-auto flex flex-wrap gap-2 pt-1">
                {isAdmin ? <>{readyToAssign(asset) && <button type="button" disabled={loadingIssues || !!issueError} className="cb-primary rounded-lg px-4 py-2 text-sm font-semibold flex-1 disabled:opacity-50" onClick={() => setAssignModalAsset(asset)}>Assign</button>}{asset.status === 'Assigned' && <button type="button" className="cb-primary rounded-lg px-4 py-2 text-sm font-semibold flex-1" onClick={() => setReturnModalAsset(asset)}>Return</button>}<button type="button" onClick={() => openDetails(asset.id)} className="cb-equipment-button flex-1">Details <ChevronRight size={15}/></button></> : <><button type="button" disabled={loadingIssues || !!issueError} onClick={() => setReportAsset(asset)} className="rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-2.5 text-sm font-semibold flex-1 flex items-center justify-center gap-2 disabled:opacity-50"><AlertTriangle className="shrink-0" size={16}/> Report an issue</button><button type="button" onClick={() => openDetails(asset.id)} className="cb-equipment-button">Details</button></>}
              </div>
            </article>;
          })}
        </div>}
      </section>}

      {isAdmin && section === "assignments" && <section className="space-y-3">
        <header className="flex flex-wrap justify-between items-center gap-2"><div><h2 className="font-bold">Assignments</h2><p className="text-sm text-slate-500 dark:text-slate-400">Who has equipment and what was handed over.</p></div><button className="cb-equipment-button" type="button" onClick={() => {resetFilters(); setStatusFilter('Available'); setSection('inventory');}}>Find available assets</button></header>
        <div className="flex flex-wrap gap-2">{([['active','Current'],['history','History']] as const).map(([key,label]) => <button key={key} aria-pressed={assignmentView === key} type="button" className={`cb-equipment-button ${assignmentView === key ? 'ring-1 ring-indigo-400 text-indigo-700 dark:text-indigo-300' : ''}`} onClick={() => setAssignmentView(key)}>{label}</button>)}</div>
        <input aria-label="Search assignments" placeholder="Search employee, asset ID or equipment…" value={assignmentSearch} onChange={e => setAssignmentSearch(e.target.value)} className="cb-equipment-select"/>
        {loadingAssets ? <p role="status" className="cb-equipment-empty">Loading assignments…</p> : !shownAssignments.length && !(assignmentView === 'active' && legacyAssignments.length) ? <p className="cb-equipment-empty">No matching assignments.</p> : <div className="grid gap-3 xl:grid-cols-2">
          {shownAssignments.map(record => {const asset = visibleAssets.find(a => a.id === record.assetId); const current = record.status === 'Active' && asset?.status === 'Assigned' && (!asset.activeAssignmentId || asset.activeAssignmentId === record.id); return <article key={record.id} className="cb-equipment-card cb-asset-card rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"><div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><h3 className="font-bold">{record.employeeName}</h3><p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{record.assetCode} · {record.assetName}</p></div><span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">{record.status}</span></div><dl className="grid grid-cols-2 gap-2 text-sm"><div><dt className="cb-equipment-label">Assigned</dt><dd>{record.assignedDate}</dd></div><div><dt className="cb-equipment-label">{record.status === 'Active' ? 'Expected return' : 'Returned'}</dt><dd>{(record.status === 'Active' ? record.expectedReturnDate : record.returnedDate) || '—'}</dd></div><div className="col-span-2"><dt className="cb-equipment-label">Accessories handed over</dt><dd>{record.accessoriesHandedOver?.join(', ') || 'None recorded'}</dd></div>{record.status !== 'Active' && <div className="col-span-2"><dt className="cb-equipment-label">Return condition / notes</dt><dd>{[record.conditionAtReturn,record.missingOrDamagedItems,record.returnNotes].filter(Boolean).join(' · ') || '—'}</dd></div>}</dl><div className="flex flex-wrap gap-2">{current && asset && <button className="cb-primary px-4 py-2 rounded-lg text-sm font-semibold flex-1" onClick={() => setReturnModalAsset(asset)} type="button">Return</button>}{asset && <button className="cb-equipment-button flex-1" type="button" onClick={() => {openDetails(asset.id); setDetailsTab('history');}}>Asset history</button>}{!asset && <p className="text-xs text-slate-500">Asset removed from inventory; history retained.</p>}</div></article>;})}
          {assignmentView === 'active' && legacyAssignments.map(asset => <article key={asset.id} className="cb-equipment-card cb-asset-card border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"><h3 className="font-bold">{asset.assignedEmployeeName || 'Unknown employee'}</h3><p className="text-sm">{asset.assetCode} · {asset.assetName}</p><p className="text-xs text-slate-500">Legacy assignment — no history record available.</p><button className="cb-equipment-button" type="button" onClick={() => openDetails(asset.id)}>View asset</button></article>)}
        </div>}
      </section>}

      {(!isAdmin || section === 'issues') && <EquipmentIssues issues={issues} isAdmin={isAdmin} loading={loadingIssues} error={issueError} onRetry={onRetryIssues} onSave={onUpdateIssue} focusedIssueId={focusedIssueId} onViewAsset={isAdmin ? id => {if (visibleAssets.some(a => a.id === id)) openDetails(id); else window.alert('This asset has been removed from inventory. Its issue history is preserved.');} : undefined}/>}
      {isAdmin && importOpen && <AssetImport categories={categories} assets={assets} close={() => setImportOpen(false)} save={onImportAssets}/>}
      {isAdmin && manageCategories && <AssetCategories names={categories} close={() => setManageCategories(false)}/>}
      {reportAsset && <ReportIssueModal key={reportAsset.id} asset={reportAsset} accessories={activeRecordFor(reportAsset)?.accessoriesHandedOver ?? reportAsset.accessories ?? []} onClose={() => setReportAsset(null)} onSubmit={onCreateIssue}/>}

      {/* =====================================================================
          ASSET DETAILS SLIDE-OVER PANEL
         ===================================================================== */}
      {selectedAsset && (
        <div className="fixed inset-0 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs z-50 flex justify-end animate-fade-in">
          <div
            className="fixed inset-0"
            onClick={() => setSelectedAssetId(null)}
            aria-hidden="true"
          />
          <div className="cb-drawer cb-assets-drawer relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {selectedAsset.assetCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAsset.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAsset.ownershipType}</span>
                </div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                  {selectedAsset.assetName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAssetId(null)}
                aria-label="Close asset details"
                className="shrink-0 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Admin Action Bar inside Drawer */}
            {isAdmin && (
              <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center gap-2 shrink-0">
                {readyToAssign(selectedAsset) && (
                  <button
                    type="button"
                    disabled={loadingIssues || !!issueError}
                    onClick={() => setAssignModalAsset(selectedAsset)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Assign to Employee
                  </button>
                )}

                {selectedAsset.status === "Assigned" && (
                  <button
                    type="button"
                    onClick={() => setReturnModalAsset(selectedAsset)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Return from Employee
                  </button>
                )}

                {selectedAsset.ownershipType === "Rented" &&
                  selectedAsset.status !== "Assigned" &&
                  selectedAsset.status !== "Returned to Supplier" &&
                  selectedAsset.status !== "Retired" && (
                    <button
                      type="button"
                      onClick={() => setSupplierModalAsset(selectedAsset)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Return to Supplier
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingAsset(selectedAsset);
                    setIsAssetFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </button>

                {selectedAsset.status !== "Assigned" && selectedAsset.status !== "Retired" && (
                  <button
                    type="button"
                    onClick={() =>
                      setRetireOrDeleteTarget({ asset: selectedAsset, mode: "retire" })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    Retire
                  </button>
                )}

                    <button
                      type="button"
                      onClick={() =>
                        setRetireOrDeleteTarget({ asset: selectedAsset, mode: "delete" })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 text-white hover:bg-rose-800 rounded-lg text-xs font-semibold cursor-pointer ml-auto"
                      title="Delete asset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>

              </div>
            )}

            {isAdmin && <div className="px-4 sm:px-6 py-2 border-b border-slate-100 dark:border-slate-800"><button type="button" disabled={loadingIssues || !!issueError} onClick={() => {setReportAsset(selectedAsset); setSelectedAssetId(null);}} className="cb-equipment-button text-rose-700 dark:text-rose-300"><AlertTriangle size={15}/> Report an issue</button></div>}
            {/* Drawer Navigation Tabs */}
            <div className="cb-assets-tabs px-6 pt-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 sm:gap-6 text-xs font-bold bg-white dark:bg-slate-900 shrink-0">
              <button
                type="button"
                onClick={() => setDetailsTab("overview")}
                className={`pb-2.5 border-b-2 transition cursor-pointer ${
                  detailsTab === "overview"
                    ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => setDetailsTab("history")}
                className={`pb-2.5 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                  detailsTab === "history"
                    ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <History className="w-3.5 h-3.5" />
                History ({selectedAssetAssignments.length})
              </button>
              <button type="button" onClick={() => setDetailsTab("issues")} className={`pb-2.5 border-b-2 ${detailsTab === "issues" ? "border-indigo-600 text-indigo-600 dark:text-indigo-400" : "border-transparent text-slate-500 dark:text-slate-400"}`}>Issues ({issues.filter(i => i.assetId === selectedAsset.id).length})</button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setDetailsTab("logs")}
                  className={`pb-2.5 border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
                    detailsTab === "logs"
                      ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Audit Log ({selectedAssetLogs.length})
                </button>
              )}
            </div>

            {/* Drawer Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 min-w-0 min-h-0">
              {detailsTab === "overview" && (
                <>
                  {/* Rental Alert Banner inside Details */}
                  {(() => {
                    const alert = getRentalAlertInfo(selectedAsset);
                    if (
                      alert.level === "overdue" ||
                      alert.level === "due-today" ||
                      alert.level === "due-soon"
                    ) {
                      return (
                        <div
                          className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                            alert.level === "overdue"
                              ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200"
                              : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                          }`}
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold">Rental Status: {alert.label}</div>
                            <div className="opacity-80 mt-0.5">
                              Rental end date is {selectedAsset.rentalEndDate}.
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {/* Active Assignment Section */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Current Assignment
                    </h3>
                    {selectedAsset.status === "Assigned" && selectedAsset.assignedEmployeeName ? (
                      <div className="p-4 rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            {(() => {
                              const linkedMember = resolveLinkedEmployee(
                                selectedAsset.assignedEmployeeId,
                                selectedAsset.assignedEmployeeEmail,
                                selectedAsset.assignedEmployeeName
                              );
                              if (linkedMember && onNavigateToEmployee) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedAssetId(null);
                                      onNavigateToEmployee(linkedMember.id);
                                    }}
                                    className="font-bold text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:underline inline-flex items-center gap-1.5 cursor-pointer text-left transition"
                                    title={`Open ${selectedAsset.assignedEmployeeName}'s profile in Team Management`}
                                  >
                                    <span>{selectedAsset.assignedEmployeeName}</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </button>
                                );
                              }
                              return (
                                <div className="font-bold text-sm text-slate-900 dark:text-white">
                                  {selectedAsset.assignedEmployeeName}
                                </div>
                              );
                            })()}
                            {selectedAsset.assignedEmployeeEmail &&
                              !selectedAsset.assignedEmployeeEmail.endsWith("@noemail.local") && (
                                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                                  {selectedAsset.assignedEmployeeEmail}
                                </div>
                              )}
                          </div>
                          <div className="flex flex-col items-end gap-1.5">
                            <span className="text-xs font-mono text-indigo-700 dark:text-indigo-300">
                              Assigned {selectedAsset.assignedDate || "—"}
                            </span>
                            {(() => {
                              const linkedMember = resolveLinkedEmployee(
                                selectedAsset.assignedEmployeeId,
                                selectedAsset.assignedEmployeeEmail,
                                selectedAsset.assignedEmployeeName
                              );
                              if (linkedMember && onNavigateToEmployee) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedAssetId(null);
                                      onNavigateToEmployee(linkedMember.id);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800/70 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700 transition cursor-pointer"
                                  >
                                    <Users className="w-3 h-3" />
                                    <span>Employee Profile</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </button>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        </div>
                        {selectedAsset.assignedEmployeeDeactivated && (
                          <div className="text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 pt-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Employee is deactivated/removed — follow up to collect equipment.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                        Not currently assigned to any employee (Status:{" "}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {selectedAsset.status}
                        </strong>
                        ).
                      </div>
                    )}
                  </div>

                  {/* Core Specifications Grid */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Hardware Specifications
                    </h3>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                        <div className="text-slate-400 dark:text-slate-500">Brand / Model</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          {selectedAsset.brandModel || "—"}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                        <div className="text-slate-400 dark:text-slate-500">Serial Number</div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                          {selectedAsset.serialNumber || "—"}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                        <div className="text-slate-400 dark:text-slate-500">Condition</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          {selectedAsset.condition}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                        <div className="text-slate-400 dark:text-slate-500">Location</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                          {selectedAsset.location || "—"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Included Accessories */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Included Accessories
                    </h3>
                    {selectedAsset.accessories && selectedAsset.accessories.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedAsset.accessories.map((acc) => (
                          <span
                            key={acc}
                            className="px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                          >
                            {acc}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 dark:text-slate-500 italic">
                        No accessories listed.
                      </p>
                    )}
                  </div>

                  {/* Rented Equipment Details */}
                  {selectedAsset.ownershipType === "Rented" && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Rental Agreement Details
                      </h3>
                      <div className="p-4 rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">
                            Supplier / Rental Company
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {selectedAsset.supplier || "Not specified"}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">Rental Cost</div>
                          <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                            {selectedAsset.rentalCost !== null &&
                            selectedAsset.rentalCost !== undefined
                              ? `${selectedAsset.rentalCost.toLocaleString()} ${
                                  selectedAsset.rentalCurrency || ""
                                }${
                                  selectedAsset.rentalBillingPeriod
                                    ? ` / ${selectedAsset.rentalBillingPeriod}`
                                    : ""
                                }`
                              : "Not specified"}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">Rental Start Date</div>
                          <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                            {selectedAsset.rentalStartDate || "—"}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 dark:text-slate-500">Rental End Date</div>
                          <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                            {selectedAsset.rentalEndDate || "—"}
                          </div>
                        </div>
                        {selectedAsset.returnedToSupplierDate && (
                          <div className="col-span-2 pt-2 border-t border-amber-200/60 dark:border-amber-800/40">
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              Returned to Supplier on {selectedAsset.returnedToSupplierDate}
                            </span>
                            {selectedAsset.returnedToSupplierNotes && (
                              <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                                {selectedAsset.returnedToSupplierNotes}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Notes */}
                  {selectedAsset.notes && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Notes
                      </h3>
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line">
                        {selectedAsset.notes}
                      </div>
                    </div>
                  )}
                </>
              )}

              {detailsTab === "history" && (
                <div className="space-y-3">
                  {selectedAssetAssignments.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 italic">
                      No assignment history recorded for this asset yet.
                    </div>
                  ) : (
                    selectedAssetAssignments.map((asgn) => (
                      <div
                        key={asgn.id}
                        className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          {(() => {
                            const linkedMember = resolveLinkedEmployee(
                              asgn.employeeId,
                              asgn.employeeEmail,
                              asgn.employeeName
                            );
                            if (linkedMember && onNavigateToEmployee) {
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAssetId(null);
                                    onNavigateToEmployee(linkedMember.id);
                                  }}
                                  className="font-bold text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:underline inline-flex items-center gap-1.5 cursor-pointer text-left transition"
                                  title={`Open ${asgn.employeeName}'s profile in Team Management`}
                                >
                                  <span>{asgn.employeeName}</span>
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              );
                            }
                            return (
                              <div className="font-bold text-sm text-slate-900 dark:text-white">
                                {asgn.employeeName}
                              </div>
                            );
                          })()}
                          <span
                            className={`font-bold ${
                              asgn.status === "Active"
                                ? "text-indigo-600 dark:text-indigo-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {asgn.status === "Active" ? "Currently Assigned" : asgn.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                          <div>
                            <span className="text-slate-400">Assigned Date:</span>{" "}
                            <span className="font-mono font-semibold">{asgn.assignedDate}</span>
                          </div>
                          <div>
                            <span className="text-slate-400">Handover Condition:</span>{" "}
                            <span className="font-semibold">{asgn.conditionAtHandover}</span>
                          </div>
                          {asgn.expectedReturnDate && <div className="col-span-2"><span className="text-slate-400">Expected return: </span>{asgn.expectedReturnDate}</div>}
                          {asgn.accessoriesHandedOver && asgn.accessoriesHandedOver.length > 0 && (
                            <div className="col-span-2">
                              <span className="text-slate-400">Accessories Handed Over:</span>{" "}
                              <span className="font-medium">
                                {asgn.accessoriesHandedOver.join(", ")}
                              </span>
                            </div>
                          )}
                          {asgn.assignmentNotes && (
                            <div className="col-span-2 text-slate-500 dark:text-slate-400">
                              Handover Note: {asgn.assignmentNotes}
                            </div>
                          )}
                        </div>

                        {asgn.status === "Returned" && (
                          <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                            <div>
                              <span className="text-slate-400">Returned Date:</span>{" "}
                              <span className="font-mono font-semibold">
                                {asgn.returnedDate || "—"}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400">Return Condition:</span>{" "}
                              <span className="font-semibold">{asgn.conditionAtReturn || "—"}</span>
                            </div>
                            {asgn.accessoriesReturned && (
                              <div className="col-span-2">
                                <span className="text-slate-400">Accessories Returned:</span>{" "}
                                <span className="font-medium">
                                  {asgn.accessoriesReturned.length > 0
                                    ? asgn.accessoriesReturned.join(", ")
                                    : "None"}
                                </span>
                              </div>
                            )}
                            {asgn.missingOrDamagedItems && (
                              <div className="col-span-2 text-rose-600 dark:text-rose-400 font-semibold">
                                Missing / Damaged: {asgn.missingOrDamagedItems}
                              </div>
                            )}
                            {asgn.returnNotes && (
                              <div className="col-span-2 text-slate-500 dark:text-slate-400">
                                Return Note: {asgn.returnNotes}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailsTab === "issues" && <EquipmentIssues issues={issues.filter(i => i.assetId === selectedAsset.id)} isAdmin={isAdmin} loading={loadingIssues} error={issueError} onRetry={onRetryIssues} onSave={onUpdateIssue}/>}
              {detailsTab === "logs" && isAdmin && (
                <div className="space-y-3">
                  {selectedAssetLogs.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 italic">
                      No activity logs recorded for this asset yet.
                    </div>
                  ) : (
                    selectedAssetLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">
                            {log.action.replace(/_/g, " ")}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                            {formatTimestamp(log.createdAt)}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200">{log.summary}</p>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          By {log.actorName} ({log.actorEmail})
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shared Modals */}
      <AssetFormModal
        categories={categories}
        isOpen={isAssetFormOpen}
        onClose={() => {
          setIsAssetFormOpen(false);
          setEditingAsset(null);
        }}
        editingAsset={editingAsset}
        existingAssets={assets}
        onSave={handleSaveAssetForm}
      />

      <AssignAssetModal
        isOpen={!!assignModalAsset}
        onClose={() => setAssignModalAsset(null)}
        preselectedAsset={assignModalAsset}
        availableAssets={availableAssets}
        teamMembers={teamMembers}
        onAssign={onAssignAsset}
      />

      <ReturnAssetModal
        isOpen={!!returnModalAsset}
        onClose={() => setReturnModalAsset(null)}
        asset={returnModalAsset}
        activeAssignment={
          returnModalAsset
            ? activeRecordFor(returnModalAsset) || null
            : null
        }
        needsInspection={!!returnModalAsset && heldAssetIds.has(returnModalAsset.id)}
        onReturn={onReturnAsset}
      />

      <ReturnToSupplierModal
        isOpen={!!supplierModalAsset}
        onClose={() => setSupplierModalAsset(null)}
        asset={supplierModalAsset}
        onConfirm={onReturnToSupplier}
      />

      <RetireOrDeleteModal
        isOpen={!!retireOrDeleteTarget}
        mode={retireOrDeleteTarget?.mode || "retire"}
        onClose={() => setRetireOrDeleteTarget(null)}
        asset={retireOrDeleteTarget?.asset || null}
        onRetire={onRetireAsset}
        onDelete={async (asset) => {
          await onDeleteAsset(asset);
          if (selectedAssetId === asset.id) setSelectedAssetId(null);
        }}
      />
    </div>
  );
}
