"use client";

import { assertMaintenanceDeviceConsistency } from "@/lib/alinflow/maintenance-consistency";

import { useEffect, useMemo, useRef, useState } from "react";
import { PhoneCallNotes } from "@/components/alinflow/PhoneCallNotes";
import { MaintenanceContactSmsDialog } from "@/components/alinflow/MaintenanceContactSms";
import type { MaintenanceContactSmsTarget } from "@/lib/alinflow/maintenance-contact-sms";
import { usePhoneCallLog } from "@/components/alinflow/usePhoneCallLog";
import { recordPhoneCall } from "@/lib/alinflow/phone-calls-client";
import { resolveCustomerPhoneCallScope, phoneCallScopeKey, type PhoneCallScope } from "@/lib/alinflow/phone-calls";
import { AppointmentItemsEditor } from "@/components/alinflow/AppointmentItemsEditor";
import { MaintenanceDevicePicker } from "@/components/alinflow/MaintenanceDevicePicker";
import { selectedMaintenanceQuoteItems, maintenanceSelectionFor } from "@/lib/alinflow/maintenance-devices";
import dynamic from "next/dynamic";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { readAllRows } from "@/lib/alinflow/pagination";
import { materialAmountForWork, stockMaterialQuantities } from "@/lib/alinflow/materials";
import { reportBelongsToWork } from "@/lib/alinflow/report-scope";
import { maintenanceGeocodeParameters, maintenanceGeocodePatch, maintenanceGeocodeTarget, type MaintenanceGeocodeTarget } from "@/lib/alinflow/maintenance-geocoding";

import type {
  AppointmentType,
  CalendarMode,
  ClimateProduct,
  Customer,
  CustomerDraft,
  CustomerTimelineItem,
  DocumentPreviewType,
  DocumentRecord,
  InventoryItem,
  KlimalinCatalogProduct,
  LeadImportCandidate,
  MaintenanceOrigin,
  MaintenanceDeviceSelection,
  PurchaseDeclaration,
  QuoteItem,
  QuotePricingMode,
  SellerCompany,
  View,
  WorkChecklistCompletedAt,
  WorkChecklistItemKey,
  WorkChecklistState,
  WorkReport,
  Workspace,
} from "@/lib/alinflow/types";
import {
  ARCHIVED_STATUSES,
  RESTORABLE_VIEWS,
  DEFAULT_INSTALL_PRICE,
  DEFAULT_INVENTORY,
  DEFAULT_MATERIALS,
  EMPTY_CUSTOMER,
  EMPTY_PRODUCT,
  EMPTY_QUOTE_ITEMS,
  EMPTY_WORK_CHECKLIST,
  INITIAL_CUSTOMERS,
  MATERIAL_STOCK,
  PRODUCTS,
  STATUS_OPTIONS,
  isArchivedCustomer,
  normalizeStatus,
} from "@/lib/alinflow/constants";
import {
  cleanQuoteItems,
  climateQuoteItems,
  climateSummary,
  hasCustomProductPrice,
  isCustomQuoteItem,
  isKnownProductId,
  isQuoteItemFilled,
  itemDeviceTotal,
  itemInstallPrice,
  itemInstallTotal,
  itemName,
  itemProductMedia,
  itemPriceLine,
  itemQuantity,
  itemTotal,
  itemUnitPrice,
  matchesKlimalinProductName,
  normalizeProduct,
  prod,
  productPriceText,
  productSlug,
  quoteInstallTotal,
  quoteItemFromRow,
  quotePricingModeFromNotes,
  quotePricingModeToNotes,
  quoteItemToRow,
  qty,
  setActiveProducts,
  sortProducts,
  total,
} from "@/lib/alinflow/products";
import {
  displayAddress,
  ft,
  fullCustomerAddress,
  mapsHref,
  offsetIso,
  todayIso,
} from "@/lib/alinflow/format";
import {
  appointmentBookedDocumentType,
  appointmentEmailDocumentType,
  documentFromRow,
  documentTimestamp,
  maintenanceCancellationDocumentType,
  reportDocumentType,
  statusMeansSent,
} from "@/lib/alinflow/documents";
import {
  LIST_PAGE_SIZE,
  formatCustomerCreatedAt,
  customerLocationFromData,
  paginateItems,
  postalCodeFromCustomerData,
  sortCustomersByCreatedAtDesc,
} from "@/lib/alinflow/customers";
import {
  appointmentTimeAvailable,
  availableAppointmentSlots,
  availableAppointmentStartTimes,
  sortCustomersBySchedule,
} from "@/lib/alinflow/schedule";
import { Calendar } from "@/components/alinflow/CalendarPanel";
import { stepCalendarDate } from "@/lib/alinflow/calendar";
import { WarehousePanel } from "@/components/alinflow/WarehousePanel";
import { acceptedInstallationItem, unresolvedInstallationChoice } from "@/lib/alinflow/products";
import { AllWorkReportsDocument, AppointmentConfirmationDocument, PurchaseDeclarationDocument, QuoteDocument, WorkReportDocument } from "@/components/alinflow/DocumentPreviewDocuments";
import { CustomerSearchPanel, LeadImportPanel } from "@/components/alinflow/CustomerPanels";
import { FacebookLeadsPanel } from "@/components/alinflow/FacebookLeadsPanel";
import { DocumentActionButtons, DocumentLibraryActionButtons, documentStatusClass } from "@/components/alinflow/DocumentCards";
import { WorkReportPanel } from "@/components/alinflow/WorkReportPanel";
import { LeadPanel } from "@/components/alinflow/LeadPanel";
import { QuoteBuilderPanel } from "@/components/alinflow/QuoteBuilderPanel";
import { AdditionalQuotePanel } from "@/components/alinflow/AdditionalQuotePanel";
import { QuoteDocuments, QuoteDocumentPage, type QuoteBatch } from "@/components/alinflow/QuoteDocuments";
import { QuoteHistory, type QuoteHistoryFilter } from "@/components/alinflow/QuoteHistory";
import { QuoteDeliveryStatus } from "@/components/alinflow/QuoteDeliveryStatus";
import { QuoteDocumentVersionPreview } from "@/components/alinflow/QuoteDocumentVersionPreview";
import type { QuoteDocumentReceipt, QuoteDocumentVersion } from "@/lib/alinflow/quote-documents";
import { quoteEditorActions } from "@/lib/alinflow/quote-editor";
import { WorkPagePanel } from "@/components/alinflow/WorkPagePanel";
import { LoginScreen } from "@/components/alinflow/LoginScreen";
import { Back, Btn, Card, Field, Gradient, InfoRow, Layout, Main, Shell, Side, StepButton, ThemeToggle } from "@/components/alinflow/LayoutPrimitives";
import { Stats } from "@/components/alinflow/StatsPanel";
import { WorkdayPanel } from "@/components/alinflow/WorkdayPanel";
import { WorkdayIcon } from "@/components/alinflow/WorkdayIcon";
import { TaskPanel, type TaskFilter } from "@/components/alinflow/TaskPanel";
import { ArchivePanel } from "@/components/alinflow/ArchivePanel";
import { QuotePreviewPanel } from "@/components/alinflow/QuotePreviewPanel";
import { AppointmentTimePicker } from "@/components/alinflow/AppointmentTimePicker";
import { SchedulePanel } from "@/components/alinflow/SchedulePanel";
import { SettingsPanel } from "@/components/alinflow/SettingsPanel";
import { MaintenanceOriginEditor } from "@/components/alinflow/MaintenanceOriginEditor";
import { useGoogleContactsReturn } from "@/components/alinflow/GoogleContactsSync";
import { notifyGoogleCalendarAppointmentsChanged, useGoogleCalendarSync } from "@/components/alinflow/GoogleCalendarSync";
import { ActionFeedbackProvider, useActionFeedback } from "@/components/alinflow/ActionFeedback";
import {
  clearCustomerDraft as clearScopedCustomerDraft,
  draftForCustomer as scopedDraftForCustomer,
  readCustomerDraft as readScopedCustomerDraft,
  readReturnContext as readScopedReturnContext,
  clearReturnContext as clearScopedReturnContext,
  writeReturnContext,
  safeReturnView,
  writeCustomerDraft as writeScopedCustomerDraft,
} from "@/lib/alinflow/drafts";
import {
  captureWorkReportSnapshot,
  defaultWorkDescription,
  emptyWorkReport,
  formatSignedAt,
  hasValidWorkReportSignature,
  sameReportAppointment,
  sameWorkReportSignature,
  signedDeclarationForReport,
  sortWorkReportsByDateDesc,
  workReportFromRow,
  workReportKeyFromReport,
  workReportMapKey,
  workReportSignatureState,
  workReportTitle,
  workReportSnapshotCustomer,
} from "@/lib/alinflow/work-report";
import { parsePrivacyNoticeSnapshot, privacyNoticeMatchesWorkReportSignature, type PrivacyNoticeSnapshot } from "@/lib/alinflow/privacy-notice";
import { useSharedMaintenance } from "@/components/alinflow/useSharedMaintenance";
import { OwnHandoffReview } from "@/components/alinflow/OwnHandoffReview";
import { SharedMaintenanceDialog } from "@/components/alinflow/SharedMaintenanceDialog";
import { applySharedMaintenanceResults, mergeSharedMaintenancePoints, sharedMaintenanceMapPoint, type SharedMaintenanceInstallation } from "@/lib/alinflow/shared-maintenance";
import { acceptMaintenanceOrder, setSharedMaintenanceOptOut, setMaintenanceContactPreference, setMaintenanceDevicePreference } from "@/lib/alinflow/shared-maintenance-client";
import { applyMaintenanceContactPreferences, type MaintenanceContactChoice } from "@/lib/alinflow/maintenance-contact-choice";
import { resolvePrivacyPartner } from "@/lib/alinflow/privacy-partner-client";
import { buildLeadImportPreview } from "@/lib/alinflow/lead-import";
import { appointmentDurationMinutes, appointmentDocumentTitle, appointmentSlotOptions, appointmentSummaryLabel, appointmentTimeRangeLabel, appointmentTypeLabel, firstAppointmentTime, isInstallationAppointment, normalizeAppointmentTimeInput, normalizeAppointmentType, scheduledInstallationStatus } from "@/lib/alinflow/appointments";
import { appointmentIdAliases, appointmentsByCustomer, compatibleAppointmentRows, currentAppointmentsByCustomer, isMissingAppointmentsTableError } from "@/lib/alinflow/appointment-records";
import { canonicalAppointmentIds, canonicalCustomerAppointments } from "@/lib/alinflow/maintenance-selection";
import { billingKindLabel, billingPaymentMethodLabel, billingUiConfig, type BillingInvoiceKind, type BillingPaymentMethod } from "@/lib/alinflow/billing";
import { buildMaintenanceMapPoints, hasMaintenanceMapCoordinates, type MaintenanceMapPoint } from "@/lib/alinflow/maintenance-map";
import { applyScheduledMaintenance } from "@/lib/alinflow/maintenance-scheduled-map";
import { finishManualQuoteAttempt, manualQuoteAttemptIdentity, manualQuoteScope, storedManualQuoteAttempt } from "@/lib/alinflow/manual-quote-attempt";
import { isMissingMaintenanceOriginSchemaError, maintenanceOriginFromRow, maintenanceOriginPayload } from "@/lib/alinflow/maintenance-origin";
import { createCalendarEmailDelivery, runCalendarEmailDelivery, type CalendarEmailDelivery } from "@/lib/alinflow/calendar-email-delivery";
import { normalizePostalCodeInput, uniqueSettlementByCity, uniqueSettlementByPostalCode } from "@/lib/alinflow/postal-codes";
import {
  DEFAULT_SELLER_COMPANY,
  declarationFromRow,
  declarationToRow,
  purchaseDeclarationEditorItems,
  sellerCompanyFromRow,
  sellerCompanyToRow,
  sellerSnapshot,
} from "@/lib/alinflow/purchase-declarations";
import {
  buildPurchaseDeclarationHtml,
  buildSignedDocumentsIndex,
  buildWorkReportHtml,
  downloadSignedDocumentZip,
  safeExportFilePart,
  type SignedDocumentExportFile,
  type SignedDocumentIndexItem,
} from "@/lib/alinflow/signed-document-export";
import { downloadSpreadsheetWorkbook, type SpreadsheetSheet } from "@/lib/alinflow/spreadsheet-export";
import { appendHistorySheets, exportHistorySheets, type ExportHistoryOptions } from "@/lib/alinflow/document-history-export";
import { DocumentExportOptions } from "@/components/alinflow/DocumentExportOptions";
import type { WorkspaceSettings } from "@/lib/alinflow/workspace-settings";
import {
  defaultWorkspaceSettings,
  workspaceSettingsFromRow,
  workspaceSettingsToRow,
  settingsEditPatch,
} from "@/lib/alinflow/workspace-settings";

const DASHBOARD_WAREHOUSE_LIMIT = 10;

const CallbackMapPanel = dynamic(
  () => import("@/components/alinflow/CallbackMapPanel").then((module) => module.CallbackMapPanel),
  { ssr: false, loading: () => <div className="rounded-3xl bg-white/5 p-6 text-slate-300" role="status">Térkép betöltése…</div> },
);
const MaintenanceMapPanel = dynamic(
  () => import("@/components/alinflow/MaintenanceMapPanel").then((module) => module.MaintenanceMapPanel),
  { ssr: false, loading: () => <div className="rounded-3xl bg-white/5 p-6 text-slate-300" role="status">Térkép betöltése…</div> },
);

type PageDocumentRow = {
  action: string;
  title: string;
  status: string;
  appointmentType?: AppointmentType;
  reportId?: string;
  appointmentId?: string;
  purchaseDeclarationId?: string;
  reportDate?: string;
  reportTime?: string;
  reportDateLabel?: string;
  relatedClimateSummary?: string;
  relatedClimateAddress?: string;
};

type WorkActionDates = {
  appointmentEmail?: string;
  workReport?: string;
  workDone?: string;
  surveyDone?: string;
  maintenanceDone?: string;
  fullClose?: string;
  cancelled?: string;
};

type QuickAppointmentCustomerMode = "new" | "existing";

type ChecklistPatch = Partial<Record<WorkChecklistItemKey, boolean>>;
type StoredWorkChecklist = WorkChecklistState & { revision: number; updatedAt: string };

function isNewerChecklist(row: StoredWorkChecklist, previous?: StoredWorkChecklist) {
  if (!previous) return true;
  return row.revision === previous.revision ? row.updatedAt >= previous.updatedAt : row.revision > previous.revision;
}

type QuickAppointmentDraft = {
  confirmedCustomer?: { id: string; workspaceId: string; fingerprint: string; createdAt?: string };
  date: string;
  time: string;
  appointmentType?: AppointmentType;
  customerMode?: QuickAppointmentCustomerMode;
  search: string;
  selectedCustomerId?: string;
  name: string;
  phone: string;
  email: string;
  postalCode: string;
  city: string;
  address: string;
  notes: string;
  quoteItems: QuoteItem[];
  maintenanceInstallationIds: string[];
  maintenanceDeviceSelections?: Record<string, MaintenanceDeviceSelection[]>;
  sendQuoteEmail: boolean;
  sendAppointmentEmail: boolean;
};

function customerInquiryLabel(customer: Customer) {
  const created = formatCustomerCreatedAt(customer.createdAt);
  return created ? `Érdeklődött: ${created}` : "";
}

function isMissingPostalCodeColumnError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return text.includes("postal_code") && (text.includes("column") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingChecklistCompletedAtColumnError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return text.includes("completed_at") && (text.includes("column") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingSellerTableError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return (text.includes("seller_companies") || text.includes("purchase_declarations")) && (text.includes("relation") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingWorkspaceSchemaError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return (text.includes("workspace") || text.includes("workspace_id")) && (text.includes("relation") || text.includes("column") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingWorkspaceSettingsSchemaError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return text.includes("workspace_settings") && (text.includes("relation") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingMaintenanceItemsTableError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return text.includes("maintenance_appointment_items") && (text.includes("relation") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingMaintenanceMapSchemaError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return (text.includes("latitude") || text.includes("longitude") || text.includes("geocode_status") || text.includes("geocode_error"))
    && (text.includes("column") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function isMissingMaintenanceOptOutSchemaError(error: any) {
  const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""} ${error?.code || ""}`.toLocaleLowerCase("hu-HU");
  return (text.includes("maintenance_opt_out") || text.includes("maintenance_opt_out_at"))
    && (text.includes("column") || text.includes("schema") || text.includes("cache") || text.includes("could not find"));
}

function numericDbValue(value: unknown) {
  if (value === null || value === undefined || value === "") return undefined;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : undefined;
}

function workspaceSlugForUser(currentUser: User) {
  return `user-${currentUser.id}`;
}

function workspaceNameForUser(currentUser: User) {
  const emailName = currentUser.email?.split("@")[0]?.trim();
  return emailName ? `${emailName} AlinFlow` : "Sajat AlinFlow";
}

function withoutPostalCode<T extends Record<string, any>>(row: T) {
  const { postal_code, ...rest } = row;
  return rest;
}

function timeValue(value?: string) {
  if (!value) return 0;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function differentEnough(a?: string, b?: string) {
  const first = timeValue(a);
  const second = timeValue(b);
  if (!first || !second) return Boolean(a || b);
  return Math.abs(first - second) > 60_000;
}

function quoteReceiptScopeFromRows(quotes: any[], appointments: any[], quoteId?: string, appointmentId?: string): Customer["quoteReceiptScope"] {
  if (!quoteId || !quotes.length) return undefined;
  const quote = quotes.find((row) => row.id === quoteId);
  const notBefore = Date.parse(quote?.created_at || "");
  if (!quote || !Number.isFinite(notBefore)) return undefined;
  // Older versions could leave an earlier, unlinked draft when sending the first
  // quote. Accept it only when every other quote predates this one and no other
  // appointment could own the customer-level receipt.
  if (quotes.some((row) => row.id !== quoteId && (row.appointment_id
    || row.customer_id !== quote.customer_id || !Number.isFinite(Date.parse(row.created_at || ""))
    || Date.parse(row.created_at) >= notBefore))) return undefined;
  if (!appointmentId) {
    return !appointments.length && !quote.appointment_id ? { quoteId, notBefore: quote.created_at } : undefined;
  }
  if (appointments.length !== 1) return undefined;
  const appointment = appointments[0];
  if (normalizeAppointmentType(appointment.appointment_type) !== "installation"
    || appointment.id !== appointmentId || appointment.quote_id !== quoteId
    || quote.customer_id !== appointment.customer_id
    || (quote.appointment_id && quote.appointment_id !== appointmentId)) return undefined;
  const notAfter = Date.parse(appointment.created_at || "");
  if (!Number.isFinite(notAfter) || notBefore > notAfter) return undefined;
  return { quoteId, appointmentId, notBefore: quote.created_at, notAfter: appointment.created_at };
}

function appointmentSummary(customer: Customer) {
  if (!customer.date) return "";
  return `${customer.date.replaceAll("-", ".")} · ${customer.time || "idő nélkül"}`;
}

function customerTimelineItems(customer: Customer): CustomerTimelineItem[] {
  const inquiredAt = customer.createdAt || customer.timeline?.inquiredAt;
  const calledAt = customer.lastCalledAt || customer.timeline?.calledAt;
  const quoteSentAt = customer.quoteSentAt || customer.timeline?.quoteSentAt;
  const appointmentRecordedAt =
    customer.appointmentUpdatedAt ||
    customer.timeline?.appointmentUpdatedAt ||
    customer.appointmentBookedAt ||
    customer.timeline?.appointmentBookedAt;
  const updatedAtCandidate = customer.updatedAt || customer.timeline?.updatedAt;
  const activityTimes = [calledAt, quoteSentAt, appointmentRecordedAt].filter(Boolean) as string[];
  const hasSeparateUpdate =
    Boolean(updatedAtCandidate) &&
    differentEnough(updatedAtCandidate, inquiredAt) &&
    activityTimes.every((time) => differentEnough(updatedAtCandidate, time));
  const appointment = customer.date ? appointmentSummaryLabel(customer) : "";
  const appointmentLabel = customer.appointmentType ? `${appointmentTypeLabel(customer.appointmentType)} időpont` : "Időpont rögzítve";

  return [
    { label: "Érdeklődött", value: inquiredAt, tone: inquiredAt ? "emerald" : "slate", muted: !inquiredAt },
    { label: "Hívva", value: calledAt, tone: calledAt ? "cyan" : "slate", muted: !calledAt },
    { label: "Ajánlat küldve", value: quoteSentAt, tone: quoteSentAt ? "blue" : "slate", muted: !quoteSentAt },
    {
      label: appointmentLabel,
      value: appointmentRecordedAt,
      hint: appointment || undefined,
      tone: appointmentRecordedAt || appointment ? "amber" : "slate",
      muted: !appointmentRecordedAt && !appointment,
    },
    { label: "Utolsó módosítás", value: hasSeparateUpdate ? updatedAtCandidate : undefined, tone: hasSeparateUpdate ? "violet" : "slate", muted: !hasSeparateUpdate },
  ];
}

function PaginationControls({
  currentPage,
  pageCount,
  totalCount,
  label = "elem",
  onPageChange,
}: {
  currentPage: number;
  pageCount: number;
  totalCount: number;
  label?: string;
  onPageChange: (page: number) => void;
}) {
  if (totalCount <= LIST_PAGE_SIZE) return null;

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm font-bold text-slate-300 sm:flex-row sm:items-center sm:justify-between">
      <span>{currentPage}. oldal / {pageCount} · maximum {LIST_PAGE_SIZE} {label} oldalanként</span>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="rounded-xl bg-white/10 px-4 py-2 font-black text-cyan-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Előző
        </button>
        <button
          type="button"
          disabled={currentPage >= pageCount}
          onClick={() => onPageChange(currentPage + 1)}
          className="rounded-xl bg-cyan-300 px-4 py-2 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Következő
        </button>
      </div>
    </div>
  );
}

export default function Home() {
  return <ActionFeedbackProvider><HomeContent /></ActionFeedbackProvider>;
}

function restoreCustomerMaintenanceOrigin(customer: Customer, savedWork?: Customer): Customer {
  const source = savedWork?.id === customer.id && savedWork.activeAppointmentId === customer.activeAppointmentId
    ? savedWork : customer;
  const maintenanceOrigin = customer.activeAppointmentId && source.maintenanceOrigin === "external" ? "external" : "own";
  return { ...customer, maintenanceOrigin, maintenanceSourceName: maintenanceOrigin === "external" ? source.maintenanceSourceName : undefined };
}

function HomeContent() {
  const [view,setView] = useState<View>("dashboard");
  const [taskFilter,setTaskFilter] = useState<TaskFilter>("today");
  const [returnTarget,setReturnTarget] = useState<{ view: View; taskFilter?: TaskFilter } | null>(null);
  const [draftNotice,setDraftNotice] = useState<CustomerDraft | null>(null);
  const [mode,setMode] = useState<CalendarMode>("week");
  const [classicDashboard, setClassicDashboard] = useState(false);
  useEffect(() => {
    try { setClassicDashboard(localStorage.getItem("alinflow-layout") === "classic"); } catch { /* Optional display preference. */ }
  }, []);
  function changeDashboard(classic: boolean) {
    setClassicDashboard(classic);
    try { localStorage.setItem("alinflow-layout", classic ? "classic" : "workday"); } catch { /* Private browsing. */ }
  }
  const [calDate,setCalDate] = useState(() => new Date());
  const [customers,setCustomers] = useState<Customer[]>([]);
  const [workHistoryByCustomer,setWorkHistoryByCustomer] = useState<Record<string, Customer[]>>({});
  const [customerSearch,setCustomerSearch] = useState("");
  const [customerStatusFilter,setCustomerStatusFilter] = useState("all");
  const [leadPage,setLeadPage] = useState(1);
  const [archivePage,setArchivePage] = useState(1);
  const [documentPage,setDocumentPage] = useState(1);
  const [selected,setSelected] = useState<Customer>(EMPTY_CUSTOMER);
  const [additionalRecipient, setAdditionalRecipient] = useState<{ workspaceId: string; userId: string; customer: Customer } | null>(null);
  const [phoneCallRevision, setPhoneCallRevision] = useState(0);
  const [contactSmsSelection, setContactSmsSelection] = useState<{ workspaceId: string; userId: string; contextKey: string; target: MaintenanceContactSmsTarget } | null>(null);
  const [quoteItems,setQuoteItems] = useState<QuoteItem[]>(EMPTY_CUSTOMER.quoteItems);
  const { addQuoteItem, addManualQuoteItem, updateQuoteItem, updateQuoteProduct, syncQuoteItemPrice, removeQuoteItem } = quoteEditorActions(setQuoteItems);
  const [scheduleDate,setScheduleDate] = useState(() => todayIso());
  const [scheduleTime,setScheduleTime] = useState("08:00");
  const [scheduleAppointmentType,setScheduleAppointmentType] = useState<AppointmentType>("installation");
  const [installationChoice, setInstallationChoice] = useState<{ work: Customer; items: QuoteItem[]; index: number } | null>(null);
  useEffect(() => { if (view !== "schedule") setInstallationChoice(null); }, [view]);
  const [quickAppointment,setQuickAppointment] = useState<QuickAppointmentDraft | null>(null);
  const [quickAppointmentEmailPrompt,setQuickAppointmentEmailPrompt] = useState<CalendarEmailDelivery | null>(null);
  const quickAppointmentDeliveryRef = useRef<CalendarEmailDelivery | null>(null);
  const quickAppointmentSavingRef = useRef(false);
  const [quickAppointmentSaving,setQuickAppointmentSaving] = useState(false);
  const [quickAppointmentSaveWarning,setQuickAppointmentSaveWarning] = useState("");
  const [materials,setMaterials] = useState<NonNullable<Customer["materialUsage"]>["materials"]>(DEFAULT_MATERIALS);
  const [materialOverrides,setMaterialOverrides] = useState<Record<string,string>>({});
  useEffect(() => {
    setMaterials((selected.materialUsage?.materials ?? DEFAULT_MATERIALS).map((item) => ({ ...item })));
    setMaterialOverrides({ ...(selected.materialUsage?.overrides ?? {}) });
  }, [selected.id, selected.activeAppointmentId]);
  const [inventory,setInventory] = useState<InventoryItem[]>(DEFAULT_INVENTORY);
  const [materialInventory,setMaterialInventory] = useState(MATERIAL_STOCK);
  const [inventoryRead, setInventoryRead] = useState<{
    phase: "loading" | "stale" | "ready"; lastSuccessAt?: string; lastProducts?: ClimateProduct[];
  }>({ phase: "loading" });
  const inventoryRequest = useRef(0);
  const productRequest = useRef(0);
  const { message, setMessage } = useActionFeedback();
  const pendingActionsRef = useRef(new Set<string>());
  const [pendingActions,setPendingActions] = useState<string[]>([]);
  const customerSaveBusy = pendingActions.includes("customer-save");
  const scheduleSaveBusy = pendingActions.includes("schedule-save");
  const workActionBusy = pendingActions.some((key) => ["customer-save", "work-save", "work-close", "work-cancel", "invoice"].includes(key));
  const quoteReceiptsRef = useRef(new Map<string, { customer: Customer; requestBody: string; sentAt?: string }>());
  const appointmentReceiptsRef = useRef(new Map<string, { customer: Customer; sentAt: string }>());
  const invoiceReceiptsRef = useRef(new Map<string, { invoiceNumber: string; emailSent?: boolean }>());
  const customerEditSnapshotRef = useRef<Customer | null>(null);
  const workReportReceiptsRef = useRef(new Map<string, {
    customer: Customer; sentAt: string; documents: "work_report" | "purchase_declaration" | "both";
    workReportId?: string | null; purchaseDeclarationIds: string[]; checklist?: ChecklistPatch;
  }>());
  const [workFocusTarget,setWorkFocusTarget] = useState<"close-actions" | null>(null);
  const [maintenanceMapGeocodingBusy,setMaintenanceMapGeocodingBusy] = useState(false);
  const [maintenanceOriginEdit,setMaintenanceOriginEdit] = useState<{ point: MaintenanceMapPoint; workspaceId: string } | null>(null);
  const [sharedMaintenanceSelection, setSharedMaintenanceSelection] = useState<{workspaceId: string; userId: string; item: SharedMaintenanceInstallation} | null>(null);
  const [mapMode,setMapMode] = useState<"callbacks" | "maintenance">("maintenance");
  const [user,setUser] = useState<User | null>(null);
  const [authLoading,setAuthLoading] = useState(true);
  const [dataLoading,setDataLoading] = useState(false);
  const [activeWorkspace,setActiveWorkspace] = useState<Workspace | null>(null);
  const [workspaceSchemaAvailable,setWorkspaceSchemaAvailable] = useState(false);
  const [workspaceSettings,setWorkspaceSettings] = useState<WorkspaceSettings>(() => defaultWorkspaceSettings(null));
  const [workspaceSettingsSchemaAvailable,setWorkspaceSettingsSchemaAvailable] = useState(false);
  const [workspaceSettingsBusy,setWorkspaceSettingsBusy] = useState(false);
  const [workspaceSettingsMessage,setWorkspaceSettingsMessage] = useState("");
  const [documentExportBusy,setDocumentExportBusy] = useState(false);
  const documentExportScope = useRef(0);
  const [signedDocumentArchiveBusy,setSignedDocumentArchiveBusy] = useState(false);
  const [initialDataReady,setInitialDataReady] = useState(false);
  const googleCalendar = useGoogleCalendarSync({
    workspaceId: activeWorkspace?.id,
    userId: user?.id,
    enabled: initialDataReady && !authLoading,
    onReturn: () => setView("settings"),
  });
  const googleContactsReturnMessage = useGoogleContactsReturn(initialDataReady && !authLoading, activeWorkspace?.id, () => setView("settings"));
  const managedCalendarAppointmentIds = useMemo(() => new Set(googleCalendar.status?.managedAppointmentIds || []), [googleCalendar.status?.managedAppointmentIds]);
  const [loginEmail,setLoginEmail] = useState("");
  const [loginPassword,setLoginPassword] = useState("");
  const [loginBusy,setLoginBusy] = useState(false);
  const [loginMessage,setLoginMessage] = useState("");
  const [quoteEmailBusy,setQuoteEmailBusy] = useState(false);
  const [appointmentEmailBusy,setAppointmentEmailBusy] = useState(false);
  const [thankYouEmailBusy,setThankYouEmailBusy] = useState(false);
  const [invoiceBusy,setInvoiceBusy] = useState<BillingInvoiceKind | null>(null);
  const [sendAppointmentNotice,setSendAppointmentNotice] = useState(true);
  const [workReport,setWorkReport] = useState<WorkReport>(emptyWorkReport());
  const [workReportsByCustomer,setWorkReportsByCustomer] = useState<Record<string, WorkReport>>({});
  const [maintenanceReportsByCustomer,setMaintenanceReportsByCustomer] = useState<Record<string, WorkReport[]>>({});
  const [documentsByCustomer,setDocumentsByCustomer] = useState<Record<string, DocumentRecord[]>>({});
  const [sellerCompanies,setSellerCompanies] = useState<SellerCompany[]>([DEFAULT_SELLER_COMPANY]);
  const [purchaseDeclarationsByCustomer,setPurchaseDeclarationsByCustomer] = useState<Record<string, PurchaseDeclaration[]>>({});
  const [selectedSellerId,setSelectedSellerId] = useState(DEFAULT_SELLER_COMPANY.id);
  const [newSellerName,setNewSellerName] = useState("");
  const [newSellerTaxNumber,setNewSellerTaxNumber] = useState("");
  const [newSellerRepresentative,setNewSellerRepresentative] = useState("");
  const [purchaseDeclarationItemKeys,setPurchaseDeclarationItemKeys] = useState<string[]>([]);
  const [workReportDeclaration,setWorkReportDeclaration] = useState<PurchaseDeclaration | undefined>();
  const [workReportDeclarationItems,setWorkReportDeclarationItems] = useState<QuoteItem[]>([]);
  const [workChecklistsByCustomer,setWorkChecklistsByCustomer] = useState<Record<string, StoredWorkChecklist>>({});
  const [detailDataLoadedByCustomer,setDetailDataLoadedByCustomer] = useState<Record<string, boolean>>({});
  const [detailDataLoadingByCustomer,setDetailDataLoadingByCustomer] = useState<Record<string, boolean>>({});
  const [documentPreviewType,setDocumentPreviewType] = useState<DocumentPreviewType>("work_report");
  const [quoteVersionPreview, setQuoteVersionPreview] = useState<{
    workspaceId: string; userId: string; customer: Customer; document: QuoteDocumentVersion;
  } | null>(null);
  const [documentRefresh, setDocumentRefresh] = useState(0);
  const [historyFilter, setHistoryFilter] = useState<QuoteHistoryFilter | null>(null);
  const showingQuoteHistory = Boolean(historyFilter && historyFilter.workspaceId === activeWorkspace?.id && historyFilter.userId === user?.id);
  const [documentBackView,setDocumentBackView] = useState<"documents" | "work">("work");
  const [documentPreviewReportId,setDocumentPreviewReportId] = useState<string | undefined>(undefined);
  const [documentPreviewDeclarationId,setDocumentPreviewDeclarationId] = useState<string | undefined>(undefined);
  const [quoteIssuedAt,setQuoteIssuedAt] = useState("");
  const [workReportBusy,setWorkReportBusy] = useState(false);
  const [workReportLoadBlocked,setWorkReportLoadBlocked] = useState(false);
  const workReportLoadSequence = useRef(0);
  const [workReportEmailBusy,setWorkReportEmailBusy] = useState(false);
  const [editCustomer,setEditCustomer] = useState(false);
  const [allowWorkResourceEdit,setAllowWorkResourceEdit] = useState(false);
  const [workChecklist,setWorkChecklist] = useState<WorkChecklistState>(EMPTY_WORK_CHECKLIST);
  const [leadImportRows,setLeadImportRows] = useState<LeadImportCandidate[]>([]);
  const [leadImportMessage,setLeadImportMessage] = useState("");
  const [leadImportBusy,setLeadImportBusy] = useState(false);
  const leadImportInputRef = useRef<HTMLInputElement | null>(null);
  const [products,setProducts] = useState<ClimateProduct[]>(() => sortProducts(PRODUCTS as any));
  const [productMessage,setProductMessage] = useState("");
  const [productBusy,setProductBusy] = useState(false);
  const [newProductName,setNewProductName] = useState("");
  const [newProductPrice,setNewProductPrice] = useState("");
  const [newProductInstallPrice,setNewProductInstallPrice] = useState(String(DEFAULT_INSTALL_PRICE));
  const [showClimateProductManager,setShowClimateProductManager] = useState(false);

  setActiveProducts(products);

  const currentViewRef = useRef<View>(view);
  const selectedCustomerIdRef = useRef(selected.id);
  selectedCustomerIdRef.current = selected.id;
  const selectedWorkKeyRef = useRef(workScopeKey(selected));
  selectedWorkKeyRef.current = workScopeKey(selected);
  const viewHistoryRef = useRef<View[]>([]);
  const maintenanceReturnRef = useRef<Customer | null>(null);
  const loadedUserIdRef = useRef<string | null>(null);
  const authUserIdRef = useRef<string | null>(null);
  const authLoadGenerationRef = useRef(0);
  const phoneCallRequestIdsRef = useRef(new Map<string, string>());
  const authLoadPromiseRef = useRef<{ userId: string; generation: number; promise: Promise<void> } | null>(null);
  const loadCustomersPromiseRef = useRef<Promise<void> | null>(null);
  const loadCustomersWorkspaceIdRef = useRef<string | null | undefined>(undefined);
  const appointmentAliasesRef = useRef<{ workspaceId: string | null; ids: Map<string, string> } | null>(null);
  const lastCustomerLoadRef = useRef<{ workspaceId: string | null; customers: Customer[]; workHistory?: Record<string, Customer[]> } | null>(null);
  const initialDataReadyRef = useRef(false);
  const activeWorkspaceIdRef = useRef<string | null>(null);
  const detailDataLoadedRef = useRef<Record<string, boolean>>({});
  const detailDataLoadingRef = useRef<Record<string, boolean>>({});

  function beginAction(key: string) {
    if (pendingActionsRef.current.has(key)) return false;
    pendingActionsRef.current.add(key);
    setPendingActions([...pendingActionsRef.current]);
    return true;
  }

  function endAction(key: string) {
    pendingActionsRef.current.delete(key);
    setPendingActions([...pendingActionsRef.current]);
  }

  async function runGuardedAction(key: string, action: () => Promise<unknown>) {
    if (!beginAction(key)) return;
    setMessage("Mentés folyamatban...", "pending");
    try {
      await action();
    } catch (error: any) {
      setMessage(`A művelet nem sikerült: ${error?.message || error}`, "error");
    } finally {
      endAction(key);
    }
  }

  useEffect(() => {
    currentViewRef.current = view;
  }, [view]);

  useEffect(() => {
    initialDataReadyRef.current = initialDataReady;
  }, [initialDataReady]);

  function setWorkspaceContext(workspace: Workspace | null, schemaAvailable: boolean) {
    if (activeWorkspaceIdRef.current !== (workspace?.id || null)) {
      documentExportScope.current++;
      setDocumentExportBusy(false);
      inventoryRequest.current++;
      productRequest.current++;
      setInventoryRead({ phase: "loading" });
      setInventory([]);
      setMaterialInventory([]);
      setProducts([]);
      setActiveProducts([]);
      setAdditionalRecipient(null);
      setQuoteVersionPreview(null);
      setMessage("");
      setMaintenanceOriginEdit(null);
      setMaintenanceMapGeocodingBusy(false);
      quoteReceiptsRef.current.clear();
      appointmentReceiptsRef.current.clear();
      invoiceReceiptsRef.current.clear();
      workReportReceiptsRef.current.clear();
    }
    activeWorkspaceIdRef.current = workspace?.id || null;
    setActiveWorkspace(workspace);
    setWorkspaceSchemaAvailable(schemaAvailable);
    setWorkspaceSettings(defaultWorkspaceSettings(workspace));
    setWorkspaceSettingsSchemaAvailable(false);
    setWorkspaceSettingsMessage("");
  }

  function currentWorkspaceId() {
    return activeWorkspaceIdRef.current;
  }

  function customerDraftScope() {
    return authUserIdRef.current ? { userId: authUserIdRef.current, workspaceId: currentWorkspaceId() } : null;
  }

  function readCustomerDraft() { return readScopedCustomerDraft(customerDraftScope()); }
  function writeCustomerDraft(draft: CustomerDraft) { writeScopedCustomerDraft(draft, customerDraftScope()); }
  function clearCustomerDraft(customerId?: string) { clearScopedCustomerDraft(customerDraftScope(), customerId); }
  function draftForCustomer(customer: Customer) { return scopedDraftForCustomer(customer, customerDraftScope()); }
  function readReturnContext() { return readScopedReturnContext(customerDraftScope()); }
  function clearReturnContext() { clearScopedReturnContext(customerDraftScope()); }

  function workspaceQuery<T>(query: T): T {
    const workspaceId = currentWorkspaceId();
    return workspaceId ? (query as any).eq("workspace_id", workspaceId) : query;
  }

  function readWorkspaceRows(table: string, configure: (query: any) => any = (query) => query, key = "id") {
    const workspaceId = currentWorkspaceId();
    return readAllRows<any>((from, to) => {
      let query = supabase.from(table).select("*");
      if (workspaceId) query = query.eq("workspace_id", workspaceId);
      return configure(query).order(key, { ascending: true }).range(from, to);
    });
  }

  function withWorkspace<T extends Record<string, any>>(row: T): T & { workspace_id?: string } {
    const workspaceId = currentWorkspaceId();
    return workspaceId ? { ...row, workspace_id: workspaceId } : row;
  }

  function workspaceOnConflict(scopedColumns: string, legacyColumns: string) {
    return currentWorkspaceId() ? scopedColumns : legacyColumns;
  }

  async function loadWorkspaceSettingsFromDb(workspace: Workspace | null, isCurrent = () => true) {
    const fallback = defaultWorkspaceSettings(workspace);
    if (!isCurrent()) return fallback;
    setWorkspaceSettings(fallback);
    setWorkspaceSettingsMessage("");

    if (!workspace?.id) {
      setWorkspaceSettingsSchemaAvailable(false);
      return fallback;
    }

    let result;
    try {
      result = await supabase.from("workspace_settings").select("*")
        .eq("workspace_id", workspace.id).maybeSingle();
    } catch (error) {
      if (!isCurrent() || currentWorkspaceId() !== workspace.id) return fallback;
      throw error;
    }
    const { data, error } = result;

    if (!isCurrent() || currentWorkspaceId() !== workspace.id) return fallback;

    if (error) {
      if (isMissingWorkspaceSettingsSchemaError(error)) {
        setWorkspaceSettingsSchemaAvailable(false);
        return fallback;
      }
      throw error;
    }

    const loadedSettings = workspaceSettingsFromRow(data as any, fallback);
    setWorkspaceSettings(loadedSettings);
    setWorkspaceSettingsSchemaAvailable(true);
    return loadedSettings;
  }

  async function saveWorkspaceSettings(nextSettings: WorkspaceSettings) {
    if (!activeWorkspace?.id) {
      setMessage("Nincs aktív munkaterület, ezért nem menthető a beállítás.", "error");
      return;
    }
    if (!beginAction("settings-save")) return;
    const workspace = activeWorkspace;
    setWorkspaceSettingsBusy(true);
    setWorkspaceSettingsMessage("");
    setMessage("Beállítások mentése folyamatban...", "pending");
    try {
      const notice = nextSettings.documentSettings.privacyNotice;
      let settingsToSave = nextSettings;
      if (notice?.partnerUserId || notice?.partnerWorkspaceId) {
        if (!notice.partnerUserId || !notice.partnerWorkspaceId) throw new Error("Válaszd ki újra a karbantartó AlinFlow-felhasználót.");
        const partner = await resolvePrivacyPartner(workspace.id, notice.partnerUserId, notice.partnerWorkspaceId);
        if (currentWorkspaceId() !== workspace.id) return;
        settingsToSave = { ...nextSettings, documentSettings: { ...nextSettings.documentSettings,
          privacyNotice: { ...notice, partner: partner.party } } };
      }
      const current = await supabase.from("workspace_settings").select("*").eq("workspace_id", workspace.id).maybeSingle();
      if (current.error) throw current.error;
      if (currentWorkspaceId() !== workspace.id) return;
      const fallback = defaultWorkspaceSettings(workspace);
      const conflict = "Időközben változtak a beállítások. A módosításaid itt maradtak. Ellenőrizd őket és próbáld újra.";
      let data = current.data;
      if (!data) {
        if (JSON.stringify(workspaceSettings) !== JSON.stringify(fallback)) throw new Error(conflict);
        const inserted = await supabase.from("workspace_settings")
          .insert(workspaceSettingsToRow(settingsToSave, workspace.id, user?.id || null)).select("*").single();
        if (inserted.error?.code === "23505") throw new Error(conflict);
        if (inserted.error) throw inserted.error;
        data = inserted.data;
      } else {
        if (!data.updated_at) throw new Error("Nem ellenőrizhető a beállítások verziója. A mentés leállt.");
        const { patch, conflicts } = settingsEditPatch(workspaceSettings, settingsToSave, data, fallback, workspace.id, user?.id || null);
        if (conflicts.length && !window.confirm(conflicts.join("\n\n") + "\n\nFelülírod ezeket a saját értékeiddel? A Mégse gombbal megtarthatod a piszkozatot.")) {
          setMessage("A mentés elmaradt. A beírt módosítások megmaradtak.", "warning");
          return;
        }
        if (Object.keys(patch).length) {
          const updated = await supabase.from("workspace_settings").update(patch).eq("workspace_id", workspace.id)
            .eq("updated_at", data.updated_at).select("*").maybeSingle();
          if (updated.error) throw updated.error;
          data = updated.data;
        }
      }
      if (!data) throw new Error(conflict);
      if (currentWorkspaceId() !== workspace.id) return;
      setWorkspaceSettings(workspaceSettingsFromRow(data as any, defaultWorkspaceSettings(workspace)));
      setWorkspaceSettingsSchemaAvailable(true);
      setMessage("Beállítások mentve ✅", "success");
    } catch (error: any) {
      if (currentWorkspaceId() === workspace.id) {
        if (isMissingWorkspaceSettingsSchemaError(error)) setWorkspaceSettingsSchemaAvailable(false);
        setMessage(`Beállítás mentési hiba: ${error.message}`, "error");
      }
    } finally {
      setWorkspaceSettingsBusy(false);
      endAction("settings-save");
    }
  }

  async function ensureWorkspaceForUser(currentUser: User, isCurrent = () => true): Promise<Workspace | null> {
    const memberResult = await supabase
      .from("workspace_members")
      .select("workspace_id, workspaces(id,name,slug)")
      .eq("user_id", currentUser.id)
      .eq("active", true)
      .limit(1);

    if (!isCurrent()) return null;
    if (memberResult.error) {
      if (isMissingWorkspaceSchemaError(memberResult.error)) {
        setWorkspaceContext(null, false);
        return null;
      }
      throw memberResult.error;
    }

    const memberRow: any = memberResult.data?.[0];
    if (memberRow?.workspace_id) {
      const workspaceRow = Array.isArray(memberRow.workspaces) ? memberRow.workspaces[0] : memberRow.workspaces;
      if (!workspaceRow) throw new Error("Ez a munkaterület jelenleg nem érhető el.");
      const workspace = {
        id: String(memberRow.workspace_id),
        name: workspaceRow?.name || workspaceNameForUser(currentUser),
        slug: workspaceRow?.slug,
      };
      setWorkspaceContext(workspace, true);
      return workspace;
    }

    const workspacePayload = {
      name: workspaceNameForUser(currentUser),
      slug: workspaceSlugForUser(currentUser),
      owner_user_id: currentUser.id,
      active: true,
    };
    const workspaceResult = await supabase
      .from("workspaces")
      .upsert(workspacePayload, { onConflict: "slug" })
      .select("id,name,slug")
      .single();

    if (!isCurrent()) return null;
    if (workspaceResult.error) {
      if (isMissingWorkspaceSchemaError(workspaceResult.error)) {
        setWorkspaceContext(null, false);
        return null;
      }
      throw workspaceResult.error;
    }

    const workspace = {
      id: String(workspaceResult.data.id),
      name: workspaceResult.data.name || workspaceNameForUser(currentUser),
      slug: workspaceResult.data.slug || workspaceSlugForUser(currentUser),
    };

    const membershipResult = await supabase
      .from("workspace_members")
      .upsert({
        workspace_id: workspace.id,
        user_id: currentUser.id,
        role: "owner",
        active: true,
      }, { onConflict: "workspace_id,user_id" });

    if (!isCurrent()) return null;
    if (membershipResult.error) throw membershipResult.error;

    setWorkspaceContext(workspace, true);
    return workspace;
  }

  function navigateToView(nextView: View) {
    const currentView = currentViewRef.current;
    if (nextView === currentView) return;
    viewHistoryRef.current = [...viewHistoryRef.current, currentView].slice(-25);
    currentViewRef.current = nextView;
    setView(nextView);
  }

  function replaceView(nextView: View) {
    const destinationIndex = viewHistoryRef.current.lastIndexOf(nextView);
    if (destinationIndex >= 0) viewHistoryRef.current = viewHistoryRef.current.slice(0, destinationIndex);
    currentViewRef.current = nextView;
    setView(nextView);
  }

  function goBack(fallbackView: View = "dashboard") {
    const source = maintenanceReturnRef.current;
    if (currentViewRef.current === "schedule" && source && source.id === selected.id
      && selected.appointmentType === "maintenance" && !selected.activeAppointmentId) {
      maintenanceReturnRef.current = null;
      setSelected(source);
      setQuoteItems(source.quoteItems || EMPTY_QUOTE_ITEMS);
      setScheduleDate(source.date || todayIso());
      setScheduleTime(firstAppointmentTime(source.time));
      setScheduleAppointmentType(normalizeAppointmentType(source.appointmentType));
      setWorkReport(emptyWorkReport(source));
      setWorkChecklist(effectiveChecklistFor(source));
      setAllowWorkResourceEdit(false);
      clearCustomerDraft(source.id);
      setDraftNotice(readCustomerDraft());
      setMessage("Az új karbantartás nem került mentésre. Visszatértél az eredeti munkához.");
    }
    const history = viewHistoryRef.current;
    const previousView = history.pop();
    viewHistoryRef.current = history;
    const destination = previousView || fallbackView;
    currentViewRef.current = destination;
    setView(destination);
  }

  useEffect(() => {
    if (view === "dashboard" || view === "schedule") {
      setMode("week");
      setCalDate(new Date());
    }
  }, [view]);

  useEffect(() => {
    setLeadPage(1);
    setArchivePage(1);
    setDocumentPage(1);
  }, [customerSearch, customerStatusFilter, view]);

  const q = qty(quoteItems);
  const t = total(quoteItems);
  const installer = quoteInstallTotal(quoteItems);
  const materialPrice = Math.max(0, t-installer);
  const normalizedScheduleAppointmentType = normalizeAppointmentType(scheduleAppointmentType);
  const normalizedScheduleTime = normalizeAppointmentTimeInput(scheduleTime) || "08:00";
  const scheduleStoredTime = normalizedScheduleTime;
  const shownTime = appointmentTimeRangeLabel({ appointmentType: normalizedScheduleAppointmentType, time: scheduleStoredTime, quoteItems }, normalizedScheduleTime);
  const sortedCustomers = useMemo(() => sortCustomersByCreatedAtDesc(customers), [customers]);
  const allWorkCustomers = useMemo(() => workCustomersForScheduling(sortedCustomers, workHistoryByCustomer), [sortedCustomers, workHistoryByCustomer]);
  const mapStatusDay = todayIso();
  const sharedMaintenance = useSharedMaintenance(activeWorkspace?.id, (view === "maintenanceMap" && mapMode === "maintenance") || view === "work"
    || (view === "lead" && Boolean(selected.id)), user?.id);
  const selectedPhoneScopes: PhoneCallScope[] = activeWorkspace?.id && selected.id && !selected.id.startsWith("shared:") && (view === "lead" || view === "work") ? [
    { type: "own", workspaceId: activeWorkspace.id, customerId: selected.id },
    ...sharedMaintenance.received.filter(item => item.targetCustomerId === selected.id).map(item => ({
      type: "shared" as const, workspaceId: activeWorkspace.id, grantId: item.grantId, installationId: item.installationId,
    })),
  ] : [];
  const sharedPhoneScope: PhoneCallScope | undefined = sharedMaintenanceSelection?.workspaceId === activeWorkspace?.id
    && sharedMaintenanceSelection?.userId === user?.id && sharedMaintenanceSelection ? {
      type: "shared", workspaceId: sharedMaintenanceSelection.workspaceId,
      grantId: sharedMaintenanceSelection.item.grantId, installationId: sharedMaintenanceSelection.item.installationId,
    } : undefined;
  const selectedPhoneLog = usePhoneCallLog(selectedPhoneScopes, user?.id, phoneCallRevision);
  const sharedPhoneLog = usePhoneCallLog(sharedPhoneScope ? [sharedPhoneScope] : [], user?.id, phoneCallRevision);
  const contactSmsContextKey = JSON.stringify([view, mapMode, selected.id, selected.activeAppointmentId,
    sharedMaintenanceSelection?.item.grantId, sharedMaintenanceSelection?.item.installationId]);
  useEffect(() => { setContactSmsSelection(null); }, [activeWorkspace?.id, user?.id, contactSmsContextKey]);
  useEffect(() => {
    if (sharedMaintenance.loading) return;
    setSharedMaintenanceSelection(current => {
      if (!current || current.workspaceId !== activeWorkspace?.id || current.userId !== user?.id) return null;
      const fresh = sharedMaintenance.received.find(item => item.grantId === current.item.grantId && item.installationId === current.item.installationId);
      return fresh ? {...current, item: fresh} : null;
    });
  }, [activeWorkspace?.id, user?.id, sharedMaintenance.loading, sharedMaintenance.received]);
  const maintenanceMapPoints = useMemo(() => {
    const own = applySharedMaintenanceResults(buildMaintenanceMapPoints(allWorkCustomers), sharedMaintenance.results);
    const points = applyMaintenanceContactPreferences(mergeSharedMaintenancePoints(own, sharedMaintenance.received), sharedMaintenance.preferences);
    return applyScheduledMaintenance(points, allWorkCustomers, sharedMaintenance.schedules);
  }, [allWorkCustomers, sharedMaintenance.received, sharedMaintenance.results, sharedMaintenance.preferences, sharedMaintenance.schedules, mapStatusDay]);
  useEffect(() => {
    setContactSmsSelection(current => current && !maintenanceMapPoints.some(point =>
      JSON.stringify(contactSmsTarget(point)) === JSON.stringify(current.target)) ? null : current);
  }, [maintenanceMapPoints]);
  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const activeCustomers = sortedCustomers.filter((customer) => !isArchivedCustomer(customer));
  const archivedCustomers = sortedCustomers.filter(isArchivedCustomer);
  const calendarCustomers = sortCustomersBySchedule(allWorkCustomers.filter((customer) => Boolean(customer.date) && !customer.appointmentCancelledAt && customer.status !== "Lemondva"
    && !(customer.source === "Karbantartási átvétel" && customer.maintenanceOrigin === "external" && isInstallationAppointment(customer.appointmentType))));
  // Keep old undated administrative work reachable even when it cannot appear in the calendar.
  const taskWorks = calendarCustomers.concat(allWorkCustomers.filter(work => !work.date && !work.appointmentCancelledAt
    && work.status === "Szerelés kész – admin folyamatban"));
  const workResourceEditLocked = selected.status === "Szerelés kész – admin folyamatban" || selected.status === "Lezárva";
  const canEditWorkResources = !workResourceEditLocked || allowWorkResourceEdit;
  const hasCustomerFilter = customerSearch.trim().length > 0 || customerStatusFilter !== "all";
  const filteredCustomers = sortedCustomers.filter((customer) => customerMatchesSearch(customer));
  const filteredActiveCustomers = activeCustomers.filter((customer) => customerMatchesSearch(customer));
  const filteredArchivedCustomers = archivedCustomers.filter((customer) => customerMatchesSearch(customer));
  const dashboardLeadCustomers = filteredActiveCustomers.filter((customer) => !customer.date);
  const dashboardLeadPagination = paginateItems(dashboardLeadCustomers, leadPage);
  const archivePagination = paginateItems(filteredArchivedCustomers, archivePage);
  const documentCustomerPagination = paginateItems(filteredCustomers, documentPage);
  const visibleLeadCustomers = dashboardLeadPagination.items;
  const visibleArchivedCustomers = archivePagination.items;
  const visibleDocumentCustomersForLoad = documentCustomerPagination.items;
  const visibleDocumentCustomersForLoadKey = visibleDocumentCustomersForLoad.map((customer) => customer.id).join("|");

  useEffect(() => {
    if (!user || !initialDataReady) return;
    if (["lead", "quote", "quotePreview", "schedule", "work", "workReport", "documentPreview"].includes(view) && selected.id) {
      if (view === "work" && selected.activeAppointmentId &&
        (detailDataLoadedRef.current[selected.id] || detailDataLoadingRef.current[selected.id])) {
        void refreshWorkChecklist(selected);
      } else {
        void loadCustomerDetailData([selected.id]);
      }
    }
  }, [user?.id, initialDataReady, view, selected.id, selected.activeAppointmentId]);

  useEffect(() => {
    if (!user || !initialDataReady || view !== "documents" || showingQuoteHistory) return;
    void loadCustomerDetailData(visibleDocumentCustomersForLoad.map((customer) => customer.id));
  }, [user?.id, initialDataReady, view, showingQuoteHistory, documentPage, customerSearch, customerStatusFilter, visibleDocumentCustomersForLoadKey]);

  function normalizeSearch(value?: string) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function customerMatchesSearch(customer: Customer, search = customerSearch, status = customerStatusFilter) {
    const statusOk = status === "all" || (customer.status || "") === status;
    if (!statusOk) return false;

    const needle = normalizeSearch(search);
    if (!needle) return true;

    const haystack = normalizeSearch([
      customer.name,
      customer.city,
      customer.postalCode,
      customer.address,
      customer.phone,
      customer.email,
      customer.status,
      customer.source,
      customer.need,
      customer.notes,
      climateSummary(customer.quoteItems),
    ].filter(Boolean).join(" "));

    return haystack.includes(needle);
  }

  function clearCustomerFilter() {
    setCustomerSearch("");
    setCustomerStatusFilter("all");
    setLeadPage(1);
    setArchivePage(1);
    setDocumentPage(1);
  }

  async function handleLeadCsvFile(file?: File | null) {
    if (!file) return;
    try {
      const text = await file.text();
      const preview = buildLeadImportPreview(text, customers);
      const importable = preview.filter((row) => !row.duplicate && !row.invalid).length;
      const duplicates = preview.filter((row) => row.duplicate).length;
      const invalid = preview.filter((row) => row.invalid).length;
      const merged = preview.filter((row) => !row.duplicate && !row.invalid && (row.mergedRows || 1) > 1).length;
      setLeadImportRows(preview);
      setLeadImportMessage(`${preview.length} előnézeti sor · ${importable} új érdeklődő · ${duplicates} meglévő duplikáció kihagyva${merged ? ` · ${merged} fájlon belüli duplikáció összevonva` : ""}${invalid ? ` · ${invalid} hibás sor` : ""}`);
    } catch (error: any) {
      setLeadImportRows([]);
      setLeadImportMessage(`Nem sikerült beolvasni a CSV fájlt: ${error.message}`);
    }
  }

  async function importLeadRows() {
    const importable = leadImportRows.filter((row) => !row.duplicate && !row.invalid);
    if (!importable.length) {
      setLeadImportMessage("Nincs importálható új érdeklődő.");
      return;
    }

    if (!beginAction("csv-import")) return;
    setLeadImportBusy(true);
    setLeadImportMessage("Importálás folyamatban...");

    try {
      const now = new Date().toISOString();
      const rows = importable.map((lead) => {
        const inquiryTime = lead.inquiredAt || now;
        return {
          id: crypto.randomUUID(),
          name: lead.name,
          phone: lead.phone || null,
          email: lead.email || null,
          city: lead.city || null,
          postal_code: lead.postalCode || null,
          address: null,
          source: "CSV import",
          status: "Visszahívandó",
          need: null,
          notes: null,
          created_by: user?.id || null,
          created_at: inquiryTime,
          updated_at: now,
        };
      });

      let insertResult = await supabase.from("customers").insert(rows.map(withWorkspace)).select("*");
      if (insertResult.error && isMissingPostalCodeColumnError(insertResult.error)) {
        insertResult = await supabase.from("customers").insert(rows.map(withoutPostalCode).map(withWorkspace)).select("*");
      }

      if (insertResult.error) throw insertResult.error;

      const newCustomers = (insertResult.data || []).map((row: any) => ({
        id: row.id,
        name: row.name || "",
        ...customerLocationFromData(row.city, row.postal_code, row.address),
        phone: row.phone || "",
        email: row.email || "",
        address: row.address || "",
        source: row.source || "CSV import",
        status: normalizeStatus(row.status || "Visszahívandó"),
        need: row.need || "",
        notes: row.notes || "",
        createdAt: row.created_at || now,
        updatedAt: row.updated_at || now,
        quoteItems: EMPTY_QUOTE_ITEMS,
      })) as Customer[];

      setCustomers((prev) => sortCustomersByCreatedAtDesc([...newCustomers, ...prev]));
      setLeadImportRows([]);
      setLeadImportMessage(`${newCustomers.length} új érdeklődő importálva ✅ A fájlon belüli duplikációkból egy ügyfél készült, a meglévő ügyfeleket kihagytam.`);
    } catch (error: any) {
      setLeadImportMessage(`Importálási hiba: ${error.message}`);
    } finally {
      setLeadImportBusy(false);
      endAction("csv-import");
    }
  }

  function openCustomerFromSearch(customer: Customer) {
    openCustomer(customer, customer.date ? "work" : "lead");
  }

  function rememberExternalCustomer(customer: Customer, returnView: View = view) {
    if (!customer.id) return;
    writeReturnContext({ customerId: customer.id, appointmentId: customer.activeAppointmentId, view: safeReturnView(returnView), at: Date.now() }, customerDraftScope());
  }

  function updateCustomerActivityInState(customerId: string, patch: Partial<Customer>) {
    setSelected((prev) => prev.id === customerId ? { ...prev, ...patch } : prev);
    setCustomers((prev) => prev.map((customer) => customer.id === customerId ? { ...customer, ...patch } : customer));
    setWorkHistoryByCustomer(prev => prev[customerId] ? { ...prev, [customerId]: prev[customerId].map(customer => ({ ...customer, ...patch })) } : prev);
  }

  function phoneScopeForCustomer(customer: Customer): PhoneCallScope | undefined {
    const workspaceId = currentWorkspaceId();
    if (!workspaceId || !customer.id || customer.id.startsWith("shared:")) return;
    if (customer.maintenanceOrigin === "external" && (sharedMaintenance.error
      || (sharedMaintenance.loading && !sharedMaintenance.received.some(item => item.targetCustomerId === customer.id)))) return;
    return resolveCustomerPhoneCallScope(workspaceId, customer, sharedMaintenance.received);
  }

  async function savePhoneCall(scope: PhoneCallScope, occurredAt?: string, customer?: Customer) {
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => userId === authUserIdRef.current && generation === authLoadGenerationRef.current
      && scope.workspaceId === currentWorkspaceId();
    if (!userId || !isCurrent()) throw new Error("A munkaterület megváltozott. Nyisd meg újra az ügyfelet.");
    const key = `phone:${scope.workspaceId}:${scope.type === "own" ? scope.customerId : scope.installationId}`;
    if (!beginAction(key)) throw new Error("Egy hívás rögzítése még folyamatban van. Próbáld újra egy pillanat múlva.");
    const requestKey = JSON.stringify([userId, generation, scope, occurredAt || "initiated"]);
    const requestId = phoneCallRequestIdsRef.current.get(requestKey) || crypto.randomUUID();
    phoneCallRequestIdsRef.current.set(requestKey, requestId);
    try {
      const saved = await recordPhoneCall(scope, occurredAt ? "recorded" : "initiated", occurredAt, requestId);
      phoneCallRequestIdsRef.current.delete(requestKey);
      if (!isCurrent()) return;
      if (customer && (!customer.lastCalledAt || Date.parse(saved.occurredAt) > Date.parse(customer.lastCalledAt))) {
        updateCustomerActivityInState(customer.id, { lastCalledAt: saved.occurredAt });
      }
      setPhoneCallRevision(value => value + 1);
      setMessage(occurredAt ? "A hívás dátuma bekerült a telefonos jegyzetbe ✅" : "A hívásindítás dátuma rögzítve ✅");
    } finally {
      if (isCurrent()) endAction(key);
    }
  }

  async function recordCustomerPhoneCall(customer: Customer, returnView: View = view) {
    rememberExternalCustomer(customer, returnView);
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const scope = phoneScopeForCustomer(customer);
    if (!scope) { setMessage(customer.id ? "A megosztás adatai még nem állnak rendelkezésre. Frissítsd az adatokat, majd rögzítsd a hívást." : "A hívás dátumának rögzítéséhez előbb mentsd az ügyfelet.", "warning"); return; }
    try { await savePhoneCall(scope, undefined, customer); }
    catch (error: any) { if (scope.workspaceId === currentWorkspaceId() && userId === authUserIdRef.current && generation === authLoadGenerationRef.current) setMessage(`A hívás naplózása nem sikerült: ${error.message}`, "error"); }
  }

  async function recordSharedPhoneCall(item: SharedMaintenanceInstallation) {
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    if (!workspaceId) return;
    try { await savePhoneCall({ type: "shared", workspaceId, grantId: item.grantId, installationId: item.installationId }); }
    catch (error: any) { if (workspaceId === currentWorkspaceId() && userId === authUserIdRef.current && generation === authLoadGenerationRef.current) setMessage(`A hívás naplózása nem sikerült: ${error.message}`, "error"); }
  }

  function contactSmsTarget(point: MaintenanceMapPoint): MaintenanceContactSmsTarget | null {
    if (point.status === "optOut" || (!point.maintenanceContactPreference && point.customer.maintenanceOptOut)
      || point.maintenanceContactPreference?.choice === "declined"
      || (point.maintenanceContactPreference?.choice === "original_installer" && !point.maintenanceContactPreference.isSource)) return null;
    if (point.sharedMaintenance) return { type: "shared", grantId: point.sharedMaintenance.grantId, installationId: point.sharedMaintenance.installationId };
    if (!point.installationDate || point.installationDate > todayIso()
      || !["Lezárva", "Szerelés kész – admin folyamatban"].includes(point.customer.status)) return null;
    return { type: "own", customerId: point.customerId, installationId: point.appointmentId };
  }

  function openContactSms(target: MaintenanceContactSmsTarget) {
    if (activeWorkspace?.id && user?.id) setContactSmsSelection({ workspaceId: activeWorkspace.id, userId: user.id, contextKey: contactSmsContextKey, target });
  }

  function renderContactSmsButton(target: MaintenanceContactSmsTarget | null) {
    return target ? <button type="button" onClick={() => openContactSms(target)}
      className="rounded-xl border border-emerald-300/30 bg-emerald-400/15 px-4 py-3 text-sm font-black text-emerald-200">Nem vette fel – SMS</button> : null;
  }

  function renderContactSmsDialog() {
    return contactSmsSelection && contactSmsSelection.workspaceId === activeWorkspace?.id && contactSmsSelection.userId === user?.id
      && contactSmsSelection.contextKey === contactSmsContextKey
      && maintenanceMapPoints.some(point => JSON.stringify(contactSmsTarget(point)) === JSON.stringify(contactSmsSelection.target))
      ? <MaintenanceContactSmsDialog key={JSON.stringify(contactSmsSelection)} {...contactSmsSelection} onClose={() => setContactSmsSelection(null)} /> : null;
  }

  function renderPhoneCallNotes() {
    const scope = phoneScopeForCustomer(selected);
    const point = maintenanceMapPoints.find(item => item.customerId === selected.id && contactSmsTarget(item)
      && (!selected.activeAppointmentId || !isInstallationAppointment(selected.appointmentType) || item.appointmentId === selected.activeAppointmentId));
    return <><PhoneCallNotes key={`${user?.id}:${scope ? phoneCallScopeKey(scope) : selected.id}`}
      {...selectedPhoneLog} legacyLastCalledAt={selected.lastCalledAt}
      busy={pendingActions.some(key => key.startsWith("phone:"))}
      onRecord={scope ? occurredAt => savePhoneCall(scope, occurredAt, selected) : undefined}>
      {renderContactSmsButton(point ? contactSmsTarget(point) : null)}
    </PhoneCallNotes>{renderContactSmsDialog()}</>;
  }

  useEffect(() => {
    if (!initialDataReady || !user?.id || authUserIdRef.current !== user.id ||
      (activeWorkspace?.id || null) !== currentWorkspaceId() || !selected.id || !RESTORABLE_VIEWS.includes(view)) return;
    const draft = {
      customer: { ...selected, quoteItems: quoteItems.length ? quoteItems : selected.quoteItems || EMPTY_QUOTE_ITEMS },
      quoteItems: quoteItems.length ? quoteItems : selected.quoteItems || EMPTY_QUOTE_ITEMS,
      scheduleDate,
      scheduleTime,
      scheduleAppointmentType,
      view,
      editCustomer,
      allowWorkResourceEdit,
      at: Date.now(),
    };
    writeCustomerDraft(draft);
    setDraftNotice(draft);
  }, [selected, quoteItems, scheduleDate, scheduleTime, scheduleAppointmentType, view, editCustomer, allowWorkResourceEdit, initialDataReady, user?.id, activeWorkspace?.id]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view]);

  useEffect(() => {
    if (view !== "work" || workFocusTarget !== "close-actions") return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("work-close-actions")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setWorkFocusTarget(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [view, workFocusTarget]);


  async function requestDataLoadForUser(currentUser: User, force = false) {
    if (authUserIdRef.current !== currentUser.id) return;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => authUserIdRef.current === currentUser.id && authLoadGenerationRef.current === generation;
    const loadKey = `${currentUser.id}:${currentWorkspaceId() || "legacy"}`;
    // Supabase also emits SIGNED_IN when a tab regains focus. Keep open editors intact.
    if (!force && loadedUserIdRef.current === loadKey && initialDataReadyRef.current) return;
    const pending = authLoadPromiseRef.current;
    if (pending?.userId === currentUser.id && pending.generation === generation) return pending.promise;
    if (!initialDataReadyRef.current) setDataLoading(true);
    const promise = (async () => {
      try {
        const workspace = await ensureWorkspaceForUser(currentUser, isCurrent);
        if (!isCurrent()) return;
        await loadWorkspaceSettingsFromDb(workspace, isCurrent);
        if (!isCurrent()) return;
        loadedUserIdRef.current = `${currentUser.id}:${workspace?.id || "legacy"}`;
        await loadCustomersFromDb({ background: initialDataReadyRef.current });
      } catch (error: any) {
        if (!isCurrent()) return;
        loadedUserIdRef.current = null;
        initialDataReadyRef.current = false;
        setInitialDataReady(false);
        setDataLoading(false);
        setCustomers([]);
        setSelected(EMPTY_CUSTOMER);
        setQuoteItems(EMPTY_CUSTOMER.quoteItems);
        setMessage(`Munkatér betöltési hiba: ${error?.message || error}`);
      }
    })();
    authLoadPromiseRef.current = { userId: currentUser.id, generation, promise };
    try { await promise; } finally {
      if (authLoadPromiseRef.current?.promise === promise) authLoadPromiseRef.current = null;
    }
  }

  function applyAuthenticatedUser(currentUser: User | null) {
    if (authUserIdRef.current !== (currentUser?.id || null)) {
      authUserIdRef.current = currentUser?.id || null;
      authLoadGenerationRef.current += 1;
      authLoadPromiseRef.current = null;
      loadedUserIdRef.current = null;
      setWorkspaceContext(null, false);
      initialDataReadyRef.current = false;
      setInitialDataReady(false);
      setDataLoading(Boolean(currentUser));
      setCustomers([]);
      setWorkHistoryByCustomer({});
      lastCustomerLoadRef.current = null;
      setSelected(EMPTY_CUSTOMER);
      setQuoteItems(EMPTY_CUSTOMER.quoteItems);
      setDraftNotice(null);
      setWorkReport(emptyWorkReport());
      workReportLoadSequence.current += 1;
      setWorkReportsByCustomer({});
      setMaintenanceReportsByCustomer({});
      setDocumentsByCustomer({});
      setSellerCompanies([DEFAULT_SELLER_COMPANY]);
      setPurchaseDeclarationsByCustomer({});
      setSelectedSellerId(DEFAULT_SELLER_COMPANY.id);
      setWorkChecklistsByCustomer({});
      setDetailDataLoadedByCustomer({});
      setDetailDataLoadingByCustomer({});
      detailDataLoadedRef.current = {};
      detailDataLoadingRef.current = {};
      setWorkChecklist(EMPTY_WORK_CHECKLIST);
      setQuickAppointment(null);
      setQuickAppointmentEmailPrompt(null);
      quickAppointmentDeliveryRef.current = null;
      setSharedMaintenanceSelection(null);
      inventoryRequest.current++;
      productRequest.current++;
      setInventoryRead({ phase: "loading" });
      setInventory([]);
      setMaterialInventory([]);
      setProducts(sortProducts(PRODUCTS as any));
      setEditCustomer(false);
      setAllowWorkResourceEdit(false);
      setThankYouEmailBusy(false);
      setMaintenanceMapGeocodingBusy(false);
      viewHistoryRef.current = [];
      maintenanceReturnRef.current = null;
      replaceView("dashboard");
    }
    setUser(currentUser);
    setAuthLoading(false);
  }

  useEffect(() => {
    let mounted = true;
    let receivedAuthEvent = false;
    const scheduleLoad = (currentUser: User | null) => {
      if (!currentUser) return;
      // Leave the auth callback/lock before issuing other Supabase calls.
      window.setTimeout(() => {
        if (mounted) void requestDataLoadForUser(currentUser);
      }, 0);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted || receivedAuthEvent) return;
      const currentUser = data.session?.user ?? null;
      applyAuthenticatedUser(currentUser);
      scheduleLoad(currentUser);
    }).catch(() => {
      if (!mounted || receivedAuthEvent) return;
      applyAuthenticatedUser(null);
      setLoginMessage("A bejelentkezés ellenőrzése nem sikerült. Frissítsd az oldalt, majd próbáld újra.");
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      receivedAuthEvent = true;
      const currentUser = session?.user ?? null;
      applyAuthenticatedUser(currentUser);
      scheduleLoad(currentUser);
    });

    return () => {
      mounted = false;
      authLoadGenerationRef.current += 1;
      listener.subscription.unsubscribe();
    };
  }, []);

  const currentWorkChecklist = selected.id ? effectiveChecklistFor(selected) : workChecklist;
  const closeRequirementItems = [
    {
      label: "Munkalap és egyszerű aláírás",
      done: Boolean(currentWorkChecklist.worksheet && currentWorkChecklist.signature),
    },
    { label: "Aláírt és mentett vásárlási nyilatkozat", done: !isInstallationAppointment(selected.appointmentType) || Boolean(currentWorkChecklist.purchaseDeclaration) },
    { label: "NKVH", done: Boolean(currentWorkChecklist.nkvh) },
    { label: "Számlázás", done: Boolean(currentWorkChecklist.alinInvoice && currentWorkChecklist.amovaInvoice) },
  ];
  const missingChecklist = closeRequirementItems.filter((item) => !item.done).map((item) => item.label);
  const checklistReady = missingChecklist.length === 0;

  function workScopedCustomer(customer: Customer) {
    if (!customer.activeAppointmentId) return customer;
    const matchingWork = (workHistoryByCustomer[customer.id] || []).find((work) => work.activeAppointmentId === customer.activeAppointmentId);
    if (!matchingWork) return customer;
    const workAddress = matchingWork.workAddress || matchingWork.address || customer.workAddress || customer.address;

    return {
      ...customer,
      ...matchingWork,
      id: customer.id,
      name: customer.name || matchingWork.name,
      phone: customer.phone || matchingWork.phone,
      email: customer.email || matchingWork.email,
      postalCode: customer.postalCode || matchingWork.postalCode,
      city: customer.city || matchingWork.city,
      address: workAddress,
      workAddress,
    };
  }

  function openCustomer(c:Customer, v:View, alreadyScoped = false) {
    const target = currentReturnTarget();
    if (target) setReturnTarget(target);

    const scopedCustomer = alreadyScoped ? c : workScopedCustomer(c);
    const draft = draftForCustomer(scopedCustomer);
    const activeDraft = draft?.customer.activeAppointmentId === scopedCustomer.activeAppointmentId ? draft : null;
    const customerToOpen = restoreCustomerMaintenanceOrigin(activeDraft?.customer || scopedCustomer, scopedCustomer);
    const itemsToOpen = activeDraft?.quoteItems || scopedCustomer.quoteItems || EMPTY_QUOTE_ITEMS;

    setSelected(customerToOpen);
    setQuoteItems(itemsToOpen);
    setScheduleDate(activeDraft?.scheduleDate || customerToOpen.date || todayIso());
    setScheduleTime(activeDraft?.scheduleTime || firstAppointmentTime(customerToOpen.time));
    setScheduleAppointmentType(normalizeAppointmentType(activeDraft?.scheduleAppointmentType || customerToOpen.appointmentType));
    setWorkReport(emptyWorkReport(customerToOpen));
    setWorkChecklist(effectiveChecklistFor(customerToOpen));
    if (customerToOpen.id && v !== "work") void loadCustomerDetailData([customerToOpen.id]);
    setEditCustomer(activeDraft?.editCustomer ?? false);
    setAllowWorkResourceEdit(activeDraft?.allowWorkResourceEdit ?? false);
    navigateToView(v);
  }

  function openWorkVersion(work: Customer) {
    const next: Customer = {
      ...selected,
      ...work,
      id: selected.id,
      name: selected.name || work.name,
      phone: selected.phone || work.phone,
      email: selected.email || work.email,
      postalCode: selected.postalCode || work.postalCode,
      city: selected.city || work.city,
      address: work.address || selected.address,
    };
    setSelected(next);
    setQuoteItems(next.quoteItems || EMPTY_QUOTE_ITEMS);
    setScheduleDate(next.date || todayIso());
    setScheduleTime(firstAppointmentTime(next.time));
    setScheduleAppointmentType(normalizeAppointmentType(next.appointmentType));
    setWorkReport(emptyWorkReport(next));
    setWorkChecklist(effectiveChecklistFor(next));
    setAllowWorkResourceEdit(false);
    navigateToView("work");
  }

  function openTask(filter: TaskFilter) {
    setTaskFilter(filter);
    navigateToView("tasks");
  }

  function onOpenQuoteHistory() {
    if (!activeWorkspace || !user) return;
    setHistoryFilter({ workspaceId: activeWorkspace.id, userId: user.id, search: "", page: 1 });
    navigateToView("documents");
  }

  async function checkQuoteDelivery(customerId: string, deliveryId: string) {
    if (!activeWorkspace || !user) throw new Error("Nincs aktív munkaterület.");
    const response = await authenticatedFetch("/api/quote-delivery-status", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer: { id: customerId }, deliveryId }),
    }, activeWorkspace.id, { userId: user.id, generation: authLoadGenerationRef.current });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok || typeof result.event !== "string") throw new Error("A kézbesítés nem ellenőrizhető.");
    return result.event as string;
  }

  function currentReturnTarget() {
    if (view === "tasks") return { view: "tasks" as View, taskFilter };
    if (view === "dashboard" || view === "archive" || view === "documents" || view === "maintenanceMap") return { view };
    return returnTarget;
  }

  function returnToLastMenu() {
    const target = returnTarget;
    if (target?.view === "tasks" && target.taskFilter) {
      setTaskFilter(target.taskFilter);
      replaceView("tasks");
      return;
    }
    replaceView(target?.view || "dashboard");
  }

  function patchAppointmentMapData(appointmentId: string, patch: Partial<Customer>, expected?: MaintenanceGeocodeTarget) {
    const applyPatch = (customer: Customer) => (
      customer.activeAppointmentId === appointmentId && (!expected ||
        (customer.appointmentUpdatedAt === expected.appointmentUpdatedAt &&
          (customer.address || "").trim() === expected.expectedAddress &&
          (customer.workAddress || customer.address || "").trim() === expected.expectedAddress))
        ? { ...customer, ...patch } : customer
    );

    setCustomers((prev) => prev.map(applyPatch));
    setWorkHistoryByCustomer((prev) => Object.fromEntries(
      Object.entries(prev).map(([customerId, works]) => [customerId, works.map(applyPatch)])
    ));
    setSelected((current) => applyPatch(current));
  }

  async function geocodeMissingMaintenanceMapPoints(visiblePoints: MaintenanceMapPoint[] = maintenanceMapPoints) {
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    if (!workspaceId || !userId) return;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId && authLoadGenerationRef.current === generation;
    const targets = visiblePoints
      .filter((point) => !hasMaintenanceMapCoordinates(point) && point.address)
      .map(maintenanceGeocodeTarget)
      .filter((point): point is MaintenanceGeocodeTarget => point !== null)
      .slice(0, 30);

    if (!targets.length) {
      setMessage("Nincs hiányzó koordinátájú, címmel rendelkező telepített klíma.");
      return;
    }

    const actionKey = `map-geocoding:${userId}:${workspaceId}`;
    if (!beginAction(actionKey)) return;
    try {
      setMaintenanceMapGeocodingBusy(true);
      setMessage("Hiányzó térképes koordináták keresése...");

      const { data: sessionData } = await supabase.auth.getSession();
      if (!isCurrent()) return;
      const token = sessionData.session?.access_token;
      if (!token || sessionData.session?.user.id !== userId) throw new Error("A koordinátakereséshez jelentkezz be újra.");

      const response = await fetch("/api/geocode-installations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          locations: targets.map((point) => ({
            appointmentId: point.appointmentId,
            address: point.address,
          })),
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!isCurrent()) return;
      if (!response.ok) throw new Error(payload?.error || "Nem sikerült a koordinátakeresés.");

      const results = Array.isArray(payload?.results) ? payload.results : [];
      const requested = new Map(targets.map((target) => [target.appointmentId, target]));
      let savedCount = 0;
      let failedCount = 0;
      let staleCount = 0;

      for (const result of results) {
        if (!isCurrent()) return;
        const appointmentId = String(result?.appointmentId || "");
        const target = requested.get(appointmentId);
        if (!target) continue;
        const parameters = maintenanceGeocodeParameters(workspaceId, target, result);
        if (!parameters) throw new Error("A koordinátakereső érvénytelen választ adott.");
        requested.delete(appointmentId);
        const { data, error } = await supabase.rpc("save_maintenance_geocode", parameters);
        if (!isCurrent()) return;
        if (error) {
          if (error.code === "PT409" || error.code === "40001") { staleCount += 1; continue; }
          if (error.code === "PGRST202" || error.code === "42883" || isMissingMaintenanceMapSchemaError(error)) {
            throw new Error("A térképes címvédelem szerverfrissítése szükséges.");
          }
          throw error;
        }
        const patch = maintenanceGeocodePatch(data);
        if (!patch) throw new Error("A koordináták mentése nem igazolható. Frissítsd a térképet.");
        patchAppointmentMapData(appointmentId, patch, target);
        if (patch.mapGeocodeStatus === "ok") savedCount += 1;
        else failedCount += 1;
      }

      setMessage(`Koordinátakeresés kész: ${savedCount} cím mentve${failedCount ? `, ${failedCount} címhez nincs találat` : ""}${staleCount ? `, ${staleCount} közben módosult cím kihagyva` : ""}.`);
    } catch (error: any) {
      if (isCurrent()) setMessage(`Térkép hiba: ${error.message}`);
    } finally {
      if (isCurrent()) setMaintenanceMapGeocodingBusy(false);
      endAction(actionKey);
    }
  }

  async function saveMaintenancePreference(installationId: string, choice: MaintenanceContactChoice, shared?: SharedMaintenanceInstallation, device?: MaintenanceDeviceSelection) {
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation;
    if (!installationId) { setMessage("A karbantartási jelöléshez előbb mentsd az időpontot."); return; }
    if (sharedMaintenance.loading || sharedMaintenance.error) {
      setMessage(sharedMaintenance.error || "A karbantartási jelölések még töltődnek. Próbáld újra egy pillanat múlva.", "warning");
      if (sharedMaintenance.error) void sharedMaintenance.refresh();
      return;
    }
    const displayId = shared ? `shared:${shared.grantId}:${shared.installationId}` : installationId;
    const actionKey = `maintenance-option:${displayId}`;
    if (!workspaceId || !userId || !beginAction(actionKey)) return;
    const source = shared || sharedMaintenance.received.find(item => item.targetInstallationId === installationId);
    const previous = sharedMaintenance.preferences.find(row => source
      ? row.sourceWorkspaceId === source.sourceWorkspaceId && row.sourceInstallationId === source.installationId && !row.isSource
      : row.installationId === installationId);
    setMessage("Karbantartási jelölés mentése...", "pending");
    try {
      const saved = device
        ? await setMaintenanceDevicePreference(workspaceId, installationId, device, choice === "declined", previous?.updatedAt || null, shared?.grantId)
        : await setMaintenanceContactPreference(workspaceId, installationId, choice, previous?.updatedAt || null, shared?.grantId);
      if (!isCurrent()) return;
      sharedMaintenance.applyPreference(saved);
      if (saved.isSource && saved.choice !== "declined") patchAppointmentMapData(saved.installationId, {
        maintenanceOptOut: false, maintenanceOptOutAt: undefined,
      });
      setMessage(device ? (choice === "declined" ? "Mentve: ennél a klímánál nem kéri a karbantartást." : "Mentve: ez a klíma újra bekerült a karbantartási figyelésbe.")
        : choice === "original_installer" ? "Mentve: az ügyfél az eredeti szerelőtől kéri a karbantartást."
        : choice === "declined" ? "Mentve: az ügyfél nem kéri a karbantartást."
        : "Mentve: a klíma újra bekerült a karbantartási figyelésbe.");
    } catch (error: any) {
      if (isCurrent()) {
        setMessage(`Karbantartási jelölés hiba: ${error.message}`);
        void sharedMaintenance.refresh();
      }
    } finally { endAction(actionKey); }
  }

  async function changeMapMaintenancePreference(point: MaintenanceMapPoint, choice: MaintenanceContactChoice) {
    await saveMaintenancePreference(point.sharedMaintenance?.installationId || point.appointmentId, choice, point.sharedMaintenance);
  }

  async function changeCustomerMaintenancePreference(customer: Customer, choice: MaintenanceContactChoice) {
    await saveMaintenancePreference(customer.activeAppointmentId || "", choice);
  }

  async function changeMapMaintenanceDevicePreference(point: MaintenanceMapPoint, device: MaintenanceDeviceSelection, checked: boolean) {
    await saveMaintenancePreference(point.sharedMaintenance?.installationId || point.appointmentId, checked ? "declined" : "open", point.sharedMaintenance, device);
  }

  async function changeCustomerMaintenanceDevicePreference(customer: Customer, device: MaintenanceDeviceSelection, checked: boolean) {
    await saveMaintenancePreference(customer.activeAppointmentId || "", checked ? "declined" : "open", undefined, device);
  }

  async function toggleAppointmentMaintenanceOptOut(appointmentId: string, checked: boolean) {
    const actionKey = `maintenance-option:${appointmentId}`;
    if (!beginAction(actionKey)) return;
    setMessage("Karbantartási jelölés mentése...", "pending");
    const updatedAt = new Date().toISOString();
    const dbPayload = {
      maintenance_opt_out: checked,
      maintenance_opt_out_at: checked ? updatedAt : null,
    };

    try {
      const { error } = await workspaceQuery(supabase.from("appointments").update(dbPayload).eq("id", appointmentId));
      if (error) {
        if (isMissingMaintenanceOptOutSchemaError(error)) {
          throw new Error("A 'nem kéri a karbantartást' jelöléshez előbb futtasd a docs/sql/20260725_ADD_MAINTENANCE_OPT_OUT.sql migrációt.");
        }
        throw error;
      }

      patchAppointmentMapData(appointmentId, {
        maintenanceOptOut: checked,
        maintenanceOptOutAt: checked ? updatedAt : undefined,
      });
      setMessage(checked ? "Mentve: az ügyfél nem kéri a karbantartást." : "Mentve: a klíma újra bekerült a karbantartási figyelésbe.");
    } catch (error: any) {
      setMessage(`Karbantartási jelölés hiba: ${error.message}`);
    } finally {
      endAction(actionKey);
    }
  }

  async function toggleMaintenanceOptOut(point: MaintenanceMapPoint, checked: boolean) {
    if (!point.sharedMaintenance) {
      await toggleAppointmentMaintenanceOptOut(point.appointmentId, checked);
      return;
    }
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation;
    const actionKey = `maintenance-option:${point.appointmentId}`;
    if (!workspaceId || !userId || !beginAction(actionKey)) return;
    setMessage("Karbantartási jelölés mentése...", "pending");
    try {
      const saved = await setSharedMaintenanceOptOut(point.sharedMaintenance, checked);
      if (!isCurrent()) return;
      sharedMaintenance.applyOptOut(point.sharedMaintenance, saved);
      if (saved.targetInstallationId) patchAppointmentMapData(saved.targetInstallationId, {
        maintenanceOptOut: saved.maintenanceOptOut, maintenanceOptOutAt: saved.maintenanceOptOutAt || undefined,
      });
      setMessage(checked ? "Mentve: az ügyfél nem kéri a karbantartást." : "Mentve: a klíma újra bekerült a karbantartási figyelésbe.");
    } catch (error: any) {
      if (isCurrent()) setMessage(`Karbantartási jelölés hiba: ${error.message}`);
    } finally {
      endAction(actionKey);
    }
  }

  async function saveMaintenanceOrigin(point: MaintenanceMapPoint, origin: MaintenanceOrigin, sourceName: string, expectedWorkspaceId: string) {
    const workspaceId = currentWorkspaceId();
    if (!workspaceId || workspaceId !== expectedWorkspaceId) return false;
    if (!point.appointmentId || !isInstallationAppointment(point.customer.appointmentType)) {
      setMessage("A besorolás csak mentett telepítésnél módosítható.", "error");
      return false;
    }
    const actionKey = `maintenance-origin:${workspaceId}:${point.appointmentId}`;
    if (!beginAction(actionKey)) return false;
    setMessage("Besorolás mentése...", "pending");
    try {
      const payload = maintenanceOriginPayload(origin, sourceName);
      const { data, error } = await supabase.from("appointments").update(payload)
        .eq("workspace_id", workspaceId).eq("customer_id", point.customerId).eq("id", point.appointmentId)
        .or("appointment_type.is.null,appointment_type.eq.installation")
        .select("id,customer_id,maintenance_origin,maintenance_source_name").maybeSingle();
      if (currentWorkspaceId() !== workspaceId) return false;
      if (error) {
        if (isMissingMaintenanceOriginSchemaError(error)) throw new Error("A besorolás adatbázis-frissítése még nem elérhető.");
        throw error;
      }
      if (!data || data.id !== point.appointmentId || data.customer_id !== point.customerId) {
        throw new Error("A telepítés nem érhető el vagy nincs módosítási jogosultságod. Frissítsd a listát.");
      }
      // An already running read may still contain the pre-save classification.
      const inFlightLoad = loadCustomersPromiseRef.current;
      if (inFlightLoad) await inFlightLoad.catch(() => {});
      if (currentWorkspaceId() !== workspaceId) return false;
      const patch = maintenanceOriginFromRow(data);
      patchAppointmentMapData(point.appointmentId, patch);
      const draft = readCustomerDraft();
      if (draft?.customer.id === point.customerId && draft.customer.activeAppointmentId === point.appointmentId) {
        const nextDraft = { ...draft, customer: { ...draft.customer, ...patch } };
        writeCustomerDraft(nextDraft);
        setDraftNotice(nextDraft);
      }
      setMessage(origin === "external" ? "Mentve: karbantartásra átvett klímák." : "Mentve: saját telepítés.");
      return true;
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(`Besorolás mentési hiba: ${error.message}`, "error");
      return false;
    } finally {
      endAction(actionKey);
    }
  }

  async function toggleCustomerMaintenanceOptOut(customer: Customer, checked: boolean) {
    if (!customer.activeAppointmentId) {
      setMessage("A karbantartási jelöléshez előbb mentsd az időpontot.");
      return;
    }

    await toggleAppointmentMaintenanceOptOut(customer.activeAppointmentId, checked);
  }

  function continueCustomerDraft() {
    const draft = readCustomerDraft();
    if (!draft) {
      setDraftNotice(null);
      return;
    }
    setSelected(restoreCustomerMaintenanceOrigin(draft.customer, workScopedCustomer(draft.customer)));
    setQuoteItems(draft.quoteItems.length ? draft.quoteItems : draft.customer.quoteItems || EMPTY_QUOTE_ITEMS);
    setScheduleDate(draft.scheduleDate || draft.customer.date || todayIso());
    setScheduleTime(draft.scheduleTime || firstAppointmentTime(draft.customer.time));
    setScheduleAppointmentType(normalizeAppointmentType(draft.scheduleAppointmentType || draft.customer.appointmentType));
    setEditCustomer(draft.editCustomer);
    setAllowWorkResourceEdit(draft.allowWorkResourceEdit);
    navigateToView(draft.view);
  }

  function discardCustomerDraft() {
    clearCustomerDraft(draftNotice?.customer.id);
    setDraftNotice(null);
  }


  async function handleLogin() {
    setLoginBusy(true);
    setLoginMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim().toLowerCase(),
      password: loginPassword,
    });

    setLoginBusy(false);
    if (error) {
      setLoginMessage("Nem sikerült belépni. Ellenőrizd az emailt és a jelszót.");
    }
  }

  async function handleLogout() {
    clearCustomerDraft();
    await supabase.auth.signOut();
    replaceView("dashboard");
    setWorkHistoryByCustomer({});
  }


  function climateProductFromRow(row: any): ClimateProduct {
    return normalizeProduct({
      id: row.id,
      name: row.name,
      price: row.price,
      install_price: row.install_price,
      active: row.active,
      external_source: row.external_source,
      external_key: row.external_key,
      product_url: row.product_url,
      image_url: row.image_url,
      last_synced_at: row.last_synced_at,
    });
  }

  function ensureInventoryForProducts(currentInventory: InventoryItem[], productList: ClimateProduct[]) {
    const ids = new Set(currentInventory.map((item) => item.productId));
    const missing = productList
      .filter((product) => !ids.has(product.id))
      .map((product) => ({ productId: product.id, stock: 0 }));
    return missing.length ? [...currentInventory, ...missing] : currentInventory;
  }

  async function loadProductsFromDb() {
    const loadingWorkspaceId = currentWorkspaceId();
    const request = ++productRequest.current;
    const isCurrent = () => currentWorkspaceId() === loadingWorkspaceId && productRequest.current === request;
    inventoryRequest.current++;
    setInventoryRead(previous => ({ ...previous, phase: "loading" }));
    const fallback = sortProducts(PRODUCTS as any);
    try {
      const { data, error } = await readWorkspaceRows("climate_products", (query) => query.eq("active", true).order("name"));
      if (!isCurrent()) return undefined;
      if (error) throw error;

      const loaded = data && data.length ? sortProducts(data.map(climateProductFromRow)) : (currentWorkspaceId() ? [] : fallback);
      setActiveProducts(loaded);
      setProducts(loaded);
      return loaded;
    } catch (error: any) {
      if (!isCurrent()) return undefined;
      console.warn("climate_products betöltési hiba", error?.message || error);
      if (loadingWorkspaceId || !isMissingWorkspaceSchemaError(error)) return null;
      setActiveProducts(fallback);
      setProducts(fallback);
      return fallback;
    }
  }


  function climateInventoryFromRows(rows: any[] | null | undefined, productList: ClimateProduct[], useDefaults = !currentWorkspaceId()) {
    const defaults = useDefaults ? ensureInventoryForProducts(DEFAULT_INVENTORY, productList) : ensureInventoryForProducts([], productList);
    const rowMap = new Map<string, number>();
    (rows || []).forEach((row: any) => {
      if (!row?.product_id) return;
      rowMap.set(String(row.product_id), Number(row.stock ?? 0) || 0);
    });

    const merged = defaults.map((item) => (
      rowMap.has(item.productId) ? { ...item, stock: rowMap.get(item.productId) ?? item.stock } : item
    ));

    (rows || []).forEach((row: any) => {
      const productId = String(row?.product_id || "");
      if (!productId || merged.some((item) => item.productId === productId)) return;
      merged.push({ productId, stock: Number(row.stock ?? 0) || 0 });
    });

    return ensureInventoryForProducts(merged, productList);
  }

  function materialInventoryFromRows(rows: any[] | null | undefined, useDefaults = !currentWorkspaceId()) {
    const rowMap = new Map<string, any>();
    (rows || []).forEach((row: any) => {
      if (!row?.name) return;
      rowMap.set(String(row.name), row);
    });

    const defaults = useDefaults ? MATERIAL_STOCK : [];
    const merged = defaults.map((item) => {
      const row = rowMap.get(item.name);
      if (!row) return item;
      return {
        ...item,
        stock: Number(row.stock ?? item.stock) || 0,
        unit: row.unit || item.unit,
        lowAt: Number(row.low_at ?? item.lowAt) || item.lowAt,
      };
    });

    (rows || []).forEach((row: any) => {
      const name = String(row?.name || "");
      if (!name || merged.some((item) => item.name === name)) return;
      merged.push({
        name,
        stock: Number(row.stock ?? 0) || 0,
        unit: row.unit || "db",
        lowAt: Number(row.low_at ?? 0) || 0,
      });
    });

    return merged;
  }

  async function loadInventoryFromDb(productList: ClimateProduct[] | null | undefined) {
    if (productList === undefined) return; // A newer catalog request owns the refresh.
    const loadingWorkspaceId = currentWorkspaceId();
    const request = ++inventoryRequest.current;
    const isCurrent = () => currentWorkspaceId() === loadingWorkspaceId && inventoryRequest.current === request;
    setInventoryRead(previous => ({ ...previous, phase: "loading" }));
    try {
      if (!productList) throw new Error("A klímatípusok nem frissültek.");
      const [climate, material] = await Promise.all([
        readWorkspaceRows("inventory_stock", undefined, "product_id"),
        readWorkspaceRows("material_inventory", undefined, "name"),
      ]);
      if (!isCurrent()) return;
      if (climate.error || material.error) throw climate.error || material.error;
      for (const result of [climate, material]) {
        if (!Array.isArray(result.data) || result.data.some(row => row?.stock == null || row.stock === "" || !Number.isFinite(Number(row.stock)))) {
          throw new Error("A készletadatok hiányosak.");
        }
      }
      // Replace both lists together. A partial response must not mix two inventory snapshots.
      const stock = climateInventoryFromRows(climate.data, productList, !loadingWorkspaceId);
      const materials = materialInventoryFromRows(material.data, !loadingWorkspaceId);
      setInventory(stock);
      setMaterialInventory(materials);
      setInventoryRead({ phase: "ready", lastSuccessAt: new Date().toISOString(), lastProducts: productList });
    } catch (error: any) {
      if (!isCurrent()) return;
      console.warn("Készletbetöltési hiba", error?.message || error);
      setInventoryRead(previous => ({ ...previous, phase: "stale" }));
    }
  }

  async function retryInventory() {
    const catalog = await loadProductsFromDb();
    await loadInventoryFromDb(catalog);
  }

  async function adjustClimateStock(productId: string, delta: number) {
    const { data, error } = await supabase.rpc("adjust_climate_stock", {
      p_workspace_id: currentWorkspaceId(), p_product_id: productId, p_delta: delta,
    });
    if (error) throw error;
    if (data == null || data === "" || !Number.isFinite(Number(data))) throw new Error("A készletmódosítás eredménye nem ellenőrizhető.");
    return Number(data);
  }

  async function persistMaterialStock(item: any) {
    const { error } = await supabase.from("material_inventory").insert(withWorkspace({
      name: item.name,
      stock: Math.max(0, Number(item.stock || 0)),
      unit: item.unit || "db",
      low_at: Number(item.lowAt ?? item.low_at ?? 0) || 0,
    }));
    if (error) throw error;
  }

  function productDevicePrice(product: ClimateProduct) {
    return Math.max(0, Number(product.price || 0) - Number(product.installPrice || 0));
  }

  function updateProductName(productId: string, value: string) {
    setProducts((prev) => sortProducts(prev.map((product) => {
      if (product.id !== productId) return product;
      return { ...product, name: value };
    })));
  }

  function updateProductDevicePrice(productId: string, value: string) {
    setProducts((prev) => sortProducts(prev.map((product) => {
      if (product.id !== productId) return product;
      const devicePrice = Math.max(0, Number(value || 0));
      const installPrice = Math.max(0, Number(product.installPrice || 0));
      const next: ClimateProduct = { ...product, price: devicePrice + installPrice, installPrice };
      next.priceText = productPriceText(next);
      return next;
    })));
  }

  function updateProductInstallPrice(productId: string, value: string) {
    setProducts((prev) => sortProducts(prev.map((product) => {
      if (product.id !== productId) return product;
      const devicePrice = productDevicePrice(product);
      const installPrice = Math.max(0, Number(value || 0));
      const next: ClimateProduct = { ...product, price: devicePrice + installPrice, installPrice };
      next.priceText = productPriceText(next);
      return next;
    })));
  }

  async function saveClimateProduct(product: ClimateProduct) {
    const clean = normalizeProduct(product);
    if (!clean.name.trim()) {
      setProductMessage("A klíma megnevezése nem lehet üres.");
      return;
    }
    setProductBusy(true);
    try {
      const payload: Record<string, unknown> = withWorkspace({
        id: clean.id,
        name: clean.name.trim(),
        price: clean.price,
        install_price: clean.installPrice,
        active: true,
      });
      if (clean.externalSource) {
        payload.external_source = clean.externalSource;
        payload.external_key = clean.externalKey || null;
        payload.product_url = clean.productUrl || null;
        payload.image_url = clean.imageUrl || null;
        payload.last_synced_at = clean.lastSyncedAt || null;
      }
      const { error } = await supabase.from("climate_products").upsert(payload, { onConflict: "id" });
      if (error) throw error;
      setProducts((prev) => sortProducts([...prev.filter((item) => item.id !== clean.id), clean]));
      setInventory((prev) => ensureInventoryForProducts(prev, [clean]));
      setProductMessage(`${clean.name} mentve ✅`);
      return true;
    } catch (error: any) {
      setProductMessage(`Klíma mentési hiba: ${error.message}. Futtasd a CLIMATE_PRODUCTS_SQL.sql fájlt a Supabase-ben.`);
      return false;
    } finally {
      setProductBusy(false);
    }
  }

  async function deleteClimateProduct(product: ClimateProduct) {
    setProductBusy(true);
    try {
      const { error } = await workspaceQuery(supabase
        .from("climate_products")
        .update({ active: false })
        .eq("id", product.id));
      if (error) throw error;

      const nextProducts = products.filter((item) => item.id !== product.id);
      setProducts(nextProducts);
      setActiveProducts(nextProducts);
      setProductMessage(`${product.name} archiválva. A korábbi ajánlatok és munkák adatai megmaradtak.`);
      return true;
    } catch (error: any) {
      setProductMessage(`Klíma archiválási hiba: ${error?.message || "ismeretlen hiba"}`);
      return false;
    } finally {
      setProductBusy(false);
    }
  }

  async function syncKlimalinProducts() {
    const workspaceId = currentWorkspaceId();
    if (!workspaceId) {
      setProductMessage("A KLIMAlin szinkronizáláshoz aktív munkaterület szükséges.");
      return;
    }

    setProductBusy(true);
    setProductMessage("KLIMAlin kínálat beolvasása...");
    try {
      const response = await fetch("/api/sync-klimalin-products", { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.error || "A KLIMAlin kínálat nem olvasható be.");

      const catalog = Array.isArray(result?.products) ? result.products as KlimalinCatalogProduct[] : [];
      const fetchedAt = String(result?.fetchedAt || new Date().toISOString());
      if (!catalog.length) throw new Error("A KLIMAlin kínálat üres.");

      const byExternalKey = new Map(products
        .filter((product) => product.externalSource === "klimalin" && product.externalKey)
        .map((product) => [product.externalKey as string, product]));
      const workspaceSuffix = workspaceId.replace(/-/g, "").slice(0, 8);

      const syncedProducts = catalog.map((source) => {
        const nameMatches = products.filter((product) => matchesKlimalinProductName(product.name, source.name));
        const existing = byExternalKey.get(source.externalKey) || (nameMatches.length === 1 ? nameMatches[0] : undefined);
        return normalizeProduct({
          id: existing?.id || `klimalin-${productSlug(source.externalKey)}-${workspaceSuffix}`,
          name: source.name,
          price: source.price,
          installPrice: source.installPrice,
          active: true,
          externalSource: "klimalin",
          externalKey: source.externalKey,
          productUrl: source.productUrl,
          imageUrl: source.imageUrl,
          lastSyncedAt: fetchedAt,
        });
      });

      const rows = syncedProducts.map((product) => ({
        id: product.id,
        workspace_id: workspaceId,
        name: product.name,
        price: product.price,
        install_price: product.installPrice,
        active: true,
        external_source: product.externalSource,
        external_key: product.externalKey,
        product_url: product.productUrl || null,
        image_url: product.imageUrl || null,
        last_synced_at: product.lastSyncedAt,
      }));
      const { error } = await supabase.from("climate_products").upsert(rows, { onConflict: "id" });
      if (error) throw error;

      const syncedById = new Map(syncedProducts.map((product) => [product.id, product]));
      const merged = sortProducts([
        ...products.map((product) => syncedById.get(product.id) || product),
        ...syncedProducts.filter((product) => !products.some((existing) => existing.id === product.id)),
      ]);
      setProducts(merged);
      setActiveProducts(merged);
      setInventory((previous) => ensureInventoryForProducts(previous, merged));
      setProductMessage(`${syncedProducts.length} KLIMAlin klíma és ár frissítve. A kézi termékek és a készlet megmaradtak.`);
    } catch (error: any) {
      const migrationHint = /external_source|external_key|product_url|image_url|last_synced_at/i.test(error?.message || "")
        ? " Előbb futtasd a 20260817_ADD_KLIMALIN_PRODUCT_SYNC.sql migrációt."
        : "";
      setProductMessage(`KLIMAlin szinkronizálási hiba: ${error?.message || "ismeretlen hiba"}.${migrationHint}`);
    } finally {
      setProductBusy(false);
    }
  }

  async function addClimateProduct() {
    const name = newProductName.trim();
    const devicePrice = Math.max(0, Number(newProductPrice || 0));
    const installPrice = Math.max(0, Number(newProductInstallPrice || DEFAULT_INSTALL_PRICE));
    if (!name) {
      setProductMessage("Add meg az új klíma nevét.");
      return;
    }
    if (!devicePrice) {
      setProductMessage("Add meg az új klíma készülék árát.");
      return;
    }
    const baseId = productSlug(name);
    let id = baseId;
    let counter = 2;
    while (products.some((product) => product.id === id)) {
      id = `${baseId}-${counter}`;
      counter += 1;
    }
    if (currentWorkspaceId()) id = `${baseId}-${crypto.randomUUID().slice(0, 8)}`;
    const product = normalizeProduct({ id, name, price: devicePrice + installPrice, installPrice, active: true });
    if (!await saveClimateProduct(product)) return;
    setNewProductName("");
    setNewProductPrice("");
    setNewProductInstallPrice(String(DEFAULT_INSTALL_PRICE));
  }

  function customerWithDetailDocuments(customer: Customer, docs: DocumentRecord[]) {
    const type = normalizeAppointmentType(customer.appointmentType);
    const scopedDocs = documentsForCustomerScope(customer, docs);
    const quoteSentAt = sentDocumentTimestamp(quoteDocumentFor(customer, docs)) || customer.quoteSentAt;
    const appointmentEmailAt = documentTimestamp(scopedDocs, appointmentEmailDocumentType(type));
    const appointmentBookedAt = documentTimestamp(scopedDocs, appointmentBookedDocumentType(type));
    const lastCalledAt = [documentTimestamp(scopedDocs, "phone_call"), customer.lastCalledAt]
      .filter((value): value is string => Boolean(value) && Number.isFinite(Date.parse(value!)))
      .sort((a, b) => Date.parse(b) - Date.parse(a))[0];

    return {
      ...customer,
      lastCalledAt,
      quoteSentAt,
      appointmentBookedAt: appointmentBookedAt || customer.appointmentBookedAt || appointmentEmailAt,
      appointmentUpdatedAt: appointmentEmailAt || customer.appointmentUpdatedAt,
    };
  }

  function stockDeductedFromWorkStatus(status?: string | null) {
    return status === "Szerelés kész – admin folyamatban" || status === "Lezárva";
  }

  function workScopeKey(customer: Pick<Customer, "id" | "activeAppointmentId">) {
    return customer.activeAppointmentId ? `${customer.id}:${customer.activeAppointmentId}` : customer.id;
  }

  function documentsForCustomerScope(customer: Pick<Customer, "activeAppointmentId">, docs: DocumentRecord[] = []) {
    if (!customer.activeAppointmentId) return docs;
    const scoped = docs.filter((doc) => doc.appointmentId === customer.activeAppointmentId);
    return scoped;
  }

  function workCustomersForScheduling(primaryCustomers: Customer[], historyByCustomer: Record<string, Customer[]>) {
    const byWork = new Map<string, Customer>();
    primaryCustomers.forEach((customer) => byWork.set(customer.activeAppointmentId || `customer:${customer.id}`, customer));
    Object.values(historyByCustomer).flat().forEach((customer) => {
      byWork.set(customer.activeAppointmentId || `customer:${customer.id}`, customer);
    });
    return Array.from(byWork.values());
  }

  function customerInstallationWorks(customer: Customer | undefined) {
    if (!customer?.id) return [];
    const history = workHistoryByCustomer[customer.id] || [];
    const candidates = history.length ? history : [customer];
    const byAppointmentId = new Map<string, Customer>();
    candidates
      .filter((work) => isInstallationAppointment(work.appointmentType) && work.activeAppointmentId && normalizeStatus(work.status || "") !== "Lemondva")
      .forEach((work) => {
        if (!work.activeAppointmentId || byAppointmentId.has(work.activeAppointmentId)) return;
        byAppointmentId.set(work.activeAppointmentId, work);
      });
    return Array.from(byAppointmentId.values())
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.time || "").localeCompare(String(a.time || "")));
  }

  function currentAppointmentAliases() {
    return appointmentAliasesRef.current?.workspaceId === currentWorkspaceId()
      ? appointmentAliasesRef.current.ids : new Map<string, string>();
  }

  function canonicalMaintenanceIds(ids: string[]) {
    return canonicalAppointmentIds(ids, currentAppointmentAliases());
  }

  function maintenanceSelectionIsAvailable(customer: Customer, ids: string[]) {
    const works = customerInstallationWorks(customer);
    try {
      return ids.every(id => {
        const work = works.find(item => item.activeAppointmentId === id);
        if (!work) return false;
        const selection = maintenanceSelectionFor(customer, id);
        return selection === undefined || (selection.length > 0 && selectedMaintenanceQuoteItems(work.quoteItems, selection).length > 0);
      });
    } catch { return false; }
  }

  function maintenanceLinkedInstallationIds(customer: Customer) {
    return Array.from(new Set([
      ...(customer.maintenanceInstallationIds || []),
      ...((customer.maintenanceInstallations || []).map((installation) => installation.appointmentId)),
    ].filter(Boolean)));
  }

  function installationWorkAfterMaintenanceCancellation(customer: Customer) {
    const linkedIds = new Set(maintenanceLinkedInstallationIds(customer));
    const installationWorks = customerInstallationWorks(customer)
      .filter((work) => normalizeStatus(work.status || "") !== "Lemondva");
    return installationWorks.find((work) => work.activeAppointmentId && linkedIds.has(work.activeAppointmentId))
      || installationWorks[0];
  }

  function updateWorkHistory(savedWork: Customer) {
    if (!savedWork.id) return;
    setWorkHistoryByCustomer((prev) => {
      const key = savedWork.activeAppointmentId || `customer:${savedWork.id}`;
      const current = prev[savedWork.id] || [];
      const next = [savedWork, ...current.filter((work) => (work.activeAppointmentId || `customer:${work.id}`) !== key)];
      return { ...prev, [savedWork.id]: sortCustomersBySchedule(next).reverse() };
    });
  }

  function shouldPromoteWorkToCustomerList(customer: Customer) {
    return normalizeAppointmentType(customer.appointmentType) !== "maintenance";
  }

  function promoteCustomerWork(savedWork: Customer) {
    updateWorkHistory(savedWork);
    if (!shouldPromoteWorkToCustomerList(savedWork)) return;
    setCustomers((prev) => {
      const exists = prev.some((customer) => customer.id === savedWork.id);
      const next = exists ? prev.map((customer) => customer.id === savedWork.id ? savedWork : customer) : [savedWork, ...prev];
      return sortCustomersByCreatedAtDesc(next);
    });
  }

  function replaceLoadedDetailIds(ids: string[], isCurrent = () => true) {
    if (!isCurrent()) return;
    const donePatch = Object.fromEntries(ids.map((id) => [id, true]));
    const loadingPatch = Object.fromEntries(ids.map((id) => [id, false]));
    detailDataLoadedRef.current = { ...detailDataLoadedRef.current, ...donePatch };
    detailDataLoadingRef.current = { ...detailDataLoadingRef.current, ...loadingPatch };
    setDetailDataLoadedByCustomer((prev) => isCurrent() ? { ...prev, ...donePatch } : prev);
    setDetailDataLoadingByCustomer((prev) => isCurrent() ? { ...prev, ...loadingPatch } : prev);
  }

  async function refreshWorkChecklist(customer: Customer) {
    const workspaceId = currentWorkspaceId();
    const userId = user?.id;
    const generation = authLoadGenerationRef.current;
    if (!userId || !customer.activeAppointmentId || authUserIdRef.current !== userId) return;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation;
    const key = workScopeKey(customer);
    try {
      const { data, error } = await workspaceQuery(supabase.from("work_checklists").select("*")
        .eq("customer_id", customer.id).eq("appointment_id", customer.activeAppointmentId)).maybeSingle();
      if (!isCurrent()) return;
      if (error) throw error;
      const saved = data && workChecklistFromRow(data);
      setWorkChecklistsByCustomer((prev) => {
        if (!isCurrent()) return prev;
        if (saved) return isNewerChecklist(saved, prev[key]) ? { ...prev, [key]: saved } : prev;
        if (!prev[key] || prev[key] !== workChecklistsByCustomer[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } catch (error: any) {
      if (isCurrent() && selectedWorkKeyRef.current === key) setMessage(`Az ellenőrzőlista nem frissült: ${error.message}`, "warning");
    }
  }

  async function loadCustomerDetailData(customerIds: string[], options: { force?: boolean } = {}) {
    const userId = user?.id;
    const workspaceId = currentWorkspaceId();
    const generation = authLoadGenerationRef.current;
    if (!userId || authUserIdRef.current !== userId) return;
    const isCurrent = () => authUserIdRef.current === userId &&
      authLoadGenerationRef.current === generation && currentWorkspaceId() === workspaceId;

    const uniqueIds = Array.from(new Set(customerIds.filter(Boolean)));
    const idsToLoad = options.force
      ? uniqueIds
      : uniqueIds.filter((id) => !detailDataLoadedRef.current[id] && !detailDataLoadingRef.current[id]);

    if (!idsToLoad.length) return;

    const loadingPatch = Object.fromEntries(idsToLoad.map((id) => [id, true]));
    detailDataLoadingRef.current = { ...detailDataLoadingRef.current, ...loadingPatch };
    setDetailDataLoadingByCustomer((prev) => isCurrent() ? { ...prev, ...loadingPatch } : prev);

    try {
      const [workReportResult, documentResult, checklistResult, purchaseDeclarationResult] = await Promise.all([
        readWorkspaceRows("work_reports", (query) => query.in("customer_id", idsToLoad).order("created_at", { ascending: false })),
        readWorkspaceRows("documents", (query) => query.in("customer_id", idsToLoad).order("created_at", { ascending: false })),
        readWorkspaceRows("work_checklists", (query) => query.in("customer_id", idsToLoad).order("customer_id"), "appointment_id"),
        readWorkspaceRows("purchase_declarations", (query) => query.in("customer_id", idsToLoad).order("created_at", { ascending: false })),
      ]);
      if (!isCurrent()) return;

      const failed = [workReportResult, documentResult, checklistResult, purchaseDeclarationResult].find((result) => result.error);
      if (failed) throw failed.error;

      const idSet = new Set(idsToLoad);
      const loadedReportsByKey: Record<string, WorkReport> = {};
      const loadedMaintenanceReports: Record<string, WorkReport[]> = Object.fromEntries(idsToLoad.map((id) => [id, [] as WorkReport[]]));
      const loadedDocuments: Record<string, DocumentRecord[]> = Object.fromEntries(idsToLoad.map((id) => [id, [] as DocumentRecord[]]));
      const loadedPurchaseDeclarations: Record<string, PurchaseDeclaration[]> = Object.fromEntries(idsToLoad.map((id) => [id, [] as PurchaseDeclaration[]]));
      const loadedChecklists: Record<string, StoredWorkChecklist> = {};

      (workReportResult.data || []).forEach((row: any) => {
        if (!row.customer_id || !idSet.has(row.customer_id)) return;
        const report = workReportFromRow(row);
        if (normalizeAppointmentType(report.appointmentType) === "maintenance") {
          loadedMaintenanceReports[row.customer_id] = [...(loadedMaintenanceReports[row.customer_id] || []), report];
          return;
        }
        loadedReportsByKey[workReportKeyFromReport(report, row.customer_id)] = report;
      });

      Object.keys(loadedMaintenanceReports).forEach((customerId) => {
        loadedMaintenanceReports[customerId] = loadedMaintenanceReports[customerId].sort(compareWorkReportsDesc);
      });

      (documentResult.data || []).forEach((row: any) => {
        if (!row.customer_id || !idSet.has(row.customer_id)) return;
        loadedDocuments[row.customer_id] = [...(loadedDocuments[row.customer_id] || []), documentFromRow(row)];
      });

      (purchaseDeclarationResult.data || []).forEach((row: any) => {
        if (!row.customer_id || !idSet.has(row.customer_id)) return;
        loadedPurchaseDeclarations[row.customer_id] = [...(loadedPurchaseDeclarations[row.customer_id] || []), declarationFromRow(row)];
      });

      (checklistResult.data || []).forEach((row: any) => {
        if (!row.customer_id || !idSet.has(row.customer_id)) return;
        const key = row.appointment_id ? `${row.customer_id}:${row.appointment_id}` : row.customer_id;
        loadedChecklists[key] = workChecklistFromRow(row);
      });

      setWorkReportsByCustomer((prev) => {
        if (!isCurrent()) return prev;
        const next = { ...prev };
        Object.keys(next).forEach((key) => {
          if (next[key]?.customerId && idSet.has(next[key].customerId as string)) delete next[key];
        });
        return { ...next, ...loadedReportsByKey };
      });

      setMaintenanceReportsByCustomer((prev) => {
        if (!isCurrent()) return prev;
        const next = { ...prev };
        idsToLoad.forEach((id) => {
          next[id] = loadedMaintenanceReports[id] || [];
        });
        return next;
      });

      setDocumentsByCustomer((prev) => {
        if (!isCurrent()) return prev;
        const next = { ...prev };
        idsToLoad.forEach((id) => {
          next[id] = loadedDocuments[id] || [];
        });
        return next;
      });

      setPurchaseDeclarationsByCustomer((prev) => {
        if (!isCurrent()) return prev;
        const next = { ...prev };
        idsToLoad.forEach((id) => {
          next[id] = loadedPurchaseDeclarations[id] || [];
        });
        return next;
      });

      setWorkChecklistsByCustomer((prev) => {
        if (!isCurrent()) return prev;
        const next = { ...prev };
        for (const [key, row] of Object.entries(prev)) {
          if (idSet.has(key.split(":")[0]) && !loadedChecklists[key] && row === workChecklistsByCustomer[key]) delete next[key];
        }
        for (const [key, row] of Object.entries(loadedChecklists)) {
          if (isNewerChecklist(row, prev[key])) next[key] = row;
        }
        return next;
      });

      setCustomers((prev) => isCurrent() ? prev.map((customer) => (
        idSet.has(customer.id) ? customerWithDetailDocuments(customer, loadedDocuments[customer.id] || []) : customer
      )) : prev);
      setSelected((prev) => (
        isCurrent() && prev.id && idSet.has(prev.id) ? customerWithDetailDocuments(prev, loadedDocuments[prev.id] || []) : prev
      ));

      replaceLoadedDetailIds(idsToLoad, isCurrent);
    } catch (error: any) {
      if (!isCurrent()) return;
      console.warn("Részletes ügyféladatok betöltési hiba", error?.message || error);
      setMessage(`Az ügyfél dokumentumai nem tölthetők be: ${error?.message || error}. Próbáld újra a frissítést.`);
      const failedPatch = Object.fromEntries(idsToLoad.map((id) => [id, false]));
      detailDataLoadingRef.current = { ...detailDataLoadingRef.current, ...failedPatch };
      setDetailDataLoadingByCustomer((prev) => isCurrent() ? { ...prev, ...failedPatch } : prev);
    }
  }

  async function refreshVisibleDocumentData() {
    setDocumentRefresh(value => value + 1);
    await loadCustomersFromDb({ background: true });
    await loadCustomerDetailData(visibleDocumentCustomersForLoad.map((customer) => customer.id), { force: true });
  }

  async function fetchAllExportRows(tableName: string, orderColumn: string | null = "created_at") {
    const { data, error } = await readWorkspaceRows(tableName, (query) => {
      if (tableName === "work_checklists") return query.order("customer_id");
      return orderColumn ? query.order(orderColumn, { ascending: false }) : query;
    }, tableName === "work_checklists" ? "appointment_id" : "id");
    if (error) throw new Error(`${tableName}: ${error.message}`);
    return data;
  }

  async function fetchOptionalExportRows(tableName: string, orderColumn: string | null = "created_at") {
    try {
      return await fetchAllExportRows(tableName, orderColumn);
    } catch (error: any) {
      const text = `${error?.message || error}`.toLowerCase();
      if (text.includes("relation") || text.includes("schema cache") || text.includes("could not find")) return [];
      throw error;
    }
  }

  function exportDate(value?: string | null) {
    return value ? formatQuoteSentAt(value) : "";
  }

  function exportCustomerAddress(row: any) {
    return fullCustomerAddress({
      postalCode: row?.postal_code || "",
      city: row?.city || "",
      address: row?.address || "",
    });
  }

  function exportQuoteItemsSummary(items: QuoteItem[] = []) {
    const cleanItems = cleanQuoteItems(items);
    if (!cleanItems.length) return "";
    return cleanItems
      .map((item) => `${itemQuantity(item)} db ${itemName(item)} (${ft(itemTotal(item))})`)
      .join("; ");
  }

  function exportAppointmentLabel(row?: any) {
    if (!row) return "";
    const type = appointmentTypeLabel(row.appointment_type);
    const date = row.scheduled_date || "";
    const time = row.scheduled_time ? firstAppointmentTime(row.scheduled_time) : "";
    return [type, date, time].filter(Boolean).join(" - ");
  }

  function exportCustomerFromRow(row: any, appointment: any, items: QuoteItem[] = []): Customer {
    return {
      id: row?.id || "",
      name: row?.name || "",
      city: row?.city || "",
      postalCode: postalCodeFromCustomerData(row?.city, row?.postal_code, row?.address),
      phone: row?.phone || "",
      email: row?.email || "",
      address: row?.address || appointment?.address || "",
      source: row?.source || "",
      status: normalizeStatus(appointment?.status || row?.status || ""),
      need: row?.need || "",
      notes: row?.notes || "",
      date: appointment?.scheduled_date || undefined,
      time: appointment?.scheduled_time || undefined,
      appointmentType: normalizeAppointmentType(appointment?.appointment_type),
      activeAppointmentId: appointment?.id || undefined,
      activeQuoteId: appointment?.quote_id || undefined,
      createdAt: row?.created_at || undefined,
      updatedAt: row?.updated_at || undefined,
      quoteItems: items.length ? items : EMPTY_QUOTE_ITEMS,
    };
  }

  function hasValidPurchaseDeclarationSignature(declaration: PurchaseDeclaration) {
    const signatureDataUrl = declaration.signatureDataUrl?.trim();
    const signedAt = declaration.signedAt?.trim();
    if (!signatureDataUrl || !signedAt) return false;
    return !Number.isNaN(new Date(signedAt).getTime());
  }

  function exportChecklistDate(checklist: WorkChecklistState, key: WorkChecklistItemKey) {
    return exportDate(checklist.completedAt?.[key]);
  }

  async function exportAllDocumentData(history?: ExportHistoryOptions) {
    if (!user || documentExportBusy) return;
    const workspaceId = currentWorkspaceId();
    const userId = user.id;
    const generation = authLoadGenerationRef.current;
    const scope = ++documentExportScope.current;
    const isCurrent = () => documentExportScope.current === scope && authUserIdRef.current === userId
      && currentWorkspaceId() === workspaceId && authLoadGenerationRef.current === generation;
    const assertCurrent = () => {
      if (!isCurrent()) throw new Error("A munkaterület vagy a bejelentkezés megváltozott. A letöltés leállt.");
    };
    setDocumentExportBusy(true);
    setMessage("Teljes Excel export készítése...");

    try {
      const [
        customerRows,
        appointmentRows,
        jobRows,
        quoteRows,
        quoteItemRows,
        documentRows,
        workReportRows,
        purchaseDeclarationRows,
        checklistRows,
        maintenanceItemRows,
      ] = await Promise.all([
        fetchAllExportRows("customers"),
        fetchAllExportRows("appointments"),
        fetchAllExportRows("jobs"),
        fetchAllExportRows("quotes"),
        fetchAllExportRows("quote_items", null),
        fetchAllExportRows("documents"),
        fetchAllExportRows("work_reports"),
        fetchOptionalExportRows("purchase_declarations"),
        fetchAllExportRows("work_checklists", null),
        fetchOptionalExportRows("maintenance_appointment_items"),
      ]);
      assertCurrent();
      const historySheets = history
        ? await exportHistorySheets(workspaceId || "", customerRows, history, assertCurrent) : [];
      assertCurrent();

      const customersById = new Map(customerRows.filter((row) => row.id).map((row) => [String(row.id), row]));
      const compatibleAppointments = compatibleAppointmentRows(appointmentRows, jobRows, { jobsReadSucceeded: true });
      const appointmentsById = new Map(compatibleAppointments.filter((row) => row.id).map((row) => [String(row.id), row]));
      const quotesById = new Map(quoteRows.filter((row) => row.id).map((row) => [String(row.id), row]));
      const quotesByAppointment = new Map<string, any[]>();
      const quoteItemsByQuote = new Map<string, any[]>();

      quoteRows.forEach((quote) => {
        if (!quote.appointment_id) return;
        const key = String(quote.appointment_id);
        quotesByAppointment.set(key, [...(quotesByAppointment.get(key) || []), quote]);
      });

      quoteItemRows.forEach((item) => {
        if (!item.quote_id) return;
        const key = String(item.quote_id);
        quoteItemsByQuote.set(key, [...(quoteItemsByQuote.get(key) || []), item]);
      });

      const customerName = (customerId?: string | null) => {
        const customer = customerId ? customersById.get(String(customerId)) : undefined;
        return customer?.name || customerId || "";
      };
      const appointmentFor = (appointmentId?: string | null) => appointmentId ? appointmentsById.get(String(appointmentId)) : undefined;
      const quoteItemsForQuote = (quoteId?: string | null) => (quoteId ? (quoteItemsByQuote.get(String(quoteId)) || []) : []).map(quoteItemFromRow);
      const quoteForAppointment = (appointment: any) => {
        if (!appointment) return undefined;
        if (appointment.quote_id && quotesById.has(String(appointment.quote_id))) return quotesById.get(String(appointment.quote_id));
        return (quotesByAppointment.get(String(appointment.id)) || [])[0];
      };

      const sheets: SpreadsheetSheet[] = [
        {
          name: "Összefoglaló",
          columns: [
            { key: "name", label: "Adattípus" },
            { key: "count", label: "Darabszám" },
          ],
          rows: [
            { name: "Ügyfelek", count: customerRows.length },
            { name: "Időpontok és munkák", count: compatibleAppointments.length },
            { name: "Ajánlatok", count: quoteRows.length },
            { name: "Ajánlati tételek", count: quoteItemRows.length },
            { name: "Dokumentumok", count: documentRows.length },
            { name: "Munkalapok", count: workReportRows.length },
            { name: "Vásárlási nyilatkozatok", count: purchaseDeclarationRows.length },
            { name: "Lezárási lépések", count: checklistRows.length },
            { name: "Karbantartás-klíma kapcsolatok", count: maintenanceItemRows.length },
          ],
        },
        {
          name: "Ügyfelek",
          columns: [
            { key: "name", label: "Ügyfél" },
            { key: "phone", label: "Telefonszám" },
            { key: "email", label: "Email" },
            { key: "postalCode", label: "Irányítószám" },
            { key: "city", label: "Település" },
            { key: "address", label: "Cím" },
            { key: "status", label: "Státusz" },
            { key: "source", label: "Forrás" },
            { key: "need", label: "Igény" },
            { key: "notes", label: "Megjegyzés" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "id", label: "Ügyfél ID" },
          ],
          rows: customerRows.map((row) => ({
            name: row.name,
            phone: row.phone,
            email: row.email,
            postalCode: row.postal_code,
            city: row.city,
            address: row.address,
            status: normalizeStatus(row.status),
            source: row.source,
            need: row.need,
            notes: row.notes,
            createdAt: exportDate(row.created_at),
            updatedAt: exportDate(row.updated_at),
            id: row.id,
          })),
        },
        {
          name: "Időpontok és munkák",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "type", label: "Típus" },
            { key: "status", label: "Státusz" },
            { key: "date", label: "Dátum" },
            { key: "time", label: "Idő" },
            { key: "address", label: "Cím" },
            { key: "quoteItems", label: "Klímák / tételek" },
            { key: "quoteTotal", label: "Ajánlat összege" },
            { key: "notes", label: "Megjegyzés" },
            { key: "cancelledAt", label: "Lemondva" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "appointmentId", label: "Időpont ID" },
            { key: "quoteId", label: "Ajánlat ID" },
          ],
          rows: compatibleAppointments.map((appointment) => {
            const customer = customersById.get(String(appointment.customer_id || ""));
            const quote = quoteForAppointment(appointment);
            const items = quoteItemsForQuote(quote?.id);
            return {
              customerName: customerName(appointment.customer_id),
              type: appointmentTypeLabel(appointment.appointment_type),
              status: normalizeStatus(appointment.status || ""),
              date: appointment.scheduled_date,
              time: appointment.scheduled_time,
              address: appointment.address || exportCustomerAddress(customer),
              quoteItems: exportQuoteItemsSummary(items),
              quoteTotal: quotePricingModeFromNotes(quote?.notes) === "alternatives"
                ? "Alternatív ajánlat" : Number(quote?.total_amount ?? total(items) ?? 0),
              notes: appointment.notes,
              cancelledAt: exportDate(appointment.cancelled_at),
              createdAt: exportDate(appointment.created_at),
              updatedAt: exportDate(appointment.updated_at),
              appointmentId: appointment.id,
              quoteId: quote?.id || appointment.quote_id,
            };
          }),
        },
        {
          name: "Ajánlatok",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "appointment", label: "Időpont" },
            { key: "status", label: "Státusz" },
            { key: "items", label: "Tételek" },
            { key: "total", label: "Összeg" },
            { key: "sentAt", label: "Elküldve" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "quoteId", label: "Ajánlat ID" },
            { key: "appointmentId", label: "Időpont ID" },
          ],
          rows: quoteRows.map((quote) => {
            const appointment = appointmentFor(quote.appointment_id);
            const items = quoteItemsForQuote(quote.id);
            return {
              customerName: customerName(quote.customer_id),
              appointment: exportAppointmentLabel(appointment),
              status: normalizeStatus(quote.status || ""),
              items: exportQuoteItemsSummary(items),
              total: quotePricingModeFromNotes(quote.notes) === "alternatives"
                ? "Alternatív ajánlat" : Number(quote.total_amount ?? total(items) ?? 0),
              sentAt: exportDate(quote.sent_at),
              createdAt: exportDate(quote.created_at),
              updatedAt: exportDate(quote.updated_at),
              quoteId: quote.id,
              appointmentId: quote.appointment_id,
            };
          }),
        },
        {
          name: "Ajánlati tételek",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "appointment", label: "Időpont" },
            { key: "productName", label: "Tétel / klíma" },
            { key: "quantity", label: "Darab" },
            { key: "unitPrice", label: "Egységár" },
            { key: "deviceTotal", label: "Készülék/anyag rész" },
            { key: "installTotal", label: "Munkadíj rész" },
            { key: "totalPrice", label: "Összesen" },
            { key: "quoteId", label: "Ajánlat ID" },
            { key: "priceSource", label: "Ár forrása" },
          ],
          rows: quoteItemRows.map((row) => {
            const quote = quotesById.get(String(row.quote_id || ""));
            const appointment = appointmentFor(quote?.appointment_id);
            const item = quoteItemFromRow(row);
            return {
              customerName: customerName(quote?.customer_id),
              appointment: exportAppointmentLabel(appointment),
              productName: itemName(item),
              quantity: itemQuantity(item),
              unitPrice: Number(row.unit_price ?? itemUnitPrice(item) ?? 0),
              priceSource: item.estimatedPrice ? "Becslés" : "Mentett ár",
              deviceTotal: itemDeviceTotal(item),
              installTotal: itemInstallTotal(item),
              totalPrice: Number(row.total_price ?? itemTotal(item) ?? 0),
              quoteId: row.quote_id,
            };
          }),
        },
        {
          name: "Dokumentumok",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "appointment", label: "Időpont" },
            { key: "title", label: "Dokumentum" },
            { key: "type", label: "Típus" },
            { key: "status", label: "Státusz" },
            { key: "sentAt", label: "Elküldve" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "documentId", label: "Dokumentum ID" },
            { key: "appointmentId", label: "Időpont ID" },
          ],
          rows: documentRows.map((row) => {
            const doc = documentFromRow(row);
            return {
              customerName: customerName(doc.customerId),
              appointment: exportAppointmentLabel(appointmentFor(doc.appointmentId)),
              title: doc.title,
              type: doc.type,
              status: doc.status,
              sentAt: exportDate(doc.sentAt),
              createdAt: exportDate(doc.createdAt),
              updatedAt: exportDate(doc.updatedAt),
              documentId: doc.id,
              appointmentId: doc.appointmentId,
            };
          }),
        },
        {
          name: "Munkalapok",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "appointment", label: "Időpont" },
            { key: "type", label: "Munkalap típusa" },
            { key: "workDate", label: "Munka dátuma" },
            { key: "workTime", label: "Munka ideje" },
            { key: "description", label: "Munka leírása" },
            { key: "notes", label: "Megjegyzés" },
            { key: "signed", label: "Aláírva" },
            { key: "signerName", label: "Aláíró" },
            { key: "signedAt", label: "Aláírás dátuma" },
            { key: "emailSentAt", label: "Email elküldve" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "reportId", label: "Munkalap ID" },
            { key: "appointmentId", label: "Időpont ID" },
          ],
          rows: workReportRows.map((row) => {
            const report = workReportFromRow(row);
            return {
              customerName: customerName(report.customerId),
              appointment: exportAppointmentLabel(appointmentFor(report.appointmentId)),
              type: appointmentTypeLabel(report.appointmentType),
              workDate: report.workDate,
              workTime: report.workTime,
              description: report.workDescription,
              notes: report.notes,
              signed: hasValidWorkReportSignature(report),
              signerName: report.signerName,
              signedAt: exportDate(report.signedAt),
              emailSentAt: exportDate(report.emailSentAt),
              createdAt: exportDate(report.createdAt),
              updatedAt: exportDate(report.updatedAt),
              reportId: report.id,
              appointmentId: report.appointmentId,
            };
          }),
        },
        {
          name: "Vásárlási nyilatkozatok",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "appointment", label: "Időpont" },
            { key: "sellerName", label: "Eladó cég" },
            { key: "sellerTaxNumber", label: "Adószám" },
            { key: "sellerRepresentative", label: "Képviselő" },
            { key: "items", label: "Termékek" },
            { key: "signed", label: "Aláírva" },
            { key: "signerName", label: "Aláíró" },
            { key: "signedAt", label: "Aláírás dátuma" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "declarationId", label: "Nyilatkozat ID" },
            { key: "workReportId", label: "Munkalap ID" },
            { key: "appointmentId", label: "Időpont ID" },
          ],
          rows: purchaseDeclarationRows.map((row) => {
            const declaration = declarationFromRow(row);
            const signed = Boolean(declaration.signatureDataUrl?.trim() && declaration.signedAt);
            return {
              customerName: customerName(declaration.customerId),
              appointment: exportAppointmentLabel(appointmentFor(declaration.appointmentId)),
              sellerName: declaration.sellerName,
              sellerTaxNumber: declaration.sellerTaxNumber,
              sellerRepresentative: declaration.sellerRepresentative,
              items: exportQuoteItemsSummary(declaration.quoteItems),
              signed,
              signerName: declaration.signerName,
              signedAt: exportDate(declaration.signedAt),
              createdAt: exportDate(declaration.createdAt),
              updatedAt: exportDate(declaration.updatedAt),
              declarationId: declaration.id,
              workReportId: declaration.workReportId,
              appointmentId: declaration.appointmentId,
            };
          }),
        },
        {
          name: "Lezárási lépések",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "appointment", label: "Időpont" },
            { key: "worksheet", label: "Munkalap" },
            { key: "worksheetAt", label: "Munkalap dátuma" },
            { key: "signature", label: "Aláírás" },
            { key: "signatureAt", label: "Aláírás dátuma" },
            { key: "purchaseDeclaration", label: "Vásárlási nyilatkozat" },
            { key: "purchaseDeclarationAt", label: "Nyilatkozat dátuma" },
            { key: "nkvh", label: "NKVH" },
            { key: "nkvhAt", label: "NKVH dátuma" },
            { key: "laborInvoice", label: "Munkadíj számla" },
            { key: "laborInvoiceAt", label: "Munkadíj számla dátuma" },
            { key: "deviceInvoice", label: "Készülék/anyag számla" },
            { key: "deviceInvoiceAt", label: "Készülék/anyag számla dátuma" },
            { key: "docsSent", label: "Dokumentumcsomag elküldve" },
            { key: "docsSentAt", label: "Dokumentumküldés dátuma" },
            { key: "updatedAt", label: "Frissítve" },
            { key: "checklistId", label: "Checklist ID" },
            { key: "appointmentId", label: "Időpont ID" },
          ],
          rows: checklistRows.map((row) => {
            const checklist = workChecklistFromRow(row);
            return {
              customerName: customerName(row.customer_id),
              appointment: exportAppointmentLabel(appointmentFor(row.appointment_id)),
              worksheet: checklist.worksheet,
              worksheetAt: exportChecklistDate(checklist, "worksheet"),
              signature: checklist.signature,
              signatureAt: exportChecklistDate(checklist, "signature"),
              purchaseDeclaration: checklist.purchaseDeclaration,
              purchaseDeclarationAt: exportChecklistDate(checklist, "purchaseDeclaration"),
              nkvh: checklist.nkvh,
              nkvhAt: exportChecklistDate(checklist, "nkvh"),
              laborInvoice: checklist.alinInvoice,
              laborInvoiceAt: exportChecklistDate(checklist, "alinInvoice"),
              deviceInvoice: checklist.amovaInvoice,
              deviceInvoiceAt: exportChecklistDate(checklist, "amovaInvoice"),
              docsSent: checklist.docsSent,
              docsSentAt: exportChecklistDate(checklist, "docsSent"),
              updatedAt: exportDate(row.updated_at),
              checklistId: row.id,
              appointmentId: row.appointment_id,
            };
          }),
        },
        {
          name: "Karbantartás klímái",
          columns: [
            { key: "customerName", label: "Ügyfél" },
            { key: "maintenanceAppointment", label: "Karbantartási időpont" },
            { key: "installationAppointment", label: "Kapcsolódó szerelés / klíma" },
            { key: "createdAt", label: "Létrehozva" },
            { key: "maintenanceAppointmentId", label: "Karbantartás ID" },
            { key: "installationAppointmentId", label: "Szerelés ID" },
          ],
          rows: maintenanceItemRows.map((row) => {
            const maintenance = appointmentFor(row.maintenance_appointment_id);
            const installation = appointmentFor(row.installation_appointment_id);
            const quote = quoteForAppointment(installation);
            return {
              customerName: customerName(maintenance?.customer_id || installation?.customer_id),
              maintenanceAppointment: exportAppointmentLabel(maintenance),
              installationAppointment: `${exportAppointmentLabel(installation)}${quote ? ` - ${exportQuoteItemsSummary(quoteItemsForQuote(quote.id))}` : ""}`,
              createdAt: exportDate(row.created_at),
              maintenanceAppointmentId: row.maintenance_appointment_id,
              installationAppointmentId: row.installation_appointment_id,
            };
          }),
        },
      ];

      appendHistorySheets(sheets, historySheets);
      assertCurrent();
      const filename = `alinflow_teljes_export_${historySheets.length ? "elozmenyekkel_" : ""}${todayIso()}.xls`;
      downloadSpreadsheetWorkbook(filename, sheets);
      setMessage(`Excel-export elkészült · ${sheets.length} munkalap ✅`);
    } catch (error: any) {
      if (isCurrent()) setMessage(`Excel export hiba: ${error?.message || error}`, "error");
    } finally {
      if (documentExportScope.current === scope) setDocumentExportBusy(false);
    }
  }

  async function exportSignedDocumentArchive() {
    if (!user || signedDocumentArchiveBusy) return;

    setSignedDocumentArchiveBusy(true);
    setMessage("Aláírt dokumentumok mentése ZIP-be...");

    try {
      const [
        customerRows,
        appointmentRows,
        jobRows,
        quoteRows,
        quoteItemRows,
        workReportRows,
        purchaseDeclarationRows,
      ] = await Promise.all([
        fetchAllExportRows("customers"),
        fetchAllExportRows("appointments"),
        fetchAllExportRows("jobs"),
        fetchAllExportRows("quotes"),
        fetchAllExportRows("quote_items", null),
        fetchAllExportRows("work_reports"),
        fetchOptionalExportRows("purchase_declarations"),
      ]);

      const customersById = new Map(customerRows.filter((row) => row.id).map((row) => [String(row.id), row]));
      const compatibleAppointments = compatibleAppointmentRows(appointmentRows, jobRows, { jobsReadSucceeded: true });
      const appointmentsById = new Map(compatibleAppointments.filter((row) => row.id).map((row) => [String(row.id), row]));
      const quotesById = new Map(quoteRows.filter((row) => row.id).map((row) => [String(row.id), row]));
      const quotesByCustomer = new Map<string, any>();
      const quotesByAppointment = new Map<string, any[]>();
      const quoteItemsByQuote = new Map<string, any[]>();

      quoteRows.forEach((quote) => {
        if (quote.customer_id && !quotesByCustomer.has(String(quote.customer_id))) quotesByCustomer.set(String(quote.customer_id), quote);
        if (!quote.appointment_id) return;
        const key = String(quote.appointment_id);
        quotesByAppointment.set(key, [...(quotesByAppointment.get(key) || []), quote]);
      });

      quoteItemRows.forEach((item) => {
        if (!item.quote_id) return;
        const key = String(item.quote_id);
        quoteItemsByQuote.set(key, [...(quoteItemsByQuote.get(key) || []), item]);
      });

      const appointmentFor = (appointmentId?: string | null) => appointmentId ? appointmentsById.get(String(appointmentId)) : undefined;
      const quoteItemsForQuote = (quoteId?: string | null) => (quoteId ? (quoteItemsByQuote.get(String(quoteId)) || []) : []).map(quoteItemFromRow);
      const quoteForAppointment = (appointment: any) => {
        if (!appointment) return undefined;
        if (appointment.quote_id && quotesById.has(String(appointment.quote_id))) return quotesById.get(String(appointment.quote_id));
        return (quotesByAppointment.get(String(appointment.id)) || [])[0];
      };
      const quoteForCustomer = (customerId?: string | null) => customerId ? quotesByCustomer.get(String(customerId)) : undefined;

      const files: SignedDocumentExportFile[] = [];
      const indexItems: SignedDocumentIndexItem[] = [];
      const reportsById = new Map(workReportRows.map((row) => [String(row.id), workReportFromRow(row)]));

      workReportRows
        .map(workReportFromRow)
        .filter(hasValidWorkReportSignature)
        .forEach((report) => {
          const customerRow = customersById.get(String(report.customerId || ""));
          const appointment = appointmentFor(report.appointmentId);
          const quote = quoteForAppointment(appointment) || quoteForCustomer(report.customerId);
          const items = quoteItemsForQuote(quote?.id);
          const customer = workReportSnapshotCustomer(exportCustomerFromRow(customerRow, appointment, items), report);
          const datePart = safeExportFilePart(report.workDate || report.signedAt?.slice(0, 10) || report.createdAt?.slice(0, 10));
          const namePart = safeExportFilePart(customer.name || report.signerName);
          const reportIdPart = safeExportFilePart(report.id);
          const path = `munkalapok/${datePart}_${namePart}_${reportIdPart}.html`;

          files.push({ path, content: buildWorkReportHtml(customer, report, items, workspaceSettings) });
          indexItems.push({
            title: workReportTitle(report.appointmentType),
            type: "Munkalap",
            customerName: customer.name || report.signerName || "Névtelen ügyfél",
            signedAt: report.signedAt,
            path,
          });
        });

      purchaseDeclarationRows
        .map(declarationFromRow)
        .filter(hasValidPurchaseDeclarationSignature)
        .forEach((declaration) => {
          const customerRow = customersById.get(String(declaration.customerId || ""));
          const appointment = appointmentFor(declaration.appointmentId);
          const items = cleanQuoteItems(declaration.quoteItems || []);
          const currentCustomer = exportCustomerFromRow(customerRow, appointment, items);
          const report = reportsById.get(String(declaration.workReportId || ""));
          const customer = report ? workReportSnapshotCustomer(currentCustomer, report) : currentCustomer;
          const datePart = safeExportFilePart(declaration.signedAt?.slice(0, 10) || declaration.createdAt?.slice(0, 10));
          const namePart = safeExportFilePart(customer.name || declaration.signerName);
          const declarationIdPart = safeExportFilePart(declaration.id);
          const path = `vasarlasi-nyilatkozatok/${datePart}_${namePart}_${declarationIdPart}.html`;

          files.push({ path, content: buildPurchaseDeclarationHtml(customer, declaration) });
          indexItems.push({
            title: `Vásárlási nyilatkozat - ${declaration.sellerName}`,
            type: "Vásárlási nyilatkozat",
            customerName: customer.name || declaration.signerName || "Névtelen ügyfél",
            signedAt: declaration.signedAt,
            path,
          });
        });

      if (!files.length) {
        setMessage("Nincs ténylegesen aláírt munkalap vagy vásárlási nyilatkozat az exporthoz.");
        return;
      }

      files.unshift({ path: "index.html", content: buildSignedDocumentsIndex(indexItems) });
      downloadSignedDocumentZip(`alinflow_alairt_dokumentumok_${todayIso()}.zip`, files);
      setMessage(`Aláírt dokumentumok ZIP elkészült: ${indexItems.length} dokumentum.`);
    } catch (error: any) {
      setMessage(`Aláírt dokumentum export hiba: ${error?.message || error}`);
    } finally {
      setSignedDocumentArchiveBusy(false);
    }
  }

  async function loadSellerCompaniesFromDb() {
    const loadingWorkspaceId = currentWorkspaceId();
    const result = await workspaceQuery(supabase.from("seller_companies").select("*").eq("active", true).order("is_default", { ascending: false }).order("name", { ascending: true }));
    if (currentWorkspaceId() !== loadingWorkspaceId) return [];
    if (result.error) {
      if (!isMissingSellerTableError(result.error)) console.warn("Eladó cégek betöltési hiba", result.error.message);
      setSellerCompanies([DEFAULT_SELLER_COMPANY]);
      setSelectedSellerId(DEFAULT_SELLER_COMPANY.id);
      return [DEFAULT_SELLER_COMPANY];
    }

    const sellers = [DEFAULT_SELLER_COMPANY, ...(result.data || []).map(sellerCompanyFromRow).filter((seller) => seller.name !== DEFAULT_SELLER_COMPANY.name)];
    setSellerCompanies(sellers);
    setSelectedSellerId((current) => sellers.some((seller) => seller.id === current) ? current : sellers[0].id);
    return sellers;
  }

  async function loadCustomersFromDb(options: { background?: boolean; preserveEditing?: boolean } = {}): Promise<void> {
    const loadingWorkspaceId = currentWorkspaceId();
    if (loadCustomersPromiseRef.current) {
      if (loadCustomersWorkspaceIdRef.current === loadingWorkspaceId) return loadCustomersPromiseRef.current;
      await loadCustomersPromiseRef.current.catch(() => {});
      if (currentWorkspaceId() === loadingWorkspaceId) await loadCustomersFromDb(options);
      return;
    }
    loadCustomersWorkspaceIdRef.current = loadingWorkspaceId;
    const loadPromise = (async () => {
      setDataLoading(true);
      if (!options.background) setMessage("");

      const loadedProductsPromise = options.preserveEditing ? Promise.resolve(products) : loadProductsFromDb();
      const loadedSellersPromise = options.preserveEditing ? Promise.resolve([]) : loadSellerCompaniesFromDb();
      const dataPromise = Promise.all([
        readWorkspaceRows("customers", (query) => query.order("created_at", { ascending: false })),
        readWorkspaceRows("quotes", (query) => query.order("created_at", { ascending: false })),
        readWorkspaceRows("quote_items"),
        readWorkspaceRows("appointments", (query) => query.order("created_at", { ascending: false })),
        readWorkspaceRows("jobs", (query) => query.order("created_at", { ascending: false })),
        readWorkspaceRows("maintenance_appointment_items"),
      ]);

      const loadedProducts = await loadedProductsPromise;
      await loadedSellersPromise;
      if (!options.preserveEditing && currentWorkspaceId() === loadingWorkspaceId) void loadInventoryFromDb(loadedProducts);

      const [
        customerResult,
        quoteResult,
        itemResult,
        appointmentResult,
        jobResult,
        maintenanceLinkResult,
      ] = await dataPromise;

      if (currentWorkspaceId() !== loadingWorkspaceId) return;
      const { data: customerRows } = customerResult;
      const customerError = [customerResult, quoteResult, itemResult, appointmentResult, jobResult, maintenanceLinkResult].find((result) => result.error)?.error;

      if (customerError) {
        if (options.preserveEditing) return;
        setMessage(`Nem sikerült betölteni az ügyfeleket: ${customerError.message}`);
        initialDataReadyRef.current = false;
        setInitialDataReady(false);
        return;
      }

      const quoteRows = quoteResult.data || [];
      const itemRows = itemResult.data || [];
      const jobRows = jobResult.data || [];
      const appointmentRows = appointmentResult.data || [];
      const maintenanceLinkRows = maintenanceLinkResult.data || [];

      if (appointmentResult.error && !isMissingAppointmentsTableError(appointmentResult.error)) {
        console.warn("Appointments betöltési hiba, jobs kompatibilitási fallback aktív", appointmentResult.error.message);
      }
      if (jobResult.error && !appointmentRows.length) {
        console.warn("Jobs kompatibilitási fallback betöltési hiba", jobResult.error.message);
      }
      if (maintenanceLinkResult.error && !isMissingMaintenanceItemsTableError(maintenanceLinkResult.error)) {
        console.warn("Karbantartás-klíma kapcsolatok betöltési hiba", maintenanceLinkResult.error.message);
      }
      if (appointmentResult.error && jobResult.error) {
        setMessage(`Nem sikerült betölteni az időpontokat: ${appointmentResult.error.message}`);
      }

    const quotesByCustomer = new Map<string, any>();
    const quoteHistoryByCustomer = new Map<string, any[]>();
    const quotesById = new Map<string, any>();
    const quotesByAppointment = new Map<string, any>();
    (quoteRows || []).forEach((quote: any) => {
      if (quote.id) quotesById.set(quote.id, quote);
      if (quote.appointment_id) quotesByAppointment.set(quote.appointment_id, quote);
      if (!quotesByCustomer.has(quote.customer_id)) quotesByCustomer.set(quote.customer_id, quote);
      quoteHistoryByCustomer.set(quote.customer_id, [...(quoteHistoryByCustomer.get(quote.customer_id) || []), quote]);
    });

    const itemsByQuote = new Map<string, any[]>();
    (itemRows || []).forEach((item: any) => {
      const current = itemsByQuote.get(item.quote_id) || [];
      current.push(item);
      itemsByQuote.set(item.quote_id, current);
    });

    const compatibleRows = compatibleAppointmentRows(appointmentRows, jobRows, {
      jobsReadSucceeded: !jobResult.error,
    });
    const aliases = appointmentIdAliases(appointmentRows, jobRows);
    appointmentAliasesRef.current = { workspaceId: loadingWorkspaceId, ids: aliases };
    const appointmentById = new Map<string, any>();
    compatibleRows.forEach((row: any) => {
      if (row.id) appointmentById.set(row.id, row);
    });
    const maintenanceInstallationIdsByAppointment = new Map<string, string[]>();
    const maintenanceDevicesByAppointment = new Map<string, Record<string, MaintenanceDeviceSelection[]>>();
    (maintenanceLinkRows || []).forEach((row: any) => {
      if (!row.maintenance_appointment_id || !row.installation_appointment_id) return;
      const key = String(row.maintenance_appointment_id);
      const current = maintenanceInstallationIdsByAppointment.get(key) || [];
      const installationId = String(row.installation_appointment_id);
      if (Array.isArray(row.selected_devices)) {
        const selections = maintenanceDevicesByAppointment.get(key) || {};
        selections[installationId] = row.selected_devices;
        maintenanceDevicesByAppointment.set(key, selections);
      }
      if (!current.includes(installationId)) {
        maintenanceInstallationIdsByAppointment.set(key, [...current, installationId]);
      }
    });
    const currentAppointmentMap = currentAppointmentsByCustomer(compatibleRows);
    const appointmentHistoryMap = appointmentsByCustomer(compatibleRows);
    const activeWorkPriority = (row: any) => {
      const type = normalizeAppointmentType(row.appointment_type);
      const status = normalizeStatus(row.status || "");
      if (status === "Lemondva") return 99;
      if (type === "maintenance") {
        if (status === "Időpont foglalva" || status === "Szerelés folyamatban") return 0;
        if (status === "Lezárva") return 4;
        return 1;
      }
      if (status === "Időpont foglalva" || status === "Szerelés folyamatban") return 0;
      if (status === "Ajánlat elküldve" || status === "Visszahívandó") return 1;
      if (status === "Szerelés kész – admin folyamatban") return 2;
      if (status === "Lezárva") return 3;
      return 4;
    };
    const comparePrimaryWork = (first: any, second: any) => {
      const priorityDiff = activeWorkPriority(first) - activeWorkPriority(second);
      if (priorityDiff !== 0) return priorityDiff;
      const dateDiff = String(second.scheduled_date || "").localeCompare(String(first.scheduled_date || ""));
      if (dateDiff !== 0) return dateDiff;
      const updatedDiff = String(second.updated_at || "").localeCompare(String(first.updated_at || ""));
      if (updatedDiff !== 0) return updatedDiff;
      return String(second.created_at || "").localeCompare(String(first.created_at || ""));
    };
    const primaryAppointmentFor = (customerId: string) => {
      const rows = appointmentHistoryMap.get(customerId) || [];
      return [...rows]
        .filter((row: any) => normalizeStatus(row.status || "") !== "Lemondva")
        .sort(comparePrimaryWork)[0]
        || currentAppointmentMap.get(customerId);
    };

    const quoteForAppointment = (row: any, appointment?: any) => {
      if (appointment?.quote_id && quotesById.has(appointment.quote_id)) return quotesById.get(appointment.quote_id);
      if (appointment?.id && quotesByAppointment.has(appointment.id)) return quotesByAppointment.get(appointment.id);
      if (appointment?.id) return undefined;
      return quotesByCustomer.get(row.id);
    };

    const quoteItemsFromAppointmentRow = (appointment?: any) => {
      const quote = appointment ? quoteForAppointment({ id: appointment.customer_id }, appointment) : undefined;
      return quote ? (itemsByQuote.get(quote.id) || []).map(quoteItemFromRow) : [];
    };

    const maintenanceInstallationsForAppointment = (appointment?: any) => {
      const installationIds = appointment?.id ? (maintenanceInstallationIdsByAppointment.get(appointment.id) || []) : [];
      return installationIds
        .map((appointmentId) => {
          const installation = appointmentById.get(appointmentId);
          const allItems = quoteItemsFromAppointmentRow(installation);
          const selectedDevices = maintenanceDevicesByAppointment.get(appointment.id)?.[appointmentId];
          let linkedQuoteItems: QuoteItem[];
          try { linkedQuoteItems = selectedMaintenanceQuoteItems(allItems, selectedDevices); }
          catch {
            // A changed source quote must not expand a historical partial service.
            linkedQuoteItems = (selectedDevices || []).map(device => ({
              productId: "", customName: device.productName, productName: device.productName,
              isManual: true, quantity: 1, customPrice: 0, customInstallPrice: 0,
            }));
          }
          return {
            appointmentId,
            date: installation?.scheduled_date || undefined,
            time: installation?.scheduled_time || undefined,
            address: installation?.address || undefined,
            quoteItems: linkedQuoteItems,
            selectedDevices,
          };
        })
        .filter((installation) => installation.quoteItems.length || installation.date || installation.time);
    };

    const customerFromAppointment = (row: any, appointment?: any): Customer => {
      const quote = quoteForAppointment(row, appointment);
      const existingDocs = documentsByCustomer[row.id] || [];
      const loadedAppointmentType = normalizeAppointmentType(appointment?.appointment_type);
      const quoteSentAt = quote?.sent_at || undefined;
      const quoteItemsFromDb = quote ? (itemsByQuote.get(quote.id) || []).map(quoteItemFromRow) : [];
      const maintenanceInstallations = loadedAppointmentType === "maintenance" ? maintenanceInstallationsForAppointment(appointment) : [];
      const maintenanceQuoteItems = cleanQuoteItems(maintenanceInstallations.flatMap((installation) => installation.quoteItems));
      const effectiveQuoteItems = loadedAppointmentType === "maintenance" && maintenanceQuoteItems.length
        ? maintenanceQuoteItems
        : quoteItemsFromDb;
      const appointmentAddress = String(appointment?.address || "");
      const displayWorkAddress = appointmentAddress || row.address || "";
      const location = customerLocationFromData(row.city, row.postal_code, displayWorkAddress);

      const customer: Customer = {
        id: row.id,
        name: row.name || "",
        ...location,
        phone: row.phone || "",
        email: row.email || "",
        address: displayWorkAddress,
        workAddress: displayWorkAddress,
        source: row.source || "Kézi rögzítés",
        status: normalizeStatus(appointment?.status || row.status || "Visszahívandó"),
        need: row.need || "",
        notes: row.notes || "",
        date: appointment?.scheduled_date || undefined,
        time: appointment?.scheduled_time || undefined,
        createdAt: row.created_at || undefined,
        updatedAt: row.updated_at || undefined,
        lastCalledAt: row.last_phone_call_at || undefined,
        quoteSentAt,
        appointmentBookedAt: appointment?.created_at || quoteSentAt,
        appointmentUpdatedAt: appointment?.updated_at || quoteSentAt,
        appointmentCancelledAt: appointment?.cancelled_at || undefined,
        appointmentType: loadedAppointmentType,
        activeAppointmentId: appointment?.id || undefined,
        activeQuoteId: quote?.id || undefined,
        quoteReceiptScope: quoteReceiptScopeFromRows(quoteHistoryByCustomer.get(row.id) || [], appointmentHistoryMap.get(row.id) || [], quote?.id, appointment?.id),
        quoteItems: effectiveQuoteItems.length ? effectiveQuoteItems : EMPTY_QUOTE_ITEMS,
        productId: effectiveQuoteItems[0]?.productId,
        quotePricingMode: quotePricingModeFromNotes(quote?.notes),
        stockDeducted: loadedAppointmentType === "other" ? false : appointment?.id
          ? Boolean(appointment.stock_deducted_at) || stockDeductedFromWorkStatus(appointment.status)
          : Boolean(row.stock_deducted) || stockDeductedFromWorkStatus(row.status),
        stockDeductedAt: appointment?.stock_deducted_at || undefined,
        materialUsage: appointment?.material_usage || undefined,
        maintenanceInstallationIds: loadedAppointmentType === "maintenance" ? maintenanceInstallations.map((installation) => installation.appointmentId) : undefined,
        maintenanceInstallations: loadedAppointmentType === "maintenance" ? maintenanceInstallations : undefined,
        maintenanceDeviceSelections: loadedAppointmentType === "maintenance" ? maintenanceDevicesByAppointment.get(appointment?.id) : undefined,
        maintenanceOptOut: Boolean(appointment?.maintenance_opt_out),
        maintenanceOptOutAt: appointment?.maintenance_opt_out_at || undefined,
        ...maintenanceOriginFromRow(appointment),
        historicalInstallation: appointment?.appointment_type === "installation" && appointment.status === "Lezárva"
          && (appointment.maintenance_origin === "external" || String(appointment.legacy_source_key || "").startsWith("legacy-")
            || (!appointment.stock_deducted_at && !String(appointment.legacy_source_key || "").startsWith("jobs:"))),
        mapLatitude: numericDbValue(appointment?.latitude),
        mapLongitude: numericDbValue(appointment?.longitude),
        mapGeocodedAt: appointment?.geocoded_at || undefined,
        mapGeocodeStatus: appointment?.geocode_status || undefined,
        mapGeocodeError: appointment?.geocode_error || undefined,
      };

      return existingDocs.length ? customerWithDetailDocuments(customer, existingDocs) : customer;
    };

    const loadedCustomers: Customer[] = sortCustomersByCreatedAtDesc((customerRows || []).map((row: any) => (
      customerFromAppointment(row, primaryAppointmentFor(row.id))
    )));

    const nextWorkHistory: Record<string, Customer[]> = {};
    (customerRows || []).forEach((row: any) => {
      nextWorkHistory[row.id] = (appointmentHistoryMap.get(row.id) || []).map((appointment) => customerFromAppointment(row, appointment));
    });

    if (currentWorkspaceId() !== loadingWorkspaceId) return;
    lastCustomerLoadRef.current = { workspaceId: loadingWorkspaceId, customers: loadedCustomers, workHistory: nextWorkHistory };
    setCustomers(loadedCustomers);
    setWorkHistoryByCustomer(nextWorkHistory);
    if (options.preserveEditing) return;

    const savedReturnContext = readReturnContext();
    const returnContext = savedReturnContext ? { ...savedReturnContext,
      appointmentId: savedReturnContext.appointmentId
        ? aliases.get(savedReturnContext.appointmentId) || savedReturnContext.appointmentId : undefined,
    } : null;
    const savedCustomerDraft = readCustomerDraft();
    const customerDraft = savedCustomerDraft ? { ...savedCustomerDraft,
      customer: canonicalCustomerAppointments(savedCustomerDraft.customer, aliases),
    } : null;
    if (customerDraft && savedCustomerDraft?.customer.maintenanceInstallationIds?.some((id) => aliases.has(id))
      && normalizeAppointmentType(customerDraft.customer.appointmentType) === "maintenance") {
      const ids = new Set(customerDraft.customer.maintenanceInstallationIds || []);
      const works = (nextWorkHistory[customerDraft.customer.id] || []).filter((work) =>
        isInstallationAppointment(work.appointmentType) && work.activeAppointmentId && ids.has(work.activeAppointmentId));
      if (works.length === ids.size) {
        try {
          customerDraft.quoteItems = cleanQuoteItems(works.flatMap((work) => selectedMaintenanceQuoteItems(work.quoteItems || [], maintenanceSelectionFor(customerDraft.customer, work.activeAppointmentId!))));
          customerDraft.customer = { ...customerDraft.customer, quoteItems: customerDraft.quoteItems };
        } catch { /* Preserve the partial draft; save validation asks for a fresh selection. */ }
      }
    }
    setDraftNotice(customerDraft);
    const selectedFromReturn = returnContext?.customerId
      ? (returnContext.appointmentId ? nextWorkHistory[returnContext.customerId]?.find((work) => work.activeAppointmentId === returnContext.appointmentId) : undefined)
        || loadedCustomers.find((customer) => customer.id === returnContext.customerId)
      : undefined;
    const selectedFromDraftDb = customerDraft?.customer.id
      ? loadedCustomers.find((customer) => customer.id === customerDraft.customer.id)
      : undefined;
    const selectedFromDraftWork = customerDraft?.customer.activeAppointmentId
      ? nextWorkHistory[customerDraft.customer.id]?.find((work) => work.activeAppointmentId === customerDraft.customer.activeAppointmentId)
      : undefined;
    const selectedFromDraft = customerDraft
      ? restoreCustomerMaintenanceOrigin({
          ...(selectedFromDraftDb || {}),
          ...customerDraft.customer,
          quoteItems: customerDraft.quoteItems.length ? customerDraft.quoteItems : customerDraft.customer.quoteItems,
        } as Customer, selectedFromDraftWork)
      : undefined;
    const selectedFromCurrentState = selected.id
      ? loadedCustomers.find((customer) => customer.id === selected.id)
      : undefined;
    const unsavedSelected = selected.id ? selected : undefined;
    const returnDraft = returnContext && selectedFromDraft?.id === returnContext.customerId &&
      (!returnContext.appointmentId || selectedFromDraft.activeAppointmentId === returnContext.appointmentId) ? selectedFromDraft : undefined;
    const nextSelected = returnDraft || selectedFromReturn || selectedFromDraft || selectedFromCurrentState || unsavedSelected || loadedCustomers[0] || EMPTY_CUSTOMER;
    const nextQuoteItems = nextSelected.quoteItems;

    setSelected(nextSelected);
    setQuoteItems(nextQuoteItems);
    setWorkChecklist(effectiveChecklistFor(nextSelected));
    initialDataReadyRef.current = true;
    setInitialDataReady(true);
    void loadCustomerDetailData([nextSelected.id, ...loadedCustomers.slice(0, LIST_PAGE_SIZE).map((customer) => customer.id)].filter(Boolean));

    if (selectedFromReturn && returnContext && !returnDraft) {
      setScheduleDate(nextSelected.date || todayIso());
      setScheduleTime(firstAppointmentTime(nextSelected.time));
      setScheduleAppointmentType(normalizeAppointmentType(nextSelected.appointmentType));
      setWorkReport(emptyWorkReport(nextSelected));
      setEditCustomer(false);
      replaceView(returnContext.view);
      clearReturnContext();
    } else if (customerDraft && selectedFromDraft) {
      setScheduleDate(customerDraft.scheduleDate || nextSelected.date || todayIso());
      setScheduleTime(customerDraft.scheduleTime || firstAppointmentTime(nextSelected.time));
      setScheduleAppointmentType(normalizeAppointmentType(nextSelected.appointmentType));
      setEditCustomer(customerDraft.editCustomer);
      setAllowWorkResourceEdit(customerDraft.allowWorkResourceEdit);
      if (returnDraft && returnContext) {
        replaceView(returnContext.view);
        clearReturnContext();
      }
      // Frissítés / újratöltés után ne vigyen vissza automatikusan egy belső oldalra.
      // A folyamatban lévő szerkesztés megmarad, de a kezdőlap marad a kiindulópont.
    }

    })().finally(() => {
      setDataLoading(false);
      loadCustomersPromiseRef.current = null;
      loadCustomersWorkspaceIdRef.current = undefined;
    });

    loadCustomersPromiseRef.current = loadPromise;
    return loadPromise;
  }

  type PersistCustomerResult = {
    status?: Customer["status"];
    appointmentId?: string;
    jobId?: string;
    quoteId?: string;
  };

  type PersistCustomerOptions = {
    persistQuote?: boolean;
    persistCustomerAddress?: boolean;
    atomicBooking?: boolean;
    alternativeSource?: { items: QuoteItem[]; saveOriginal: boolean };
  };

  async function saveAppointmentWithJobMirror(customer: Customer, quoteId?: string, savedAddress?: string | null,
    booking?: { items?: QuoteItem[]; alternativeSource?: PersistCustomerOptions["alternativeSource"] }): Promise<PersistCustomerResult> {
    const workspaceId = currentWorkspaceId();
    const { data, error } = await supabase.rpc(booking ? "save_scheduled_work" : "save_appointment_with_resources", {
      p_appointment_id: customer.activeAppointmentId || null,
      p_customer_id: customer.id,
      p_quote_id: quoteId || null,
      p_title: customer.name,
      p_scheduled_date: customer.date,
      p_scheduled_time: customer.time || "08:00",
      p_appointment_type: normalizeAppointmentType(customer.appointmentType),
      p_status: normalizeStatus(customer.status || "Időpont foglalva"),
      p_address: savedAddress === undefined ? customer.address || null : savedAddress,
      p_notes: customer.notes || customer.need || null,
      p_created_by: user?.id || null,
      p_workspace_id: workspaceId,
      p_material_usage: customer.materialUsage || null,
      ...(booking ? {
        p_items: booking.items?.map(item => quoteItemToRow(item, "")) ?? null,
        p_quote_notes: quotePricingModeToNotes(customer.quotePricingMode),
        p_accept_alternative: Boolean(booking.alternativeSource),
        p_original_items: booking.alternativeSource && (booking.alternativeSource.saveOriginal || !quoteId)
          ? booking.alternativeSource.items.map(item => quoteItemToRow(item, "")) : null,
      } : {}),
    });

    if (booking && (error?.code === "PGRST202" || error?.code === "42883")) {
      throw new Error("A biztonságos időpontmentés még nincs telepítve. Az ajánlat és az időpont nem változott, a kitöltött űrlap megmaradt.");
    }
    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : data;
    if (booking && (!row?.appointment_id || customer.activeAppointmentId && row.appointment_id !== customer.activeAppointmentId
      || booking.items && !row.quote_id || booking.alternativeSource && row.quote_id === quoteId)) {
      throw new Error("Az időpont mentéséről nem érkezett teljes visszaigazolás. Újrapróbálás előtt ellenőrizd a naptárt.");
    }
    notifyGoogleCalendarAppointmentsChanged(workspaceId, customer.activeAppointmentId ? undefined : row?.appointment_id);
    return {
      appointmentId: row?.appointment_id || undefined,
      jobId: row?.job_id || undefined,
      ...(booking ? { quoteId: row.quote_id || undefined } : {}),
    };
  }

  async function cancelAppointmentWithJobMirror(customer: Customer, cancelledAt: string): Promise<PersistCustomerResult> {
    const workspaceId = currentWorkspaceId();
    if (!customer.id || !customer.activeAppointmentId) {
      throw new Error("Hianyzik a lemondando idopont azonositoja, ezert biztonsagbol nem modositottam rekordot.");
    }

    const { data, error } = await supabase.rpc("cancel_appointment_with_job_mirror", {
      p_appointment_id: customer.activeAppointmentId,
      p_customer_id: customer.id,
      p_cancelled_at: cancelledAt,
      p_status: "Lemondva",
      p_workspace_id: workspaceId,
    });

    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : data;
    if (row?.appointment_id !== customer.activeAppointmentId) {
      throw new Error("A lemondás nem igazolta a kért időpont módosítását. Frissítsd az adatokat és ellenőrizd az időpontot.");
    }
    notifyGoogleCalendarAppointmentsChanged(workspaceId);
    return {
      appointmentId: row.appointment_id,
      jobId: row?.job_id || undefined,
    };
  }

  function ensureAppointmentDurationAvailable(customer: Customer) {
    if (!customer.activeAppointmentId || !customer.date || !customer.time || customer.status === "Lemondva") return;
    const previous = allWorkCustomers.find(work => work.id === customer.id && work.activeAppointmentId === customer.activeAppointmentId);
    if (!previous || appointmentDurationMinutes(customer.appointmentType, customer.quoteItems)
      <= appointmentDurationMinutes(previous.appointmentType, previous.quoteItems)) return;
    if (!appointmentTimeAvailable({ customers: allWorkCustomers, date: customer.date,
      appointmentType: normalizeAppointmentType(customer.appointmentType), items: customer.quoteItems,
      selectedCustomerId: customer.id, selectedAppointmentId: customer.activeAppointmentId, time: customer.time })) {
      throw new Error("A hosszabb munka már foglalt időszakba nyúlna, vagy nem fér el ezen a napon. Előbb válassz másik időpontot az Időpont módosítása gombbal.");
    }
  }

  async function persistCustomerToDb(customer: Customer, options: PersistCustomerOptions = {}): Promise<PersistCustomerResult | undefined> {
    ensureAppointmentDurationAvailable(customer);
    if (!user) throw new Error("A mentéshez be kell jelentkezni.");
    if (!customer.id) throw new Error("Hiányzik az ügyfél azonosítója.");
    if (!customer.name.trim()) throw new Error("Adj meg ügyfélnevet a mentéshez.");

    const savingWorkspaceId = currentWorkspaceId();
    const savingUserId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const assertCurrentScope = () => {
      if (currentWorkspaceId() !== savingWorkspaceId || authUserIdRef.current !== savingUserId
          || authLoadGenerationRef.current !== generation) throw new Error("A munkaterület vagy a bejelentkezés megváltozott. A mentés leállt.");
    };
    let customerRead = await workspaceQuery(supabase.from("customers")
      .select("id,address,city,postal_code").eq("id", customer.id)).maybeSingle();
    assertCurrentScope();
    if (customerRead.error && isMissingPostalCodeColumnError(customerRead.error)) {
      customerRead = await workspaceQuery(supabase.from("customers")
        .select("id,address,city").eq("id", customer.id)).maybeSingle();
      assertCurrentScope();
    }
    if (customerRead.error) throw customerRead.error;
    const existingCustomer = customerRead.data;

    let appointmentAddress = customer.address || null;
    let existingAppointment: { id: string; address: string | null; quote_id?: string | null;
      status?: string | null; appointment_type?: string | null; scheduled_date?: string | null; cancelled_at?: string | null } | null = null;
    if (customer.date && customer.activeAppointmentId) {
      const { data, error } = await workspaceQuery(supabase.from("appointments")
        .select("id,address,quote_id,status,appointment_type,scheduled_date,cancelled_at").eq("id", customer.activeAppointmentId).eq("customer_id", customer.id)).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("A mentendő időpont nem érhető el. Frissítsd az adatokat.");
      existingAppointment = data;
      // The loader displays the customer address when a legacy work has none.
      // Saving that unchanged fallback must not turn it into an address change.
      if (!String(data.address || "").trim()
          && String(customer.address || "").trim() === String(existingCustomer?.address || "").trim()) {
        appointmentAddress = data.address;
      }
    }
    assertCurrentScope();

    // A restored lead/quote draft must not downgrade an already scheduled work.
    // Resolve against the stored appointment before any customer or quote write.
    customer = { ...customer, status: scheduledInstallationStatus(customer, existingAppointment) };
    if (existingAppointment?.quote_id && customer.activeQuoteId && existingAppointment.quote_id !== customer.activeQuoteId
      && options.persistQuote !== false) {
      throw new Error("Az időponthoz tartozó ajánlat közben megváltozott. A mentés előtt frissítsd az adatokat.");
    }
    if (options.alternativeSource && existingAppointment &&
        (existingAppointment.quote_id !== customer.activeQuoteId || existingAppointment.status === "Lezárva"
          || existingAppointment.status === "Szerelés kész – admin folyamatban")) {
      throw new Error("A telepítés közben megváltozott. A választás előtt frissítsd az adatokat.");
    }
    if (existingAppointment?.quote_id && existingAppointment.appointment_type === "installation"
        && !options.alternativeSource && options.persistQuote !== false) {
      const { data: source, error } = await workspaceQuery(supabase.from("quotes").select("notes,quote_items(id)")
        .eq("id", existingAppointment.quote_id).eq("customer_id", customer.id)).maybeSingle();
      assertCurrentScope();
      if (error) throw error;
      if (source && quotePricingModeFromNotes(source.notes) === "alternatives"
        && (!Array.isArray(source.quote_items) || source.quote_items.length > 1)) {
        throw new Error("Az eredeti ajánlat több változatot tartalmaz. Az időpontnál válaszd ki az elfogadott klímát.");
      }
    }

    // Work views may derive the city or show another installation's full address.
    // Only explicit customer edits and first creation own these canonical fields.
    const storedWorkAddress = existingAppointment?.address || existingCustomer?.address || "";
    const storedLocation = customerLocationFromData(existingCustomer?.city, existingCustomer?.postal_code, storedWorkAddress);
    const addressWasEdited = customer.address !== storedWorkAddress || customer.city !== storedLocation.city
      || (customer.postalCode || "") !== storedLocation.postalCode;
    const persistCustomerAddress = !existingCustomer || Boolean(options.persistCustomerAddress && addressWasEdited);
    const customerPayload = {
      id: customer.id,
      name: customer.name,
      phone: customer.phone || null,
      email: customer.email || null,
      ...(persistCustomerAddress ? {
        city: customer.city || null,
        postal_code: customer.postalCode || null,
        address: customer.address || null,
      } : {}),
      source: customer.source || "Kézi rögzítés",
      status: options.atomicBooking ? "Visszahívandó" : customer.status || "Visszahívandó",
      need: customer.need || null,
      notes: customer.notes || null,
      stock_deducted: !options.atomicBooking && Boolean(customer.stockDeducted),
      created_at: customer.createdAt || undefined,
      updated_at: customer.updatedAt || new Date().toISOString(),
      created_by: user.id,
    };

    // Booking owns the appointment, not the existing contact profile. A new customer
    // is inserted once as a lead and can be reused after a rejected time slot.
    if (!options.atomicBooking || !existingCustomer) {
      const saveContact = (withoutCode: boolean) => {
        const row = withWorkspace(withoutCode ? withoutPostalCode(customerPayload) : customerPayload);
        return options.atomicBooking ? supabase.from("customers").insert(row) : supabase.from("customers").upsert(row);
      };
      let customerResult = await saveContact(false);
      assertCurrentScope();
      if (customerResult.error && isMissingPostalCodeColumnError(customerResult.error)) {
        customerResult = await saveContact(true);
        assertCurrentScope();
      }
      if (customerResult.error) throw customerResult.error;
    }

    const cleanedQuoteItems = cleanQuoteItems(customer.quoteItems || []);
    let quoteId = options.persistQuote === false && existingAppointment
      ? existingAppointment.quote_id || undefined : customer.activeQuoteId;
    if (quoteId && customer.activeAppointmentId) {
      const { data: quoteScope, error } = await workspaceQuery(supabase
        .from("quotes")
        .select("appointment_id")
        .eq("id", quoteId))
        .maybeSingle();
      assertCurrentScope();
      if (error) throw error;
      if (quoteScope?.appointment_id && quoteScope.appointment_id !== customer.activeAppointmentId) {
        quoteId = undefined;
      }
    }
    if (!quoteId && existingAppointment?.quote_id) quoteId = existingAppointment.quote_id;
    if (!quoteId && customer.activeAppointmentId && !existingAppointment) {
      const { data: appointmentQuote, error } = await workspaceQuery(supabase
        .from("appointments")
        .select("quote_id")
        .eq("id", customer.activeAppointmentId))
        .maybeSingle();
      assertCurrentScope();
      if (error) throw error;
      quoteId = appointmentQuote?.quote_id || undefined;
    }
    const shouldPersistQuote = options.persistQuote ?? Boolean(quoteId || cleanedQuoteItems.length);
    if (options.atomicBooking && customer.date) {
      try {
        const result = await saveAppointmentWithJobMirror(customer, quoteId, appointmentAddress, {
          items: shouldPersistQuote ? cleanedQuoteItems : undefined, alternativeSource: options.alternativeSource,
        });
        assertCurrentScope();
        return { ...result, status: customer.status };
      } catch (error: any) {
        assertCurrentScope();
        const contactState = existingCustomer ? "A meglévő ügyfél adatain nem változtattam." : "Az új ügyfél mentve.";
        throw Object.assign(new Error(`${contactState} ${error.message}`), { confirmedCustomerId: customer.id });
      }
    }
    if (shouldPersistQuote) {
      const { data, error } = await supabase.rpc("save_quote_with_items", {
        p_workspace_id: currentWorkspaceId(),
        p_quote_id: quoteId || null,
        p_customer_id: customer.id,
        p_appointment_id: customer.activeAppointmentId || null,
        p_status: normalizeStatus(customer.status || "Ajánlat elküldve"),
        p_notes: quotePricingModeToNotes(customer.quotePricingMode),
        p_items: cleanedQuoteItems.map((item) => quoteItemToRow(item, quoteId || "")),
      });
      assertCurrentScope();
      if (error) throw error;
      if (typeof data !== "string" || !data) throw new Error("Az ajánlat mentése nem adott vissza azonosítót.");
      quoteId = data;
    }

    if (customer.date) {
      const result = await saveAppointmentWithJobMirror(customer, quoteId, appointmentAddress);
      return { ...result, quoteId, status: customer.status };
    }

    if (customer.status === "Lemondva") {
      const result = await cancelAppointmentWithJobMirror(customer, customer.updatedAt || new Date().toISOString());
      return { ...result, quoteId };
    }

    return quoteId ? { quoteId } : undefined;

  }

  function startNewCustomer() {
    const now = new Date().toISOString();
    const fresh: Customer = {
      id: crypto.randomUUID(),
      name: "",
      city: "",
      postalCode: "",
      phone: "",
      email: "",
      address: "",
      source: "Kézi rögzítés",
      status: "Visszahívandó",
      need: "",
      notes: "",
      createdAt: now,
      updatedAt: now,
      quoteItems: EMPTY_QUOTE_ITEMS,
      quotePricingMode: "bundle",
      appointmentType: "installation",
    };

    setSelected(fresh);
    setQuoteItems(fresh.quoteItems);
    setScheduleDate(todayIso());
    setScheduleTime("08:00");
    setScheduleAppointmentType("installation");
    setAllowWorkResourceEdit(false);
    setReturnTarget(currentReturnTarget());
    navigateToView("lead");
  }

  function updateSelectedField(field: keyof Customer, value: string) {
    setSelected((prev) => ({ ...prev, [field]: field === "email" ? value.toLowerCase() : value }));
  }

  function updateScheduleAppointmentType(value: AppointmentType) {
    const nextType = normalizeAppointmentType(value);
    setScheduleAppointmentType(nextType);
    const slots = appointmentSlotOptions(nextType, quoteItems);
    setScheduleTime((previous) => normalizeAppointmentTimeInput(previous) || slots[0] || "08:00");
  }

  function maintenanceQuoteItemsForInstallationIds(customer: Customer, installationIds: string[]) {
    const selectedIds = new Set(canonicalMaintenanceIds(installationIds));
    const installationWorks = customerInstallationWorks(customer);
    return climateQuoteItems(installationWorks
      .filter((work) => work.activeAppointmentId && selectedIds.has(work.activeAppointmentId))
      .flatMap((work) => selectedMaintenanceQuoteItems(work.quoteItems || [], maintenanceSelectionFor(customer, work.activeAppointmentId!))));
  }

  function maintenanceInstallationSummariesForIds(customer: Customer, installationIds: string[]) {
    const selectedIds = new Set(canonicalMaintenanceIds(installationIds));
    return customerInstallationWorks(customer)
      .filter((work) => work.activeAppointmentId && selectedIds.has(work.activeAppointmentId))
      .map((work) => ({
        appointmentId: work.activeAppointmentId as string,
        date: work.date,
        time: work.time,
        address: work.address,
        quoteItems: selectedMaintenanceQuoteItems(work.quoteItems || [], maintenanceSelectionFor(customer, work.activeAppointmentId!)),
        selectedDevices: maintenanceSelectionFor(customer, work.activeAppointmentId!),
      }));
  }

  function updateMaintenanceInstallationSelection(installationId: string, devices: MaintenanceDeviceSelection[]) {
    const installationWorks = customerInstallationWorks(selected);
    const defaultIds = installationWorks.map((work) => work.activeAppointmentId).filter(Boolean) as string[];
    const current = new Set(canonicalMaintenanceIds(selected.maintenanceInstallationIds ?? defaultIds));
    if (devices.length) current.add(installationId);
    else current.delete(installationId);
    const nextIds = Array.from(current);
    const draft = { ...selected, maintenanceDeviceSelections: { ...selected.maintenanceDeviceSelections, [installationId]: devices } };
    const nextQuoteItems = maintenanceQuoteItemsForInstallationIds(draft, nextIds);
    const updated: Customer = {
      ...draft,
      maintenanceInstallationIds: nextIds,
      maintenanceInstallations: maintenanceInstallationSummariesForIds(draft, nextIds),
      quoteItems: nextQuoteItems,
      productId: nextQuoteItems[0]?.productId || undefined,
    };
    setSelected(updated);
    setQuoteItems(nextQuoteItems);
  }

  function openQuickAppointment(date: string) {
    if (quickAppointmentSavingRef.current || quickAppointmentDeliveryRef.current?.busy) return;
    setQuickAppointmentSaveWarning("");
    setQuickAppointment({
      date,
      time: "08:00",
      search: "",
      name: "",
      phone: "",
      email: "",
      postalCode: "",
      city: "",
      address: "",
      notes: "",
      quoteItems: [{ productId: "", quantity: 1 }],
      maintenanceInstallationIds: [],
      maintenanceDeviceSelections: undefined,
      sendQuoteEmail: true,
      sendAppointmentEmail: true,
    });
    setMessage("");
  }

  function updateQuickAppointment(patch: Partial<QuickAppointmentDraft>) {
    setQuickAppointment((prev) => prev ? { ...prev, ...patch } : prev);
  }

  function updateQuickAppointmentPostalCode(value: string) {
    const postalCode = normalizePostalCodeInput(value);
    const exact = uniqueSettlementByPostalCode(postalCode);
    updateQuickAppointment({
      postalCode,
      ...(exact ? { city: exact.city } : {}),
    });
  }

  function updateQuickAppointmentCity(value: string) {
    const exact = uniqueSettlementByCity(value);
    updateQuickAppointment({
      city: value,
      ...(exact ? { postalCode: exact.postalCode } : {}),
    });
  }

  function chooseQuickAppointmentType(appointmentType: AppointmentType) {
    const nextType = normalizeAppointmentType(appointmentType);
    setQuickAppointment((prev) => prev ? {
      ...prev,
      appointmentType: nextType,
      customerMode: nextType === "maintenance" ? "existing" : prev.customerMode,
      selectedCustomerId: undefined,
      search: "",
      quoteItems: nextType === "other" ? [{ productId: "", customName: "", quantity: 1, customPrice: 0, customInstallPrice: 0, isManual: true, itemType: "extra" }] : [{ productId: "", quantity: 1 }],
      maintenanceInstallationIds: [],
      maintenanceDeviceSelections: undefined,
    } : prev);
  }

  function chooseQuickAppointmentCustomerMode(customerMode: QuickAppointmentCustomerMode) {
    setQuickAppointment((prev) => prev ? {
      ...prev,
      customerMode,
      selectedCustomerId: undefined,
      search: "",
      maintenanceInstallationIds: [],
      maintenanceDeviceSelections: undefined,
    } : prev);
  }


  function quickAppointmentSelectedCustomer(draft: QuickAppointmentDraft | null = quickAppointment) {
    if (!draft?.selectedCustomerId) return undefined;
    return customers.find((customer) => customer.id === draft.selectedCustomerId);
  }

  function selectQuickAppointmentCustomer(customer: Customer) {
    const installationIds = customerInstallationWorks(customer)
      .map((work) => work.activeAppointmentId)
      .filter(Boolean) as string[];
    updateQuickAppointment({
      selectedCustomerId: customer.id,
      search: customer.name,
      maintenanceInstallationIds: installationIds,
      maintenanceDeviceSelections: undefined,
    });
  }

  function quickAppointmentQuoteItems(draft: QuickAppointmentDraft, existingCustomer?: Customer): QuoteItem[] {
    const type = normalizeAppointmentType(draft.appointmentType);
    if (type === "maintenance") {
      const selectedIds = new Set(canonicalMaintenanceIds(draft.maintenanceInstallationIds || []));
      const selectedWorks = customerInstallationWorks(existingCustomer)
        .filter((work) => work.activeAppointmentId && selectedIds.has(work.activeAppointmentId));
      return climateQuoteItems(selectedWorks.flatMap((work) => selectedMaintenanceQuoteItems(work.quoteItems || [], draft.maintenanceDeviceSelections?.[work.activeAppointmentId!])));
    }
    if (type === "survey") return existingCustomer ? cleanQuoteItems(existingCustomer.quoteItems || []) : EMPTY_QUOTE_ITEMS;
    return cleanQuoteItems(draft.quoteItems);
  }

  async function assertMaintenanceSelectionSaved(customer: Customer, items: QuoteItem[]) {
    if (normalizeAppointmentType(customer.appointmentType) !== "maintenance") return;
    if (!customer.activeAppointmentId) throw new Error("Előbb mentsd a karbantartási időpontot és a kiválasztott klímákat.");
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const assertCurrent = () => {
      if (!workspaceId || currentWorkspaceId() !== workspaceId || authUserIdRef.current !== userId
        || authLoadGenerationRef.current !== generation) throw new Error("A munkaterület megváltozott. Nyisd meg újra a munkát.");
    };
    assertCurrent();
    const { data: appointment, error: appointmentError } = await supabase.from("appointments")
      .select("quote_id").eq("workspace_id", workspaceId).eq("customer_id", customer.id)
      .eq("id", customer.activeAppointmentId).eq("appointment_type", "maintenance").maybeSingle();
    assertCurrent();
    if (appointmentError) throw appointmentError;
    if (!appointment || (customer.activeQuoteId && customer.activeQuoteId !== appointment.quote_id)) {
      throw new Error("A karbantartási időpont közben megváltozott. Nyisd meg újra a munkát.");
    }
    const { data: links, error: linkError } = await supabase.from("maintenance_appointment_items")
      .select("installation_appointment_id,selected_devices").eq("workspace_id", workspaceId)
      .eq("customer_id", customer.id).eq("maintenance_appointment_id", customer.activeAppointmentId);
    assertCurrent();
    if (linkError) throw linkError;
    let savedItems: QuoteItem[] = [];
    if (appointment.quote_id) {
      const { data, error } = await supabase.from("quote_items").select("*")
        .eq("workspace_id", workspaceId).eq("quote_id", appointment.quote_id);
      assertCurrent();
      if (error) throw error;
      savedItems = (data || []).map(quoteItemFromRow);
    }
    assertMaintenanceDeviceConsistency(customer, items, customerInstallationWorks(customer), links || [], savedItems);
  }

  async function saveMaintenanceAppointmentLinks(maintenanceCustomer: Customer, installationAppointmentIds: string[]) {
    if (!maintenanceCustomer.activeAppointmentId || !maintenanceCustomer.id) {
      throw new Error("Hiányzik a mentett karbantartási időpont azonosítója.");
    }
    const ids = canonicalMaintenanceIds(installationAppointmentIds);
    const hasDeviceSelection = ids.some(id => maintenanceSelectionFor(maintenanceCustomer, id) !== undefined);
    const { error } = await supabase.rpc(hasDeviceSelection ? "replace_maintenance_device_links" : "replace_maintenance_appointment_links", {
      p_workspace_id: currentWorkspaceId(),
      p_maintenance_appointment_id: maintenanceCustomer.activeAppointmentId,
      p_customer_id: maintenanceCustomer.id,
      ...(hasDeviceSelection ? { p_installations: ids.map(installationId => ({
        installationId, selectedDevices: maintenanceSelectionFor(maintenanceCustomer, installationId) ?? null,
      })) } : { p_installation_appointment_ids: ids }),
    });
    if (error) throw error;
  }

  async function saveQuickAppointment() {
    if (quickAppointmentSavingRef.current) return;
    if (!quickAppointment?.appointmentType) {
      setMessage("Válaszd ki, mit szeretnél rögzíteni.");
      return;
    }

    const appointmentType = normalizeAppointmentType(quickAppointment.appointmentType);
    const normalizedTime = normalizeAppointmentTimeInput(quickAppointment.time);
    if (!normalizedTime) {
      setMessage("Adj meg érvényes időpontot, például 10:00 vagy 13:30.");
      return;
    }

    const existingCustomer = quickAppointmentSelectedCustomer();
    if (quickAppointment.customerMode === "existing" && !existingCustomer) {
      setMessage("Válassz ki egy meglévő ügyfelet az időponthoz.");
      return;
    }

    if (quickAppointment.customerMode === "new" && !quickAppointment.name.trim()) {
      setMessage("Az új ügyfélhez legalább nevet adj meg.");
      return;
    }

    if (appointmentType === "installation" && !quickAppointment.quoteItems.some(item => isQuoteItemFilled(item) && item.itemType !== "extra")) {
      setMessage("Szereléshez válassz klímát.");
      return;
    }

    if ((appointmentType === "installation" || appointmentType === "other") && (!quickAppointment.quoteItems.length || quickAppointment.quoteItems.some(item => !isQuoteItemFilled(item)
      || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) < 1
      || (item.customPrice !== undefined && (item.customPrice === "" || !Number.isFinite(Number(item.customPrice)) || Number(item.customPrice) < 0))))) {
      setMessage("Töltsd ki minden tétel nevét, mennyiségét és árát, vagy távolítsd el az üres sort.", "warning");
      return;
    }
    const maintenanceIds = canonicalMaintenanceIds(quickAppointment.maintenanceInstallationIds || []);
    if (appointmentType === "maintenance" && existingCustomer
      && customerInstallationWorks(existingCustomer).length && !maintenanceIds.length) {
      setMessage("Karbantartáshoz válassz legalább egy kapcsolódó klímát.", "warning");
      return;
    }
    if (appointmentType === "maintenance" && existingCustomer
      && !maintenanceSelectionIsAvailable({ ...existingCustomer, maintenanceDeviceSelections: quickAppointment.maintenanceDeviceSelections, maintenanceInstallations: undefined }, maintenanceIds)) {
      setMessage("A kiválasztott telepítés közben megváltozott. Frissítsd az adatokat és válaszd ki újra a klímát.", "warning");
      return;
    }
    const now = new Date().toISOString();
    const quoteItemsForAppointment = quickAppointmentQuoteItems(quickAppointment, existingCustomer);
    const slotIsAvailable = appointmentTimeAvailable({
      customers: allWorkCustomers,
      date: quickAppointment.date,
      appointmentType,
      items: quoteItemsForAppointment,
      time: normalizedTime,
    });

    if (!slotIsAvailable) {
      setMessage("Ez az idősáv foglalt. Adj meg másik időpontot.");
      return;
    }

    const fingerprint = JSON.stringify([quickAppointment.name, quickAppointment.phone, quickAppointment.email,
      quickAppointment.postalCode, quickAppointment.city, quickAppointment.address]);
    const confirmedCustomer = quickAppointment.confirmedCustomer?.workspaceId === currentWorkspaceId()
      && quickAppointment.confirmedCustomer?.fingerprint === fingerprint ? quickAppointment.confirmedCustomer : undefined;
    const baseCustomer: Customer = existingCustomer || {
      id: confirmedCustomer?.id || crypto.randomUUID(),
      name: quickAppointment.name.trim(),
      city: quickAppointment.city.trim(),
      postalCode: quickAppointment.postalCode.trim(),
      phone: quickAppointment.phone.trim(),
      email: quickAppointment.email.trim().toLowerCase(),
      address: quickAppointment.address.trim(),
      source: "Naptár gyors rögzítés",
      status: "Időpont foglalva",
      need: "",
      notes: quickAppointment.notes.trim(),
      createdAt: confirmedCustomer?.createdAt || now,
      updatedAt: now,
      quoteItems: EMPTY_QUOTE_ITEMS,
      quotePricingMode: "bundle",
    };

    const customerToSave: Customer = {
      ...baseCustomer,
      name: existingCustomer ? baseCustomer.name : quickAppointment.name.trim(),
      phone: existingCustomer ? baseCustomer.phone : quickAppointment.phone.trim(),
      email: existingCustomer ? baseCustomer.email : quickAppointment.email.trim().toLowerCase(),
      postalCode: existingCustomer ? baseCustomer.postalCode : quickAppointment.postalCode.trim(),
      city: existingCustomer ? baseCustomer.city : quickAppointment.city.trim(),
      address: existingCustomer ? baseCustomer.address : quickAppointment.address.trim(),
      notes: quickAppointment.notes.trim() || baseCustomer.notes || "",
      date: quickAppointment.date,
      time: normalizedTime,
      appointmentType,
      activeAppointmentId: undefined,
      maintenanceOrigin: "own",
      maintenanceSourceName: undefined,
      activeQuoteId: undefined,
      activeWorkReportId: undefined,
      status: "Időpont foglalva",
      stockDeducted: false,
      stockDeductedAt: undefined,
      materialUsage: undefined,
      quoteItems: quoteItemsForAppointment,
      quotePricingMode: "bundle",
      productId: quoteItemsForAppointment[0]?.productId || undefined,
      maintenanceInstallationIds: appointmentType === "maintenance" ? maintenanceIds : undefined,
      maintenanceDeviceSelections: appointmentType === "maintenance" ? quickAppointment.maintenanceDeviceSelections : undefined,
      maintenanceInstallations: appointmentType === "maintenance"
        ? maintenanceInstallationSummariesForIds({ ...baseCustomer, maintenanceDeviceSelections: quickAppointment.maintenanceDeviceSelections, maintenanceInstallations: undefined }, maintenanceIds)
        : undefined,
      isFresh: true,
      appointmentBookedAt: baseCustomer.appointmentBookedAt || now,
      appointmentUpdatedAt: now,
      appointmentCancelledAt: undefined,
      updatedAt: now,
    };

    const workspaceId = currentWorkspaceId();
    const emailSelection = Object.freeze({
      quote: appointmentType === "installation" && quickAppointment.sendQuoteEmail,
      appointment: quickAppointment.sendAppointmentEmail,
    });
    quickAppointmentSavingRef.current = true;
    setQuickAppointmentSaving(true);
    let appointmentSaved = false;
    try {
      const persisted = await persistCustomerToDb(customerToSave, { atomicBooking: true });
      const savedCustomer: Customer = {
        ...customerToSave,
        status: persisted?.status || customerToSave.status,
        activeAppointmentId: persisted?.appointmentId || customerToSave.activeAppointmentId,
        activeQuoteId: persisted?.quoteId || customerToSave.activeQuoteId,
      };
      if (!savedCustomer.activeAppointmentId) throw new Error("A mentés nem adott vissza időpont-azonosítót.");
      appointmentSaved = true;
      // Once the appointment exists, later failures must never reopen creation.
      setQuickAppointment(null);
      if (appointmentType !== "maintenance") promoteCustomerWork(savedCustomer);
      setSelected(savedCustomer);
      setQuoteItems(savedCustomer.quoteItems);
      setScheduleDate(savedCustomer.date || quickAppointment.date);
      setScheduleTime(firstAppointmentTime(savedCustomer.time));
      setScheduleAppointmentType(appointmentType);
      let saveWarning = "";
      try {
        if (appointmentType !== "maintenance") {
          await logDocument(savedCustomer, appointmentBookedDocumentType(appointmentType), `${appointmentTypeLabel(appointmentType)} időpont rögzítése`, "Rögzítve", now);
        } else {
          await saveMaintenanceAppointmentLinks(savedCustomer, quickAppointment.maintenanceInstallationIds);
          promoteCustomerWork(savedCustomer);
        }
      } catch (error: any) {
        saveWarning = `Az időpont mentve, de a ${appointmentType === "maintenance" ? "kapcsolódó telepítések mentése" : "rögzítés naplózása"} nem sikerült: ${error.message}`;
        setQuickAppointmentSaveWarning(saveWarning);
      }
      const delivery = createCalendarEmailDelivery(savedCustomer, quotePayload(savedCustomer, savedCustomer.quoteItems, now), workspaceId || "", emailSelection);
      quickAppointmentDeliveryRef.current = delivery;
      setQuickAppointmentEmailPrompt(delivery);
      if (savedCustomer.id) void loadCustomerDetailData([savedCustomer.id]);
      if (delivery) await sendQuickAppointmentEmail(delivery);
      else setMessage(saveWarning || "Időpont mentve emailküldés nélkül ✅", saveWarning ? "warning" : "success");
    } catch (error: any) {
      if (workspaceId !== currentWorkspaceId()) return;
      if (!existingCustomer && workspaceId && error.confirmedCustomerId === customerToSave.id) {
        setQuickAppointment(previous => previous === quickAppointment ? { ...previous,
          confirmedCustomer: { id: customerToSave.id, workspaceId, fingerprint, createdAt: customerToSave.createdAt },
        } : previous);
      }
      setMessage(`${appointmentSaved ? "Az időpont mentve, de az emailküldés nem indult el" : "Mentési hiba"}: ${error.message}`);
    } finally {
      quickAppointmentSavingRef.current = false;
      setQuickAppointmentSaving(false);
    }
  }

  async function saveCustomerData() {
    if (!beginAction("customer-save")) return;
    const savingWorkspaceId = currentWorkspaceId();
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => savingWorkspaceId === currentWorkspaceId() && generation === authLoadGenerationRef.current;
    setMessage("Ügyféladatok mentése folyamatban...", "pending");
    const now = new Date().toISOString();
    const updated: Customer = { ...selected, updatedAt: now };
    const previous = customerEditSnapshotRef.current;
    const addressChanged = !previous || previous.address !== updated.address || previous.postalCode !== updated.postalCode || previous.city !== updated.city;
    try {
      const persisted = await persistCustomerToDb(updated, { persistCustomerAddress: addressChanged });
      if (!isCurrent()) return;
      const savedUpdated: Customer = {
        ...updated,
        status: persisted?.status || updated.status,
        ...(addressChanged ? { workAddress: updated.address, mapLatitude: undefined, mapLongitude: undefined,
          mapGeocodedAt: undefined, mapGeocodeStatus: undefined, mapGeocodeError: undefined } : {}),
        activeAppointmentId: persisted?.appointmentId || updated.activeAppointmentId,
        activeQuoteId: persisted?.quoteId || updated.activeQuoteId,
      };
      setSelected(savedUpdated);
      promoteCustomerWork(savedUpdated);
      setEditCustomer(false);
      customerEditSnapshotRef.current = null;
      clearCustomerDraft(savedUpdated.id);
      setDraftNotice(readCustomerDraft());
      if (addressChanged) {
        // A pre-save read may contain the old address. Wait for it, then request
        // a new snapshot instead of joining the existing deduplicated load.
        const pendingLoad = loadCustomersPromiseRef.current;
        if (pendingLoad) await pendingLoad.catch(() => {});
        if (!isCurrent()) return;
        const previousLoad = lastCustomerLoadRef.current;
        await loadCustomersFromDb({ background: true, preserveEditing: true });
        if (!isCurrent()) return;
        if (lastCustomerLoadRef.current === previousLoad) {
          setMessage("Ügyféladatok mentve. A térképi címadatokat most nem sikerült frissíteni; nyisd meg újra az oldalt.", "warning");
          return;
        }
        const freshLoad = lastCustomerLoadRef.current;
        const refreshed = freshLoad?.workHistory?.[savedUpdated.id]?.find((work) => work.activeAppointmentId === savedUpdated.activeAppointmentId)
          || freshLoad?.customers.find((customer) => customer.id === savedUpdated.id && customer.activeAppointmentId === savedUpdated.activeAppointmentId);
        if (refreshed) setSelected((previous) => {
          if (!isCurrent() || previous.id !== savedUpdated.id || previous.activeAppointmentId !== savedUpdated.activeAppointmentId
            || previous.address !== savedUpdated.address || previous.city !== savedUpdated.city || previous.postalCode !== savedUpdated.postalCode) return previous;
          return { ...previous, workAddress: refreshed.workAddress, appointmentUpdatedAt: refreshed.appointmentUpdatedAt,
            mapLatitude: refreshed.mapLatitude, mapLongitude: refreshed.mapLongitude, mapGeocodedAt: refreshed.mapGeocodedAt,
            mapGeocodeStatus: refreshed.mapGeocodeStatus, mapGeocodeError: refreshed.mapGeocodeError };
        });
      }
      setMessage("Ügyféladatok mentve ✅");
    } catch (error: any) {
      if (!isCurrent()) return;
      setMessage(`Mentési hiba: ${error.message}`);
    } finally {
      endAction("customer-save");
    }
  }

  function updateCustomerStatus(value: string) {
    setSelected((prev) => ({ ...prev, status: normalizeStatus(value) }));
  }

  function updateQuotePricingMode(value: QuotePricingMode) {
    setSelected((prev) => ({ ...prev, quotePricingMode: value }));
  }

  function startInstallationScheduleFromQuote() {
    if (!isInstallationAppointment(selected.appointmentType)) {
      setSelected((prev) => ({ ...prev, appointmentType: "installation", date: undefined, time: undefined,
        activeAppointmentId: undefined, activeQuoteId: undefined, activeWorkReportId: undefined,
        appointmentCancelledAt: undefined,
        maintenanceOrigin: "own", maintenanceSourceName: undefined,
        stockDeducted: false, stockDeductedAt: undefined, materialUsage: undefined }));
    }
    setScheduleAppointmentType("installation");
    setScheduleDate(todayIso());
    setScheduleTime((previous) => {
      const slots = appointmentSlotOptions("installation", quoteItems);
      return normalizeAppointmentTimeInput(previous) || slots[0] || "08:00";
    });
    navigateToView("schedule");
  }


  async function persistLegacyChecklist(customer: Customer, patch: ChecklistPatch, isCurrent: () => boolean) {
    const columns: Record<WorkChecklistItemKey, string> = {
      worksheet: "worksheet", signature: "signature", purchaseDeclaration: "purchase_declaration",
      alinInvoice: "alin_invoice", amovaInvoice: "amova_invoice", nkvh: "nkvh", docsSent: "docs_sent",
    };
    const scoped = (query: any) => query.eq("customer_id", customer.id).eq("appointment_id", customer.activeAppointmentId);
    for (let attempt = 0; attempt < 4; attempt++) {
      if (!isCurrent()) throw new Error("A bejelentkezés megváltozott.");
      const { data: row, error } = await scoped(supabase.from("work_checklists").select("*")).maybeSingle();
      if (error) throw error;
      if (!isCurrent()) throw new Error("A bejelentkezés megváltozott.");
      const completedAt = checklistCompletedAtFromRow(row);
      const fields: Record<string, boolean> = {};
      for (const key of Object.keys(patch) as WorkChecklistItemKey[]) {
        const value = patch[key];
        if (typeof value !== "boolean") continue;
        fields[columns[key]] = value;
        if (value) completedAt[key] ||= new Date().toISOString();
        else delete completedAt[key];
      }
      const changes = { ...fields, completed_at: completedAt, updated_by: user!.id };
      if (!row) {
        const inserted = await supabase.from("work_checklists").insert({
          ...changes, customer_id: customer.id, appointment_id: customer.activeAppointmentId,
        }).select("*").single();
        if (inserted.error?.code === "23505") continue;
        if (inserted.error) throw inserted.error;
        return inserted.data;
      }
      const update = scoped(supabase.from("work_checklists").update(changes));
      const matched = row.updated_at == null ? update.is("updated_at", null) : update.eq("updated_at", row.updated_at);
      const updated = await matched.select("*").maybeSingle();
      if (updated.error) throw updated.error;
      if (updated.data) return updated.data;
    }
    throw new Error("A munkalapot közben más is módosította. Frissítsd, majd próbáld újra.");
  }

  async function persistWorkChecklist(customer: Customer, patch: ChecklistPatch, isCurrent: () => boolean) {
    if (!customer.id || !user) throw new Error("A mentéshez jelentkezz be és válassz ügyfelet.");
    if (!customer.activeAppointmentId) throw new Error("Az ellenőrzőlistához mentett időpont szükséges.");
    if (!isCurrent() || authUserIdRef.current !== user.id) throw new Error("A bejelentkezés megváltozott.");
    const workspaceId = currentWorkspaceId();
    if (!workspaceId) {
      if (workspaceSchemaAvailable || !initialDataReadyRef.current) throw new Error("A mentéshez nyisd meg a munkaterületet.");
      return workChecklistFromRow(await persistLegacyChecklist(customer, patch, isCurrent));
    }
    const { data, error } = await supabase.rpc("patch_work_checklist", {
      p_workspace_id: workspaceId, p_customer_id: customer.id,
      p_appointment_id: customer.activeAppointmentId, p_patch: patch,
    });
    if (error) throw new Error(`Az ellenőrzőlista nem mentődött: ${error.message}`);
    if (!data || data.workspace_id !== workspaceId || data.customer_id !== customer.id
      || data.appointment_id !== customer.activeAppointmentId || !Number.isSafeInteger(data.checklist_revision)) {
      throw new Error("A munkalap mentéséről nem érkezett visszaigazolás.");
    }
    return workChecklistFromRow(data);
  }

  async function updateChecklistForCustomer(customer: Customer, patch: ChecklistPatch) {
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation;
    const key = workScopeKey(customer);
    const saved = await persistWorkChecklist(customer, patch, isCurrent);
    if (!isCurrent()) return;
    setWorkChecklistsByCustomer((prev) => isCurrent() && isNewerChecklist(saved, prev[key]) ? { ...prev, [key]: saved } : prev);
  }

  async function toggleChecklist(key: WorkChecklistItemKey) {
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation && selectedWorkKeyRef.current === workScopeKey(selected);
    const base = selected.id ? effectiveChecklistFor(selected) : workChecklist;
    if (key === "purchaseDeclaration" && !base.purchaseDeclaration) {
      setMessage("A nyilatkozat csak a hozzá tartozó aláírt példány mentése után lesz kész.", "warning");
      return;
    }
    if ((key === "worksheet" || key === "purchaseDeclaration") && !base.signature) {
      setMessage("A munkalap és a vásárlási nyilatkozat csak ügyfélaláírás után jelölhető elkészültként.");
      return;
    }

    try {
      await updateChecklistForCustomer(selected, { [key]: !base[key] });
      if (isCurrent()) setMessage("Ellenőrzőlista mentve ✅");
    } catch (error: any) {
      if (isCurrent()) setMessage(error.message);
    }
  }

  async function setChecklistItem(key: WorkChecklistItemKey, value: boolean) {
    const base = selected.id ? effectiveChecklistFor(selected) : workChecklist;
    if (key === "purchaseDeclaration" && value && !base.purchaseDeclaration) {
      setMessage("A nyilatkozat csak a hozzá tartozó aláírt példány mentése után lesz kész.", "warning");
      return;
    }
    if ((key === "worksheet" || key === "purchaseDeclaration") && value && !base.signature) {
      setMessage("A munkalap és a vásárlási nyilatkozat csak ügyfélaláírás után jelölhető elkészültként.");
      return;
    }

    if (selected.id) {
      await updateChecklistForCustomer(selected, { [key]: value });
    } else {
      if (base[key] === value) return;
      const completedAt: WorkChecklistCompletedAt = { ...(base.completedAt || {}) };
      if (value) completedAt[key] = completedAt[key] || new Date().toISOString();
      else delete completedAt[key];
      setWorkChecklist({ ...base, [key]: value, completedAt });
    }
  }

  async function markManualInvoice(kind: BillingInvoiceKind) {
    if (!selected.id) return;
    if (pendingActionsRef.current.has("invoice")) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setMessage("Nincs internetkapcsolat. A kézi számlázás készre jelölése nem menthető. Csatlakozz az internethez, majd próbáld újra.", "error");
      return;
    }
    const label = billingKindLabel(kind, billingUiConfig(workspaceSettings));
    if (!window.confirm(`${label}: a számlát már kiállítottad az AlinFlow-n kívül? Csak meglévő számlát jelölj készre; ez a művelet nem készít számlát.`)) return;
    if (!beginAction("invoice")) return;
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation && selectedWorkKeyRef.current === workScopeKey(selected);
    setInvoiceBusy(kind);
    setMessage("A kézi számlázás állapotának mentése...", "pending");
    try {
      if (kind === "combined") {
        await updateChecklistForCustomer(selected, { amovaInvoice: true, alinInvoice: true });
      } else {
        await setChecklistItem(kind === "device" ? "amovaInvoice" : "alinInvoice", true);
      }

      if (isCurrent()) setMessage("Kézi számlázás készre jelölve.");
    } catch (error: any) {
      if (isCurrent()) setMessage(`A kézi számlázás készre jelölése nem mentődött: ${error.message}`, "error");
    } finally {
      setInvoiceBusy(null);
      endAction("invoice");
    }
  }

  async function createInvoice(kind: BillingInvoiceKind, amountValue: string, paymentMethod: BillingPaymentMethod, sendEmail = false) {
    if (!selected.id) return;
    if (pendingActionsRef.current.has("invoice")) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setMessage("Nincs internetkapcsolat. A számlázás és az állapot mentése csak online végezhető. Csatlakozz az internethez, majd próbáld újra.", "error");
      return;
    }
    const amount = Number(String(amountValue || "").replace(/\s/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Számla készítéséhez adj meg érvényes összeget.");
      return;
    }
    const invoiceQuoteItems = cleanQuoteItems(quoteItems.length ? quoteItems : selected.quoteItems || EMPTY_QUOTE_ITEMS).map((item) => ({
      ...item,
      customName: itemName(item),
    }));
    const shouldSendEmail = Boolean(sendEmail && selected.email?.trim());

    const billingConfig = billingUiConfig(workspaceSettings);
    const label = billingKindLabel(kind, billingConfig);
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const isCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === userId
      && authLoadGenerationRef.current === generation;
    const isSelectedWork = () => isCurrent() && selectedWorkKeyRef.current === workScopeKey(selected);
    const receiptKey = `${workspaceId}:${selected.id}:${selected.activeAppointmentId}:${kind}`;
    let receipt = invoiceReceiptsRef.current.get(receiptKey);
    if (!receipt && (selected.appointmentType || "installation") === "installation" && selected.quotePricingMode === "alternatives"
      && (selected.quoteItems?.length > 1 || quoteItems.length > 1)) {
      setMessage(selected.stockDeducted
        ? "A régi ajánlat több lehetőséget tartalmaz. Egyeztesd a ténylegesen felszerelt típust a munkalappal. A kézi számla továbbra is megjelölhető."
        : "A számlázás előtt válaszd ki az elfogadott klímát az időpont szerkesztésénél.", "warning");
      return;
    }
    const confirmed = receipt || window.confirm(`${label} számla létrehozása ${ft(Math.round(amount))} összeggel, fizetési mód: ${billingPaymentMethodLabel(paymentMethod)}${shouldSendEmail ? ", emailküldéssel" : ""}?`);
    if (!confirmed) return;
    if (!beginAction("invoice")) return;
    setInvoiceBusy(kind);
    setMessage(receipt ? "Az elkészült számla állapotának mentése..." : `${label} számla készítése folyamatban...`, "pending");

    try {
      if (!receipt) {
      if (selected.appointmentType === "maintenance") await assertMaintenanceSelectionSaved(selected, invoiceQuoteItems);
      if (!isSelectedWork()) return;
      const response = await authenticatedFetch("/api/create-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          amount: Math.round(amount),
          paymentMethod,
          transferDueDays: workspaceSettings.billingSettings.transferDueDays,
          billingLabels: {
            deviceLineName: billingConfig.deviceLineName,
            laborLineName: billingConfig.laborLineName,
            maintenanceLineName: billingConfig.maintenanceLineName,
            combinedLineName: billingConfig.combinedLineName,
          },
          sendEmail: shouldSendEmail,
          customer: selected,
          quoteItems: invoiceQuoteItems,
        }),
      }, workspaceId || undefined, { userId, generation });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result?.ok !== true) throw new Error(result?.error || "A Számlázz.hu számlakészítés sikertelen.");
      const invoiceNumber = typeof result.invoiceNumber === "string" ? result.invoiceNumber.trim() : "";
      if (!invoiceNumber) throw new Error("Nem érkezett visszaigazolt számlaszám. A számlát nem jelöltük készre; ellenőrizd a Számlázz.hu-fiókban.");
        if (!isCurrent()) return;
        receipt = { invoiceNumber, emailSent: result.emailSent };
        invoiceReceiptsRef.current.set(receiptKey, receipt);
      }
      if (!isCurrent()) return;
      if (kind === "combined") {
        await updateChecklistForCustomer(selected, { amovaInvoice: true, alinInvoice: true });
      } else {
        await setChecklistItem(kind === "device" ? "amovaInvoice" : "alinInvoice", true);
      }
      if (!isCurrent()) return;
      invoiceReceiptsRef.current.delete(receiptKey);
      if (isSelectedWork()) setMessage(`${label} számla elkészült ✅${receipt.invoiceNumber ? ` Számlaszám: ${receipt.invoiceNumber}` : ""}${receipt.emailSent ? " Emailben elküldve." : ""}`);
    } catch (error: any) {
      if (isSelectedWork()) setMessage(receipt ? `A számla elkészült${receipt.invoiceNumber ? ` (${receipt.invoiceNumber})` : ""}, de az ellenőrzőlista mentése nem sikerült: ${error.message} Újrapróbáláskor csak az állapotot mentjük.`
        : `Számlázási hiba: ${error.message}`, receipt ? "warning" : "error");
    } finally {
      setInvoiceBusy(null);
      endAction("invoice");
    }
  }

  async function saveCustomer(nextView: View = "quote") {
    if (!beginAction("customer-save")) return;
    const now = new Date().toISOString();

    const customerToSave: Customer = {
      ...selected,
      source: selected.source || "Kézi rögzítés",
      status: normalizeStatus(selected.status || "Visszahívandó"),
      createdAt: selected.createdAt || now,
      updatedAt: now,
      quoteItems: quoteItems.length ? quoteItems : EMPTY_QUOTE_ITEMS,
    };

    setMessage("Ügyfél mentése folyamatban...", "pending");
    try {
      const persisted = await persistCustomerToDb(customerToSave, { persistQuote: true, persistCustomerAddress: true });
      const saved = { ...customerToSave, status: persisted?.status || customerToSave.status, activeQuoteId: persisted?.quoteId || customerToSave.activeQuoteId,
        activeAppointmentId: persisted?.appointmentId || customerToSave.activeAppointmentId };
      setSelected(saved);
      setCustomers((prev) => sortCustomersByCreatedAtDesc([saved, ...prev.filter((customer) => customer.id !== saved.id)]));
      if (saved.activeAppointmentId && saved.date) updateWorkHistory(saved);
      clearCustomerDraft(customerToSave.id);
      setDraftNotice(readCustomerDraft());
      setMessage("Ügyfél mentve ✅");
      navigateToView(nextView);
    } catch (error: any) {
      setMessage(`Mentési hiba: ${error.message}`);
    } finally {
      endAction("customer-save");
    }
  }

  function setCustomerEditMode(editing: boolean) {
    if (editing) customerEditSnapshotRef.current = { ...selected };
    else {
      const previous = customerEditSnapshotRef.current;
      if (previous?.id === selected.id && previous.activeAppointmentId === selected.activeAppointmentId) {
        setSelected((current) => ({ ...current, name: previous.name, phone: previous.phone, email: previous.email,
          postalCode: previous.postalCode, city: previous.city, address: previous.address,
          need: previous.need, notes: previous.notes }));
      }
      customerEditSnapshotRef.current = null;
    }
    setEditCustomer(editing);
  }

  async function saveCustomerAndScheduleSurvey() {
    if (!beginAction("customer-save")) return;
    const now = new Date().toISOString();
    const customerToSave: Customer = {
      ...selected,
      source: selected.source || "Kézi rögzítés",
      status: normalizeStatus(selected.status || "Visszahívandó"),
      createdAt: selected.createdAt || now,
      updatedAt: now,
      appointmentType: "survey",
      quoteItems: EMPTY_QUOTE_ITEMS,
      productId: undefined,
    };

    setMessage("Ügyfél mentése folyamatban...", "pending");
    try {
      await persistCustomerToDb(customerToSave, { persistQuote: false, persistCustomerAddress: true });
      setSelected(customerToSave);
      setQuoteItems(EMPTY_QUOTE_ITEMS);
      setScheduleAppointmentType("survey");
      setScheduleDate(todayIso());
      setScheduleTime("08:00");
      setSendAppointmentNotice(true);
      setCustomers((prev) => sortCustomersByCreatedAtDesc([customerToSave, ...prev.filter((customer) => customer.id !== customerToSave.id)]));
      clearCustomerDraft(customerToSave.id);
      setDraftNotice(readCustomerDraft());
      setMessage("Felmérési időpont választható ✅");
      navigateToView("schedule");
    } catch (error: any) {
      setMessage(`Mentési hiba: ${error.message}`);
    } finally {
      endAction("customer-save");
    }
  }

  async function saveCustomerOnly() {
    if (!beginAction("customer-save")) return;
    const now = new Date().toISOString();
    const customerToSave: Customer = {
      ...selected,
      source: selected.source || "Kézi rögzítés",
      status: normalizeStatus(selected.status || "Visszahívandó"),
      createdAt: selected.createdAt || now,
      updatedAt: now,
      quoteItems: quoteItems.length ? quoteItems : EMPTY_QUOTE_ITEMS,
    };

    setMessage("Ügyféladatok mentése folyamatban...", "pending");
    try {
      const persisted = await persistCustomerToDb(customerToSave, { persistQuote: false, persistCustomerAddress: true });
      const saved = { ...customerToSave, status: persisted?.status || customerToSave.status, activeQuoteId: persisted?.quoteId || customerToSave.activeQuoteId,
        activeAppointmentId: persisted?.appointmentId || customerToSave.activeAppointmentId };
      setSelected(saved);
      setCustomers((prev) => sortCustomersByCreatedAtDesc([saved, ...prev.filter((customer) => customer.id !== saved.id)]));
      if (saved.activeAppointmentId && saved.date) updateWorkHistory(saved);
      setMessage("Ügyféladatok mentve ✅");
      clearCustomerDraft(customerToSave.id);
      setDraftNotice(readCustomerDraft());
      returnToLastMenu();
    } catch (error: any) {
      setMessage(`Mentési hiba: ${error.message}`);
    } finally {
      endAction("customer-save");
    }
  }


  async function deleteCustomer(customer: Customer, options: { stayOnMap?: boolean } = {}): Promise<boolean> {
    if (!customer?.id) return false;
    const workspaceId = currentWorkspaceId();
    const actionKey = `customer-delete:${workspaceId || "none"}:${customer.id}`;
    if (!beginAction(actionKey)) return false;

    try {
      const confirmed = window.confirm(`Biztosan törlöd ezt az ügyfelet / érdeklődőt?\n\n${customer.name || "Névtelen ügyfél"}\n\nEz a művelet véglegesen eltávolítja az ügyfelet és a hozzá tartozó időpontot / ajánlatot.`);
      if (!confirmed) return false;
      setMessage("Ügyfél törlése folyamatban...", "pending");

      if (!workspaceId) throw new Error("Az ügyfél törléséhez válassz munkaterületet.");
      // Check photo retention and delete the customer graph in one transaction.
      // A rejected deletion must not remove the customer's documents first.
      const { error: customerDeleteError } = await supabase.rpc("delete_customer_preserving_photos", {
        p_customer_id: customer.id,
        p_workspace_id: workspaceId,
      });
      if (customerDeleteError) throw customerDeleteError;
      if (currentWorkspaceId() !== workspaceId) return false;

      setCustomers((prev) => prev.filter((item) => item.id !== customer.id));
      setDocumentsByCustomer((prev) => {
        const next = { ...prev };
        delete next[customer.id];
        return next;
      });
      setWorkReportsByCustomer((prev) => {
        const next = { ...prev };
        delete next[customer.id];
        return next;
      });
      setWorkChecklistsByCustomer((prev) => {
        const next = { ...prev };
        delete next[customer.id];
        return next;
      });

      if (selectedCustomerIdRef.current === customer.id) {
        setSelected(EMPTY_CUSTOMER);
        setQuoteItems(EMPTY_QUOTE_ITEMS);
        if (!options.stayOnMap) returnToLastMenu();
      }

      clearCustomerDraft(customer.id);
      setMessage("Ügyfél törölve ✅");
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(`Törlési hiba: ${error.message}`);
      return false;
    } finally {
      endAction(actionKey);
    }
    return true;
  }
  function step(d:number) {
    setCalDate(current => stepCalendarDate(current, mode, d));
  }
  function addExtraQuoteItem() { setQuoteItems(prev=>[...prev, { productId: "", customName: "", customPrice: 0, customInstallPrice: 0, quantity: 1, isManual: true, itemType: "extra" }]); }
  async function saveSchedule(choiceIndex?: number) {
    if (pendingActionsRef.current.has("schedule-save")) return;
    const typeChanged = normalizeAppointmentType(selected.appointmentType) !== normalizedScheduleAppointmentType;
    const wasExistingSchedule = Boolean(selected.date) && !typeChanged;
    const slotToValidate = normalizeAppointmentTimeInput(scheduleTime);
    if (!slotToValidate) {
      setMessage("Adj meg érvényes időpontot, például 10:00 vagy 13:30.");
      return;
    }
    const maintenanceWorksForSchedule = normalizedScheduleAppointmentType === "maintenance" ? customerInstallationWorks(selected) : [];
    const maintenanceInstallationIds = normalizedScheduleAppointmentType === "maintenance"
      ? canonicalMaintenanceIds(selected.maintenanceInstallationIds ?? (maintenanceWorksForSchedule.map((work) => work.activeAppointmentId).filter(Boolean) as string[]))
      : undefined;
    if (maintenanceInstallationIds && !maintenanceSelectionIsAvailable(selected, maintenanceInstallationIds)) {
      setMessage("A kiválasztott telepítés közben megváltozott. Frissítsd az adatokat és válaszd ki újra a klímát.", "warning");
      return;
    }
    if (normalizedScheduleAppointmentType === "maintenance" && maintenanceWorksForSchedule.length && !maintenanceInstallationIds?.length) {
      setMessage("Karbantartáshoz válassz legalább egy kapcsolódó klímát.");
      return;
    }
    const selectedMaintenanceQuoteItems = normalizedScheduleAppointmentType === "maintenance" && maintenanceInstallationIds?.length
      ? maintenanceQuoteItemsForInstallationIds(selected, maintenanceInstallationIds)
      : EMPTY_QUOTE_ITEMS;
    const sourceItems = cleanQuoteItems(quoteItems);
    const needsChoice = normalizedScheduleAppointmentType === "installation" && selected.quotePricingMode === "alternatives"
      && !selected.stockDeducted && sourceItems.length > 1;
    const choice = needsChoice ? acceptedInstallationItem(quoteItems, choiceIndex) : undefined;
    if (needsChoice && !choice) {
      setMessage("Válaszd ki az elfogadott klímát, és ellenőrizd a darabszámot és az árat.", "warning");
      return;
    }
    const scheduledQuoteItems = selectedMaintenanceQuoteItems.length ? selectedMaintenanceQuoteItems : choice ? [choice] : sourceItems;
    if (normalizedScheduleAppointmentType === "installation" && !climateQuoteItems(scheduledQuoteItems).length) {
      setMessage("Szerelési időponthoz válassz legalább egy klímát.", "warning");
      return;
    }
    if (normalizedScheduleAppointmentType === "other" && (!quoteItems.length || quoteItems.some(item => !isQuoteItemFilled(item) || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) < 1 || item.customPrice === "" || !Number.isFinite(Number(item.customPrice)) || Number(item.customPrice) < 0))) {
      setMessage("Töltsd ki a munka megnevezését, mennyiségét és díját.", "warning");
      return;
    }
    const slotIsAvailable = appointmentTimeAvailable({
      customers: allWorkCustomers,
      date: scheduleDate,
      appointmentType: normalizedScheduleAppointmentType,
      items: scheduledQuoteItems,
      selectedCustomerId: selected.id,
      selectedAppointmentId: typeChanged ? undefined : selected.activeAppointmentId,
      time: slotToValidate,
    });
    if (!slotIsAvailable) {
      setMessage("Ez az idősáv közben foglalt lett. Adj meg másik időpontot.");
      return;
    }

    const appointmentBookedAt = new Date().toISOString();
    const sourceQuoteReceipt = normalizedScheduleAppointmentType === "installation" && !typeChanged
      && selected.activeQuoteId && selected.quoteReceiptScope?.quoteId === selected.activeQuoteId
      ? quoteDocumentFor(selected) : undefined;
    const sourceQuoteSentAt = sourceQuoteReceipt && !sourceQuoteReceipt.appointmentId
      ? sentDocumentTimestamp(sourceQuoteReceipt) : undefined;
    const updated:Customer = {
      ...selected,
      date:scheduleDate,
      time:slotToValidate,
      appointmentType: normalizedScheduleAppointmentType,
      activeAppointmentId: typeChanged ? undefined : selected.activeAppointmentId,
      maintenanceOrigin: typeChanged || !selected.activeAppointmentId ? "own" : selected.maintenanceOrigin,
      maintenanceSourceName: typeChanged || !selected.activeAppointmentId ? undefined : selected.maintenanceSourceName,
      activeQuoteId: typeChanged ? undefined : selected.activeQuoteId,
      activeWorkReportId: typeChanged ? undefined : selected.activeWorkReportId,
      stockDeducted: typeChanged ? false : selected.stockDeducted,
      stockDeductedAt: typeChanged ? undefined : selected.stockDeductedAt,
      materialUsage: typeChanged ? undefined : selected.materialUsage,
      status: !typeChanged && selected.stockDeducted ? selected.status : "Időpont foglalva",
      quoteItems: scheduledQuoteItems,
      ...(choice ? { quotePricingMode: "bundle" as const, quoteReceiptScope: undefined, quoteSentAt: undefined } : {}),
      productId: scheduledQuoteItems[0]?.productId || undefined,
      maintenanceInstallationIds,
      maintenanceDeviceSelections: normalizedScheduleAppointmentType === "maintenance" ? selected.maintenanceDeviceSelections : undefined,
      maintenanceInstallations: normalizedScheduleAppointmentType === "maintenance" && maintenanceInstallationIds?.length
        ? maintenanceInstallationSummariesForIds(selected, maintenanceInstallationIds)
        : undefined,
      isFresh:true,
      appointmentBookedAt: selected.appointmentBookedAt || appointmentBookedAt,
      appointmentUpdatedAt: appointmentBookedAt,
      appointmentCancelledAt: undefined,
      updatedAt: appointmentBookedAt,
    };
    if (!beginAction("schedule-save")) return;
    setMessage("Időpont mentése folyamatban...", "pending");
    let appointmentSaved = false;
    try {
      const persisted = await persistCustomerToDb(updated, { atomicBooking: true, alternativeSource: choice ? {
        items: sourceItems,
        saveOriginal: typeChanged || !selected.activeQuoteId || JSON.stringify(cleanQuoteItems(selected.quoteItems)) !== JSON.stringify(sourceItems),
      } : undefined });
      const savedUpdated: Customer = {
        ...updated,
        status: persisted?.status || updated.status,
        activeAppointmentId: persisted?.appointmentId || updated.activeAppointmentId,
        activeQuoteId: persisted?.quoteId || updated.activeQuoteId,
      };
      const carryQuoteReceipt = Boolean(sourceQuoteSentAt && selected.activeQuoteId === savedUpdated.activeQuoteId && savedUpdated.activeAppointmentId);
      if (carryQuoteReceipt && selected.quoteReceiptScope) {
        savedUpdated.quoteReceiptScope = { ...selected.quoteReceiptScope, appointmentId: savedUpdated.activeAppointmentId };
      }
      appointmentSaved = true;
      if (normalizeAppointmentType(savedUpdated.appointmentType) !== "maintenance") promoteCustomerWork(savedUpdated);
      setSelected(savedUpdated);
      if (choice) setQuoteItems(savedUpdated.quoteItems);
      if (carryQuoteReceipt) {
        // Retain the lead receipt and its original send time in the new work scope.
        await logDocument(savedUpdated, "quote_email", "Ajánlat email", "Elküldve", sourceQuoteSentAt);
      }
      if (normalizeAppointmentType(savedUpdated.appointmentType) !== "maintenance") {
        await logDocument(savedUpdated, appointmentBookedDocumentType(savedUpdated.appointmentType), `${appointmentTypeLabel(savedUpdated.appointmentType)} időpont rögzítése`, "Rögzítve", appointmentBookedAt);
      } else {
        await saveMaintenanceAppointmentLinks(savedUpdated, savedUpdated.maintenanceInstallationIds || []);
        promoteCustomerWork(savedUpdated);
      }
      maintenanceReturnRef.current = null;
      let emailFailed = false;
      if (sendAppointmentNotice) {
        const sent = await sendAppointmentEmailFor(savedUpdated, "Az időpont mentve. ");
        emailFailed = !sent;
        if (sent) setMessage(wasExistingSchedule ? "Időpont módosítva és tájékoztató email elküldve ✅" : "Időpont mentve és tájékoztató email elküldve ✅");
      } else {
        setMessage(wasExistingSchedule ? "Időpont módosítva ✅ Email nem ment ki." : "Időpont mentve a naptárba ✅ Email nem ment ki.");
      }

      clearCustomerDraft(savedUpdated.id);
      setDraftNotice(readCustomerDraft());
      replaceView(wasExistingSchedule || emailFailed ? "work" : "dashboard");
    } catch (error: any) {
      setMessage(appointmentSaved ? `Az időpont mentve, de a kapcsolódó adatok mentése nem sikerült: ${error.message} A mentés újrapróbálható, az időpontot nem kell újra létrehozni.`
        : `Mentési hiba: ${error.message}`, appointmentSaved ? "warning" : "error");
    } finally {
      endAction("schedule-save");
    }
  }

  async function saveWorkChanges() {
    if ((selected.appointmentType || "installation") === "installation" && selected.quotePricingMode === "alternatives"
      && selected.quoteItems?.length > 1 && JSON.stringify(quoteItems) !== JSON.stringify(selected.quoteItems)) {
      setMessage(selected.stockDeducted
        ? "A korábbi alternatív ajánlatot megőriztük. A már levont készletet és a munkalapot külön ellenőrizd."
        : "Az eredeti ajánlat megmaradt. Az elfogadott klímát az Időpont módosítása gombbal válaszd ki.", "error");
      return;
    }
    if (workResourceEditLocked && !allowWorkResourceEdit) {
      setMessage("A szerelés készre jelölése után a klímák és anyagok csak a Módosítás engedélyezése gombbal szerkeszthetők.");
      return;
    }

    if (normalizeAppointmentType(selected.appointmentType) === "other" && selected.status === "Lemondva") { setMessage("A lemondott munkát előbb állítsd vissza.", "warning"); return; }
    const updatedQuoteItems = cleanQuoteItems(quoteItems);
    const isService = normalizeAppointmentType(selected.appointmentType) === "other";
    if (isService && (!quoteItems.length || quoteItems.some(item => !isQuoteItemFilled(item) || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) < 1 || item.customPrice === "" || !Number.isFinite(Number(item.customPrice)) || Number(item.customPrice) < 0))) {
      setMessage("Add meg a munka tételeit és a mennyiségeket.");
      return;
    }
    const updatedTime = firstAppointmentTime(selected.time || scheduleTime || "08:00");
    const changedAt = new Date().toISOString();
    const updated: Customer = {
      ...selected,
      quoteItems: updatedQuoteItems,
      materialUsage: isService ? selected.materialUsage : { materials, overrides: materialOverrides },
      productId: updatedQuoteItems[0]?.productId || selected.productId,
      time: updatedTime,
      status: selected.status || "Időpont foglalva",
      isFresh: true,
      updatedAt: changedAt,
    };

    if (!beginAction("work-save")) return;
    setMessage(isService ? "Munka tételeinek mentése..." : "Klímák és anyagok mentése folyamatban...", "pending");
    try {
      ensureAppointmentDurationAvailable(updated);
      if (!isService) stockMaterialQuantities(updatedQuoteItems, updated.materialUsage);
      const persisted = await persistCustomerToDb(updated);
      const savedUpdated: Customer = {
        ...updated,
        status: persisted?.status || updated.status,
        activeAppointmentId: persisted?.appointmentId || updated.activeAppointmentId,
        activeQuoteId: persisted?.quoteId || updated.activeQuoteId,
      };
      setSelected(savedUpdated);
      promoteCustomerWork(savedUpdated);
      setAllowWorkResourceEdit(false);
      clearCustomerDraft(savedUpdated.id);
      setDraftNotice(readCustomerDraft());
      setMessage(isService ? "Munka tételei módosítva ✅" : "Időponthoz tartozó klímák és anyagok módosítva ✅");
      replaceView("work");
    } catch (error: any) {
      setMessage(`Mentési hiba: ${error.message}`);
    } finally {
      endAction("work-save");
    }
  }

  function perClimateMaterialAmount(materialName: string) {
    const perClimate: Record<string, number> = {
      "Alukasírozott rézcső": 3,
      "450-es konzol": 1,
      "550-es konzol": 0,
      "Rezgéscsillapító": 1,
      "3×1,5 gumikábel": 5,
      "5×1,5 gumikábel": 2.5,
      "160-as csavar": 4,
    };
    return perClimate[materialName] ?? 0;
  }

  function stockErrorMessage() {
    if (selected.stockDeducted) return "";
    if (inventoryRead.phase !== "ready") return "Nincs friss készletadat. A lezárás előtt frissítsd a Raktárat.";
    if (selected.quotePricingMode === "alternatives" && (selected.quoteItems.length > 1 || quoteItems.length > 1)) {
      return "A lezárás előtt válaszd ki az elfogadott klímát az időpont szerkesztésénél.";
    }

    const neededByProduct = cleanQuoteItems(quoteItems).reduce((map, item) => {
      if (item.itemType === "extra" || !isKnownProductId(item.productId)) return map;
      map.set(item.productId, (map.get(item.productId) || 0) + itemQuantity(item));
      return map;
    }, new Map<string, number>());

    for (const [productId, needed] of neededByProduct) {
      const otherReserved = reservedForProduct(productId, selected.activeAppointmentId || selected.id);
      const available = stockOf(productId);
      if (needed + otherReserved > available) {
        const p = prod(productId);
        return `Nem zárható le: ${p.name} készlethiányos. Raktáron: ${available} db, más munkákhoz lefoglalva: ${otherReserved} db, ehhez az időponthoz szükséges: ${needed} db.`;
      }
    }

    const shortageMaterial = materialInventory.find((item: any) => {
      const needed = usedMaterialAmountForStock(item.name);
      if (needed <= 0) return false;
      return needed + materialReserved(item.name, selected.activeAppointmentId || selected.id) > item.stock;
    });
    if (shortageMaterial) {
      const used = usedMaterialAmountForStock(shortageMaterial.name);
      const otherReserved = materialReserved(shortageMaterial.name, selected.activeAppointmentId || selected.id);
      return `Nem zárható le: ${shortageMaterial.name} készlethiányos. Raktáron: ${shortageMaterial.stock} ${shortageMaterial.unit}, más munkákhoz lefoglalva: ${otherReserved} ${shortageMaterial.unit}, ehhez az időponthoz szükséges: ${used} ${shortageMaterial.unit}.`;
    }

    return "";
  }

  async function completeInstallation(status: Customer["status"]): Promise<Customer> {
    if (!selected.stockDeducted && inventoryRead.phase !== "ready") throw new Error("Nincs friss készletadat.");
    if (!selected.stockDeducted && selected.quotePricingMode === "alternatives" && (selected.quoteItems.length > 1 || quoteItems.length > 1)) {
      throw new Error("Készletlevonás előtt válaszd ki az elfogadott klímát.");
    }
    const materialUsage = { materials, overrides: materialOverrides };
    const quantities = stockMaterialQuantities(quoteItems, materialUsage);
    const draft = { ...selected, quoteItems: cleanQuoteItems(quoteItems), materialUsage };
    const persisted = await persistCustomerToDb(draft);
    const appointmentId = persisted?.appointmentId || draft.activeAppointmentId;
    if (!appointmentId) throw new Error("A lezáráshoz mentett időpont szükséges.");
    const { data, error } = await supabase.rpc("complete_installation", {
      p_appointment_id: appointmentId,
      p_workspace_id: currentWorkspaceId(),
      p_status: status,
      p_material_usage: materialUsage,
      p_material_quantities: quantities,
    });
    if (error) throw error;
    const result = Array.isArray(data) ? data[0] : data;
    if (!result?.stock_deducted_at) throw new Error("A lezárás nem igazolta a készletlevonást. Frissítsd az adatokat.");
    const saved: Customer = { ...draft, activeAppointmentId: appointmentId,
      activeQuoteId: persisted?.quoteId || draft.activeQuoteId,
      status: result.status, stockDeducted: true, stockDeductedAt: result.stock_deducted_at,
      isFresh: false, updatedAt: new Date().toISOString() };
    setSelected(saved);
    promoteCustomerWork(saved);
    await loadInventoryFromDb(products);
    return saved;
  }


  async function markInstallationDone() {
    const currentAppointmentType = normalizeAppointmentType(selected.appointmentType);

    if (currentAppointmentType === "survey") {
      const changedAt = new Date().toISOString();
      const updated: Customer = {
        ...selected,
        quoteItems: quoteItems.length ? quoteItems : selected.quoteItems || EMPTY_QUOTE_ITEMS,
        isFresh: true,
        updatedAt: changedAt,
      };

      try {
        await persistCustomerToDb(updated);
        await logDocument(updated, "survey_done", "Felmérés megtörtént", "Kész", changedAt);
        setSelected(updated);
        promoteCustomerWork(updated);
        setAllowWorkResourceEdit(false);
        setScheduleAppointmentType("installation");
        setScheduleTime("08:00");
        setMessage("Felmérés kész ✅ Következhet az árajánlat.");
        navigateToView("quote");
      } catch (error: any) {
        setMessage(`Mentési hiba: ${error.message}`);
      }
      return;
    }

    if (currentAppointmentType === "maintenance") {
      const maintenanceReport = savedReportFor(selected, "maintenance");
      if (!maintenanceReport?.id || !hasValidWorkReportSignature(maintenanceReport)) {
        setMessage("Karbantartás lezárása előtt készítsd el és írasd alá a karbantartási munkalapot.");
        return;
      }
      if (workspaceSettings.documentSettings.privacyNotice?.enabled
          && !privacyNoticeMatchesWorkReportSignature(maintenanceReport.privacyNotice, maintenanceReport)) {
        setMessage("Karbantartás lezárása előtt az adatkezelési tájékoztatót is olvassa el és írja alá az ügyfél a munkalap mellett.");
        return;
      }

      const changedAt = new Date().toISOString();
      const updated: Customer = {
        ...selected,
        quoteItems,
        status: "Lezárva",
        isFresh: false,
        stockDeducted: selected.stockDeducted,
        updatedAt: changedAt,
      };

      try {
        await assertMaintenanceSelectionSaved(selected, quoteItems);
        await persistCustomerToDb(updated);
        await logDocument(updated, "maintenance_done", "Karbantartás lezárva", "Kész", changedAt);
        setSelected(updated);
        updateWorkHistory(updated);
        setAllowWorkResourceEdit(false);
        setMessage("Karbantartás lezárva ✅ Visszanézhető a Lezárt / lemondott ügyfelek között.");
        replaceView("work");
      } catch (error: any) {
        setMessage(`Mentési hiba: ${error.message}`);
      }
      return;
    }

    if (currentAppointmentType === "other") {
      if (selected.status === "Lemondva") { setMessage("A lemondott munkát előbb állítsd vissza.", "warning"); return; }
      const serviceReport = savedReportFor(selected, "other");
      if (!serviceReport?.id || !hasValidWorkReportSignature(serviceReport)) {
        setMessage("A munka lezárása előtt készítsd el és írasd alá a munkalapot.");
        return;
      }
      if (workspaceSettings.documentSettings.privacyNotice?.enabled
          && !privacyNoticeMatchesWorkReportSignature(serviceReport.privacyNotice, serviceReport)) {
        setMessage("A munka lezárása előtt az adatkezelési tájékoztatót is írja alá az ügyfél a munkalap mellett.");
        return;
      }
      if (!beginAction("service-close")) return;
      const changedAt = new Date().toISOString();
      const updated: Customer = { ...selected, quoteItems, status: "Lezárva", isFresh: false, updatedAt: changedAt };
      try {
        await persistCustomerToDb(updated);
        await logDocument(updated, "work_closed", "Munka lezárva", "Lezárva", changedAt);
        setSelected(updated);
        promoteCustomerWork(updated);
        setAllowWorkResourceEdit(false);
        setMessage("Munka lezárva ✅");
        replaceView("work");
      } catch (error: any) {
        setMessage(`Mentési hiba: ${error.message}`);
      } finally {
        endAction("service-close");
      }
      return;
    }

    const isInstallation = isInstallationAppointment(currentAppointmentType);
    const error = isInstallation ? stockErrorMessage() : "";
    if (error) {
      setMessage(error);
      return;
    }

    const changedAt = new Date().toISOString();
    const updated: Customer = {
      ...selected,
      quoteItems,
      status: "Szerelés kész – admin folyamatban",
      isFresh: false,
      stockDeducted: isInstallation ? true : selected.stockDeducted,
      updatedAt: changedAt,
    };

    try {
      await completeInstallation(updated.status);
      setAllowWorkResourceEdit(false);
      setMessage(`${appointmentTypeLabel(updated.appointmentType)} kész ✅ Admin még folyamatban.`);
      replaceView("work");
    } catch (error: any) {
      setMessage(`Mentési hiba: ${error.message}`);
    }
  }

  async function closeWork(sendThankYouEmail: boolean) {
    const isInstallation = isInstallationAppointment(selected.appointmentType);
    const error = isInstallation ? stockErrorMessage() : "";
    if (error) {
      setMessage(error);
      return;
    }

    if (!checklistReady) {
      setMessage(`Nem zárható teljesen. Hiányzik: ${missingChecklist.join(", ")}.`);
      return;
    }

    const changedAt = new Date().toISOString();
    const updated: Customer = {
      ...selected,
      quoteItems,
      status: "Lezárva",
      isFresh: false,
      stockDeducted: isInstallation ? true : selected.stockDeducted,
      updatedAt: changedAt,
    };

    let completedInstallation: Customer | undefined;
    try {
      if (isInstallation) {
        completedInstallation = await completeInstallation(updated.status);
      } else {
        await persistCustomerToDb(updated);
        await logDocument(updated, "work_closed", "Teljes lezárás", "Lezárva", changedAt);
        setSelected(updated);
        promoteCustomerWork(updated);
      }
      setAllowWorkResourceEdit(false);
      setMessage(`Munka teljesen lezárva ✅ A naptárban sötétzöld lezárt munkaként megmarad.${isInstallation && !sendThankYouEmail ? " Köszönő email nem indult." : ""}`);
      returnToLastMenu();
    } catch (error: any) {
      setMessage(`Mentési hiba: ${error.message}`);
      return;
    }
    // Email failure cannot roll back or be confused with a successful closure.
    // The server persists one delivery per installation, including safe retries.
    if (completedInstallation && sendThankYouEmail) await sendThankYouEmailFor(completedInstallation, true);
  }

  async function cancelAppointment() {
    const customer = selected;
    const workspaceId = currentWorkspaceId();
    const changedAt = new Date().toISOString();
    const currentAppointmentType = normalizeAppointmentType(customer.appointmentType);

    try {
      await cancelAppointmentWithJobMirror(customer, changedAt);
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(`Időpont lemondási hiba: ${error.message}`);
      return;
    }
    if (currentWorkspaceId() !== workspaceId) return;

    if (currentAppointmentType === "other") {
      const cancelledWork: Customer = { ...customer, status: "Lemondva", isFresh: false, updatedAt: changedAt };
      setSelected(cancelledWork);
      updateWorkHistory(cancelledWork);
      setAllowWorkResourceEdit(false);
      setMessage("Az időpont lemondva ✅ A korábbi munkák megmaradtak.");
      replaceView("work");
      return;
    }

    if (currentAppointmentType === "maintenance") {
      const cancelledMaintenance: Customer = { ...customer, status: "Lemondva", isFresh: false, updatedAt: changedAt };
      const fallbackInstallation = installationWorkAfterMaintenanceCancellation(customer);
      const nextSelected: Customer = fallbackInstallation ? {
        ...customer,
        ...fallbackInstallation,
        id: customer.id,
        name: customer.name || fallbackInstallation.name,
        phone: customer.phone || fallbackInstallation.phone,
        email: customer.email || fallbackInstallation.email,
        postalCode: customer.postalCode || fallbackInstallation.postalCode,
        city: customer.city || fallbackInstallation.city,
        address: fallbackInstallation.address || customer.address,
      } : {
        ...customer,
        date: undefined,
        time: undefined,
        appointmentType: "installation",
        activeAppointmentId: undefined,
        maintenanceOrigin: "own",
        maintenanceSourceName: undefined,
        activeQuoteId: undefined,
        activeWorkReportId: undefined,
        quoteItems: EMPTY_QUOTE_ITEMS,
        status: "Visszahívandó",
        isFresh: true,
        updatedAt: changedAt,
      };
      updateWorkHistory(cancelledMaintenance);
      setSelected(nextSelected);
      setQuoteItems(nextSelected.quoteItems || EMPTY_QUOTE_ITEMS);
      setScheduleAppointmentType(normalizeAppointmentType(nextSelected.appointmentType));
      setScheduleDate(nextSelected.date || todayIso());
      setScheduleTime(firstAppointmentTime(nextSelected.time || "08:00"));
      setAllowWorkResourceEdit(false);
      if (fallbackInstallation) {
        setCustomers(prev => prev.map(c => c.id === nextSelected.id ? nextSelected : c));
      }

      let logWarning = "";
      try {
        await logDocument(customer, maintenanceCancellationDocumentType(customer, changedAt), maintenanceCancellationTitle(customer), "Lemondva", changedAt);
      } catch (error: any) {
        logWarning = `A karbantartási időpont lemondva, de a lemondás naplózása nem sikerült: ${error.message}. A klímaszerelés és a korábbi dokumentumok megmaradtak.`;
      }
      if (currentWorkspaceId() !== workspaceId) return;
      setMessage(logWarning || "Karbantartási időpont lemondva ✅ A klímaszerelés és a korábbi dokumentumok megmaradtak.", logWarning ? "warning" : "success");
      replaceView("work");
      return;
    }

    const updated: Customer = {
      ...customer,
      date: undefined,
      time: undefined,
      status: "Lemondva",
      isFresh: false,
      updatedAt: changedAt,
    };

    setSelected(updated);
    promoteCustomerWork(updated);
    let statusWarning = "";
    try {
      let query = supabase.from("customers")
        .update({ status: "Lemondva", updated_at: changedAt })
        .eq("id", customer.id);
      if (workspaceId) query = query.eq("workspace_id", workspaceId);
      const { data, error } = await query.select("id").maybeSingle();
      if (error) throw error;
      if (data?.id !== customer.id) throw new Error("Az ügyfél állapota nem frissült.");
    } catch (error: any) {
      statusWarning = `Az időpont lemondva, a foglalás felszabadult, de az ügyfél állapotának frissítése nem sikerült: ${error.message}. Frissítsd az adatokat.`;
    }
    if (currentWorkspaceId() !== workspaceId) return;
    setMessage(statusWarning || "Időpont törölve / lemondva ✅ A foglalás felszabadult.", statusWarning ? "warning" : "success");
    returnToLastMenu();
  }
  async function restoreArchivedCustomer(customer: Customer) {
    const changedAt = new Date().toISOString();
    const restored: Customer = {
      ...customer,
      status: customer.date ? "Időpont foglalva" : "Visszahívandó",
      appointmentCancelledAt: undefined,
      isFresh: true,
      updatedAt: changedAt,
    };

    try {
      await persistCustomerToDb(restored);
      setCustomers((prev) => prev.map((item) => item.id === restored.id ? restored : item));
      updateWorkHistory(restored);
      setReturnTarget(currentReturnTarget());
      setSelected(restored);
      setQuoteItems(restored.quoteItems || EMPTY_QUOTE_ITEMS);
      setScheduleDate(restored.date || todayIso());
      setScheduleTime(firstAppointmentTime(restored.time));
      setScheduleAppointmentType(normalizeAppointmentType(restored.appointmentType));
      setWorkReport(emptyWorkReport(restored));
      setWorkChecklist(effectiveChecklistFor(restored));
      setAllowWorkResourceEdit(false);
      setMessage(`${restored.name || "Ügyfél"} visszaállítva ✅`);
      navigateToView(restored.date ? "work" : "lead");
    } catch (error: any) {
      setMessage(`Visszaállítási hiba: ${error.message}`);
    }
  }

  function startMaintenanceForCustomer(customer: Customer, explicitInstallationWorks?: Customer[]) {
    maintenanceReturnRef.current = customer.id === selected.id
      && customer.activeAppointmentId === selected.activeAppointmentId
      ? { ...customer, quoteItems: cleanQuoteItems(quoteItems), materialUsage: { materials, overrides: materialOverrides } }
      : customer;
    const changedAt = new Date().toISOString();
    const installationWorks = explicitInstallationWorks || customerInstallationWorks(customer);
    const installationIds = installationWorks.map((work) => work.activeAppointmentId).filter(Boolean) as string[];
    const installationItems = climateQuoteItems(installationWorks.flatMap((work) => work.quoteItems || []));
    const maintenanceInstallations = installationWorks
      .filter((work) => work.activeAppointmentId)
      .map((work) => ({
        appointmentId: work.activeAppointmentId as string,
        date: work.date,
        time: work.time,
        address: work.address,
        quoteItems: climateQuoteItems(work.quoteItems || []),
      }));
    const maintenanceCustomer: Customer = {
      ...customer,
      date: undefined,
      time: undefined,
      appointmentType: "maintenance",
      activeAppointmentId: undefined,
      appointmentCancelledAt: undefined,
      maintenanceOrigin: "own",
      maintenanceSourceName: undefined,
      activeQuoteId: undefined,
      activeWorkReportId: undefined,
      status: "Időpont foglalva",
      stockDeducted: false,
      stockDeductedAt: undefined,
      materialUsage: undefined,
      maintenanceInstallationIds: installationIds,
      maintenanceInstallations,
      maintenanceDeviceSelections: undefined,
      quoteItems: installationItems,
      isFresh: true,
      updatedAt: changedAt,
    };

    setSelected(maintenanceCustomer);
    setQuoteItems(installationItems.length ? installationItems : customer.quoteItems || EMPTY_QUOTE_ITEMS);
    setScheduleDate(todayIso());
    setScheduleTime("08:00");
    setScheduleAppointmentType("maintenance");
    setSendAppointmentNotice(true);
    setAllowWorkResourceEdit(false);
    setMessage("Karbantartási időpont választható ✅");
    navigateToView("schedule");
  }

  async function startSharedMaintenance(item: SharedMaintenanceInstallation, workspaceId: string) {
    if (currentWorkspaceId() !== workspaceId || !beginAction("shared-maintenance-order")) return;
    try {
      const result = await acceptMaintenanceOrder(item);
      if (currentWorkspaceId() !== workspaceId) return;
      await loadCustomersFromDb({background: true, preserveEditing: true});
      if (currentWorkspaceId() !== workspaceId) return;
      const saved = lastCustomerLoadRef.current?.workspaceId === workspaceId
        ? lastCustomerLoadRef.current.customers.find(customer => customer.id === result.customerId) : undefined;
      if (!saved) throw new Error("A megrendelés megmaradt, de az ügyfél betöltése nem sikerült. Frissítsd az oldalt.");
      const display = sharedMaintenanceMapPoint(item);
      const installation: Customer = { ...saved, activeAppointmentId: result.installationId, activeQuoteId: undefined,
        activeWorkReportId: undefined, appointmentType: "installation", date: item.installationDate,
        time: item.installationTime, quoteItems: display.customer.quoteItems, maintenanceOrigin: "external",
        maintenanceSourceName: item.sourceWorkspaceName, status: "Lezárva", address: item.customer.address,
        workAddress: item.customer.address, city: item.customer.city, postalCode: item.customer.postalCode,
        mapLatitude: item.latitude ?? undefined, mapLongitude: item.longitude ?? undefined };
      setSharedMaintenanceSelection(null);
      startMaintenanceForCustomer(installation, [installation]);
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(error.message || "A karbantartás előkészítése nem sikerült.", "error");
    } finally { endAction("shared-maintenance-order"); }
  }

  function addExtraMaterial() { setMaterials(prev=>[...prev, { name:"Egyéb anyag", qty:"1", unit:"db", isExtra:true }]); }
  function updateMaterial(i:number, key:"name"|"qty"|"unit", value:string) {
    setMaterials(prev=>prev.map((m,idx)=>idx===i ? {...m, [key]:value} : m));
  }


  function reservedForProduct(productId: string, excludeWorkId?: string) {
    return allWorkCustomers
      .filter(customer => !unresolvedInstallationChoice(customer))
      .filter((customer) => !shouldExcludeReservedWork(customer, excludeWorkId) && Boolean(customer.date) && isInstallationAppointment(customer.appointmentType) && customer.status !== "Lezárva" && customer.status !== "Lemondva" && !customer.stockDeducted)
      .reduce((sum, customer) => {
        const items = customer.quoteItems ?? [];
        return sum + items
          .filter((item) => item.itemType !== "extra" && item.productId === productId)
          .reduce((itemSum, item) => itemSum + itemQuantity(item), 0);
      }, 0);
  }

  function stockOf(productId: string) {
    return inventory.find((item) => item.productId === productId)?.stock ?? 0;
  }

  function freeStock(productId: string) {
    return stockOf(productId) - reservedForProduct(productId);
  }

  function shouldExcludeReservedWork(customer: Customer, excludeWorkId?: string) {
    if (!excludeWorkId) return false;
    if (customer.activeAppointmentId) return customer.activeAppointmentId === excludeWorkId;
    return customer.id === excludeWorkId;
  }

  async function addStock(productId: string, amount: number) {
    if (inventoryRead.phase !== "ready") return;
    if (!Number.isFinite(amount) || amount === 0) return;
    const expectedWorkspaceId = currentWorkspaceId();
    const actionKey = `stock:${expectedWorkspaceId}:${productId}`;
    if (!beginAction(actionKey)) return;
    setMessage("Klímakészlet mentése...", "pending");
    try {
      const nextStock = await adjustClimateStock(productId, amount);
      if (currentWorkspaceId() !== expectedWorkspaceId) return;
      setInventory((prev) => [...prev.filter((item) => item.productId !== productId), { productId, stock: nextStock }]);
      setMessage("Klíma készlet mentve ✅");
    } catch (error: any) {
      if (currentWorkspaceId() === expectedWorkspaceId) {
        setInventoryRead(previous => ({ ...previous, phase: "stale" }));
        setMessage(`Klímakészlet mentési hiba: ${error.message}. Újabb módosítás előtt ellenőrizd a friss készletet.`, "error");
      }
    } finally {
      endAction(actionKey);
    }
  }




  function baseMaterialAmountPerClimate(materialName: string) {
    const perClimate: Record<string, number> = {
      "Alukasírozott rézcső": 3,
      "450-es konzol": 1,
      "550-es konzol": 0,
      "Rezgéscsillapító": 1,
      "3×1,5 gumikábel": 5,
      "5×1,5 gumikábel": 2.5,
      "160-as csavar": 4,
    };
    return perClimate[materialName] ?? 0;
  }

  function materialReserved(materialName: string, excludeWorkId?: string) {
    const activeJobs = allWorkCustomers.filter((customer: any) => !shouldExcludeReservedWork(customer, excludeWorkId) && Boolean(customer.date) && isInstallationAppointment(customer.appointmentType) && customer.status !== "Lezárva" && customer.status !== "Lemondva" && !customer.stockDeducted);

    return Math.round(activeJobs.filter(customer => !unresolvedInstallationChoice(customer)).reduce((sum: number, customer: any) => {
      const items = customer.quoteItems ?? [];

      // Ha az aktuálisan megnyitott munkán módosítod az anyagmennyiséget,
      // akkor a raktár lefoglalás és a készlethiány figyelmeztetés már ezt vegye figyelembe.
      if (workScopeKey(customer) === workScopeKey(selected)) {
        return sum + usedMaterialAmountForStock(materialName);
      }

      return sum + materialAmountForWork(materialName, items, customer.materialUsage);
    }, 0) * 10) / 10;
  }

  async function addMaterialStock(materialName: string, amount: number) {
    if (inventoryRead.phase !== "ready") return;
    if (!Number.isFinite(amount) || amount === 0) return;
    const current = materialInventory.find((item: any) => item.name === materialName);
    if (!current) return;
    const expectedWorkspaceId = currentWorkspaceId();
    const actionKey = `material-stock:${expectedWorkspaceId}:${materialName}`;
    if (!beginAction(actionKey)) return;
    setMessage("Anyagkészlet mentése...", "pending");
    try {
      const { data, error } = await supabase.rpc("adjust_material_stock", {
        p_workspace_id: expectedWorkspaceId, p_name: materialName, p_delta: amount,
      });
      if (error) throw error;
      if (currentWorkspaceId() !== expectedWorkspaceId) return;
      if (data == null || data === "" || !Number.isFinite(Number(data))) throw new Error("A készletmódosítás eredménye nem ellenőrizhető.");
      setMaterialInventory((prev: any[]) => prev.map((item: any) => item.name === materialName ? { ...item, stock: Number(data) } : item));
      setMessage("Anyagkészlet mentve ✅");
    } catch (error: any) {
      if (currentWorkspaceId() === expectedWorkspaceId) {
        setInventoryRead(previous => ({ ...previous, phase: "stale" }));
        setMessage(`Anyagkészlet mentési hiba: ${error.message}. Újabb módosítás előtt ellenőrizd a friss készletet.`, "error");
      }
    } finally {
      endAction(actionKey);
    }
  }

  async function addMaterialInventoryItem(item: { name: string; stock: number; unit: string; lowAt: number }) {
    if (inventoryRead.phase !== "ready") return false;
    const expectedWorkspaceId = currentWorkspaceId();
    const name = item.name.trim();
    if (!name) {
      setMessage("Add meg az anyag nevét.");
      return false;
    }
    if (materialInventory.some((current: any) => current.name.toLocaleLowerCase("hu-HU") === name.toLocaleLowerCase("hu-HU"))) {
      setMessage("Ez az anyag már szerepel a raktárban.");
      return false;
    }

    const nextItem = {
      name,
      stock: Math.max(0, Math.round(Number(item.stock || 0) * 10) / 10),
      unit: item.unit.trim() || "db",
      lowAt: Math.max(0, Math.round(Number(item.lowAt || 0) * 10) / 10),
    };

    try {
      await persistMaterialStock(nextItem);
      if (currentWorkspaceId() !== expectedWorkspaceId) return false;
      setMaterialInventory((prev: any[]) => [...prev, nextItem].sort((a, b) => a.name.localeCompare(b.name, "hu", { sensitivity: "base" })));
      setMessage("Anyag hozzáadva ✓");
      return true;
    } catch (error: any) {
      if (currentWorkspaceId() === expectedWorkspaceId) {
        setInventoryRead(previous => ({ ...previous, phase: "stale" }));
        setMessage(`Anyag mentési hiba: ${error.message}. Újabb módosítás előtt ellenőrizd a friss készletet.`, "error");
      }
      return false;
    }
  }


  function climateCountForMaterials() {
    return qty(quoteItems) || (cleanQuoteItems(quoteItems).length ? 0 : 1);
  }

  function multiplyQty(value: string, count: number) {
    const normalized = String(value).replace(",", ".");
    const numeric = Number(normalized);
    if (!Number.isFinite(numeric)) return value;

    const result = Math.round(numeric * count * 10) / 10;
    return String(result).replace(".", ",");
  }

  function materialDisplayQty(material: any) {
    if (material.isExtra) return material.qty;
    if (material.name === "Konzol") return material.qty;
    return multiplyQty(material.qty, climateCountForMaterials());
  }

  function materialDisplayUnit(material: any) {
    if (material.name === "Konzol") return `${climateCountForMaterials()} db`;
    return material.unit;
  }

  function finalMaterialQty(material: any) {
    return materialOverrides[material.name] ?? materialDisplayQty(material);
  }

  function updateFinalMaterialQty(materialName: string, value: string) {
    setMaterialOverrides((prev) => ({ ...prev, [materialName]: value }));
  }

  function toNumber(value: string) {
    const n = Number(String(value).replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }

  function usedMaterialAmountForStock(itemName: string) {
    return materialAmountForWork(itemName, quoteItems, { materials, overrides: materialOverrides });
  }



  if (authLoading) {
    return <main className="min-h-screen bg-slate-950 p-8 text-slate-100"><div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-slate-900/80 p-6 font-black">AlinFlow betöltése...</div></main>;
  }

  if (!user) {
    return <LoginScreen email={loginEmail} password={loginPassword} message={loginMessage} loading={loginBusy} onEmail={setLoginEmail} onPassword={setLoginPassword} onSubmit={handleLogin} />;
  }

  if (dataLoading && !initialDataReady) {
    return <main className="min-h-screen bg-slate-950 p-8 text-slate-100"><div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-slate-900/80 p-6 font-black">Adatok betöltése Supabase-ből...</div></main>;
  }

  if (view==="tasks") {
    return (
      <TaskPanel
        taskFilter={taskFilter}
        works={taskWorks}
        stockReady={inventoryRead.phase === "ready"}
        customers={customers}
        products={products}
        stockOf={stockOf}
        reservedForProduct={reservedForProduct}
        customerStatusLabel={customerStatusLabel}
        customerHasSentQuote={customerHasSentQuoteAwaitingAppointment}
        onOpenQuoteHistory={activeWorkspace ? onOpenQuoteHistory : undefined}
        onBack={() => goBack()}
        onOpenTask={openTask}
        onOpenCustomer={openCustomer}
        onOpenWarehouse={() => navigateToView("warehouse")}
        onOpenCallbackMap={() => {
          setMapMode("callbacks");
          navigateToView("maintenanceMap");
        }}
      />
    );
  }

  if (view === "maintenanceMap") {
    return (
      <Shell>
        <div className="mb-6 grid grid-cols-2 gap-2 rounded-3xl border border-white/10 bg-white/5 p-2" aria-label="Térkép nézete">
          {([['callbacks', 'Visszahívandók'], ['maintenance', 'Telepített klímák']] as const).map(([mode, label]) => (
            <button key={mode} type="button" aria-pressed={mapMode === mode} onClick={() => setMapMode(mode)} className={`rounded-2xl px-3 py-3 text-sm font-black transition ${mapMode === mode ? "bg-cyan-300 text-slate-950" : "text-slate-300 hover:bg-white/10"}`}>
              {label}
            </button>
          ))}
        </div>
        <Back onClick={() => goBack()} />
        {mapMode === "maintenance" && sharedMaintenance.error ? <p role="alert" className="mb-3 text-sm text-amber-200">{sharedMaintenance.error}</p> : null}
        {mapMode === "maintenance" && sharedMaintenance.schedulesError ? <p role="alert" className="mb-3 text-sm text-amber-200">{sharedMaintenance.schedulesError}</p> : null}
          {mapMode === "maintenance" && activeWorkspace?.id && user?.id ? (
            <OwnHandoffReview key={`${activeWorkspace.id}:${user.id}`} workspaceId={activeWorkspace.id}
              works={allWorkCustomers} onOpen={work => openCustomer(work, "work")} />
          ) : null}
        {mapMode === "callbacks" ? (
          <CallbackMapPanel customers={customers} googleMapsApiKey={googleMapsApiKey} onOpenCustomer={(customer) => openCustomer(customer, "lead", true)} onDeleteCustomer={(customer) => deleteCustomer(customer, { stayOnMap: true })}
            onCallCustomer={customer => { void recordCustomerPhoneCall(customer, "maintenanceMap"); }} />
        ) : <MaintenanceMapPanel
          key={`${activeWorkspace?.id || "no-workspace"}:${user?.id || "no-user"}`}
          preferenceKey={activeWorkspace?.id && user?.id ? `alinflow:maintenance-visibility:${user.id}:${activeWorkspace.id}` : undefined}
          points={maintenanceMapPoints}
          googleMapsApiKey={googleMapsApiKey}
          geocodingBusy={maintenanceMapGeocodingBusy}
          headerActions={<button type="button" disabled={sharedMaintenance.loading} onClick={() => sharedMaintenance.refresh()}
            title={sharedMaintenance.loading ? "Megosztások frissítése folyamatban" : "Megosztások frissítése"}
            aria-label={sharedMaintenance.loading ? "Megosztások frissítése folyamatban" : "Megosztások frissítése"}
            aria-busy={sharedMaintenance.loading}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 disabled:opacity-50">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={`h-5 w-5 ${sharedMaintenance.loading ? "animate-spin" : ""}`}><path strokeLinecap="round" strokeLinejoin="round" d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1" /></svg>
          </button>}
          onOpenCustomer={(customer) => openCustomer(customer, "work")}
          onCallCustomer={point => { if (point.sharedMaintenance) void recordSharedPhoneCall(point.sharedMaintenance);
            else void recordCustomerPhoneCall(point.customer, "maintenanceMap"); }}
          canContactSms={point => Boolean(contactSmsTarget(point))}
          onContactSms={point => { const target = contactSmsTarget(point); if (target) openContactSms(target); }}
          onOpenShared={(item) => {if(activeWorkspace?.id && user?.id) setSharedMaintenanceSelection({workspaceId: activeWorkspace.id, userId: user.id, item});}}
          onGeocodeMissing={geocodeMissingMaintenanceMapPoints}
          onToggleMaintenanceOptOut={toggleMaintenanceOptOut}
          onChangeMaintenancePreference={changeMapMaintenancePreference}
          onChangeMaintenanceDevicePreference={changeMapMaintenanceDevicePreference}
          maintenanceOptOutBusyIds={pendingActions.filter(key => key.startsWith("maintenance-option:")).map(key => key.slice("maintenance-option:".length))}
          onEditMaintenanceOrigin={(point) => {
            const workspaceId = currentWorkspaceId();
            if (workspaceId) setMaintenanceOriginEdit({ point, workspaceId });
          }}
        />}
        {maintenanceOriginEdit && maintenanceOriginEdit.workspaceId === activeWorkspace?.id ? <MaintenanceOriginEditor
          key={`${maintenanceOriginEdit.workspaceId}:${maintenanceOriginEdit.point.appointmentId}`}
          point={maintenanceOriginEdit.point}
          busy={pendingActions.includes(`maintenance-origin:${maintenanceOriginEdit.workspaceId}:${maintenanceOriginEdit.point.appointmentId}`)}
          onSave={(origin, sourceName) => saveMaintenanceOrigin(maintenanceOriginEdit.point, origin, sourceName, maintenanceOriginEdit.workspaceId)}
          onClose={() => setMaintenanceOriginEdit(null)}
        /> : null}
        {sharedMaintenanceSelection?.workspaceId === activeWorkspace?.id && sharedMaintenanceSelection?.userId === user?.id && sharedMaintenanceSelection ? <SharedMaintenanceDialog
          key={`${sharedMaintenanceSelection.workspaceId}:${sharedMaintenanceSelection.item.grantId}:${sharedMaintenanceSelection.item.installationId}`}
          item={sharedMaintenanceSelection.item} busy={pendingActions.includes("shared-maintenance-order")}
          onCall={() => { void recordSharedPhoneCall(sharedMaintenanceSelection.item); }}
          phoneCallNotes={<PhoneCallNotes {...sharedPhoneLog} busy={pendingActions.some(key => key.startsWith("phone:"))}
            onRecord={sharedPhoneScope ? occurredAt => savePhoneCall(sharedPhoneScope, occurredAt) : undefined}>
            {renderContactSmsButton(maintenanceMapPoints.map(point => ({ point, target: contactSmsTarget(point) }))
              .find(({ point }) => point.sharedMaintenance?.grantId === sharedMaintenanceSelection.item.grantId
                && point.sharedMaintenance?.installationId === sharedMaintenanceSelection.item.installationId)?.target || null)}
          </PhoneCallNotes>}
          onClose={()=>setSharedMaintenanceSelection(null)}
          onAccept={()=>startSharedMaintenance(sharedMaintenanceSelection.item,sharedMaintenanceSelection.workspaceId)} /> : null}
        {renderContactSmsDialog()}
      </Shell>
    );
  }

  if (view === "archive") {
    return (
      <ArchivePanel
        filteredArchivedCustomers={filteredArchivedCustomers}
        visibleArchivedCustomers={visibleArchivedCustomers}
        currentPage={archivePagination.currentPage}
        pageCount={archivePagination.pageCount}
        pageSize={LIST_PAGE_SIZE}
        hasCustomerFilter={hasCustomerFilter}
        searchPanel={renderCustomerSearchPanel("Archív kereső")}
        onBack={() => goBack()}
        onPageChange={setArchivePage}
        onOpenCustomer={openCustomer}
        onRestoreCustomer={(customer) => runGuardedAction("restore", () => restoreArchivedCustomer(customer))}
        onScheduleMaintenance={startMaintenanceForCustomer}
      />
    );
  }

  if (view === "warehouse") {
    return (
      <WarehousePanel
        key={`${activeWorkspace?.id || "no-workspace"}:${user?.id || "no-user"}`}
        inventoryRead={inventoryRead}
        onRetryInventory={retryInventory}
        workspaceId={activeWorkspace?.id}
        onBack={() => goBack()}
        products={inventoryRead.phase === "ready" ? products : inventoryRead.lastProducts ?? []}
        workCustomers={allWorkCustomers}
        materialInventory={materialInventory}
        showClimateProductManager={showClimateProductManager}
        onToggleClimateProductManager={() => setShowClimateProductManager((open) => !open)}
        newProductName={newProductName}
        onNewProductName={setNewProductName}
        newProductPrice={newProductPrice}
        onNewProductPrice={setNewProductPrice}
        newProductInstallPrice={newProductInstallPrice}
        onNewProductInstallPrice={setNewProductInstallPrice}
        productBusy={productBusy}
        productMessage={productMessage}
        onAddClimateProduct={addClimateProduct}
        onSyncKlimalinProducts={syncKlimalinProducts}
        onUpdateProductName={updateProductName}
        onUpdateProductDevicePrice={updateProductDevicePrice}
        onUpdateProductInstallPrice={updateProductInstallPrice}
        onSaveClimateProduct={async (product) => { await saveClimateProduct(product); }}
        onDeleteClimateProduct={deleteClimateProduct}
        stockOf={stockOf}
        reservedForProduct={reservedForProduct}
        addStock={addStock}
        materialReserved={materialReserved}
        addMaterialStock={addMaterialStock}
        onAddMaterialItem={addMaterialInventoryItem}
      />
    );
  }

  if (view === "settings") {
    return (
      <SettingsPanel
        activeWorkspace={activeWorkspace}
        userId={user.id}
        googleCalendar={googleCalendar}
        googleContactsReturnMessage={googleContactsReturnMessage}
        settings={workspaceSettings}
        schemaAvailable={workspaceSettingsSchemaAvailable}
        saving={workspaceSettingsBusy}
        message={workspaceSettingsMessage}
        onBack={() => goBack()}
        onSave={saveWorkspaceSettings}
      />
    );
  }


  async function authenticatedFetch(url: string, init: RequestInit, expectedWorkspaceId?: string, expectedAuth?: { userId: string | null; generation: number }) {
    const isCurrent = () => !expectedAuth || (authUserIdRef.current === expectedAuth.userId
      && authLoadGenerationRef.current === expectedAuth.generation);
    if (!isCurrent()) throw new Error("A bejelentkezés megváltozott. A küldés leállt.");
    const { data, error } = await supabase.auth.getSession();
    if (!isCurrent() || (expectedAuth && data.session && data.session.user.id !== expectedAuth.userId)) {
      throw new Error("A bejelentkezés megváltozott. A küldés leállt.");
    }
    const workspaceId = currentWorkspaceId();
    if (expectedWorkspaceId && workspaceId !== expectedWorkspaceId) throw new Error("A munkaterület megváltozott. A küldés leállt.");
    if (error || !data.session?.access_token || !workspaceId) throw new Error("A művelethez jelentkezz be és válassz munkaterületet.");
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${data.session.access_token}`);
    try {
      return await fetch(url, { ...init, headers, signal: init.signal || AbortSignal.timeout(45_000),
        body: JSON.stringify({ ...JSON.parse(String(init.body || "{}")), workspaceId }) });
    } catch (error: any) {
      if (error?.name === "TimeoutError" || error?.name === "AbortError") {
        throw new Error("A szerver visszaigazolása nem érkezett meg időben. A művelet eredménye bizonytalan; újrapróbálás előtt ellenőrizd a küldési vagy számlázási naplót.");
      }
      throw error;
    }
  }

  function quotePayload(customer: Customer = selected, items: QuoteItem[] = quoteItems, issuedAt = quoteIssuedAt || new Date().toISOString()) {
    const quoteTotal = total(items);
    const quoteCount = qty(items);
    const installerAmount = quoteInstallTotal(items);
    const materialAmount = Math.max(0, quoteTotal - installerAmount);

    return {
      customer: {
        id: customer.id,
        activeQuoteId: customer.activeQuoteId,
        activeAppointmentId: customer.activeAppointmentId,
        name: customer.name,
        city: customer.city,
        postalCode: customer.postalCode,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        need: customer.need,
        date: customer.date,
        time: customer.time,
        appointmentType: normalizeAppointmentType(customer.appointmentType),
      },
      pricingMode: customer.quotePricingMode || "bundle",
      quoteIssuedAt: issuedAt,
      items: items.map((item) => {
        const media = itemProductMedia(item);
        return {
          name: itemName(item),
          quantity: itemQuantity(item),
          ...(item.itemType ? { itemType: item.itemType } : {}),
          unitPrice: itemUnitPrice(item),
          totalPrice: itemTotal(item),
          productUrl: media.productUrl,
          imageUrl: media.imageUrl,
        };
      }),
      totalAmount: quoteTotal,
      installerAmount,
      materialAmount,
      settings: workspaceSettings,
    };
  }

  function brandedAppointmentDocumentTitle(appointmentType?: AppointmentType) {
    const brandName = workspaceSettings.companyProfile.displayName || workspaceSettings.emailSettings.senderName || "AlinFlow";
    return appointmentDocumentTitle(appointmentType).replace("KLIMAlin", brandName);
  }

  async function sendQuoteEmail() {
    if (pendingActionsRef.current.has("quote-email")) return;
    const workspaceId = currentWorkspaceId();
    const ownerId = authUserIdRef.current;
    const stillCurrent = () => currentWorkspaceId() === workspaceId && authUserIdRef.current === ownerId;
    const scopeFor = (customer: Customer) => manualQuoteScope(workspaceId, ownerId, customer);
    let receiptKey = scopeFor(selected);
    let attempt = quoteReceiptsRef.current.get(receiptKey);
    const retryingDelivery = Boolean(attempt && !attempt.sentAt);
    const recordingOnly = Boolean(attempt?.sentAt);
    if (!recordingOnly && !selected.email?.trim()) {
      setMessage("Az ajánlat elküldéséhez előbb add meg az ügyfél email címét.");
      return;
    }
    const items = cleanQuoteItems(quoteItems);
    if (!recordingOnly && !items.length) {
      setMessage("Az ajánlat elküldéséhez adj hozzá legalább egy klímát vagy tételt.", "warning");
      return;
    }
    if (!beginAction("quote-email")) return;
    setQuoteEmailBusy(true);
    setMessage(recordingOnly ? "A korábban elküldött ajánlat állapotának mentése..." : "Ajánlat mentése és email küldése folyamatban...", "pending");

    try {
      if (!attempt) {
        const draft = { ...selected, quoteItems: items };
        const persisted = await persistCustomerToDb(draft);
        const savedCustomer = { ...draft, status: persisted?.status || draft.status, activeQuoteId: persisted?.quoteId || draft.activeQuoteId,
          activeAppointmentId: persisted?.appointmentId || draft.activeAppointmentId };
        if (!stillCurrent()) return;
        if (!savedCustomer.activeQuoteId) throw new Error("Az ajánlat mentett azonosítója hiányzik. Frissítsd az ügyfelet.");
        if (selectedCustomerIdRef.current === savedCustomer.id) setSelected(current =>
          scopeFor(current) === scopeFor(selected) ? savedCustomer : current);
        promoteCustomerWork(savedCustomer);
        receiptKey = scopeFor(savedCustomer);
        const identity = manualQuoteAttemptIdentity(receiptKey,
          view === "quotePreview" && quoteIssuedAt ? quoteIssuedAt : new Date().toISOString());
        setQuoteIssuedAt(identity.issuedAt);
        attempt = { customer: savedCustomer, requestBody: JSON.stringify({
          ...quotePayload(savedCustomer, items, identity.issuedAt), quoteDeliveryId: identity.id,
        }) };
        quoteReceiptsRef.current.set(receiptKey, attempt);
      }
      if (!attempt.sentAt) {
        const pendingBody = JSON.parse(attempt.requestBody);
        if (retryingDelivery && JSON.stringify({
          ...quotePayload(selected, items, pendingBody.quoteIssuedAt), quoteDeliveryId: pendingBody.quoteDeliveryId,
        }) !== attempt.requestBody) {
          throw new Error("A megkezdett küldés óta megváltozott az ajánlat. A Dokumentumok között ellenőrizd az elküldött ajánlatot, majd válaszd az Új árajánlat gombot.");
        }
        const response = await authenticatedFetch("/api/send-quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: attempt.requestBody,
        }, workspaceId || undefined);
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result?.ok) throw new Error(result?.error || "Nem érkezett sikeres visszaigazolás az ajánlat küldéséről. Újraküldés előtt ellenőrizd a küldési naplót.");
        if (!stillCurrent()) return;
        attempt.sentAt = typeof result.sentAt === "string" && Number.isFinite(Date.parse(result.sentAt))
          ? result.sentAt : new Date().toISOString();
      }
      if (!stillCurrent()) return;
      const savedCustomer = attempt.customer;
      const sentAt = attempt.sentAt!;
      const updated: Customer = {
        ...savedCustomer,
        status: savedCustomer.date || !["Visszahívandó", "Ajánlat elküldve"].includes(normalizeStatus(savedCustomer.status))
          ? savedCustomer.status : "Ajánlat elküldve",
        quoteSentAt: sentAt,
        updatedAt: sentAt,
      };
      await logDocument(updated, "quote_email", "Ajánlat email", "Elküldve", sentAt);
      if (!stillCurrent()) return;
      // Only advance the lead status. A receipt retry must not overwrite newer
      // customer edits, a booked appointment, or an already closed job.
      if (!savedCustomer.date && updated.status === "Ajánlat elküldve") {
        const statusResult = await workspaceQuery(supabase.from("customers")
          .update({ status: "Ajánlat elküldve", updated_at: sentAt })
          .eq("id", updated.id).in("status", ["Visszahívandó", "Ajánlat elküldve"]));
        if (statusResult.error) throw statusResult.error;
      }
      if (!stillCurrent()) return;
      quoteReceiptsRef.current.delete(receiptKey);
      finishManualQuoteAttempt(receiptKey);
      const applyReceipt = (customer: Customer): Customer => scopeFor(customer) !== receiptKey ? customer : {
        ...customer, quoteSentAt: sentAt,
        quoteReceiptScope: savedCustomer.activeQuoteId
          ? { quoteId: savedCustomer.activeQuoteId, appointmentId: savedCustomer.activeAppointmentId, notBefore: sentAt, notAfter: sentAt }
          : customer.quoteReceiptScope,
        status: !customer.date && ["Visszahívandó", "Ajánlat elküldve"].includes(normalizeStatus(customer.status)) ? "Ajánlat elküldve" : customer.status,
      };
      setSelected(applyReceipt);
      setCustomers((prev) => prev.map(applyReceipt));
      if (!recordingOnly) clearCustomerDraft(updated.id);
      setDraftNotice(readCustomerDraft());
      setMessage(recordingOnly
        ? "A korábban elküldött ajánlat állapota mentve ✅ Új email nem ment ki."
        : `Ajánlat elküldve: ${updated.email} ✅ A Dokumentumok között megnyithatod.`, "success");
      return true;
    } catch (error: any) {
      if (stillCurrent()) setMessage(attempt?.sentAt
        ? `Az ajánlat emailt elküldtük, de az állapot mentése nem sikerült: ${error.message} A naplózás az előnézetből folytatható.`
        : `Ajánlatküldési hiba: ${error.message}`, attempt?.sentAt ? "warning" : "error");
    } finally {
      setQuoteEmailBusy(false);
      endAction("quote-email");
    }
  }

  async function sendAppointmentEmailFor(customer: Customer, savedNotice = "") {
    if (!customer.email?.trim()) {
      setMessage(`${savedNotice}Az időpont emailhez előbb add meg az ügyfél email címét.`, "warning");
      return false;
    }

    if (!beginAction("appointment-email")) return false;
    const workspaceId = currentWorkspaceId();
    const receiptKey = `${workspaceId}:${customer.id}:${customer.activeAppointmentId}:${customer.date}:${customer.time}:${customer.email}:${customer.appointmentType}`;
    let receipt = appointmentReceiptsRef.current.get(receiptKey);
    setAppointmentEmailBusy(true);
    setMessage(receipt ? "Az elküldött időpontlevél naplózása..." : "Időpont email küldése folyamatban...", "pending");

    try {
      const appointmentType = normalizeAppointmentType(customer.appointmentType);
      const appointmentQuoteItems = customer.quoteItems || quoteItems;
      if (!receipt) {
        const response = await authenticatedFetch("/api/send-appointment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quotePayload(customer, appointmentQuoteItems)),
        }, workspaceId || undefined);
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result?.ok) {
        throw new Error(result?.error || "Nem sikerült elküldeni az időpont emailt.");
      }
        if (currentWorkspaceId() !== workspaceId) return false;
        receipt = { customer: JSON.parse(JSON.stringify(customer)), sentAt: new Date().toISOString() };
        appointmentReceiptsRef.current.set(receiptKey, receipt);
      }
      if (currentWorkspaceId() !== workspaceId) return false;
      if (appointmentType !== "maintenance") {
        await logDocument(receipt.customer, appointmentEmailDocumentType(appointmentType), brandedAppointmentDocumentTitle(appointmentType), "Elküldve", receipt.sentAt);
      }
      if (currentWorkspaceId() !== workspaceId) return false;
      appointmentReceiptsRef.current.delete(receiptKey);
      setMessage("Időpont tájékoztató email elküldve ✅");
      return true;
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(savedNotice + (receipt
        ? `Az időpont email elküldve, de a naplózása nem sikerült: ${error.message} Újrapróbáláskor csak a naplózást ismételjük.`
        : `Időpont email küldési hiba: ${error.message}`), receipt || savedNotice ? "warning" : "error");
      return false;
    } finally {
      setAppointmentEmailBusy(false);
      endAction("appointment-email");
    }
  }

  async function sendQuickAppointmentEmail(delivery = quickAppointmentDeliveryRef.current) {
    if (!delivery || delivery.busy) return;
    const ensureWorkspace = () => {
      if (currentWorkspaceId() !== delivery.workspaceId) throw new Error("A munkaterület megváltozott. A küldés leállt.");
    };
    const updateProgress = () => {
      if (quickAppointmentDeliveryRef.current === delivery && currentWorkspaceId() === delivery.workspaceId) {
        setQuickAppointmentEmailPrompt({ ...delivery, steps: delivery.steps.map((step) => ({ ...step })) });
      }
    };
    await runCalendarEmailDelivery(delivery, {
      onChange: updateProgress,
      send: async (kind) => {
        ensureWorkspace();
        const response = await authenticatedFetch(kind === "quote" ? "/api/send-quote" : "/api/send-appointment", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(delivery.payload),
        }, delivery.workspaceId);
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result?.ok) throw new Error(result?.error || "Az emailküldés nem sikerült.");
        if (kind === "quote" && typeof result.sentAt === "string" && Number.isFinite(Date.parse(result.sentAt))) return result.sentAt;
      },
      record: async (kind, sentAt) => {
        ensureWorkspace();
        if (kind === "quote") await logDocument(delivery.customer, "quote_email", "Ajánlat email", "Elküldve", sentAt);
        else if (normalizeAppointmentType(delivery.customer.appointmentType) !== "maintenance") {
          await logDocument(delivery.customer, appointmentEmailDocumentType(delivery.customer.appointmentType), brandedAppointmentDocumentTitle(delivery.customer.appointmentType), "Elküldve", sentAt);
        }
      },
    });
    if (currentWorkspaceId() !== delivery.workspaceId) return;
    const allSent = delivery.steps.every((step) => step.sentAt);
    const allLogged = delivery.steps.every((step) => step.logged);
    const sentDescription = delivery.steps.length === 2 ? "az ajánlat és az időpont-visszaigazolás is"
      : delivery.steps[0]?.kind === "quote" ? "az ajánlat" : "az időpont-visszaigazolás";
    setMessage(allSent && allLogged
      ? `Időpont mentve, ${sentDescription} elküldve ✅`
      : "Az időpont mentve. Az emailküldés eredményét lent ellenőrizheted.");
  }

  function skipQuickAppointmentEmail() {
    if (quickAppointmentDeliveryRef.current?.busy) return;
    quickAppointmentDeliveryRef.current = null;
    setQuickAppointmentEmailPrompt(null);
  }


  async function sendThankYouEmailFor(customer: Customer = selected, automatic = false) {
    const targetCustomer = {
      ...customer,
      quoteItems: customer.quoteItems?.length ? customer.quoteItems : quoteItems,
      appointmentType: normalizeAppointmentType(customer.appointmentType),
    };

    if (!targetCustomer.email?.trim()) {
      setMessage(`${automatic ? "A telepítés lezárva. " : ""}A köszönő email elküldéséhez add meg az ügyfél email címét, majd a Dokumentumoknál próbáld újra a küldést.`);
      return false;
    }

    if (targetCustomer.appointmentType !== "installation" || targetCustomer.status !== "Lezárva") {
      setMessage("A köszönő email a telepítés teljes lezárásakor küldhető.");
      return false;
    }

    const sendingWorkspaceId = currentWorkspaceId();
    setThankYouEmailBusy(true);
    setMessage("Köszönő email küldése folyamatban...");

    try {
      const response = await authenticatedFetch("/api/send-thank-you", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quotePayload(targetCustomer, targetCustomer.quoteItems || quoteItems)),
      });
      const result = await response.json().catch(() => ({}));

      if (currentWorkspaceId() !== sendingWorkspaceId) return false;
      if (!response.ok) {
        throw new Error(result?.error || "Nem sikerült elküldeni a köszönő emailt.");
      }

      const { data: document, error: readError } = await workspaceQuery(supabase.from("documents").select("*")
        .eq("customer_id", targetCustomer.id).eq("appointment_id", targetCustomer.activeAppointmentId!)
        .eq("document_type", "thank_you_email")).maybeSingle();
      if (currentWorkspaceId() !== sendingWorkspaceId) return false;
      if (!readError && document) {
        const saved = documentFromRow(document);
        setDocumentsByCustomer((prev) => ({ ...prev, [targetCustomer.id]: [saved, ...(prev[targetCustomer.id] || [])
          .filter((doc) => doc.type !== saved.type || doc.appointmentId !== saved.appointmentId)] }));
      }
      setMessage(`${automatic ? "Telepítés lezárva. " : ""}${result.alreadySent ? "A köszönő emailt már elküldtük." : "Köszönő email elküldve ✅"}`);
      return true;
    } catch (error: any) {
      if (currentWorkspaceId() !== sendingWorkspaceId) return false;
      setMessage(`${automatic ? "A telepítés lezárva. " : ""}Köszönő email küldési hiba: ${error.message} A Dokumentumoknál újrapróbálhatod.`);
      return false;
    } finally {
      if (currentWorkspaceId() === sendingWorkspaceId) setThankYouEmailBusy(false);
    }
  }


  function workReportPayload(report: Pick<WorkReport, "id">, customer: Customer, declarationIds: string[], documents: "work_report" | "purchase_declaration" | "both") {
    return {
      customer: {
        id: customer.id,
        activeAppointmentId: customer.activeAppointmentId,
        email: customer.email,
      },
      workReportId: report.id,
      purchaseDeclarationIds: declarationIds,
      documents,
      settings: workspaceSettings,
    };
  }

  async function sendSavedWorkDocuments(customer: Customer, documents: "work_report" | "purchase_declaration" | "both", declarationId?: string) {
    if (pendingActionsRef.current.has("work-report")) return false;
    const declarations = purchaseDeclarationsFor(customer);
    const declaration = declarationId ? declarations.find((item) => item.id === declarationId) : undefined;
    const savedReport = savedReportFor(customer);
    const reportId = declaration?.workReportId || customer.activeWorkReportId || savedReport?.id;
    const declarationIds = (documents === "work_report" ? [] : declaration ? [declaration.id]
      : declarations.filter((item) => item.workReportId === reportId
        && (!savedReport || signedDeclarationForReport(savedReport, [item]))).map((item) => item.id))
      .filter((id): id is string => Boolean(id));
    const workspaceId = currentWorkspaceId();
    const receiptKey = `${workspaceId}:${customer.id}:${customer.activeAppointmentId}:${reportId}`;
    let receipt = workReportReceiptsRef.current.get(receiptKey);
    const recordingOnly = Boolean(receipt);
    if (!receipt && !customer.email?.trim()) { setMessage("A PDF küldéséhez add meg az ügyfél email címét."); return false; }
    if (!reportId || !customer.activeAppointmentId || (!receipt && declarationId && !declaration)) {
      setMessage("Előbb nyisd meg és mentsd el az adott munka aláírt dokumentumát."); return false;
    }
    if (!beginAction("work-report")) return false;
    setWorkReportEmailBusy(true);
    setMessage(recordingOnly ? "A korábban elküldött PDF-ek állapotának mentése..." : "A mentett dokumentumok PDF-jeinek küldése folyamatban...", "pending");
    try {
      if (!receipt) {
        const response = await authenticatedFetch("/api/send-work-report", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(workReportPayload({ id: reportId }, customer, declarationIds, documents)),
        }, workspaceId || undefined);
        const result = await response.json().catch(() => ({}));
        if (currentWorkspaceId() !== workspaceId) return false;
        if (!response.ok || !result?.ok) throw new Error(result.error || "Nem érkezett sikeres visszaigazolás a PDF-küldésről.");
        receipt = { customer: { ...customer, activeWorkReportId: reportId }, documents,
          sentAt: new Date().toISOString(), workReportId: result.workReportId,
          purchaseDeclarationIds: result.purchaseDeclarationIds || [] };
        workReportReceiptsRef.current.set(receiptKey, receipt);
      }
      if (currentWorkspaceId() !== workspaceId) return false;
      const target = receipt.customer;
      const sentAt = receipt.sentAt;
        if (receipt.workReportId) {
          const { error } = await workspaceQuery(supabase.from("work_reports").update({ email_sent_at: sentAt })
            .eq("id", reportId).eq("customer_id", target.id).eq("appointment_id", target.activeAppointmentId!));
          if (currentWorkspaceId() !== workspaceId) return false;
          if (error) throw error;
          setWorkReportsByCustomer((prev) => Object.fromEntries(Object.entries(prev).map(([key, report]) =>
            [key, report.id === reportId ? { ...report, emailSentAt: sentAt } : report])));
          setMaintenanceReportsByCustomer((prev) => ({ ...prev, [target.id]: (prev[target.id] || [])
            .map((report) => report.id === reportId ? { ...report, emailSentAt: sentAt } : report) }));
          setWorkReport((prev) => prev.id === reportId ? { ...prev, emailSentAt: sentAt } : prev);
          await logDocument(target, "work_report", workReportTitle(target.appointmentType), "Elküldve", sentAt);
          if (currentWorkspaceId() !== workspaceId) return false;
        }
        if (receipt.purchaseDeclarationIds.length) await logDocument(target, "purchase_declaration", "Vásárlási nyilatkozat", "Elküldve", sentAt);
        if (currentWorkspaceId() !== workspaceId) return false;
        if (receipt.checklist) {
          await updateChecklistForCustomer(target, receipt.checklist);
        } else if (receipt.documents === "both" && receipt.workReportId && receipt.purchaseDeclarationIds.length) {
          await updateChecklistForCustomer(target, { docsSent: true });
        }
      if (currentWorkspaceId() !== workspaceId) return false;
      workReportReceiptsRef.current.delete(receiptKey);
      setMessage(recordingOnly ? "A korábban elküldött PDF-ek állapota mentve ✅ Új email nem ment ki." : "A dokumentumok PDF-mellékletként elküldve ✅", "success");
      return true;
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(receipt
        ? `A PDF-mellékleteket elküldtük, de a küldés állapota nem mentődött: ${error.message} Újrapróbáláskor csak az állapot mentését ismételjük.`
        : `PDF-küldési hiba: ${error.message}`, receipt ? "warning" : "error");
      return false;
    } finally {
      setWorkReportEmailBusy(false);
      endAction("work-report");
    }
  }

  function workReportsForCustomer(customer: Customer, type?: AppointmentType) {
    if (!customer.id) return [];
    return sortWorkReportsByDateDesc(
      Object.values(workReportsByCustomer).filter((report) => (
        report.customerId === customer.id && (!type || normalizeAppointmentType(report.appointmentType) === type)
      ))
    );
  }

  function reportStatusText(report?: WorkReport) {
    if (!report) return "Nincs kész";
    const signatureState = workReportSignatureState(report);
    if (signatureState === "sent_signed") return "Aláírva, elküldve";
    if (signatureState === "signed") return "Aláírva, elkészült";
    if (signatureState === "sent_unsigned") return "Elküldve, aláírásra vár";
    if (report.id) return "Mentve, aláírásra vár";
    return "Nincs kész";
  }

  function formatReportDateLabel(report: WorkReport | Pick<Customer, "date" | "time" | "appointmentType">) {
    const date = (report as WorkReport).workDate || (report as Pick<Customer, "date" | "time" | "appointmentType">).date;
    const time = (report as WorkReport).workTime || (report as Pick<Customer, "date" | "time" | "appointmentType">).time;
    if (!date) return "nincs dátum";
    return `${date.replaceAll("-", ".")} · ${firstAppointmentTime(time || "08:00")}`;
  }

  function maintenanceCancellationTitle(customer: Customer) {
    return `Karbantartási időpont lemondva · ${formatReportDateLabel(customer)}`;
  }

  function maintenanceRowSortValue(row: PageDocumentRow) {
    const date = row.reportDate || "0000-00-00";
    const time = firstAppointmentTime(row.reportTime || "00:00") || "00:00";
    return `${date}T${time}`;
  }

  function maintenanceCancellationRowsFor(customer: Customer): PageDocumentRow[] {
    return docsFor(customer)
      .filter((doc) => doc.type.startsWith("maintenance_cancelled"))
      .map((doc) => {
        const label = (doc.title || "").replace(/^Karbantartási időpont lemondva\s*·\s*/, "") || formatQuoteSentAt(doc.sentAt || doc.createdAt);
        const dateMatch = label.match(/(\d{4})[.\- ](\d{2})[.\- ](\d{2})/);
        const timeMatch = label.match(/(\d{1,2}:\d{2})/);
        const reportDate = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : doc.sentAt?.slice(0, 10) || doc.createdAt?.slice(0, 10);
        return {
          title: "Karbantartási időpont lemondva",
          status: "Lemondva",
          action: "MaintenanceCancelled",
          appointmentType: "maintenance" as AppointmentType,
          reportDate,
          reportTime: timeMatch?.[1],
          reportDateLabel: label,
        };
      });
  }

  function maintenanceWorkForAppointment(customer: Customer, appointmentId?: string) {
    const history = workCustomersForScheduling([customer], { [customer.id]: workHistoryByCustomer[customer.id] || [] });
    return history.find((work) => (
      normalizeAppointmentType(work.appointmentType) === "maintenance"
      && Boolean(appointmentId)
      && work.activeAppointmentId === appointmentId
    ));
  }

  function maintenanceClimateSummaryForAppointment(customer: Customer, appointmentId?: string) {
    const maintenanceWork = maintenanceWorkForAppointment(customer, appointmentId);
    const linkedItems = cleanQuoteItems(maintenanceWork?.maintenanceInstallations?.flatMap((installation) => installation.quoteItems) || []);
    const items = linkedItems.length ? linkedItems : cleanQuoteItems(maintenanceWork?.quoteItems || []);
    return climateSummary(items);
  }

  function maintenanceClimateAddressForAppointment(customer: Customer, appointmentId?: string) {
    const maintenanceWork = maintenanceWorkForAppointment(customer, appointmentId);
    const linkedAddresses = Array.from(new Set((maintenanceWork?.maintenanceInstallations || [])
      .map((installation) => (installation.address || "").trim())
      .filter(Boolean)));
    if (linkedAddresses.length) return linkedAddresses.join(" · ");
    return maintenanceWork ? displayAddress(maintenanceWork) : "";
  }

  function errorMentionsWorkReportType(error: any) {
    const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`.toLowerCase();
    return text.includes("appointment_type") || text.includes("work_reports_customer_appointment_type_uidx");
  }

  function errorMentionsWorkReportHistoryLink(error: any) {
    const text = `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`.toLowerCase();
    return text.includes("appointment_id") || text.includes("legacy_source_key");
  }

  function checklistCompletedAtFromRow(row: any): WorkChecklistCompletedAt {
    const raw = row?.completed_at;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw).filter(([, value]) => typeof value === "string" && value.trim().length > 0)
    ) as WorkChecklistCompletedAt;
  }

  function workChecklistFromRow(row: any): StoredWorkChecklist {
    return {
      revision: Number(row.checklist_revision || 0),
      updatedAt: String(row.updated_at || ""),
      worksheet: Boolean(row.worksheet),
      signature: Boolean(row.signature),
      purchaseDeclaration: Boolean(row.purchase_declaration),
      alinInvoice: Boolean(row.alin_invoice),
      amovaInvoice: Boolean(row.amova_invoice),
      nkvh: Boolean(row.nkvh),
      docsSent: Boolean(row.docs_sent),
      completedAt: checklistCompletedAtFromRow(row),
    };
  }

  function effectiveChecklistFor(
    customer: Customer = selected,
    reportsMap: Record<string, WorkReport> = workReportsByCustomer,
    docsMap: Record<string, DocumentRecord[]> = documentsByCustomer,
    checklistsMap: Record<string, WorkChecklistState> = workChecklistsByCustomer
  ): WorkChecklistState {
    if (!customer.id) return { ...workChecklist, completedAt: { ...(workChecklist.completedAt || {}) } };

    const reportType = normalizeAppointmentType(customer.appointmentType);
    const saved = checklistsMap[workScopeKey(customer)] || (!customer.activeAppointmentId ? checklistsMap[customer.id] : undefined) || EMPTY_WORK_CHECKLIST;
    const report = customer.activeAppointmentId
      ? Object.values(reportsMap).find((item) => (
          item.customerId === customer.id
          && item.appointmentId === customer.activeAppointmentId
          && normalizeAppointmentType(item.appointmentType) === reportType
        ))
      : reportType === "installation" ? reportsMap[customer.id] || reportsMap[workReportMapKey(customer.id, "installation")] || Object.values(reportsMap).find((item) => item.customerId === customer.id && normalizeAppointmentType(item.appointmentType) === "installation") : undefined;
    const docs = documentsForCustomerScope(customer, docsMap[customer.id] || []);
    const workDoc = docs.find((doc) => doc.type === "work_report");
    const purchaseDoc = docs.find((doc) => doc.type === "purchase_declaration");

    const reportReady = hasValidWorkReportSignature(report);
    const declaration = reportReady && reportType === "installation"
      ? signedDeclarationForReport(report, purchaseDeclarationsByCustomer[customer.id] || []) : undefined;
    const documentsSent = Boolean(
      saved.docsSent || report?.emailSentAt || statusMeansSent(workDoc?.status) || statusMeansSent(purchaseDoc?.status)
    );

    const workDoneAt = reportReady ? report?.signedAt : undefined;
    const docsSentAt = report?.emailSentAt || workDoc?.sentAt || workDoc?.updatedAt || workDoc?.createdAt || purchaseDoc?.sentAt || purchaseDoc?.updatedAt || purchaseDoc?.createdAt;
    const completedAt: WorkChecklistCompletedAt = { ...(saved.completedAt || {}) };

    (["worksheet", "signature", "purchaseDeclaration"] as WorkChecklistItemKey[]).forEach((key) => {
      if (key === "purchaseDeclaration" && declaration) completedAt[key] = declaration.signedAt;
      else if (key !== "purchaseDeclaration" && reportReady) completedAt[key] = completedAt[key] || workDoneAt;
      else delete completedAt[key];
    });
    if (documentsSent) completedAt.docsSent = completedAt.docsSent || docsSentAt;
    else delete completedAt.docsSent;

    (["nkvh", "alinInvoice", "amovaInvoice"] as WorkChecklistItemKey[]).forEach((key) => {
      if (!saved[key]) delete completedAt[key];
    });

    return {
      ...EMPTY_WORK_CHECKLIST,
      ...saved,
      worksheet: reportReady,
      signature: reportReady,
      purchaseDeclaration: Boolean(declaration),
      docsSent: documentsSent,
      completedAt,
    };
  }

  function reportDateSortValue(report: WorkReport) {
    const date = report.workDate || report.signedAt?.slice(0, 10) || report.createdAt?.slice(0, 10) || "0000-00-00";
    const time = firstAppointmentTime(report.workTime || "00:00") || "00:00";
    return `${date}T${time}`;
  }

  function compareWorkReportsDesc(a: WorkReport, b: WorkReport) {
    return reportDateSortValue(b).localeCompare(reportDateSortValue(a));
  }

  function maintenanceReportsFor(customer: Customer = selected) {
    if (!customer.id) return [];
    const cached = maintenanceReportsByCustomer[customer.id] || [];
    return [...cached].sort(compareWorkReportsDesc);
  }

  function formatMaintenanceReportDate(report: WorkReport) {
    const dateValue = report.workDate || report.signedAt?.slice(0, 10) || report.createdAt?.slice(0, 10);
    const timeValue = firstAppointmentTime(report.workTime || "");
    let dateText = dateValue || "dátum nélkül";
    if (dateValue) {
      const date = new Date(`${dateValue}T00:00:00`);
      if (!Number.isNaN(date.getTime())) {
        dateText = date.toLocaleDateString("hu-HU", { year: "numeric", month: "2-digit", day: "2-digit" });
      }
    }
    return [dateText, timeValue].filter(Boolean).join(" · ");
  }

  function maintenanceReportStatus(report: WorkReport) {
    const signatureState = workReportSignatureState(report);
    if (signatureState === "sent_signed") return "Aláírva, elküldve";
    if (signatureState === "signed") return "Aláírva";
    if (signatureState === "sent_unsigned") return "Elküldve, aláírásra vár";
    if (report.id) return "Mentve";
    return "Nincs kész";
  }

  function currentMaintenanceReportFor(customer: Customer) {
    if (normalizeAppointmentType(customer.appointmentType) !== "maintenance") return undefined;
    if (customer.activeAppointmentId) {
      const exact = maintenanceReportsFor(customer).find((report) => report.appointmentId === customer.activeAppointmentId);
      if (exact) return exact;
    }
    const currentDate = customer.date || scheduleDate;
    const currentTime = firstAppointmentTime(customer.time || scheduleTime || "");
    return maintenanceReportsFor(customer).find((report) => {
      const reportDate = report.workDate || report.signedAt?.slice(0, 10) || report.createdAt?.slice(0, 10);
      const reportTime = firstAppointmentTime(report.workTime || "");
      return Boolean(reportDate && currentDate && reportDate === currentDate && (!currentTime || !reportTime || reportTime === currentTime));
    });
  }

  function savedReportFor(customer: Customer = selected, type: AppointmentType = normalizeAppointmentType(customer.appointmentType)) {
    if (!customer.id) return undefined;
    const candidates = [
      ...Object.values(workReportsByCustomer), ...(maintenanceReportsByCustomer[customer.id] || []),
    ].filter((report) => report.id && reportBelongsToWork(report, customer, type));
    const unique = Array.from(new Map(candidates.map((report) => [report.id, report])).values());
    return unique.length === 1 ? unique[0] : undefined;
  }

  function docsFor(customer: Customer) {
    return customer.id ? documentsForCustomerScope(customer, documentsByCustomer[customer.id] || []) : [];
  }

  function docFor(customer: Customer, type: string) {
    return docsFor(customer).find((doc) => doc.type === type);
  }

  function docStatus(customer: Customer, type: string, fallback = "Nincs kész") {
    const doc = docFor(customer, type);
    return doc?.status || fallback;
  }

  function formatQuoteSentAt(value?: string) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString("hu-HU", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  function sentDocumentTimestamp(doc?: DocumentRecord) {
    if (!doc) return undefined;
    if (!doc.sentAt && !statusMeansSent(doc.status)) return undefined;
    return doc.sentAt || doc.updatedAt || doc.createdAt || undefined;
  }

  function quoteDocumentFor(customer: Customer, documents: DocumentRecord[] = documentsByCustomer[customer.id] || []) {
    const quoteDocuments = documents.filter((doc) => doc.type === "quote_email");
    const scoped = quoteDocuments.find((doc) => doc.appointmentId === customer.activeAppointmentId);
    if (customer.activeAppointmentId && scoped) return scoped;
    const scope = customer.quoteReceiptScope;
    if (!scope) return customer.activeAppointmentId ? undefined : scoped;
    if (scope.quoteId !== customer.activeQuoteId || scope.appointmentId !== customer.activeAppointmentId) return undefined;
    const notBefore = Date.parse(scope.notBefore);
    const notAfter = scope.notAfter ? Date.parse(scope.notAfter) : Infinity;
    if (!Number.isFinite(notBefore) || Number.isNaN(notAfter) || notBefore > notAfter) return undefined;
    return quoteDocuments.find((doc) => {
      if (doc.appointmentId || !doc.sentAt) return false;
      const sentAt = Date.parse(doc.sentAt);
      return Number.isFinite(sentAt) && sentAt >= notBefore && sentAt <= notAfter;
    });
  }

  function quoteSentAtFor(customer: Customer) {
    const quoteDoc = quoteDocumentFor(customer);
    return sentDocumentTimestamp(quoteDoc)
      || (normalizeStatus(customer.status) === "Ajánlat elküldve" ? customer.quoteSentAt : undefined);
  }

  function customerHasSentQuote(customer: Customer) {
    const quoteDoc = quoteDocumentFor(customer);
    return normalizeStatus(customer.status) === "Ajánlat elküldve"
      || Boolean(sentDocumentTimestamp(quoteDoc));
  }

  function customerHasSentQuoteAwaitingAppointment(customer: Customer) {
    if (!customerHasSentQuote(customer)) return false;
    if (!customer.date || normalizeStatus(customer.status) === "Lemondva") return true;
    return !isInstallationAppointment(customer.appointmentType);
  }

  function customerStatusLabel(customer: Customer) {
    const status = customer.status || "nincs státusz";
    if (status === "Időpont foglalva" && customer.date) return `${status} · ${appointmentSummaryLabel(customer)}`;
    if (status !== "Ajánlat elküldve") return status;
    const sentAt = quoteSentAtFor(customer);
    return sentAt ? `${status} · ${formatQuoteSentAt(sentAt)}` : status;
  }

  async function logDocument(customer: Customer, type: string, title: string, status = "Elküldve", eventAt?: string) {
    if (!customer.id || !user) return;

    const timestamp = eventAt || new Date().toISOString();
    const shouldStoreTimestamp = Boolean(eventAt) || status.toLowerCase().includes("elküld");
    const payload = withWorkspace({
      customer_id: customer.id,
      appointment_id: customer.activeAppointmentId || null,
      document_type: type,
      title,
      status,
      sent_at: shouldStoreTimestamp ? timestamp : null,
      created_by: user.id,
    });

    const { data, error } = await supabase
      .from("documents")
      .upsert(payload, { onConflict: "workspace_id,customer_id,document_type,appointment_id" })
      .select("*")
      .single();
    if (error) throw new Error(`A dokumentum állapota nem mentődött: ${error.message}`);

    const saved = documentFromRow(data);
    setDocumentsByCustomer((prev) => {
      const current = prev[customer.id] || [];
      const withoutCurrent = current.filter((doc) => doc.type !== saved.type || doc.appointmentId !== saved.appointmentId);
      return { ...prev, [customer.id]: [saved, ...withoutCurrent] };
    });
    return saved;
  }

  function hasCustomerSignature(customer: Customer, type: AppointmentType = normalizeAppointmentType(customer.appointmentType)) {
    const report = type === "maintenance" ? currentMaintenanceReportFor(customer) : savedReportFor(customer, type);
    return hasValidWorkReportSignature(report);
  }

  function workReportDocumentStatus(customer: Customer, type: AppointmentType = normalizeAppointmentType(customer.appointmentType)) {
    const report = savedReportFor(customer, type);
    const signatureState = workReportSignatureState(report);
    if (signatureState === "sent_signed") return "Aláírva, elküldve";
    if (signatureState === "signed") return "Aláírva, elkészült";
    if (signatureState === "sent_unsigned") return "Elküldve, aláírásra vár";
    if (report?.id) return "Mentve, aláírásra vár";
    return "Nincs kész";
  }

  function purchaseDeclarationStatus(customer: Customer, type: AppointmentType = "installation") {
    const report = savedReportFor(customer, type);
    if (hasValidWorkReportSignature(report) && !signedDeclarationForReport(report, purchaseDeclarationsFor(customer))) return "Aláírt nyilatkozat nincs igazolva";
    const signatureState = workReportSignatureState(report);
    if (signatureState === "sent_signed") return "Elkészült, elküldve";
    if (signatureState === "signed") return "Elkészült";
    if (signatureState === "sent_unsigned") return "Elküldve, aláírásra vár";
    if (report?.id) return "Aláírásra vár";
    return "Aláírásra vár";
  }

  function workAndDeclarationStatus(customer: Customer, type: AppointmentType = "installation") {
    const report = savedReportFor(customer, type);
    if (hasValidWorkReportSignature(report) && !signedDeclarationForReport(report, purchaseDeclarationsFor(customer))) return "Munkalap aláírva · a nyilatkozatot ellenőrizni kell";
    const signatureState = workReportSignatureState(report);
    if (signatureState === "sent_signed") return "Elkészült, elküldve";
    if (signatureState === "signed") return "Elkészült";
    if (signatureState === "sent_unsigned") return "Elküldve, aláírásra vár";
    if (report?.id) return "Mentve, aláírásra vár";
    return "Nincs kész";
  }

  function timestampForDocument(customer: Customer, type: string) {
    const doc = docFor(customer, type);
    return doc?.sentAt || doc?.updatedAt || doc?.createdAt || undefined;
  }

  function timestampForReport(report?: WorkReport) {
    return hasValidWorkReportSignature(report) ? report?.signedAt || report?.updatedAt || report?.createdAt : undefined;
  }

  function workActionDatesFor(customer: Customer): WorkActionDates {
    const type = normalizeAppointmentType(customer.appointmentType);
    const report = savedReportFor(customer, type);
    const installationDoneAt = timestampForDocument(customer, "installation_done") || (
      type === "installation" && (customer.status === "Szerelés kész – admin folyamatban" || customer.status === "Lezárva")
        ? customer.updatedAt
        : undefined
    );

    return {
      appointmentEmail: timestampForDocument(customer, appointmentEmailDocumentType(type)),
      workReport: timestampForReport(report),
      workDone: installationDoneAt,
      surveyDone: timestampForDocument(customer, "survey_done"),
      maintenanceDone: timestampForDocument(customer, "maintenance_done"),
      fullClose: timestampForDocument(customer, "work_closed") || (type === "installation" && customer.status === "Lezárva" ? customer.updatedAt : undefined),
    };
  }

  function documentRowsFor(customer: Customer): PageDocumentRow[] {
    const currentAppointmentType = normalizeAppointmentType(customer.appointmentType);
    if (currentAppointmentType === "other") {
      const report = savedReportFor(customer, "other");
      const checklist = effectiveChecklistFor(customer);
      return [
        { title: "Munkavégzési időpont-visszaigazolás", status: docStatus(customer, appointmentEmailDocumentType("other"), customer.date ? "Időpont rögzítve" : "Nincs időpont"), action: "Időpont", appointmentType: "other" },
        { title: "Szervizmunkalap", status: workReportDocumentStatus(customer, "other"), action: "Munkalap", appointmentType: "other", reportId: report?.id, appointmentId: customer.activeAppointmentId },
        { title: "Szolgáltatási számla", status: checklist.alinInvoice ? "Kész" : "Nincs kiállítva", action: "Számla", appointmentType: "other" },
      ];
    }
    const quoteDoc = quoteDocumentFor(customer);
    const quoteSentAt = quoteSentAtFor(customer);
    const quoteBaseStatus = quoteDoc?.status || (customerHasSentQuote(customer) ? "Elküldve" : "Nincs elküldve");
    const quoteDisplayStatus = quoteBaseStatus.includes("Elküld") && quoteSentAt ? `${quoteBaseStatus} · ${formatQuoteSentAt(quoteSentAt)}` : quoteBaseStatus;

    const installationReport = savedReportFor(customer, "installation");
    const installationDone = customer.status === "Szerelés kész – admin folyamatban" || customer.status === "Lezárva" || Boolean(customer.stockDeducted) || Boolean(installationReport?.id);
    const declarations = purchaseDeclarationsFor(customer);
    const currentDeclaration = signedDeclarationForReport(installationReport, declarations);
    const showReportSeparately = hasValidWorkReportSignature(installationReport) && !currentDeclaration;

    const rows: PageDocumentRow[] = [
      { title: "Ajánlat email", status: quoteDisplayStatus, action: "Ajánlat", appointmentType: "installation" as AppointmentType },
      {
        title: "Szerelési időpont-visszaigazolás",
        status: docStatus(customer, appointmentEmailDocumentType("installation"), currentAppointmentType === "installation" && customer.date ? "Időpont rögzítve" : "Nincs időpont"),
        action: "Időpont",
        appointmentType: "installation" as AppointmentType,
      },
      { title: showReportSeparately ? "Szerelési munkalap" : "Munkalap és vásárlási nyilatkozat",
        status: workAndDeclarationStatus(customer, "installation"), action: showReportSeparately ? "Munkalap" : "MunkalapNyilatkozat",
        appointmentType: "installation" as AppointmentType },
    ];

    if (declarations.length > 1 || !currentDeclaration) {
      declarations.forEach((declaration) => {
        rows.push({
          title: `Vásárlási nyilatkozat – ${declaration.sellerName}`,
            status: hasValidWorkReportSignature({signatureDataUrl: declaration.signatureDataUrl || "", signedAt: declaration.signedAt})
              ? `Aláírva · ${declaration.signedAt?.slice(0, 10)}` : "Aláírásra vár",
          action: "Nyilatkozat",
          appointmentType: "installation" as AppointmentType,
          reportId: declaration.workReportId,
          appointmentId: declaration.appointmentId,
          purchaseDeclarationId: declaration.id,
        });
      });
    }

    if (installationDone) {
      rows.push({
        title: "Köszönő email",
        status: docStatus(customer, "thank_you_email", "Nem küldve"),
        action: "KoszonoEmail",
        appointmentType: "installation" as AppointmentType,
      });
    }

    const billingConfig = billingUiConfig(workspaceSettings);
    const checklist = effectiveChecklistFor(customer);
    if (billingConfig.invoiceMode === "single") {
      rows.push({ title: `${billingConfig.combinedTitle} számla`, status: checklist.alinInvoice && checklist.amovaInvoice ? "Kész" : "Nincs kiállítva", action: "Számla", appointmentType: "installation" as AppointmentType });
    } else {
      rows.push(
        { title: `${billingConfig.laborTitle} számla`, status: checklist.alinInvoice ? "Kész" : "Nincs kiállítva", action: "Számla", appointmentType: "installation" as AppointmentType },
        { title: `${billingConfig.deviceTitle} számla`, status: checklist.amovaInvoice ? "Kész" : "Nincs kiállítva", action: "Számla", appointmentType: "installation" as AppointmentType },
      );
    }

    return rows;
  }

  function maintenanceDocumentRowsFor(customer: Customer, includeBundle = false): PageDocumentRow[] {
    const existingReports = maintenanceReportsFor(customer);
    const reportRows: PageDocumentRow[] = existingReports.map((report) => ({
      title: `Karbantartási munkalap · ${formatMaintenanceReportDate(report)}`,
      status: maintenanceReportStatus(report),
      action: "MaintenanceReport",
      appointmentType: "maintenance",
      reportId: report.id,
      appointmentId: report.appointmentId,
      reportDate: report.workDate,
      reportTime: report.workTime,
      reportDateLabel: formatMaintenanceReportDate(report),
      relatedClimateSummary: maintenanceClimateSummaryForAppointment(customer, report.appointmentId),
      relatedClimateAddress: maintenanceClimateAddressForAppointment(customer, report.appointmentId),
    }));

    const rows = [...reportRows, ...maintenanceCancellationRowsFor(customer)]
      .sort((a, b) => maintenanceRowSortValue(b).localeCompare(maintenanceRowSortValue(a)));
    const savedRows = reportRows.filter((row) => Boolean(row.reportId));
    if (includeBundle && savedRows.length > 1) {
      return [
        {
          title: `Összes karbantartási munkalap (${savedRows.length} db)`,
          status: "Dátum szerint",
          action: "MaintenanceBundle",
          appointmentType: "maintenance",
          reportDateLabel: savedRows.map((row) => row.reportDateLabel).filter(Boolean).join(" · "),
        },
        ...rows,
      ];
    }

    return rows;
  }




  async function loadWorkReportFor(customer: Customer, reportId?: string, declarationId?: string) {
    const sequence = ++workReportLoadSequence.current;
    const workspaceId = currentWorkspaceId();
    setWorkReportLoadBlocked(true);
    setWorkReportDeclaration(undefined);
    const declarationEditor = purchaseDeclarationEditorItems(customer.quoteItems || []);
    setWorkReportDeclarationItems(declarationEditor.items);
    setPurchaseDeclarationItemKeys(declarationEditor.selectedKeys);
    setSelectedSellerId((sellerCompanies.find((seller) => seller.isDefault) || sellerCompanies[0] || DEFAULT_SELLER_COMPANY).id);
    const targetType = normalizeAppointmentType(customer.appointmentType);
    const activeReportId = reportId || customer.activeWorkReportId;
    setWorkReport({ ...emptyWorkReport(customer), workDate: customer.date || scheduleDate,
      workTime: customer.time || scheduleTime || shownTime });
    try {
      if (!customer.id) throw new Error("Előbb válassz mentett ügyfelet.");
      let query = workspaceQuery(supabase.from("work_reports").select("*").eq("customer_id", customer.id));
      if (activeReportId) query = query.eq("id", activeReportId);
      else if (customer.activeAppointmentId) query = query.eq("appointment_id", customer.activeAppointmentId);
      else if (customer.date) {
        query = query.is("appointment_id", null).eq("work_date", customer.date).eq("work_time", customer.time || "08:00");
      } else {
        throw new Error("A munkalaphoz előbb ments egy időpontot.");
      }
      const { data, error } = await query.eq("appointment_type", targetType).order("created_at", { ascending: false }).limit(2);
      if (sequence !== workReportLoadSequence.current || currentWorkspaceId() !== workspaceId) return;
      if (error) throw error;
      if (!data?.length) {
        if (activeReportId) throw new Error("A kiválasztott munkalap nem található.");
        setWorkReportLoadBlocked(false);
        return;
      }
      if (data.length !== 1) throw new Error("Több munkalap tartozik az időponthoz. Válaszd ki a konkrét dokumentumot a naplóból.");
      const report = workReportFromRow(data[0]);
      if (!reportBelongsToWork(report, customer)) throw new Error("A munkalap másik munkához tartozik.");
      if (targetType === "installation") {
        const declarationsResult = await workspaceQuery(supabase.from("purchase_declarations").select("*")
          .eq("customer_id", customer.id).eq("work_report_id", report.id!)).order("created_at", { ascending: false });
        if (sequence !== workReportLoadSequence.current || currentWorkspaceId() !== workspaceId) return;
        if (declarationsResult.error) throw declarationsResult.error;
        const declarations = (declarationsResult.data || []).map(declarationFromRow);
        const declaration = declarations.find((item) => item.id === declarationId)
          || signedDeclarationForReport(report, declarations) || declarations[0];
        const editor = purchaseDeclarationEditorItems(customer.quoteItems || [], declaration);
        setWorkReportDeclaration(declaration);
        setWorkReportDeclarationItems(editor.items);
        setPurchaseDeclarationItemKeys(editor.selectedKeys);
        if (declaration) setSelectedSellerId(declaration.sellerCompanyId || DEFAULT_SELLER_COMPANY.id);
        setPurchaseDeclarationsByCustomer((prev) => ({ ...prev, [customer.id]: [
          ...declarations, ...(prev[customer.id] || []).filter((item) => item.workReportId !== report.id),
        ] }));
      }
      setWorkReport({ ...report, signerName: report.signerName || customer.name });
      setWorkReportLoadBlocked(false);
      if (targetType === "maintenance") {
        setMaintenanceReportsByCustomer(prev => ({ ...prev, [customer.id]:
          [report, ...(prev[customer.id] || []).filter(item => item.id !== report.id)].sort(compareWorkReportsDesc) }));
      } else {
        setWorkReportsByCustomer(prev => ({ ...prev, [workReportKeyFromReport(report, customer.id)]: report }));
      }
    } catch (error: any) {
      if (sequence === workReportLoadSequence.current && currentWorkspaceId() === workspaceId) setMessage(`Munkalap betöltési hiba: ${error.message}`);
    }
  }

  function customerForReport(customer: Customer, reportId?: string): Customer {
    const report = reportId ? [...Object.values(workReportsByCustomer), ...(maintenanceReportsByCustomer[customer.id] || [])]
      .find((item) => item.id === reportId && item.customerId === customer.id) : undefined;
    const appointmentId = report ? report.appointmentId : customer.activeAppointmentId;
    const work = appointmentId ? allWorkCustomers.find((item) => item.id === customer.id && item.activeAppointmentId === appointmentId) : undefined;
    return { ...customer, ...work, activeAppointmentId: appointmentId, activeWorkReportId: reportId,
      appointmentType: report?.appointmentType || work?.appointmentType || customer.appointmentType,
      date: report?.workDate || work?.date || customer.date,
      time: report?.workTime || work?.time || customer.time,
      quoteItems: work?.quoteItems || (appointmentId === customer.activeAppointmentId ? customer.quoteItems : []) || [] };
  }

  function openWorkReportFor(customer: Customer = selected, reportId?: string) {
    const activeReportId = reportId || customer.activeWorkReportId;
    const scopedCustomer = customerForReport(customer, activeReportId);
    setDocumentPreviewReportId(activeReportId);
    setSelected(scopedCustomer);
    setQuoteItems(scopedCustomer.quoteItems || []);
    void loadWorkReportFor(scopedCustomer, activeReportId, view === "documentPreview" ? documentPreviewDeclarationId : undefined);
    navigateToView("workReport");
  }

  function openWorkReport() {
    openWorkReportFor(selected);
  }

  function openDocumentPreview(customer: Customer, type: DocumentPreviewType, purchaseDeclarationId?: string, reportId?: string) {
    setQuoteVersionPreview(null);
    const activeReportId = reportId || customer.activeWorkReportId;
    const customerForPreview = customerForReport(customer, activeReportId);
    setSelected(customerForPreview);
    setQuoteItems(customerForPreview.quoteItems || []);
    setDocumentPreviewType(type);
    setDocumentPreviewReportId(activeReportId);
    setDocumentPreviewDeclarationId(purchaseDeclarationId);
    setDocumentBackView(view === "documents" ? "documents" : "work");
    if (type === "quote_document") {
      setQuoteIssuedAt(new Date().toISOString());
    }
    if (type === "work_report" || type === "purchase_declaration") {
      void loadWorkReportFor(customerForPreview, activeReportId, purchaseDeclarationId);
    }
    navigateToView("documentPreview");
  }

  function updateWorkReportField(field: keyof WorkReport, value: string) {
    setWorkReport((prev) => prev[field] === value ? prev : ({
      ...prev, [field]: value, signatureDataUrl: "", signedAt: undefined, pendingDeclaration: undefined,
      privacyNotice: undefined, privacyConsentRevokedAt: undefined,
    }));
  }

  function updateWorkReportSignature(value: string, signedAt?: string, privacyNotice?: PrivacyNoticeSnapshot) {
    setWorkReport((prev) => ({
      ...prev, signatureDataUrl: value, signedAt: value ? signedAt : undefined, pendingDeclaration: undefined,
      documentSnapshot: value ? captureWorkReportSnapshot(selected, quoteItems) : prev.documentSnapshot,
      signerName: privacyNotice?.signerName || prev.signerName,
      privacyNotice: value ? privacyNotice : undefined, privacyConsentRevokedAt: undefined,
    }));
  }

  async function revokeWorkReportPrivacyConsent() {
    if (!workReport.id || !workReport.privacyNotice?.consentGranted || workReport.privacyConsentRevokedAt || workReportLoadBlocked) return;
    if (!beginAction("work-report")) return;
    const workspaceId = currentWorkspaceId();
    setWorkReportBusy(true);
    try {
      const result = await workspaceQuery(supabase.from("work_reports")
        .update({ privacy_consent_revoked_at: new Date().toISOString() })
        .eq("id", workReport.id).eq("customer_id", selected.id)
        .eq("privacy_notice->>signedAt", workReport.privacyNotice.signedAt))
        .select("*").single();
      if (currentWorkspaceId() !== workspaceId) return;
      if (result.error) throw result.error;
      const saved = workReportFromRow(result.data);
      if (!saved.privacyConsentRevokedAt) throw new Error("A visszavonásról nem érkezett visszaigazolás.");
      setWorkReport(saved);
      if (saved.appointmentType === "maintenance") {
        setMaintenanceReportsByCustomer((prev) => ({ ...prev, [selected.id]: (prev[selected.id] || []).map((report) => report.id === saved.id ? saved : report) }));
      } else {
        setWorkReportsByCustomer((prev) => ({ ...prev, [workReportKeyFromReport(saved, selected.id)]: saved }));
      }
      setMessage("A partneri hozzájárulás visszavonását rögzítettük.", "success");
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(`A visszavonás nem mentődött: ${error.message}`, "error");
    } finally {
      setWorkReportBusy(false);
      endAction("work-report");
    }
  }

  function togglePurchaseDeclarationItem(key: string) {
    updateWorkReportSignature("");
    setPurchaseDeclarationItemKeys((prev) => {
      if (prev.includes(key)) return prev.filter((itemKey) => itemKey !== key);
      return [...prev, key];
    });
  }

  function selectWorkReportSeller(sellerId: string) {
    if (sellerId !== selectedSellerId) updateWorkReportSignature("");
    setSelectedSellerId(sellerId);
  }

  async function addSellerCompany() {
    const seller = {
      name: newSellerName.trim(),
      taxNumber: newSellerTaxNumber.trim(),
      representative: newSellerRepresentative.trim(),
    };
    if (!seller.name || !seller.taxNumber || !seller.representative) {
      setMessage("Az új eladó céghez cégnév, adószám és képviselő neve is szükséges.");
      return;
    }

    const result = await supabase.from("seller_companies").insert(withWorkspace(sellerCompanyToRow(seller))).select("*").single();
    if (result.error) {
      setMessage(isMissingSellerTableError(result.error)
        ? "Az eladó cégek mentéséhez előbb futtasd az új Supabase migrációt."
        : `Eladó cég mentési hiba: ${result.error.message}`);
      return;
    }

    const savedSeller = sellerCompanyFromRow(result.data);
    setSellerCompanies((prev) => [...prev.filter((item) => item.id !== savedSeller.id), savedSeller].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, "hu")));
    selectWorkReportSeller(savedSeller.id);
    setNewSellerName("");
    setNewSellerTaxNumber("");
    setNewSellerRepresentative("");
    setMessage("Eladó cég mentve.");
  }

  async function saveWorkReport(sendEmail = false) {
    if (pendingActionsRef.current.has("work-report")) return;
    if (workReportLoadBlocked) {
      setMessage("A munkalap még nem töltődött be biztonságosan. Nyisd meg újra a dokumentumot.");
      return;
    }
    if (!reportBelongsToWork(workReport, selected)) {
      setMessage("Ez a munkalap másik munkához tartozik. Nyisd meg a megfelelő időpont dokumentumai közül.");
      return;
    }
    if (!selected.id) {
      setMessage("Előbb mentsd az ügyfelet, utána készíthető munkalap.");
      return;
    }

    const workspaceId = currentWorkspaceId();
    const previousReportId = workReport.id || selected.activeWorkReportId;
    const pendingReceipt = workReportReceiptsRef.current.get(`${workspaceId}:${selected.id}:${selected.activeAppointmentId}:${previousReportId}`);
    if (pendingReceipt) {
      if (sendEmail) await sendSavedWorkDocuments(pendingReceipt.customer, pendingReceipt.documents);
      else setMessage("A PDF-eket már elküldtük, de az állapot mentése nem fejeződött be. A PDF-küldés gombbal előbb a korábbi küldés naplózását fejezd be, utána menthetők az új módosítások.", "warning");
      return;
    }

    if (sendEmail && !selected.email?.trim()) {
      setMessage("Munkalap emailhez előbb add meg az ügyfél email címét.");
      return;
    }

    if (sendEmail && !hasValidWorkReportSignature(workReport)) {
      setMessage("Küldés előtt szükséges az egyszerű ügyfél aláírás.");
      return;
    }

    const signedAt = hasValidWorkReportSignature(workReport) ? workReport.signedAt : null;
    if (workReport.privacyNotice && !privacyNoticeMatchesWorkReportSignature(workReport.privacyNotice, workReport)) {
      setMessage("Az adatkezelési tájékoztató és a munkalap aláírása nem egyezik. Nyisd meg újra a dokumentumot.");
      return;
    }
    const reportToSave: WorkReport = {
      ...workReport,
      appointmentId: workReport.appointmentId || selected.activeAppointmentId,
      workDate: workReport.workDate || selected.date || scheduleDate,
      workTime: workReport.workTime || selected.time || shownTime || scheduleTime,
      signerName: workReport.signerName || selected.name,
      signedAt: signedAt || undefined,
      documentSnapshot: signedAt && workReport.documentSnapshot
        ? workReport.documentSnapshot : captureWorkReportSnapshot(selected, quoteItems),
    };
    const sameSignature = sameWorkReportSignature(savedReportFor(selected), reportToSave);
    const preserveDeclaration = sameSignature && Boolean(workReportDeclaration
      && signedDeclarationForReport(reportToSave, [workReportDeclaration]));
    const retryDeclaration = workReport.pendingDeclaration;
    if (retryDeclaration && (retryDeclaration.workspaceId !== workspaceId || !sameSignature || !workReport.id)) {
      setMessage("A nyilatkozat azóta megváltozott munkalaphoz tartozik. Nyisd meg újra a mentett példányt.", "warning");
      return;
    }
    if (sameSignature && normalizeAppointmentType(selected.appointmentType) === "installation" && !preserveDeclaration && !retryDeclaration) {
      setMessage("A korábbi aláíráshoz nem található egyező nyilatkozat. Ellenőrizd az eladót és a készülékeket, majd kérj új aláírást.", "warning");
      return;
    }

    if (!beginAction("work-report")) return;
    setWorkReportBusy(true);
    setMessage(sendEmail ? "Munkalap mentése és email küldése folyamatban..." : "Munkalap mentése folyamatban...", "pending");
    let reportSaved = false;
    let emailAccepted = false;
    let receiptKey: string | undefined;

    try {
      const currentAppointmentType = normalizeAppointmentType(selected.appointmentType);
      if (currentAppointmentType === "maintenance") await assertMaintenanceSelectionSaved(selected, quoteItems);
      const basePayload = withWorkspace({
        customer_id: selected.id,
        appointment_id: selected.activeAppointmentId || null,
        appointment_type: currentAppointmentType,
        work_date: reportToSave.workDate || selected.date || scheduleDate || null,
        work_time: reportToSave.workTime || selected.time || shownTime || null,
        customer_name: reportToSave.documentSnapshot!.customerName || null,
        customer_email: reportToSave.documentSnapshot!.customerEmail || null,
        customer_phone: reportToSave.documentSnapshot!.customerPhone || null,
        customer_address: reportToSave.documentSnapshot!.customerAddress || null,
        climate_summary: reportToSave.documentSnapshot!.climateSummary,
        work_description: reportToSave.workDescription || defaultWorkDescription(selected.appointmentType),
        notes: reportToSave.notes || null,
        signature_data_url: reportToSave.signatureDataUrl || null,
        signer_name: reportToSave.signerName || selected.name || null,
        signed_at: signedAt,
        privacy_notice: reportToSave.privacyNotice ? parsePrivacyNoticeSnapshot(reportToSave.privacyNotice) : null,
        created_by: user?.id || null,
      });
      const currentReportId = workReport.id || reportToSave.id || selected.activeWorkReportId;
      let data: any = null;
      let error: any = null;

      if (retryDeclaration) {
        const result = await workspaceQuery(supabase.from("work_reports").select("*")
          .eq("id", currentReportId).eq("customer_id", selected.id)).single();
        if (currentWorkspaceId() !== workspaceId) return;
        if (result.error) throw result.error;
        const current = result.data && workReportFromRow(result.data);
        if (!current || !reportBelongsToWork(current, selected) || !sameWorkReportSignature(current, reportToSave)) {
          throw new Error("A mentett munkalap megváltozott. A nyilatkozat mentése előtt nyisd meg újra.");
        }
        data = result.data;
      } else if (currentAppointmentType === "maintenance") {
        const result = currentReportId
          ? await workspaceQuery(supabase.from("work_reports").update(basePayload).eq("id", currentReportId)).select("*").single()
          : await supabase.from("work_reports").insert(basePayload).select("*").single();
        data = result.data;
        error = result.error;
      } else {
        const existingReport = savedReportFor(selected, currentAppointmentType);
        const existingReportId = currentReportId || existingReport?.id;
        const result = existingReportId
          ? await workspaceQuery(supabase.from("work_reports").update(basePayload).eq("id", existingReportId)).select("*").single()
          : await supabase.from("work_reports").insert(basePayload).select("*").single();
        data = result.data;
        error = result.error;
      }

      if (currentWorkspaceId() !== workspaceId) return;
      if (error) {
        if (currentAppointmentType === "maintenance" && errorMentionsWorkReportType(error)) {
          throw new Error("A karbantartási munkalap külön mentéséhez futtasd a SUPABASE_WORK_REPORT_TIPUS_OSZLOP.sql fájlt a Supabase-ben.");
        }
        throw error;
      }

      // Keep the saved identity even if a later email or checklist update fails.
      if (!data?.id) throw new Error("A munkalap mentéséről nem érkezett visszaigazolás.");
      reportSaved = true;
      const persistedReport = workReportFromRow(data);
      if (signedAt && !sameWorkReportSignature(persistedReport, reportToSave)) {
        throw new Error("A mentett aláírás nem egyezik. Ellenőrizd a munkalapot.");
      }
      const pendingDeclaration = currentAppointmentType === "installation" && signedAt && !preserveDeclaration
        ? retryDeclaration || {
          workspaceId: workspaceId || "",
          seller: sellerSnapshot(sellerCompanies, selectedSellerId),
          items: workReportDeclarationItems.filter((_, index) => purchaseDeclarationItemKeys.includes(String(index))),
        } : undefined;
      setWorkReport(pendingDeclaration ? { ...persistedReport, pendingDeclaration } : persistedReport);
      // Later declaration/email/logging failures cannot leave an older signed report in the persisted cache.
      if (currentAppointmentType === "maintenance") {
        setMaintenanceReportsByCustomer((prev) => ({ ...prev, [selected.id]:
          [persistedReport, ...(prev[selected.id] || []).filter((report) => report.id !== persistedReport.id)].sort(compareWorkReportsDesc) }));
      } else {
        setWorkReportsByCustomer((prev) => ({ ...Object.fromEntries(Object.entries(prev).filter(([, report]) => report.id !== persistedReport.id)),
          [workReportKeyFromReport(persistedReport, selected.id)]: persistedReport }));
      }

      if (data?.id && !data.legacy_source_key) {
        const legacySourceKey = `work_reports:${data.id}`;
        const legacyResult = await workspaceQuery(supabase
          .from("work_reports")
          .update({ legacy_source_key: legacySourceKey })
          .eq("id", data.id))
          .select("legacy_source_key")
          .maybeSingle();
        if (currentWorkspaceId() !== workspaceId) return;
        if (legacyResult.error && !errorMentionsWorkReportHistoryLink(legacyResult.error)) throw legacyResult.error;
        if (!legacyResult.error) data.legacy_source_key = legacyResult.data?.legacy_source_key || legacySourceKey;
      }

      let emailSentAt = data?.email_sent_at || undefined;
      const hasSignedReport = hasValidWorkReportSignature(reportToSave);
      const isMaintenanceReport = currentAppointmentType === "maintenance";
      const isInstallationReport = currentAppointmentType === "installation";
      let savedPurchaseDeclaration: PurchaseDeclaration | null = preserveDeclaration ? workReportDeclaration! : null;
      if (pendingDeclaration) {
        const { seller, items: declarationItems } = pendingDeclaration;
        if (!declarationItems.length) throw new Error("Válassz legalább egy készüléket a vásárlási nyilatkozathoz, majd írasd alá újra.");
        // New signatures create a separate immutable copy. The same signature has a stable retry key.
        const legacySourceKey = `purchase_declarations:${selected.id}:${data.id}:${seller.id}:${Date.parse(signedAt!)}`;
        const declarationPayload = withWorkspace(declarationToRow({
          customerId: selected.id,
          appointmentId: selected.activeAppointmentId,
          workReportId: data.id,
          seller,
          quoteItems: declarationItems,
          report: { ...reportToSave, signedAt: signedAt || reportToSave.signedAt },
          legacySourceKey,
        }));
        const declarationSourceMatch = await workspaceQuery(supabase
          .from("purchase_declarations")
          .select("*")
          .eq("customer_id", selected.id).eq("work_report_id", data.id)
          .eq("legacy_source_key", legacySourceKey))
          .maybeSingle();

        if (currentWorkspaceId() !== workspaceId) return;
        if (declarationSourceMatch.error) {
          if (isMissingSellerTableError(declarationSourceMatch.error)) {
            throw new Error("A vásárlási nyilatkozat eladóválasztásához előbb futtasd az új Supabase migrációt.");
          }
          throw declarationSourceMatch.error;
        }

        const declarationResult = declarationSourceMatch.data?.id
          ? declarationSourceMatch
          : await supabase
              .from("purchase_declarations")
              .insert(declarationPayload)
              .select("*")
              .single();

        if (currentWorkspaceId() !== workspaceId) return;
        if (declarationResult.error) {
          if (isMissingSellerTableError(declarationResult.error)) {
            throw new Error("A vásárlási nyilatkozat eladóválasztásához előbb futtasd az új Supabase migrációt.");
          }
          throw declarationResult.error;
        }
        savedPurchaseDeclaration = declarationResult.data ? declarationFromRow(declarationResult.data) : null;
        if (!savedPurchaseDeclaration || !signedDeclarationForReport(persistedReport, [savedPurchaseDeclaration])) {
          throw new Error("A vásárlási nyilatkozat mentése nem igazolt. Próbáld újra a nyilatkozat mentését.");
        }
        setWorkReportDeclaration(savedPurchaseDeclaration);
        setPurchaseDeclarationsByCustomer((prev) => {
          const current = prev[selected.id] || [];
          return { ...prev, [selected.id]: [savedPurchaseDeclaration!, ...current.filter((item) => item.id !== savedPurchaseDeclaration?.id)] };
        });
        setWorkReport(persistedReport);
      }
      const declarationSaved = Boolean(savedPurchaseDeclaration && signedDeclarationForReport(persistedReport, [savedPurchaseDeclaration]));
      if (isInstallationReport && hasSignedReport && !declarationSaved) throw new Error("Hiányzik az aláírt vásárlási nyilatkozat.");
      // Both signed snapshots must exist before the server renders attachments.
      if (sendEmail) {
        setWorkReportEmailBusy(true);
        if (currentWorkspaceId() !== workspaceId) throw new Error("A munkaterület megváltozott. A PDF-küldés leállt.");
        const response = await authenticatedFetch("/api/send-work-report", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(workReportPayload({ id: data.id }, selected,
            savedPurchaseDeclaration?.id ? [savedPurchaseDeclaration.id] : [], isInstallationReport ? "both" : "work_report")),
        }, workspaceId || undefined);
        const result = await response.json().catch(() => ({}));
        if (currentWorkspaceId() !== workspaceId) return;
        if (!response.ok || !result?.ok) throw new Error(result?.error || "Nem érkezett sikeres visszaigazolás a PDF-mellékletek küldéséről.");
        emailAccepted = true;
        emailSentAt = new Date().toISOString();
        receiptKey = `${workspaceId}:${selected.id}:${selected.activeAppointmentId}:${data.id}`;
        workReportReceiptsRef.current.set(receiptKey, {
          customer: { ...selected, activeWorkReportId: data.id }, sentAt: emailSentAt,
          documents: isInstallationReport ? "both" : "work_report", workReportId: data.id,
          purchaseDeclarationIds: savedPurchaseDeclaration?.id ? [savedPurchaseDeclaration.id] : [],
          checklist: isMaintenanceReport ? undefined : { worksheet: hasSignedReport, ...(isInstallationReport ? { purchaseDeclaration: declarationSaved } : {}), signature: hasSignedReport, docsSent: true },
        });
        if (currentWorkspaceId() !== workspaceId) return;
        const deliveryUpdate = await workspaceQuery(supabase.from("work_reports").update({ email_sent_at: emailSentAt })
          .eq("id", data.id).eq("customer_id", selected.id).eq("appointment_id", selected.activeAppointmentId!));
        if (currentWorkspaceId() !== workspaceId) return;
        if (deliveryUpdate.error) throw new Error("A PDF-eket elküldtük, de a küldés állapota nem mentődött.");
      }
      const documentEventAt = emailSentAt || signedAt || new Date().toISOString();
      if (!isMaintenanceReport) {
        await logDocument(
          selected,
          "work_report",
          workReportTitle(selected.appointmentType),
          sendEmail ? "Elküldve" : hasSignedReport ? "Aláírva, mentve" : "Mentve, aláírásra vár",
          documentEventAt
        );
        if (currentWorkspaceId() !== workspaceId) return;
      }
      if (isInstallationReport && hasSignedReport) {
        await logDocument(selected, "purchase_declaration", `Vásárlási nyilatkozat${savedPurchaseDeclaration ? ` – ${savedPurchaseDeclaration.sellerName}` : ""}`, sendEmail ? "Elküldve" : "Elkészült", documentEventAt);
        if (currentWorkspaceId() !== workspaceId) return;
      }

      if (!isMaintenanceReport) {
        await updateChecklistForCustomer(selected, {
          worksheet: hasSignedReport,
          ...(isInstallationReport ? { purchaseDeclaration: declarationSaved } : {}),
          signature: hasSignedReport,
          ...(sendEmail && hasSignedReport ? { docsSent: true } : {}),
        });
        if (currentWorkspaceId() !== workspaceId) return;
      }

      const savedReportForState: WorkReport = {
        ...workReportFromRow(data),
        id: data.id,
        customerId: data.customer_id,
        appointmentId: data.appointment_id || reportToSave.appointmentId || selected.activeAppointmentId,
        legacySourceKey: data.legacy_source_key || reportToSave.legacySourceKey,
        appointmentType: currentAppointmentType,
        workDate: data.work_date || reportToSave.workDate,
        workTime: data.work_time || reportToSave.workTime,
        createdAt: data.created_at || reportToSave.createdAt,
        updatedAt: data.updated_at || reportToSave.updatedAt,
        workDescription: data.work_description || reportToSave.workDescription,
        notes: data.notes || "",
        signatureDataUrl: data.signature_data_url || reportToSave.signatureDataUrl,
        signerName: data.signer_name || reportToSave.signerName,
        signedAt: data.signed_at || reportToSave.signedAt,
        emailSentAt,
      };
      if (isMaintenanceReport) {
        setMaintenanceReportsByCustomer((prev) => {
          const current = prev[selected.id] || [];
          const without = current.filter((report) => report.id !== savedReportForState.id);
          return { ...prev, [selected.id]: [savedReportForState, ...without].sort(compareWorkReportsDesc) };
        });
      } else {
        setWorkReportsByCustomer((prev) => ({ ...prev, [workReportKeyFromReport(savedReportForState, selected.id)]: savedReportForState }));
      }
      setWorkReport(savedReportForState);
      if (isMaintenanceReport) {
        const updatedSelected = { ...selected, activeWorkReportId: savedReportForState.id };
        setSelected(updatedSelected);
        updateWorkHistory(updatedSelected);
      }
      setMessage(sendEmail ? `${workReportTitle(selected.appointmentType)} mentve és emailben elküldve ✅` : `${workReportTitle(selected.appointmentType)} mentve ✅`);
      if (receiptKey) workReportReceiptsRef.current.delete(receiptKey);
      setWorkFocusTarget("close-actions");
      replaceView("work");
    } catch (error: any) {
      if (currentWorkspaceId() === workspaceId) setMessage(emailAccepted
        ? `A munkalap mentve és a PDF-ek elküldve, de az állapot mentése nem fejeződött be: ${error.message} A PDF-küldés gomb most csak a naplózást próbálja újra.`
        : reportSaved
          ? `A munkalap mentve, de ${sendEmail ? "a PDF-küldés nem fejeződött be" : "a kapcsolódó adatok mentése nem sikerült"}: ${error.message}`
          : `Munkalap mentési hiba: ${error.message}`, reportSaved ? "warning" : "error");
    } finally {
      setWorkReportBusy(false);
      setWorkReportEmailBusy(false);
      endAction("work-report");
    }
  }


  function allWorkReportsForPreview(customer: Customer = selected) {
    const reports = [...Object.values(workReportsByCustomer), ...maintenanceReportsFor(customer)]
      .filter((report) => report.id && report.customerId === customer.id
        && ["installation", "maintenance", "other"].includes(normalizeAppointmentType(report.appointmentType)));
    return Array.from(new Map(reports.map((report) => [report.id, report])).values()).sort(compareWorkReportsDesc);
  }

  function documentReportFor(customer: Customer = selected) {
    const activeReportId = documentPreviewReportId || customer.activeWorkReportId;
    if (activeReportId) {
      const report = maintenanceReportsFor(customer).find((item) => item.id === activeReportId);
      if (report) return report;
    }
    return savedReportFor(customer) || emptyWorkReport(customer);
  }

  function purchaseDeclarationsFor(customer: Customer = selected, options: { includeAll?: boolean } = {}) {
    if (!customer.id) return [];
    const declarations = purchaseDeclarationsByCustomer[customer.id] || [];
    if (options.includeAll || !customer.activeAppointmentId) return declarations;
    return declarations.filter((item) => item.appointmentId === customer.activeAppointmentId);
  }

  function purchaseDeclarationForPreview(customer: Customer = selected) {
    const declarations = purchaseDeclarationsFor(customer);
    if (documentPreviewDeclarationId) {
      return declarations.find((item) => item.id === documentPreviewDeclarationId);
    }
    const currentDeclaration = signedDeclarationForReport(savedReportFor(customer, "installation"), declarations);
    if (currentDeclaration) return currentDeclaration;
    if (customer.activeAppointmentId) {
      return declarations.find((item) => item.appointmentId === customer.activeAppointmentId);
    }
    return declarations[0];
  }

  function purchaseDeclarationSellerForPreview(customer: Customer = selected) {
    const declaration = purchaseDeclarationForPreview(customer);
    if (declaration) {
      return {
        id: declaration.sellerCompanyId || declaration.id || DEFAULT_SELLER_COMPANY.id,
        name: declaration.sellerName,
        taxNumber: declaration.sellerTaxNumber,
        representative: declaration.sellerRepresentative,
      };
    }
    return sellerSnapshot(sellerCompanies, selectedSellerId);
  }

  function purchaseDeclarationItemsForPreview(customer: Customer = selected) {
    const declaration = purchaseDeclarationForPreview(customer);
    if (declaration?.quoteItems?.length) return declaration.quoteItems;
    const items = customer.quoteItems?.length ? customer.quoteItems : quoteItems;
    const selectedItems = items.filter((_, index) => purchaseDeclarationItemKeys.includes(String(index)));
    return selectedItems.length ? selectedItems : items;
  }

  function documentIsReady(customer: Customer, row: PageDocumentRow) {
    const rowType = row.appointmentType || normalizeAppointmentType(customer.appointmentType);
    const signed = hasCustomerSignature(customer, rowType);
    if (row.action === "MaintenanceBundle") return maintenanceReportsFor(customer).length > 0;
    if (row.action === "MaintenanceReport") return Boolean(row.reportId);
    if (row.action === "Munkalap") return signed;
    if (row.action === "Nyilatkozat") return purchaseDeclarationsFor(customer).some(item =>
      item.id === row.purchaseDeclarationId && hasValidWorkReportSignature({signatureDataUrl: item.signatureDataUrl || "", signedAt: item.signedAt}));
    if (row.action === "MunkalapNyilatkozat") return signed && effectiveChecklistFor(customer).purchaseDeclaration;
    if (row.action === "Ajánlat") return row.status.includes("Elküld") || customer.status === "Ajánlat elküldve";
    if (row.action === "Időpont") return row.status.includes("Elküld") || row.status.includes("Rögzít");
    if (row.action === "Számla") return row.status.includes("Kész") || row.status.includes("Kiállít");
    return false;
  }


  function renderCustomerSearchPanel(title = "Ügyfélkereső") {
    return (
      <CustomerSearchPanel
        title={title}
        search={customerSearch}
        statusFilter={customerStatusFilter}
        filteredCustomers={filteredCustomers}
        hasFilter={hasCustomerFilter}
        onSearchChange={setCustomerSearch}
        onStatusFilterChange={setCustomerStatusFilter}
        onClearFilter={clearCustomerFilter}
        onOpenCustomer={openCustomerFromSearch}
        customerStatusLabel={customerStatusLabel}
      />
    );
  }



  function renderQuickAppointmentEmailPrompt() {
    if (!quickAppointmentEmailPrompt) return null;

    const delivery = quickAppointmentEmailPrompt;
    const customer = delivery.customer;
    const items = cleanQuoteItems(customer.quoteItems || []);
    const canSend = Boolean(customer.email?.trim());
    const type = normalizeAppointmentType(customer.appointmentType);
    const complete = delivery.steps.every((step) => step.sentAt && step.logged);
    const multipleEmails = delivery.steps.length > 1;

    return (
      <div role="dialog" aria-modal="true" aria-label="Időpont emailküldésének eredménye" className="fixed inset-0 z-[85] overflow-y-auto bg-slate-950/80 p-4 backdrop-blur">
        <div className="mx-auto my-8 max-w-2xl rounded-[2rem] border border-white/10 bg-slate-900 p-5 shadow-2xl md:p-6">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-cyan-200">Időpont mentve</p>
          <h2 className="mt-2 text-2xl font-black">{delivery.busy ? (multipleEmails ? "Emailek küldése…" : "Email küldése…") : complete ? (multipleEmails ? "Emailek elküldve" : "Email elküldve") : "Emailküldés eredménye"}</h2>
          <p className="mt-2 text-sm font-bold text-slate-400">
            {customer.name || "Névtelen ügyfél"} · {appointmentTypeLabel(type)} · {appointmentSummaryLabel(customer)}
          </p>
          <div className="mt-4 rounded-2xl bg-white/5 p-4 text-sm font-bold text-slate-300">
            <p>{fullCustomerAddress(customer) || "Nincs cím megadva."}</p>
            {items.length ? <p className="mt-2">{climateSummary(items)}</p> : null}
            {items.length && type === "installation" ? <p className="mt-2 text-emerald-200">Ajánlati összeg: {ft(total(items))}</p> : null}
          </div>
          {!canSend ? (
            <div className="mt-4 rounded-2xl border border-amber-300/30 bg-amber-400/20 p-4 text-sm font-black text-amber-100">
              Az időpont mentve, de email-cím nélkül nem tudunk levelet küldeni. Az email-cím az ügyfél adatlapján pótolható.
            </div>
          ) : null}
          <div className="mt-4 space-y-3" aria-live="polite">
            {delivery.steps.map((step) => <div key={step.kind} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="font-black">{step.kind === "quote" ? "Árajánlat email" : "Időpont-visszaigazoló email"}</p>
              <p className={`mt-1 text-sm font-bold ${step.sentAt ? "text-emerald-200" : step.error ? "text-amber-100" : "text-slate-300"}`}>
                {step.sentAt ? (step.logged ? "Elküldve ✅" : "Elküldve · naplózás függőben") : step.error ? "Nem sikerült elküldeni" : "Küldés folyamatban…"}
              </p>
              {step.error ? <p className="mt-2 break-words text-sm text-amber-100">{step.error}</p> : null}
            </div>)}
          </div>
          {quickAppointmentSaveWarning ? <p className="mt-4 rounded-2xl bg-amber-400/20 p-4 text-sm font-bold text-amber-100">{quickAppointmentSaveWarning}</p> : null}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button type="button" onClick={skipQuickAppointmentEmail} disabled={delivery.busy} className="rounded-2xl bg-white/10 px-5 py-4 font-black text-slate-100 disabled:opacity-50">
              {complete ? "Rendben" : "Bezárás"}
            </button>
            {!complete && canSend ? <button
              type="button"
              onClick={() => void sendQuickAppointmentEmail()}
              disabled={delivery.busy}
              className="rounded-2xl bg-emerald-400 px-5 py-4 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {delivery.busy ? "Küldés folyamatban…" : "Újrapróbálás"}
            </button> : null}
          </div>
        </div>
      </div>
    );
  }

  function renderQuickAppointmentDialog() {
    if (!quickAppointment) return null;

    const appointmentType = quickAppointment.appointmentType ? normalizeAppointmentType(quickAppointment.appointmentType) : undefined;
    const isInstallation = appointmentType === "installation";
    const isSurvey = appointmentType === "survey";
    const isMaintenance = appointmentType === "maintenance";
    const hasSelectedEmail = quickAppointment.sendAppointmentEmail || (isInstallation && quickAppointment.sendQuoteEmail);
    const isExistingMode = quickAppointment.customerMode === "existing";
    const selectedQuickCustomer = quickAppointmentSelectedCustomer(quickAppointment);
    const maintenanceInstallationWorks = selectedQuickCustomer ? customerInstallationWorks(selectedQuickCustomer) : [];
    const quickItems = quickAppointmentQuoteItems(quickAppointment, selectedQuickCustomer);
    const quickAvailability = { customers: allWorkCustomers, date: quickAppointment.date,
      appointmentType: appointmentType || "installation" as AppointmentType, items: quickItems };
    const quickStartTimes = availableAppointmentStartTimes({ ...quickAvailability, includeTime: quickAppointment.time });
    const quickRecommendedTimes = availableAppointmentSlots(quickAvailability);
    const quickTimeAvailable = quickStartTimes.includes(normalizeAppointmentTimeInput(quickAppointment.time));
    const searchTerm = normalizeSearch(quickAppointment.search);
    const quickCustomerMatches = customers
      .filter((customer) => {
        if (!searchTerm) return true;
        const haystack = normalizeSearch([
          customer.name,
          customer.phone,
          customer.email,
          customer.address,
          customer.city,
          customer.postalCode,
        ].join(" "));
        return haystack.includes(searchTerm);
      })
      .slice(0, 8);

    return (
      <div className="fixed inset-0 z-[80] overflow-y-auto bg-slate-950/80 p-4 backdrop-blur">
        <div className="mx-auto my-6 max-w-3xl rounded-[2rem] border border-white/10 bg-slate-900 p-5 shadow-2xl md:p-6">
          <fieldset disabled={quickAppointmentSaving} className="min-w-0">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.2em] text-cyan-200">Naptár gyors rögzítés</p>
              <h2 className="mt-2 text-2xl font-black">Mit szeretnél rögzíteni?</h2>
              <p className="mt-1 text-sm font-bold text-slate-400">{quickAppointment.date.replaceAll("-", ".")} · {quickTimeAvailable ? appointmentTimeRangeLabel({ appointmentType, time: quickAppointment.time, quoteItems: quickItems }) : "Válassz szabad időpontot"}</p>
            </div>
            <button type="button" onClick={() => setQuickAppointment(null)} className="rounded-2xl bg-white/10 px-4 py-3 font-black text-cyan-100">Bezárás</button>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {([
              ["installation", "Szerelés"],
              ["survey", "Felmérés"],
              ["maintenance", "Karbantartás"],
              ["other", "Egyéb munka"],
            ] as [AppointmentType, string][]).map(([type, label]) => (
              <button
                key={type}
                type="button"
                onClick={() => chooseQuickAppointmentType(type)}
                className={`rounded-2xl px-4 py-4 text-left font-black transition ${appointmentType === type ? "bg-cyan-300 text-slate-950" : "border border-white/10 bg-white/10 text-slate-100 hover:border-cyan-300/40"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {appointmentType && !isMaintenance ? (
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              <button type="button" onClick={() => chooseQuickAppointmentCustomerMode("new")} className={`rounded-2xl px-4 py-4 text-left font-black ${quickAppointment.customerMode === "new" ? "bg-emerald-400 text-slate-950" : "border border-white/10 bg-white/10 text-slate-100"}`}>
                Új ügyfél
              </button>
              <button type="button" onClick={() => chooseQuickAppointmentCustomerMode("existing")} className={`rounded-2xl px-4 py-4 text-left font-black ${quickAppointment.customerMode === "existing" ? "bg-emerald-400 text-slate-950" : "border border-white/10 bg-white/10 text-slate-100"}`}>
                Meglévő ügyfél
              </button>
            </div>
          ) : null}

          {appointmentType && (isMaintenance || isExistingMode) ? (
            <div className="mt-5 rounded-3xl border border-white/10 bg-white/5 p-4">
              <label className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Ügyfélkereső</label>
              <input className="input mt-2" value={quickAppointment.search} onChange={(event) => updateQuickAppointment({ search: event.target.value, selectedCustomerId: undefined })} placeholder="Név, telefonszám vagy cím..." />
              <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                {quickCustomerMatches.map((customer) => (
                  <button key={customer.id} type="button" onClick={() => selectQuickAppointmentCustomer(customer)} className={`w-full rounded-2xl border p-3 text-left transition ${quickAppointment.selectedCustomerId === customer.id ? "border-emerald-300 bg-emerald-400/20" : "border-white/10 bg-slate-950/60 hover:border-cyan-300/40"}`}>
                    <p className="font-black">{customer.name || "Névtelen ügyfél"}</p>
                    <p className="mt-1 text-sm text-slate-400">{customer.phone || "nincs telefonszám"} · {fullCustomerAddress(customer) || customer.city || "nincs cím"}</p>
                    {customer.quoteItems?.length ? <p className="mt-1 text-xs font-bold text-cyan-200/80">{climateSummary(customer.quoteItems)}</p> : null}
                  </button>
                ))}
                {quickCustomerMatches.length === 0 ? <div className="rounded-2xl bg-white/10 p-4 text-sm font-black text-slate-300">Nincs találat.</div> : null}
              </div>
            </div>
          ) : null}

          {appointmentType && quickAppointment.customerMode === "new" ? (
            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              <input className="input" value={quickAppointment.name} onChange={(event) => updateQuickAppointment({ name: event.target.value })} placeholder="Név" />
              <input className="input" value={quickAppointment.phone} onChange={(event) => updateQuickAppointment({ phone: event.target.value })} placeholder="Telefon" />
              <input className="input" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={quickAppointment.email} onChange={(event) => updateQuickAppointment({ email: event.target.value.toLowerCase() })} placeholder="Email" />
              <input className="input" inputMode="numeric" maxLength={4} value={quickAppointment.postalCode} onChange={(event) => updateQuickAppointmentPostalCode(event.target.value)} placeholder="Irányítószám" />
              <input className="input" value={quickAppointment.city} onChange={(event) => updateQuickAppointmentCity(event.target.value)} placeholder="Település" />
              <input className="input md:col-span-2" value={quickAppointment.address} onChange={(event) => updateQuickAppointment({ address: event.target.value })} placeholder="Cím" />
            </div>
          ) : null}

          {appointmentType && (quickAppointment.customerMode === "new" || selectedQuickCustomer) ? (
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 md:col-span-2">
                  <AppointmentTimePicker appointmentType={appointmentType} items={quickItems} time={quickAppointment.time}
                    recommendedTimes={quickRecommendedTimes} availableTimes={quickStartTimes}
                    onChange={time => updateQuickAppointment({ time })} />
                </div>
                <label className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                  <span className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">Megjegyzés</span>
                  <input className="mt-2 w-full bg-transparent text-lg font-black outline-none" value={quickAppointment.notes} onChange={(event) => updateQuickAppointment({ notes: event.target.value })} placeholder="belső megjegyzés" />
                </label>
              </div>

              {isInstallation || appointmentType === "other" ? <AppointmentItemsEditor
                extraOnly={appointmentType === "other"}
                items={quickAppointment.quoteItems}
                products={products}
                onChange={items => updateQuickAppointment({ quoteItems: items })}
              /> : null}
              {isMaintenance ? (
                <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                  <p className="mb-3 text-sm font-black text-slate-300">Kapcsolódó korábbi klímák / telepítés</p>
                  <MaintenanceDevicePicker works={maintenanceInstallationWorks}
                    installationIds={quickAppointment.maintenanceInstallationIds} selections={quickAppointment.maintenanceDeviceSelections}
                    onChange={(installationId, devices) => {
                      const ids = new Set(quickAppointment.maintenanceInstallationIds);
                      if (devices.length) ids.add(installationId); else ids.delete(installationId);
                      updateQuickAppointment({ maintenanceInstallationIds: Array.from(ids),
                        maintenanceDeviceSelections: { ...quickAppointment.maintenanceDeviceSelections, [installationId]: devices } });
                    }} />
                  {!maintenanceInstallationWorks.length ? (
                    <div className="rounded-2xl bg-amber-400/15 p-4 text-sm font-bold text-amber-100">Ennél az ügyfélnél nincs korábbi klíma rögzítve, de a karbantartási időpont így is menthető.</div>
                  ) : null}
                </div>
              ) : null}

              <div className="rounded-3xl border border-white/10 bg-white/5 p-4">
                <p className="mb-3 text-sm font-black text-slate-300">Emailküldés mentéskor</p>
                <div className="space-y-3">
                  {isInstallation ? <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-950/60 p-3 font-bold">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-400" checked={quickAppointment.sendQuoteEmail} onChange={(event) => updateQuickAppointment({ sendQuoteEmail: event.target.checked })} />
                    <span>Árajánlat küldése</span>
                  </label> : null}
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-950/60 p-3 font-bold">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-emerald-400" checked={quickAppointment.sendAppointmentEmail} onChange={(event) => updateQuickAppointment({ sendAppointmentEmail: event.target.checked })} />
                    <span>Időpont-visszaigazolás küldése</span>
                  </label>
                </div>
                {!hasSelectedEmail ? <p className="mt-3 text-sm font-bold text-slate-400">Az időpontot emailküldés nélkül mentjük.</p> : null}
              </div>
              <div className="flex flex-col gap-3 md:flex-row md:justify-end">
                <button type="button" onClick={() => setQuickAppointment(null)} className="rounded-2xl bg-white/10 px-5 py-4 font-black text-slate-100">Mégse</button>
                <button type="button" onClick={() => void saveQuickAppointment()} disabled={!quickTimeAvailable} className="rounded-2xl bg-emerald-400 px-5 py-4 font-black text-slate-950 disabled:opacity-50">{quickAppointmentSaving ? (hasSelectedEmail ? "Mentés és emailküldés…" : "Mentés…") : "Időpont mentése"}</button>
              </div>
            </div>
          ) : null}
          </fieldset>
        </div>
      </div>
    );
  }

  function renderLeadImportPanel() {
    return (
      <LeadImportPanel
        inputRef={leadImportInputRef}
        rows={leadImportRows}
        message={leadImportMessage}
        busy={leadImportBusy}
        onFileSelected={handleLeadCsvFile}
        onImport={importLeadRows}
      />
    );
  }

  async function refreshFacebookCustomers() {
    if (!initialDataReadyRef.current || currentViewRef.current !== "dashboard") return;
    const workspaceId = currentWorkspaceId();
    const previousLoad = lastCustomerLoadRef.current;
    await loadCustomersFromDb({ background: true, preserveEditing: true });
    if (currentWorkspaceId() === workspaceId && currentViewRef.current === "dashboard" && lastCustomerLoadRef.current === previousLoad) {
      throw new Error("Az ügyféllista frissítése nem sikerült.");
    }
  }

  async function openFacebookCustomer(customerId: string) {
    const workspaceId = currentWorkspaceId();
    const previousLoad = lastCustomerLoadRef.current;
    await loadCustomersFromDb({ background: true, preserveEditing: true });
    if (currentWorkspaceId() !== workspaceId || currentViewRef.current !== "dashboard") return;
    const latest = lastCustomerLoadRef.current;
    if (!latest || latest === previousLoad || latest.workspaceId !== workspaceId) {
      throw new Error("Az ügyfél friss adatai nem tölthetők be. Próbáld újra.");
    }
    const customer = latest.customers.find((item) => item.id === customerId);
    if (!customer) throw new Error("A kapcsolódó ügyfél már nem érhető el.");
    openCustomer(customer, "lead", true);
  }

  function renderWarehouseQuickView() {
    if (inventoryRead.phase !== "ready") {
      return <Card title="Raktár gyorsnézet">
        <p role="status">{inventoryRead.phase === "loading" ? "Készlet betöltése…" : "A készlet nem frissült."}</p>
        <button type="button" className="mt-3 rounded-xl bg-cyan-300/10 px-4 py-3 font-bold" onClick={() => navigateToView("warehouse")}>Raktár megnyitása</button>
      </Card>;
    }
    const warehouseRows = products
      .map((product: any) => {
        const stock = stockOf(product.id);
        const reserved = reservedForProduct(product.id);
        return { product, stock, reserved, free: stock - reserved };
      })
      .filter((row) => row.stock > 0 || row.reserved > 0);
    const visibleWarehouseRows = warehouseRows.slice(0, DASHBOARD_WAREHOUSE_LIMIT);
    const hiddenWarehouseCount = Math.max(0, warehouseRows.length - visibleWarehouseRows.length);

    return (
      <Card title="Raktár gyorsnézet">
        <div className="space-y-3">
          {visibleWarehouseRows.length === 0 ? <div className="rounded-2xl bg-slate-900/80 p-4 font-black text-slate-300">Nincs megjeleníthető készlet.</div> : null}
          {visibleWarehouseRows.map(({ product, stock, reserved, free }) => (
            <div key={product.id} className="rounded-2xl bg-slate-900/80 p-4">
              <div className="flex justify-between gap-3">
                <span className="font-black">{product.name}</span>
                <b className={free >= 0 ? "text-emerald-300" : "text-red-300"}>{free >= 0 ? `${free} szabad` : `${Math.abs(free)} db hiány`}</b>
              </div>
              <div className="mt-2 text-xs text-slate-400">
                raktáron: {stock} db · lefoglalva: {reserved} db
                {reserved > stock ? <span className="mt-2 block font-black text-red-300">Figyelem: több van lefoglalva, mint készleten.</span> : null}
              </div>
            </div>
          ))}
        </div>
        {hiddenWarehouseCount > 0 ? (
          <button
            onClick={() => navigateToView("warehouse")}
            className="mt-4 w-full rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-sm font-black text-cyan-100 transition hover:border-cyan-300/50 hover:bg-cyan-300/20"
          >
            További {hiddenWarehouseCount} tétel a Raktár / klímák oldalon
          </button>
        ) : null}
      </Card>
    );
  }


  function renderDraftNoticePanel() {
    if (!draftNotice) return null;

    return (
      <Card title="Folyamatban lévő szerkesztés">
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-950/60 p-3">
            <p className="font-black text-slate-100">{draftNotice.customer.name || "Névtelen ügyfél"}</p>
            <p className="text-sm text-slate-400">{draftNotice.customer.phone || draftNotice.customer.email || [draftNotice.customer.postalCode, draftNotice.customer.city].filter(Boolean).join(" ") || "nincs adat"}</p>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <button onClick={continueCustomerDraft} className="rounded-2xl bg-cyan-300 px-4 py-3 font-black text-slate-950">Szerkesztés folytatása</button>
            <button onClick={discardCustomerDraft} className="rounded-2xl bg-white/10 px-4 py-3 font-black text-slate-200">Helyi piszkozat elvetése</button>
          </div>
        </div>
      </Card>
    );
  }

  function renderDashboardLeadsPanel() {
    return (
      <Card title="Új érdeklődők">
        <div className="mb-4 flex flex-col gap-2 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>{dashboardLeadCustomers.length} aktív érdeklődő</span>
          {dashboardLeadCustomers.length > LIST_PAGE_SIZE ? <span>Maximum {LIST_PAGE_SIZE} ügyfél oldalanként</span> : null}
        </div>
        <div className="space-y-3">
          {dashboardLeadCustomers.length === 0 ? <div className="rounded-2xl bg-white/10 p-4 font-black text-slate-300">Nincs ilyen érdeklődő.</div> : null}
          {visibleLeadCustomers.map((c)=>(
            <div key={c.id} className="rounded-3xl border border-white/10 bg-slate-900/80 p-4 transition hover:border-cyan-300/40">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <button type="button" onClick={()=>openCustomer(c,"lead")} className="min-w-0 flex-1 text-left">
                  <p className="text-lg font-black">{c.name}</p>
                  <p className="text-sm text-slate-400">{c.city || "nincs település"} · {c.email || c.phone || "nincs elérhetőség"}</p>
                  {!c.need || cleanQuoteItems(c.quoteItems).some((item) => Number(item.quantity) > 0) ? <p className="mt-1 text-xs text-cyan-200/80">{climateSummary(c.quoteItems)}</p> : null}
                  {c.need ? <p className="mt-1 break-words text-sm font-bold text-cyan-200">Érdeklődés: {c.need}</p> : null}
                  {customerInquiryLabel(c) ? <p className="mt-1 text-xs font-bold text-emerald-200/80">{customerInquiryLabel(c)}</p> : null}
                </button>
                <div className="flex flex-wrap items-center gap-2 md:justify-end">
                  <span className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-bold">{customerStatusLabel(c)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        <PaginationControls currentPage={dashboardLeadPagination.currentPage} pageCount={dashboardLeadPagination.pageCount} totalCount={dashboardLeadCustomers.length} label="ügyfél" onPageChange={setLeadPage} />
      </Card>
    );
  }



  if (view==="documentPreview") {
    if (documentPreviewType === "quote_version") {
      const preview = quoteVersionPreview;
      const visible = preview && preview.workspaceId === activeWorkspace?.id && preview.userId === user.id;
      return <Shell>
        <div className="print:hidden">
          <Back onClick={() => goBack(documentBackView)} />
          {visible && preview.document.kind === "sent" && <div className="mb-4 rounded-2xl border border-white/10 bg-white/5 p-4">
            <QuoteDeliveryStatus key={preview.document.id} onCheck={() => checkQuoteDelivery(preview.customer.id, preview.document.id)} />
          </div>}
          {visible ? <button type="button" onClick={() => window.print()} className="document-action-button mb-5 rounded-2xl bg-white/10 px-5 py-4 font-black text-white">Nyomtatás / mentés PDF-be</button> : null}
        </div>
        {visible ? <div className="print-document-area"><QuoteDocumentVersionPreview document={preview.document} customer={preview.customer} workspaceSettings={workspaceSettings} /></div>
          : <p>Nyisd meg újra az árajánlatot a Dokumentumok között.</p>}
      </Shell>;
    }
    const report = documentReportFor(selected);
    const isAppointmentPreview = documentPreviewType === "appointment_confirmation";
    const isQuotePreview = documentPreviewType === "quote_document";
    const isAllWorkReportsPreview = documentPreviewType === "all_work_reports";
    const allPreviewReports = allWorkReportsForPreview(selected);
    return (
      <Shell>
        <style>{`@media print { @page { size: A4 portrait; margin: 0; } html, body { width: 210mm !important; min-height: 297mm !important; margin: 0 !important; background: #fff !important; } body * { visibility: hidden !important; } .print-document-area, .print-document-area * { visibility: visible !important; } .print-document-area { position: absolute !important; left: 0 !important; top: 0 !important; width: 210mm !important; background: #fff !important; } .doc-print-page { box-sizing: border-box !important; width: 210mm !important; max-width: 210mm !important; min-height: 297mm !important; height: 297mm !important; margin: 0 !important; box-shadow: none !important; border: 0 !important; border-radius: 0 !important; overflow: hidden !important; page-break-after: always !important; break-after: page !important; } .work-report-doc { height: auto !important; overflow: visible !important; padding: 14mm !important; font-size: 11.5px !important; line-height: 1.5 !important; } .purchase-doc { height: auto !important; overflow: visible !important; padding: 19mm 25mm 18mm !important; font-size: 12pt !important; line-height: 1.15 !important; } .doc-print-page * { box-sizing: border-box !important; } .doc-print-page:last-child { page-break-after: auto !important; break-after: auto !important; } }`}</style>
        <Back onClick={()=>goBack(documentBackView)}/>
        <div className="print:hidden">
          {documentBackView === "documents" || isAppointmentPreview || isQuotePreview || isAllWorkReportsPreview ? (
            <div className="mb-5"><button onClick={()=>window.print()} className="document-action-button w-full rounded-2xl bg-white/10 px-5 py-4 font-black text-white sm:w-auto">Nyomtatás / mentés PDF-be</button></div>
          ) : (
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button onClick={()=>openWorkReportFor(selected, documentPreviewReportId)} className="document-action-button rounded-2xl bg-emerald-400/20 px-5 py-4 font-black text-emerald-100">Munkalap szerkesztése / aláírás</button>
              <button onClick={()=>saveWorkReport(true)} className="document-action-button rounded-2xl bg-blue-400/20 px-5 py-4 font-black text-blue-100">Mentés és email küldése</button>
            </div>
          )}
        </div>
        <div className="print-document-area print:bg-white">
          {isAllWorkReportsPreview ? (
            <AllWorkReportsDocument customer={selected} reports={allPreviewReports} quoteItems={quoteItems} workspaceSettings={workspaceSettings}/>
          ) : documentPreviewType === "purchase_declaration" ? (
            <PurchaseDeclarationDocument customer={{ ...selected, quoteItems: purchaseDeclarationItemsForPreview(selected) }} report={report} quoteItems={purchaseDeclarationItemsForPreview(selected)} seller={purchaseDeclarationSellerForPreview(selected)} declaration={purchaseDeclarationForPreview(selected)}/>
          ) : isAppointmentPreview ? (
            <AppointmentConfirmationDocument customer={selected} quoteItems={quoteItems} workspaceSettings={workspaceSettings}/>
          ) : isQuotePreview ? (
            <QuoteDocument customer={selected} quoteItems={quoteItems} quoteIssuedAt={quoteIssuedAt} workspaceSettings={workspaceSettings}/>
          ) : (
            <WorkReportDocument customer={selected} report={report} quoteItems={quoteItems} workspaceSettings={workspaceSettings}/>
          )}
        </div>
      </Shell>
    );
  }


  function documentLibrarySectionsFor(customer: Customer) {
    const rows = documentRowsFor(customer);
    const coreRows = rows.filter((row) => row.action !== "Számla" && row.action !== "Nyilatkozat" && row.action !== "Ajánlat");
    const declarationRows = rows.filter((row) => row.action === "Nyilatkozat");
    const invoiceRows = rows.filter((row) => row.action === "Számla");
    const maintenanceRows = maintenanceDocumentRowsFor(customer, true);

    return [
      { title: "Alap dokumentumok", rows: coreRows },
      { title: "Eladói nyilatkozatok", rows: declarationRows },
      { title: "Számlák", rows: invoiceRows },
      { title: "Karbantartási munkalapok", rows: maintenanceRows },
    ].filter((section) => section.rows.length);
  }

  function renderDocumentLibraryRow(customer: Customer, row: PageDocumentRow) {
    return (
      <div key={`${row.title}-${row.reportId || row.purchaseDeclarationId || row.reportDateLabel || row.reportDate || row.action}`} className="rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <p className="min-w-0 font-black leading-tight md:flex-1">{row.title}</p>
          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            <DocumentLibraryActionButtons customer={customer} row={row} ready={documentIsReady(customer, row)} onPreview={openDocumentPreview} onSendPdf={sendSavedWorkDocuments} pdfEmailBusy={workReportEmailBusy}/>
            <span className={`w-fit shrink-0 rounded-full px-3 py-1 text-xs font-black ${documentStatusClass(row.status)}`}>{row.status}</span>
          </div>
        </div>
      </div>
    );
  }

  function renderDocumentLibrarySection(customer: Customer, title: string, rows: PageDocumentRow[]) {
    if (!rows.length) return null;

    return (
      <div key={title} className="rounded-3xl border border-white/10 bg-slate-950/40 p-3">
        <div className="mb-2 flex items-center justify-between gap-3 px-1">
          <p className="text-sm font-black uppercase tracking-wide text-slate-400">{title}</p>
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-black text-slate-300">{rows.length} db</span>
        </div>
        <div className="space-y-2">
          {rows.map((row) => renderDocumentLibraryRow(customer, row))}
        </div>
      </div>
    );
  }

  function renderDocumentLibraryCustomerCard(customer: Customer, batch?: QuoteBatch) {
    const sections = documentLibrarySectionsFor(customer);

    return (
      <div key={customer.id} className="document-customer-card rounded-3xl border bg-slate-900/80 p-4">
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-xl font-black">{customer.name || "Névtelen ügyfél"}</p>
            <p className="mt-1 text-sm text-slate-400">{fullCustomerAddress(customer)}{customer.date ? ` · ${customer.date.replaceAll("-", ".")} ${customer.time || ""}` : ""}</p>
            <p className="mt-1 text-xs font-bold text-cyan-200/80">{climateSummary(customer.quoteItems)}</p>
            {customerInquiryLabel(customer) ? <p className="mt-1 text-xs font-bold text-emerald-200/80">{customerInquiryLabel(customer)}</p> : null}
          </div>
          <button onClick={()=>openCustomer(customer,"work")} className="rounded-2xl bg-cyan-300 px-4 py-3 text-sm font-black text-slate-950">Ügyfél megnyitása</button>
        </div>
        <div className="space-y-3">
          <section className="rounded-3xl border border-white/10 bg-slate-950/40 p-3">
            <h3 className="mb-2 px-1 text-sm font-black uppercase tracking-wide text-slate-400">Árajánlatok</h3>
            {renderQuoteDocuments(customer, "documents", batch)}
          </section>
          {sections.map((section) => renderDocumentLibrarySection(customer, section.title, section.rows))}
        </div>
      </div>
    );
  }


  if (view==="documents") {
    const documentCustomers = filteredCustomers;
    const documentPagination = documentCustomerPagination;
    const visibleDocumentCustomers = visibleDocumentCustomersForLoad;
    if (showingQuoteHistory && historyFilter) {
      const { workspaceId, userId } = historyFilter;
      return <Shell>
        <Back onClick={() => { setHistoryFilter(null); goBack(); }} />
        <Card title="Kiküldött árajánlatok">
          <div className="mb-4 flex flex-wrap gap-2">
            <button type="button" className="document-action-button rounded-xl bg-white/10 px-4 py-3 text-sm font-bold"
              onClick={() => setHistoryFilter(null)}>Dokumentumok ügyfelenként</button>
            <button type="button" className="document-action-button rounded-xl bg-white/10 px-4 py-3 text-sm font-bold"
              onClick={() => openTask("quotes")}>Utánkövetés</button>
          </div>
          <QuoteHistory key={JSON.stringify([workspaceId, userId])} filter={historyFilter} onFilter={setHistoryFilter}
            customers={customers} onCheck={checkQuoteDelivery} onCustomer={customer => openCustomer(customer, "lead")}
            onPreview={(customer, document) => {
              if (currentWorkspaceId() !== workspaceId || authUserIdRef.current !== userId || currentViewRef.current !== "documents") return;
              setQuoteVersionPreview({ workspaceId, userId, customer, document });
              setDocumentPreviewType("quote_version");
              setDocumentBackView("documents");
              navigateToView("documentPreview");
            }} />
        </Card>
      </Shell>;
    }
    return (
      <Shell>
        <Back onClick={()=>goBack()}/>
        <Layout>
          <Main>
            <Card title="Dokumentumok ügyfelenként">
              {activeWorkspace && <button type="button" onClick={onOpenQuoteHistory} className="document-action-button mb-4 rounded-2xl bg-cyan-300 px-5 py-3 font-black text-slate-950">
                Kiküldött árajánlatok
              </button>}
              <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto_auto_auto]">
                <input className="input" value={customerSearch} onChange={(event)=>setCustomerSearch(event.target.value)} placeholder="Keresés név, telefon, település, cím vagy klíma alapján..." />
                <select className="input" value={customerStatusFilter} onChange={(event)=>setCustomerStatusFilter(event.target.value)}>
                  <option value="all">Összes státusz</option>
                  {STATUS_OPTIONS.map((status)=><option key={status} value={status}>{status}</option>)}
                </select>
                <button type="button" onClick={() => void refreshVisibleDocumentData()} disabled={dataLoading} className="document-action-button rounded-2xl bg-white/10 px-5 py-4 font-black text-cyan-100 disabled:opacity-60">{dataLoading ? "Frissítés..." : "Frissítés"}</button>
                <button type="button" onClick={() => void exportAllDocumentData()} disabled={documentExportBusy || dataLoading} className="document-action-button rounded-2xl bg-emerald-300 px-5 py-4 font-black text-slate-950 disabled:opacity-60">{documentExportBusy ? "Export..." : "Teljes Excel export"}</button>
                <button type="button" onClick={() => void exportSignedDocumentArchive()} disabled={signedDocumentArchiveBusy || dataLoading} className="document-action-button rounded-2xl bg-orange-400 px-5 py-4 font-black text-slate-950 disabled:opacity-60">{signedDocumentArchiveBusy ? "Mentés..." : "Aláírt doksik ZIP"}</button>
              </div>
              <DocumentExportOptions key={JSON.stringify([activeWorkspace?.id, user.id])} busy={documentExportBusy || dataLoading}
                canReadHistory={Boolean(activeWorkspace?.id)} onExport={exportAllDocumentData} />
              {hasCustomerFilter ? <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white/5 p-3 text-sm font-bold text-slate-300"><span>{documentCustomers.length} találat</span><button onClick={clearCustomerFilter} className="document-action-button rounded-xl bg-white/10 px-3 py-2 text-cyan-100">Szűrő törlése</button></div> : null}
              <div className="space-y-4">
                {documentCustomers.length === 0 ? <div className="rounded-2xl bg-white/10 p-4 font-black text-slate-300">Nincs találat.</div> : null}
                <QuoteDocumentPage key={JSON.stringify([user.id, activeWorkspace?.id, visibleDocumentCustomersForLoadKey, documentRefresh])}
                  workspaceId={activeWorkspace?.id ?? ""} customerIds={visibleDocumentCustomers.map(customer => customer.id)}>
                  {batch => visibleDocumentCustomers.map(customer => renderDocumentLibraryCustomerCard(customer, batch))}
                </QuoteDocumentPage>
              </div>
              <PaginationControls currentPage={documentPagination.currentPage} pageCount={documentPagination.pageCount} totalCount={documentCustomers.length} label="ügyfél" onPageChange={setDocumentPage} />
            </Card>
          </Main>
          <Side><Gradient title="Dokumentum állapot" value={`${documentCustomers.length} ügyfél`}/>{renderCustomerSearchPanel("Gyors kereső")}</Side>
        </Layout>
      </Shell>
    );
  }

  async function openAdditionalQuote() {
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    const generation = authLoadGenerationRef.current;
    const sourceView = currentViewRef.current;
    const current = () => currentWorkspaceId() === workspaceId && authLoadGenerationRef.current === generation
      && selectedCustomerIdRef.current === selected.id && currentViewRef.current === sourceView;
    if (!workspaceId || !userId || !beginAction("quote-open")) return;
    try {
      // Work cards can display the installation address. The standalone email API
      // uses the saved customer contact, so the preview must use that same contact.
      const { data, error } = await supabase.from("customers").select("name,email,phone,city,postal_code,address,need")
        .eq("workspace_id", workspaceId).eq("id", selected.id).single();
      if (error || !data) throw new Error("Az ügyfél mentett adatait nem sikerült betölteni.");
      if (!current()) return;
      setAdditionalRecipient({ workspaceId, userId, customer: {
        ...EMPTY_CUSTOMER, id: selected.id, name: data.name || "", email: data.email || "", phone: data.phone || "",
        ...customerLocationFromData(data.city, data.postal_code, data.address), address: data.address || "", need: data.need || "",
      } });
      navigateToView("additionalQuote");
    } catch (error) {
      if (current()) setMessage(error instanceof Error ? error.message : "Az ügyfél betöltése nem sikerült.", "error");
    } finally { endAction("quote-open"); }
  }

  function renderQuoteActions() {
    if (!activeWorkspace || !customers.some(customer => customer.id === selected.id)) return null;
    return <button type="button" disabled={quoteEmailBusy || customerSaveBusy || workActionBusy || pendingActions.includes("quote-open")} onClick={openAdditionalQuote}
      className="w-full rounded-2xl bg-cyan-300 px-5 py-3 font-black text-slate-950">Új árajánlat</button>;
  }

  function openQuoteForReview() {
    const scope = manualQuoteScope(currentWorkspaceId(), authUserIdRef.current, selected);
    const attempt = quoteReceiptsRef.current.get(scope);
    if (!attempt?.sentAt && !cleanQuoteItems(quoteItems).length) {
      setMessage("Az előnézethez adj hozzá legalább egy klímát vagy tételt.", "warning");
      return;
    }
    const issuedAt = attempt ? JSON.parse(attempt.requestBody).quoteIssuedAt : storedManualQuoteAttempt(scope)?.issuedAt;
    setQuoteIssuedAt(issuedAt || new Date().toISOString());
    navigateToView("quotePreview");
  }

  function renderQuoteDocuments(customer: Customer, source: "documents" | "work", batch?: QuoteBatch) {
    if (!activeWorkspace || !user || !customer.id) return null;
    const workspaceId = activeWorkspace.id;
    const userId = user.id;
    const appointmentId = source === "work" ? customer.activeAppointmentId : undefined;
    const allDocuments = documentsByCustomer[customer.id] || [];
    const receipts: QuoteDocumentReceipt[] = allDocuments.flatMap(doc => {
      if (doc.type !== "quote_email") return [];
      const linkedQuoteId = !doc.appointmentId && customer.quoteReceiptScope && quoteDocumentFor(customer, [doc])
        ? customer.activeQuoteId : undefined;
      if (appointmentId && doc.appointmentId !== appointmentId && !linkedQuoteId) return [];
      const sentAt = sentDocumentTimestamp(doc);
      return sentAt ? [{ id: doc.id || `${doc.appointmentId || customer.id}:${sentAt}`, sentAt, appointmentId: doc.appointmentId, quoteId: linkedQuoteId }] : [];
    });
    return <QuoteDocuments workspaceId={workspaceId} customerId={customer.id} appointmentId={appointmentId}
      batch={batch}
      activeQuoteId={source === "work" ? customer.activeQuoteId : undefined} receipts={receipts}
      revision={documentRefresh + timeValue(customer.quoteSentAt)}
      onPreview={document => {
        if (currentWorkspaceId() !== workspaceId || authUserIdRef.current !== userId) return;
        setQuoteVersionPreview({ workspaceId, userId, customer, document });
        setDocumentPreviewType("quote_version");
        setDocumentBackView(source);
        navigateToView("documentPreview");
      }} />;
  }

  if (view === "additionalQuote" && activeWorkspace) {
    const workspaceId = activeWorkspace.id;
    const customer = additionalRecipient?.workspaceId === workspaceId && additionalRecipient.userId === user.id
      && additionalRecipient.customer.id === selected.id ? additionalRecipient.customer : null;
    if (!customer) return <Shell><Back onClick={() => goBack()} /><p>Az ügyfél már nem elérhető ezen a munkaterületen.</p></Shell>;
    const generation = authLoadGenerationRef.current;
    const current = () => currentWorkspaceId() === workspaceId && authLoadGenerationRef.current === generation
      && selectedCustomerIdRef.current === customer.id && currentViewRef.current === "additionalQuote";
    return <AdditionalQuotePanel key={JSON.stringify([workspaceId, user.id, customer.id])} sessionScope={JSON.stringify([workspaceId, user.id])}
      customer={customer} products={products} settings={workspaceSettings}
      onBack={() => goBack()} onSend={async (items, pricingMode, issuedAt, deliveryId) => {
        if (!current()) throw new Error("Az aktív ügyfél vagy munkaterület megváltozott.");
        if (!customer.email?.trim()) throw new Error("A küldéshez mentsd az ügyfél email-címét az adatlapján.");
        // This is a separate commercial offer. Its immutable delivery is its history
        // record, even when the customer already has a survey or a completed job.
        const target = { ...customer, activeAppointmentId: undefined, activeQuoteId: undefined, date: undefined,
          time: undefined, appointmentType: "installation" as const, quotePricingMode: pricingMode };
        const response = await authenticatedFetch("/api/send-quote", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...quotePayload(target, items, issuedAt), quoteDeliveryId: deliveryId }) }, workspaceId);
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.ok !== true || result.deliveryId !== deliveryId) {
          throw new Error(result?.error || "A küldés eredményét nem sikerült igazolni. Ellenőrizd az árajánlatot a Dokumentumok között.");
        }
      }} onSent={() => {
        if (!current()) return;
        setAdditionalRecipient(null);
        setMessage("Árajánlat elküldve. A Dokumentumok között megnyithatod.", "success");
        goBack("lead");
        // Only the server knows whether a callback-only lead qualified for a status change.
        void supabase.from("customers").select("status").eq("workspace_id", workspaceId).eq("id", customer.id)
          .maybeSingle().then(({ data }) => {
            if (currentWorkspaceId() !== workspaceId || authLoadGenerationRef.current !== generation || data?.status !== "Ajánlat elküldve") return;
            const apply = (row: Customer) => row.id === customer.id && !row.activeAppointmentId && row.status === "Visszahívandó"
              ? { ...row, status: data.status } : row;
            setCustomers(rows => rows.map(apply));
            setSelected(apply);
          });
      }} />;
  }

  if (view==="lead") return (
    <LeadPanel
      quoteActions={renderQuoteActions()}
      saving={customerSaveBusy}
      selected={selected}
      customers={customers}
      timelineItems={customerTimelineItems(selected)}
      onBack={()=>goBack()}
      onSaveCustomerOnly={saveCustomerOnly}
      onSaveCustomerAndQuote={()=>saveCustomer("quote")}
      onScheduleSurvey={saveCustomerAndScheduleSurvey}
      onDeleteCustomer={deleteCustomer}
      onRememberExternalCustomer={rememberExternalCustomer}
      onRecordCustomerPhoneCall={recordCustomerPhoneCall}
      phoneCallNotes={renderPhoneCallNotes()}
      onUpdateSelectedField={updateSelectedField}
      onUpdateCustomerStatus={updateCustomerStatus}
    />
  );

  if (view === "quote" || view === "quotePreview") {
    const scope = manualQuoteScope(currentWorkspaceId(), authUserIdRef.current, selected);
    const attempt = quoteReceiptsRef.current.get(scope);
    const deliveryStep = attempt?.sentAt ? "record" : attempt || storedManualQuoteAttempt(scope) ? "retry" : undefined;
    const sentAt = quoteSentAtFor(selected);
    if (view === "quote") return (
      <QuoteBuilderPanel
        quoteActions={sentAt || deliveryStep ? renderQuoteActions() : undefined}
        selected={selected}
        quoteItems={quoteItems}
        products={products}
        totalAmount={t}
        installerAmount={installer}
        materialAmount={materialPrice}
        quoteEmailBusy={quoteEmailBusy}
        quoteSentAt={sentAt}
        deliveryStep={deliveryStep}
        canEditWorkResources={canEditWorkResources}
        quotePricingMode={selected.quotePricingMode || "bundle"}
        onBack={()=>goBack()}
        onPreview={openQuoteForReview}
        onSchedule={startInstallationScheduleFromQuote}
        onQuotePricingModeChange={updateQuotePricingMode}
        onUpdateQuoteItem={updateQuoteItem}
        onUpdateQuoteProduct={updateQuoteProduct}
        onRemoveQuoteItem={removeQuoteItem}
        onSyncQuoteItemPrice={syncQuoteItemPrice}
        onAddQuoteItem={addQuoteItem}
        onAddManualQuoteItem={addManualQuoteItem}
      />
    );

    const previewCustomer = deliveryStep === "record" && attempt ? attempt.customer : selected;
    const previewItems = cleanQuoteItems(deliveryStep === "record" ? previewCustomer.quoteItems : quoteItems);
    const workspaceId = currentWorkspaceId();
    const userId = authUserIdRef.current;
    return (
      <QuotePreviewPanel
        selected={previewCustomer}
        quoteItems={previewItems}
        totalAmount={total(previewItems)}
        quoteEmailBusy={quoteEmailBusy}
        quoteIssuedAt={quoteIssuedAt}
        quoteSentAt={attempt?.sentAt || sentAt}
        deliveryStep={deliveryStep}
        workspaceSettings={workspaceSettings}
        onBack={() => goBack("quote")}
        onPrint={() => window.print()}
        onSendQuote={async () => {
          const complete = await sendQuoteEmail();
          if (complete && currentViewRef.current === "quotePreview" && selectedCustomerIdRef.current === selected.id
            && authUserIdRef.current === userId && currentWorkspaceId() === workspaceId) goBack("quote");
        }}
        onSchedule={startInstallationScheduleFromQuote}
        onQuotePricingModeChange={updateQuotePricingMode}
      />
    );
  }

  if (view==="schedule") {
    const isExistingSchedule = Boolean(selected.date) && normalizeAppointmentType(selected.appointmentType) === normalizedScheduleAppointmentType;
    const showChoice = normalizedScheduleAppointmentType === "installation" && selected.quotePricingMode === "alternatives"
      && !selected.stockDeducted && cleanQuoteItems(quoteItems).length > 1;
    const selectedIndex = showChoice && installationChoice?.work === selected && installationChoice.items === quoteItems
      ? installationChoice.index : undefined;
    const chosen = showChoice ? acceptedInstallationItem(quoteItems, selectedIndex) : undefined;
    const bookingItems = showChoice ? (chosen ? [chosen] : []) : quoteItems;
    const availability = {
      customers: allWorkCustomers,
      date: scheduleDate,
      selectedCustomerId: selected.id,
      selectedAppointmentId: isExistingSchedule ? selected.activeAppointmentId : undefined,
      appointmentType: normalizedScheduleAppointmentType,
      items: bookingItems,
    };
    const free = availableAppointmentSlots(availability);
    const freeStartTimes = availableAppointmentStartTimes({ ...availability, includeTime: scheduleTime });
    return (
      <SchedulePanel
        saving={scheduleSaveBusy}
        selected={selected}
        isExistingSchedule={isExistingSchedule}
        mode={mode}
        calDate={calDate}
        calendarCustomers={calendarCustomers}
        message={message}
        scheduleDate={scheduleDate}
        scheduleTime={scheduleTime}
        shownTime={shownTime}
        appointmentType={normalizedScheduleAppointmentType}
        freeSlots={free}
        freeStartTimes={freeStartTimes}
        quoteItems={quoteItems}
        bookingItems={bookingItems}
        chosenIndex={selectedIndex}
        onChooseAlternative={showChoice ? (index) => setInstallationChoice({ work: selected, items: quoteItems, index }) : undefined}
        products={products}
        maintenanceInstallationWorks={normalizedScheduleAppointmentType === "maintenance" ? customerInstallationWorks(selected) : []}
        maintenanceSelectionLocked={Boolean(selected.activeAppointmentId && (selected.status === "Lezárva" || hasCustomerSignature(selected, "maintenance")))}
        maintenanceInstallationIds={selected.maintenanceInstallationIds ?? (normalizedScheduleAppointmentType === "maintenance" ? (customerInstallationWorks(selected).map((work) => work.activeAppointmentId).filter(Boolean) as string[]) : [])}
        totalQuantity={showChoice ? qty(bookingItems) : q}
        sendAppointmentNotice={sendAppointmentNotice}
        appointmentEmailBusy={appointmentEmailBusy}
        onBack={()=>goBack(isExistingSchedule ? "work" : "quote")}
        onSaveSchedule={()=>void saveSchedule(selectedIndex)}
        onSelectDate={setScheduleDate}
        onMode={setMode}
        onStep={step}
        onOpenCustomer={(customer)=>openCustomer(customer,"work")}
        onSetScheduleTime={setScheduleTime}
        onUpdateQuoteItem={updateQuoteItem}
        onUpdateQuoteProduct={updateQuoteProduct}
        onAddQuoteItem={addQuoteItem}
      onChangeQuoteItems={setQuoteItems}
        onToggleMaintenanceInstallation={updateMaintenanceInstallationSelection}
        onSetSendAppointmentNotice={setSendAppointmentNotice}
      />
    );
  }

  if (view==="workReport") return (
    <WorkReportPanel
      selected={selected}
      quoteItems={quoteItems}
      scheduleDate={scheduleDate}
      shownTime={shownTime}
      workReport={workReport}
      workReportBusy={workReportBusy || workReportLoadBlocked}
      workReportEmailBusy={workReportEmailBusy}
      message={message}
      sellerCompanies={sellerCompanies}
      selectedSellerId={selectedSellerId}
      newSellerName={newSellerName}
      newSellerTaxNumber={newSellerTaxNumber}
      newSellerRepresentative={newSellerRepresentative}
      purchaseDeclarationItemKeys={purchaseDeclarationItemKeys}
      purchaseDeclarationItems={workReportDeclarationItems}
      savedDeclaration={workReportDeclaration}
      onBack={()=>goBack("work")}
      onSave={(sendEmail)=>saveWorkReport(sendEmail)}
      onUpdateWorkReportField={updateWorkReportField}
      privacyConfig={workspaceSettings.documentSettings.privacyNotice}
      onSignatureChange={updateWorkReportSignature}
      onRevokePrivacyConsent={revokeWorkReportPrivacyConsent}
      onSelectSeller={selectWorkReportSeller}
      onNewSellerNameChange={setNewSellerName}
      onNewSellerTaxNumberChange={setNewSellerTaxNumber}
      onNewSellerRepresentativeChange={setNewSellerRepresentative}
      onAddSeller={addSellerCompany}
      onTogglePurchaseDeclarationItem={togglePurchaseDeclarationItem}
    />
  );

  if (view==="work") return (
    <Shell>
      <WorkPagePanel
        quoteActions={renderQuoteActions()}
        quoteDocuments={renderQuoteDocuments(selected, "work")}
        initialDocumentsOpen={documentBackView === "work" && quoteVersionPreview?.customer.id === selected.id
          && quoteVersionPreview.customer.activeAppointmentId === selected.activeAppointmentId}
        userId={user.id}
        saving={workActionBusy}
        selected={selected}
        onSendPdf={sendSavedWorkDocuments}
        pdfEmailBusy={workReportEmailBusy}
        workspaceId={activeWorkspace?.id}
        scheduleDate={scheduleDate}
        scheduleTime={scheduleTime}
        shownTime={shownTime}
        message={message}
        editCustomer={editCustomer}
        quoteItems={quoteItems}
        products={products}
        materials={materials}
        workResourceEditLocked={workResourceEditLocked}
        allowWorkResourceEdit={allowWorkResourceEdit}
        canEditWorkResources={canEditWorkResources}
        quoteEmailBusy={quoteEmailBusy}
        appointmentEmailBusy={appointmentEmailBusy}
        thankYouEmailBusy={thankYouEmailBusy}
        invoiceBusy={invoiceBusy}
        currentWorkChecklist={currentWorkChecklist}
        checklistDates={currentWorkChecklist.completedAt || {}}
        actionDates={workActionDatesFor(selected)}
        documentRows={documentRowsFor(selected)}
        maintenanceRows={maintenanceDocumentRowsFor(selected)}
        sharedMaintenanceResults={sharedMaintenance.results}
        maintenanceContactPreferences={sharedMaintenance.preferences}
        sharedMaintenanceInstallations={sharedMaintenance.received}
        onChangeMaintenancePreference={changeCustomerMaintenancePreference}
        onChangeMaintenanceDevicePreference={changeCustomerMaintenanceDevicePreference}
        maintenancePreferenceBusyIds={pendingActions.filter(key => key.startsWith("maintenance-option:")).map(key => key.slice("maintenance-option:".length))}
        workHistory={workHistoryByCustomer[selected.id] || []}
        workspaceSettings={workspaceSettings}
        onBack={()=>goBack()}
        onCloseWork={(sendThankYouEmail) => runGuardedAction("work-close", () => closeWork(sendThankYouEmail))}
        onRememberExternalCustomer={rememberExternalCustomer}
        onRecordCustomerPhoneCall={recordCustomerPhoneCall}
        phoneCallNotes={renderPhoneCallNotes()}
        onSaveCustomerData={saveCustomerData}
        onSetEditCustomer={setCustomerEditMode}
        onUpdateSelectedField={updateSelectedField}
        onSetScheduleDate={setScheduleDate}
        onSetScheduleTime={setScheduleTime}
        onSetScheduleAppointmentType={setScheduleAppointmentType}
        onSetView={navigateToView}
        onUpdateQuoteItem={updateQuoteItem}
        onUpdateQuoteProduct={updateQuoteProduct}
        onRemoveQuoteItem={removeQuoteItem}
        onAddQuoteItem={addQuoteItem}
        onAddExtraQuoteItem={addExtraQuoteItem}
        onChangeQuoteItems={setQuoteItems}
        onSetAllowWorkResourceEdit={setAllowWorkResourceEdit}
        onSaveWorkChanges={saveWorkChanges}
        onAddExtraMaterial={addExtraMaterial}
        onUpdateMaterial={updateMaterial}
        onFinalMaterialQty={finalMaterialQty}
        onUpdateFinalMaterialQty={updateFinalMaterialQty}
        onMaterialDisplayUnit={materialDisplayUnit}
        onClimateCountForMaterials={climateCountForMaterials}
        onOpenDocumentPreview={openDocumentPreview}
        onOpenWorkReportFor={openWorkReportFor}
        onReviewQuote={openQuoteForReview}
        onSendAppointmentEmailFor={sendAppointmentEmailFor}
        onSendThankYouEmailFor={sendThankYouEmailFor}
        onOpenWorkReport={openWorkReport}
        onMarkInstallationDone={() => runGuardedAction("work-close", markInstallationDone)}
        onCancelAppointment={() => runGuardedAction("work-cancel", cancelAppointment)}
        onStartMaintenanceForCustomer={startMaintenanceForCustomer}
        onToggleMaintenanceOptOut={toggleCustomerMaintenanceOptOut}
        onToggleChecklist={(key) => runGuardedAction("work-save", () => toggleChecklist(key))}
        onCreateInvoice={createInvoice}
        onMarkManualInvoice={markManualInvoice}
        onOpenWorkVersion={openWorkVersion}
      />
    </Shell>
  );

  return (
    <Shell>
      <header className="wd-header">
        <div className="wd-brand">
          <div><h1>Alin<span>Flow</span></h1>{workspaceSchemaAvailable && activeWorkspace && <p>{activeWorkspace.name}</p>}</div>
          <ThemeToggle compact />
          {classicDashboard ? (
            <button type="button" onClick={() => navigateToView("settings")} title="Beállítások" aria-label="Beállítások"
              className="no-print rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-xs font-black text-cyan-100 shadow-xl backdrop-blur transition hover:bg-white/15">
              Beáll.
            </button>
          ) : (
            <button type="button" title="Kilépés" aria-label="Kilépés" onClick={handleLogout} className="wd-logout">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5"/>
              </svg>
            </button>
          )}
          <div className="wd-layout-switch no-print" role="group" aria-label="Kezdőlap nézete">
            <button type="button" aria-pressed={!classicDashboard} onClick={() => changeDashboard(false)} title="Munkanap nézet">
              Új nézet
            </button>
            <button type="button" aria-pressed={classicDashboard} onClick={() => changeDashboard(true)} title="Klasszikus nézet">
              Klasszikus
            </button>
          </div>
        </div>
        {!classicDashboard ? <div className="wd-links">
          <button type="button" onClick={startNewCustomer}><WorkdayIcon name="customer" />Új ügyfél</button>
          <button type="button" onClick={() => document.getElementById("ugyfelkereso")?.scrollIntoView()}><WorkdayIcon name="search" />Ügyfélkereső</button>
          <button type="button" onClick={() => navigateToView("maintenanceMap")}><WorkdayIcon name="map" />Térkép</button>
          <button type="button" onClick={() => navigateToView("documents")}><WorkdayIcon name="folder" />Dokumentumok</button>
          <button type="button" onClick={() => navigateToView("archive")}><WorkdayIcon name="done" />Lezárt ({archivedCustomers.length})</button>
          <button type="button" onClick={() => navigateToView("settings")}><WorkdayIcon name="settings" />Beállítások</button>
        </div> : <div className="grid w-full grid-cols-2 gap-2 min-[420px]:grid-cols-3 [&>button]:min-w-0 [&>button]:px-2 [&>button]:py-3 [&>button]:text-center [&>button]:text-sm [&>button]:leading-tight sm:flex sm:w-auto sm:flex-wrap sm:gap-3 sm:[&>button]:px-5 sm:[&>button]:py-4 sm:[&>button]:text-base">
          <Btn onClick={startNewCustomer}>+ Új ügyfél</Btn>
          <Btn onClick={() => navigateToView("maintenanceMap")}>Térkép</Btn>
          <Btn color="blue" onClick={() => navigateToView("documents")}>Dokumentumok</Btn>
          <Btn color="green" onClick={() => navigateToView("warehouse")}>Raktár</Btn>
          <Btn color="red" onClick={() => navigateToView("archive")}>Lezárt ({archivedCustomers.length})</Btn>
          <button onClick={handleLogout} className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4 font-black text-cyan-100">Kilépés</button>
        </div>}
      </header>
      {renderQuickAppointmentDialog()}
      {renderQuickAppointmentEmailPrompt()}

      {!classicDashboard && <WorkdayPanel key={`${user.id}:${activeWorkspace?.id || "legacy"}`} date={calDate} onDate={setCalDate}
        jobs={calendarCustomers} onNew={openQuickAppointment} onOpen={c => openCustomer(c, "work")}
        onHistory={activeWorkspace ? onOpenQuoteHistory : () => openTask("quotes")}
        onStock={() => navigateToView("warehouse")} loading={dataLoading} />}
      <Stats products={products} customers={activeCustomers} works={taskWorks} stockReady={inventoryRead.phase === "ready"}
        compact={!classicDashboard} sentQuoteCount={activeCustomers.filter(customerHasSentQuoteAwaitingAppointment).length}
        stockOf={stockOf} reservedForProduct={reservedForProduct} onSelect={openTask}/>

      <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(360px,430px)] 2xl:grid-cols-[minmax(0,2.25fr)_minmax(380px,460px)]">
        <div id="teljes-naptar" className={classicDashboard ? "min-w-0 space-y-6" : "col-span-full min-w-0"}>
          <Calendar workspaceId={activeWorkspace?.id} userId={user.id} mode={mode} date={calDate} customers={calendarCustomers}
            onMode={setMode} onStep={step} onBrowse={classicDashboard ? undefined : setCalDate} loading={dataLoading}
            onOpen={c=>openCustomer(c,"work")} onCreate={openQuickAppointment} googleCalendar={googleCalendar.status}
            googleCalendarError={googleCalendar.error} managedCalendarAppointmentIds={managedCalendarAppointmentIds}
            manualCalendarEmail={workspaceSettings.companyProfile.manualCalendarEmail}/>
          {classicDashboard && <div className="hidden xl:block">{renderDashboardLeadsPanel()}</div>}
        </div>
        {!classicDashboard && <div className="hidden min-w-0 xl:block">{renderDashboardLeadsPanel()}</div>}
        <aside id="ugyfelkereso" className="min-w-0 space-y-6 xl:sticky xl:top-6">
          {renderCustomerSearchPanel()}
          {renderDraftNoticePanel()}
          <div className="xl:hidden">{renderDashboardLeadsPanel()}</div>
          {renderWarehouseQuickView()}
        </aside>
      </section>
      <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(360px,430px)] 2xl:grid-cols-[minmax(0,2.25fr)_minmax(380px,460px)]">
        {initialDataReady && activeWorkspace?.id && user?.id ? (
          <FacebookLeadsPanel
            key={`${activeWorkspace.id}:${user.id}`}
            workspaceId={activeWorkspace.id}
            userId={user.id}
            onCustomersChanged={refreshFacebookCustomers}
            onOpenCustomer={openFacebookCustomer}
          />
        ) : null}
        {renderLeadImportPanel()}
      </section>
    </Shell>
  );
}


function CustomerGrid({
  c,
  editable = false,
  onChange,
  onExternalOpen,
}: {
  c: Customer;
  editable?: boolean;
  onChange?: (field: keyof Customer, value: string) => void;
  onExternalOpen?: () => void;
}) {
  if (editable) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <EditField label="Név" value={c.name} onChange={(value) => onChange?.("name", value)} />
        <EditField label="Telefonszám" value={c.phone} onChange={(value) => onChange?.("phone", value)} />
        <EditField label="Email" value={c.email || ""} onChange={(value) => onChange?.("email", value)} />
        <EditField label="Település" value={c.city} onChange={(value) => onChange?.("city", value)} />
        <EditField label="Cím" value={c.address} onChange={(value) => onChange?.("address", value)} />
        <label className="rounded-2xl bg-slate-900/80 p-4 md:col-span-2">
          <span className="text-sm text-slate-400">Telefonos jegyzet</span>
          <textarea
            className="mt-2 min-h-28 w-full bg-transparent text-base font-bold leading-relaxed outline-none"
            value={c.notes || ""}
            onChange={(event) => onChange?.("notes", event.target.value)}
            placeholder="Hívás közbeni megjegyzés..."
          />
        </label>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Field label="Név" value={c.name} />
      <div className="rounded-2xl bg-slate-900/80 p-4">
        <p className="text-sm text-slate-400">Telefonszám</p>
        <p className="mt-2 text-lg font-black">{c.phone || "nincs megadva"}</p>
      </div>
      <Field label="Email" value={c.email || "nincs megadva"} />
      <Field label="Település" value={c.city} />
      <div className="rounded-2xl bg-slate-900/80 p-4">
        <p className="text-sm text-slate-400">Cím</p>
        <p className="mt-1 text-lg font-black">{displayAddress(c) || "nincs megadva"}</p>
        {c.address || c.city ? <a href={mapsHref(c)} target="_blank" rel="noreferrer" onClick={onExternalOpen} className="mt-3 block rounded-xl bg-cyan-300 px-4 py-3 text-center font-black text-slate-950">Útvonal tervezése</a> : null}
      </div>
      <div className="rounded-2xl bg-slate-900/80 p-4 md:col-span-2">
        <p className="text-sm text-slate-400">Telefonos jegyzet</p>
        <p className="mt-2 whitespace-pre-wrap text-base font-bold leading-relaxed text-slate-100">{c.notes || "nincs megjegyzés"}</p>
      </div>
    </div>
  );
}

function EditField({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}) {
  const isEmail = label.toLowerCase() === "email";
  return (
    <label className="rounded-2xl bg-slate-900/80 p-4">
      <span className="text-sm text-slate-400">{label}</span>
      <input
        className="mt-2 w-full bg-transparent text-lg font-black outline-none"
        type={isEmail ? "email" : "text"}
        inputMode={isEmail ? "email" : undefined}
        autoCapitalize={isEmail ? "none" : undefined}
        autoCorrect={isEmail ? "off" : undefined}
        spellCheck={isEmail ? false : undefined}
        value={value || ""}
        onChange={(event) => onChange(isEmail ? event.target.value.toLowerCase() : event.target.value)}
      />
    </label>
  );
}


function ProductSelect({products,value,onChange,disabled=false}:{products:ClimateProduct[];value:string;onChange:(v:string)=>void;disabled?:boolean}) {
  const sorted = sortProducts(products);
  const selectValue = sorted.some((product) => product.id === value) ? value : "";
  return (
    <select value={selectValue} onChange={e=>onChange(e.target.value)} disabled={disabled} className="input disabled:cursor-not-allowed disabled:opacity-60">
      <option value="">Válassz klímát...</option>
      {sorted.map((p:any)=>
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      )}
    </select>
  );
}


function StatusControl({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Card title="Státusz kezelése">
      <div className="grid grid-cols-1 gap-2">
        {STATUS_OPTIONS.map((status) => (
          <button
            key={status}
            onClick={() => onChange(status)}
            className={`rounded-2xl px-4 py-3 text-left font-black transition ${
              value === status
                ? "bg-cyan-300 text-slate-950"
                : "bg-slate-900/80 text-slate-200 border border-white/10 hover:border-cyan-300/40"
            }`}
          >
            {status}
          </button>
        ))}
      </div>
    </Card>
  );
}


