import { useState, useEffect, useMemo } from "react";
import {
  CompanyAsset,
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
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [ownershipFilter, setOwnershipFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [showTools, setShowTools] = useState(false);

  // Selected Asset for Details Panel
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [detailsTab, setDetailsTab] = useState<"overview" | "history" | "logs">("overview");

  useEffect(() => {
    if (focusedAssetId) {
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

  // Summary counts
  const summaryStats = useMemo(() => {
    const total = matchingAssets.length;
    const available = matchingAssets.filter((a) => a.status === "Available").length;
    const assigned = matchingAssets.filter((a) => a.status === "Assigned").length;
    const maintenance = matchingAssets.filter((a) => a.status === "Under Maintenance").length;
    return { total, available, assigned, maintenance };
  }, [matchingAssets]);

  const filteredAssets = useMemo(
    () => !isAdmin || statusFilter === "all" ? matchingAssets : matchingAssets.filter(asset => asset.status === statusFilter),
    [matchingAssets, statusFilter, isAdmin]
  );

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

  const availableAssets = useMemo(
    () => visibleAssets.filter((a) => a.status === "Available"),
    [visibleAssets]
  );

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
        <h1 className="text-2xl font-bold">{isAdmin ? "Company Assets" : "My Assets"}</h1>
        <p>{assetError}</p>
        <button type="button" className="rounded-lg px-4 py-2 bg-indigo-600 text-white" onClick={onRetry}>Retry</button>
      </section>
    );
  }

  return (
    <div className="cb-page cb-assets-page min-w-0 p-4 sm:p-6 xl:p-8 space-y-5 sm:space-y-6 flex-1 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {isAdmin ? "Company Assets" : "My Assets"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAdmin
              ? "Manage inventory, assign equipment and track returns."
              : "Your work equipment, accessories and assignment details in one place."}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2 shrink-0">
            <button type="button" aria-expanded={showTools} aria-controls="cb-inventory-tools" onClick={() => setShowTools(value => !value)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
              <Settings2 className="w-4 h-4 shrink-0" /> Inventory tools <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${showTools ? "rotate-180" : ""}`} />
            </button>
            <button type="button" onClick={() => { setEditingAsset(null); setIsAssetFormOpen(true); }} className="cb-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold shadow-sm">
              <Plus className="w-4 h-4 shrink-0" /> Add Asset
            </button>
          </div>
        )}
      </div>

      {isAdmin && showTools && (
        <section id="cb-inventory-tools" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Inventory tools</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button type="button" disabled={!!categoryError} onClick={() => setManageCategories(true)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm font-semibold disabled:opacity-50">Manage categories</button>
            <button type="button" disabled={loadingAssets} onClick={() => setImportOpen(true)} className="flex justify-center items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm font-semibold disabled:opacity-50"><Upload size={16} /> Import CSV</button>
            <button type="button" disabled={loadingAssets || (assets.length > 0 && !filteredAssets.length)} onClick={() => downloadInventory(filteredAssets)} className="flex justify-center items-center gap-2 rounded-lg bg-emerald-700 text-white px-3 py-2.5 text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"><Download size={16} /> {loadingAssets ? "Loading…" : !assets.length ? "CSV template" : `Export CSV (${filteredAssets.length})`}</button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">CSV export includes the currently filtered inventory.</p>
        </section>
      )}

      {isAdmin && importOpen && <AssetImport categories={categories} assets={assets} close={() => setImportOpen(false)} save={onImportAssets} />}

      {isAdmin && categoryError && <p role="alert" className="text-sm">{categoryError} <button className="underline" onClick={() => setCategoryRetry(value => value + 1)}>Retry</button></p>}
      {isAdmin && manageCategories && <AssetCategories names={categories} close={() => setManageCategories(false)} />}

      {/* Inventory counts are useful for administrators only. */}
      {isAdmin && <div className="cb-asset-stats grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <button type="button" onClick={() => setStatusFilter("all")} aria-pressed={statusFilter === "all"}
          className="text-left cursor-pointer hover:border-indigo-400 aria-pressed:ring-2 aria-pressed:ring-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200/70 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <span>
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isAdmin ? "Total Assets" : "Assigned to You"}
            </span>
            <span className="block text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
              {summaryStats.total}
            </span>
          </span>
          <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300">
            <Package className="w-5 h-5" />
          </span>
        </button>

        <button type="button" onClick={() => setStatusFilter("Available")} aria-pressed={statusFilter === "Available"}
          className="text-left cursor-pointer hover:border-indigo-400 aria-pressed:ring-2 aria-pressed:ring-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200/70 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <span>
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">Available</span>
            <span className="block text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-1">
              {summaryStats.available}
            </span>
          </span>
          <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </span>
        </button>

        <button type="button" onClick={() => setStatusFilter("Assigned")} aria-pressed={statusFilter === "Assigned"}
          className="text-left cursor-pointer hover:border-indigo-400 aria-pressed:ring-2 aria-pressed:ring-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200/70 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <span>
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">Assigned</span>
            <span className="block text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 font-mono tabular-nums mt-1">
              {summaryStats.assigned}
            </span>
          </span>
          <span className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <UserCheck className="w-5 h-5" />
          </span>
        </button>

        <button type="button" onClick={() => setStatusFilter("Under Maintenance")} aria-pressed={statusFilter === "Under Maintenance"}
          className="text-left cursor-pointer hover:border-indigo-400 aria-pressed:ring-2 aria-pressed:ring-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200/70 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <span>
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Under Maintenance
            </span>
            <span className="block text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 font-mono tabular-nums mt-1">
              {summaryStats.maintenance}
            </span>
          </span>
          <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Wrench className="w-5 h-5" />
          </span>
        </button>
      </div>}

      {/* Alert Banner: Rented Assets Due Within 30 Days or Overdue */}
      {rentalAlerts.length > 0 && (
        <div className="cb-equipment-alert bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 dark:text-amber-200 space-y-1">
              <p className="font-bold">
                Rental Return Attention ({rentalAlerts.length}{" "}
                {rentalAlerts.length === 1 ? "asset" : "assets"} due within 30 days or overdue)
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-amber-800 dark:text-amber-300">
                {rentalAlerts.map((a) => {
                  const info = getRentalAlertInfo(a);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setSelectedAssetId(a.id);
                        setDetailsTab("overview");
                      }}
                      className="underline hover:text-amber-950 dark:hover:text-white font-semibold cursor-pointer"
                    >
                      {a.assetCode} ({a.assetName}: {info.label})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          {isAdmin && <button
            type="button"
            onClick={() => { setOwnershipFilter("Rented"); setShowFilters(true); }}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shrink-0 cursor-pointer self-start sm:self-center"
          >
            Filter Rented Assets
          </button>}
        </div>
      )}

      {/* Alert Banner: Deactivated / Former Employees Holding Assets */}
      {deactivatedEmployeeAssets.length > 0 && (
        <div className="cb-equipment-alert bg-rose-50/90 dark:bg-rose-950/30 border border-rose-300/80 dark:border-rose-800/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-950 dark:text-rose-200 space-y-1">
              <p className="font-bold">
                Follow-Up Required: Deactivated or Former Employee Holding Assets (
                {deactivatedEmployeeAssets.length})
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-rose-800 dark:text-rose-300">
                {deactivatedEmployeeAssets.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelectedAssetId(a.id);
                      setDetailsTab("overview");
                    }}
                    className="underline hover:text-rose-950 dark:hover:text-white font-semibold cursor-pointer"
                  >
                    {a.assetCode} — held by {a.assignedEmployeeName}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filters Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/70 dark:border-slate-800 shadow-2xs space-y-3">
        <div className="flex flex-col gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              aria-label="Search assets"
              placeholder={isAdmin ? "Search code, name, or employee…" : "Find your equipment…"}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition"
            />
          </div>

          {isAdmin && <button type="button" aria-expanded={showFilters} aria-controls="cb-asset-filters" onClick={() => setShowFilters(value => !value)} className="flex items-center justify-between gap-2 w-full rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <span className="flex items-center gap-2"><Filter className="w-4 h-4 shrink-0" /> {showFilters ? "Hide filters" : "More filters"}{advancedFilterCount > 0 ? ` (${advancedFilterCount} active)` : ""}</span><ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${showFilters ? "rotate-180" : ""}`} />
          </button>}
          {/* Advanced inventory filters are available on demand. */}
          {isAdmin && showFilters && <div id="cb-asset-filters" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
            <select
              aria-label="Filter by tower"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All locations</option>
              {assetLocations.map(tower => <option key={tower}>{tower}</option>)}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">All Categories</option>
              {filterCategories.map(name => <option key={name}>{name}</option>)}
            </select>

            <select
              aria-label="Filter by ownership"
              value={ownershipFilter}
              onChange={(e) => setOwnershipFilter(e.target.value)}
              className="min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All Ownership</option>
              <option value="Company-owned">Company-owned</option>
              <option value="Rented">Rented</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Assigned">Assigned</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Returned to Supplier">Returned to Supplier</option>
              <option value="Retired">Retired</option>
            </select>

            {isAdmin && (
              <select
                aria-label="Filter by employee"
              value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                className="min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="all">All Employees</option>
                <option value="unassigned">Unassigned Only</option>
                {sortedTeamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
          </div>}
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Showing <strong className="font-mono">{filteredAssets.length}</strong> of{" "}
              <strong className="font-mono">{visibleAssets.length}</strong> assets
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Inventory and personal equipment cards. Loading and empty states never need a wide table. */}
      <section className="space-y-3" aria-label={isAdmin ? "Asset inventory" : "Your equipment"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{isAdmin ? "Inventory" : "Your equipment"}</h2>
          {!loadingAssets && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{filteredAssets.length} {filteredAssets.length === 1 ? "item" : "items"}{hasActiveFilters ? ` of ${visibleAssets.length}` : ""}</span>}
        </div>
        {loadingAssets ? (
          <div role="status" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading equipment…</div>
        ) : filteredAssets.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
            <Package className="w-9 h-9 mx-auto text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{hasActiveFilters ? "No matching assets" : isAdmin ? "No company assets registered yet" : "No equipment assigned to you yet"}</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">{hasActiveFilters ? "Try another search or clear your filters." : isAdmin ? "Add equipment to start tracking inventory." : "When an administrator assigns equipment to you, it will appear here."}</p>
            {hasActiveFilters ? <button type="button" onClick={resetFilters} className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">Clear filters</button> : isAdmin && <button type="button" onClick={() => {setEditingAsset(null); setIsAssetFormOpen(true);}} className="cb-primary rounded-lg px-4 py-2 text-sm font-semibold">Add first asset</button>}
          </div>
        ) : (
          <div className={`cb-asset-card-grid grid gap-3 sm:grid-cols-2 ${isAdmin ? "2xl:hidden" : "xl:grid-cols-3"}`}>
            {filteredAssets.map(asset => {
              const activeRecord = assignments.find(a => a.assetId === asset.id && a.status === "Active" && (isAdmin || (a.employeeEmail || "").toLowerCase().trim() === currentUserEmail));
              const accessories = activeRecord?.accessoriesHandedOver ?? asset.accessories ?? [];
              const rentalAlert = getRentalAlertInfo(asset);
              const openDetails = () => {setSelectedAssetId(asset.id); setDetailsTab("overview");};
              return <article key={asset.id} className="cb-asset-card min-w-0 rounded-xl border border-slate-200 p-4 dark:border-slate-700 flex flex-col gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 shrink-0">{getCategoryIcon(asset.category)}</div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-slate-900 dark:text-white leading-snug">{asset.assetName}</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{asset.assetCode} · {asset.category}</p>
                    {asset.brandModel && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{asset.brandModel}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className={`rounded-md px-2 py-1 font-semibold ${asset.status === "Available" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : asset.status === "Assigned" ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300" : asset.status === "Under Maintenance" ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{isAdmin ? asset.status : "Assigned to you"}</span>
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-slate-600 dark:text-slate-300">{asset.ownershipType}</span>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-xs border-t border-slate-100 dark:border-slate-800 pt-3">
                  {isAdmin && <div className="col-span-2 min-w-0"><dt className="text-slate-500 dark:text-slate-400">Assigned employee</dt><dd className="font-semibold">{asset.status === "Assigned" ? asset.assignedEmployeeName || "Not specified" : "Unassigned"}{asset.status === "Assigned" && asset.assignedEmployeeDeactivated && <span className="text-rose-600 dark:text-rose-400"> (Deactivated)</span>}</dd></div>}
                  <div className="min-w-0"><dt className="text-slate-500 dark:text-slate-400">{!isAdmin && activeRecord ? "Condition at handover" : "Condition"}</dt><dd className="font-semibold">{isAdmin ? asset.condition : activeRecord?.conditionAtHandover || asset.condition || "Not specified"}</dd></div>
                  <div className="min-w-0"><dt className="text-slate-500 dark:text-slate-400">Location</dt><dd className="font-semibold">{asset.location || "Not specified"}</dd></div>
                  {!isAdmin && <>
                    <div className="col-span-2 min-w-0"><dt className="text-slate-500 dark:text-slate-400">Assigned on</dt><dd className="font-semibold">{activeRecord?.assignedDate || asset.assignedDate || "Not specified"}</dd></div>
                    <div className="col-span-2 min-w-0"><dt className="text-slate-500 dark:text-slate-400">Accessories</dt><dd className="font-medium">{accessories.length ? accessories.join(", ") : "None listed"}</dd></div>
                  </>}
                  {asset.ownershipType === "Rented" && <div className="col-span-2 min-w-0"><dt className="text-slate-500 dark:text-slate-400">Rental end date</dt><dd className="font-semibold">{asset.rentalEndDate || "Not specified"}{["overdue", "due-today", "due-soon"].includes(rentalAlert.level) && <span className="block text-amber-700 dark:text-amber-300">{rentalAlert.label}</span>}</dd></div>}
                </dl>
                <div className="mt-auto flex flex-wrap gap-2">
                  <button type="button" onClick={openDetails} className="cb-primary flex-1 rounded-lg px-3 py-2 text-sm font-semibold flex items-center justify-center gap-1.5">View details <ChevronRight className="w-4 h-4 shrink-0" /></button>
                  {isAdmin && asset.status === "Available" && <button type="button" onClick={() => setAssignModalAsset(asset)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-semibold text-indigo-600 dark:text-indigo-400">Assign</button>}
                  {isAdmin && asset.status === "Assigned" && <button type="button" onClick={() => setReturnModalAsset(asset)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">Return</button>}
                </div>
              </article>;
            })}
          </div>
        )}
        {isAdmin && !loadingAssets && filteredAssets.length > 0 && <div className="hidden 2xl:block overflow-x-auto bg-white dark:bg-slate-900 rounded-xl border border-slate-200/70 dark:border-slate-800 shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="hidden 2xl:table-header-group">
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-5">Asset Code</th>
                <th className="py-3.5 px-5">Asset Name</th>
                <th className="py-3.5 px-5">Ownership Type</th>
                <th className="py-3.5 px-5">Assigned Employee</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5">Condition</th>
                <th className="py-3.5 px-5">Rental End Date</th>
                {isAdmin && <th className="py-3.5 px-5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {filteredAssets.map((asset) => {
                  const rentalAlert = getRentalAlertInfo(asset);
                  const isFlaggedRental =
                    rentalAlert.level === "overdue" ||
                    rentalAlert.level === "due-today" ||
                    rentalAlert.level === "due-soon";

                  const isSelected = selectedAssetId === asset.id;

                  return (
                    <tr
                      key={asset.id}
                      onClick={() => {
                        setSelectedAssetId(asset.id);
                        setDetailsTab("overview");
                      }}
                      className={`transition cursor-pointer ${
                        isSelected
                          ? "bg-indigo-50/70 dark:bg-indigo-950/30"
                          : isFlaggedRental
                          ? "bg-amber-50/30 dark:bg-amber-950/15 hover:bg-amber-50/60 dark:hover:bg-amber-950/25"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      {/* Asset Code */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                          {asset.assetCode}
                        </span>
                      </td>

                      {/* Asset Name & Category */}
                      <td className="py-3.5 px-5 align-middle">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                            {getCategoryIcon(asset.category)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[220px]">
                              {asset.assetName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <span>{asset.category}</span>
                              {asset.brandModel && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate max-w-[140px]">{asset.brandModel}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Ownership Type */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap text-xs">
                        <span
                          className={`font-medium ${
                            asset.ownershipType === "Rented"
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {asset.ownershipType}
                        </span>
                        {asset.ownershipType === "Rented" && asset.supplier && (
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[130px]">
                            {asset.supplier}
                          </div>
                        )}
                      </td>

                      {/* Assigned Employee */}
                      <td className="py-3.5 px-5 align-middle">
                        {asset.status === "Assigned" && asset.assignedEmployeeName ? (
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                              {(() => {
                                const linkedMember = resolveLinkedEmployee(
                                  asset.assignedEmployeeId,
                                  asset.assignedEmployeeEmail,
                                  asset.assignedEmployeeName
                                );
                                if (linkedMember && onNavigateToEmployee) {
                                  return (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onNavigateToEmployee(linkedMember.id);
                                      }}
                                      className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:underline font-semibold cursor-pointer text-left transition"
                                      title={`Open ${asset.assignedEmployeeName}'s profile in Team Management`}
                                    >
                                      <span>{asset.assignedEmployeeName}</span>
                                    </button>
                                  );
                                }
                                return <span>{asset.assignedEmployeeName}</span>;
                              })()}
                              {asset.assignedEmployeeDeactivated && (
                                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                  (Deactivated)
                                </span>
                              )}
                            </div>
                            {asset.assignedDate && (
                              <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                                Since {asset.assignedDate}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap text-xs font-semibold">
                        <span
                          className={
                            asset.status === "Available"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : asset.status === "Assigned"
                              ? "text-indigo-600 dark:text-indigo-400"
                              : asset.status === "Under Maintenance"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-slate-500 dark:text-slate-400"
                          }
                        >
                          {asset.status}
                        </span>
                      </td>

                      {/* Condition */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap text-xs">
                        <span
                          className={`font-medium ${
                            asset.condition === "Good"
                              ? "text-slate-700 dark:text-slate-300"
                              : asset.condition === "Fair"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-rose-600 dark:text-rose-400 font-semibold"
                          }`}
                        >
                          {asset.condition}
                        </span>
                      </td>

                      {/* Rental End Date */}
                      <td className="py-3.5 px-5 align-middle whitespace-nowrap text-xs font-mono">
                        {asset.ownershipType === "Rented" ? (
                          asset.rentalEndDate ? (
                            <div className="space-y-0.5">
                              <div className="text-slate-800 dark:text-slate-200">
                                {asset.rentalEndDate}
                              </div>
                              {rentalAlert.level === "overdue" && (
                                <div className="text-[11px] font-sans font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  {rentalAlert.label}
                                </div>
                              )}
                              {(rentalAlert.level === "due-today" ||
                                rentalAlert.level === "due-soon") && (
                                <div className="text-[11px] font-sans font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {rentalAlert.label}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500 font-sans">
                              Not set
                            </span>
                          )
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>

                      {/* Quick Row Actions (Admin) */}
                      {isAdmin && (
                        <td
                          className="py-3.5 px-5 align-middle text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {asset.status === "Available" && (
                              <button
                                type="button"
                                onClick={() => setAssignModalAsset(asset)}
                                className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 rounded-md text-xs font-semibold transition cursor-pointer"
                              >
                                Assign
                              </button>
                            )}
                            {asset.status === "Assigned" && (
                              <button
                                type="button"
                                onClick={() => setReturnModalAsset(asset)}
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 rounded-md text-xs font-semibold transition cursor-pointer"
                              >
                                Return
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAsset(asset);
                                setIsAssetFormOpen(true);
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition cursor-pointer"
                              title="Edit Asset"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button type="button"
                              title="Delete asset" aria-label={`Delete ${asset.assetCode}`}
                              onClick={() => setRetireOrDeleteTarget({ asset, mode: "delete" })}
                              className="rounded-md bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800">
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>}
      </section>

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
                {selectedAsset.status === "Available" && (
                  <button
                    type="button"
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
            ? assignments.find(
                (a) => a.assetId === returnModalAsset.id && a.status === "Active"
              ) || null
            : null
        }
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
