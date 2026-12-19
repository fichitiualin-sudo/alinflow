"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AppointmentSmsRemindersButton } from "@/components/alinflow/AppointmentSmsReminders";
import { isSmsReminderAppointment, smsReminderToday } from "@/lib/alinflow/sms-reminders";
import type { AppointmentType, Customer, DocumentPreviewType, QuoteItem, ClimateProduct, MaintenanceDeviceSelection, MaintenanceInstallationSummary, WorkChecklistCompletedAt, WorkChecklistItemKey, WorkChecklistState } from "@/lib/alinflow/types";
import { maintenanceDeviceKey, maintenanceSelectionFor } from "@/lib/alinflow/maintenance-devices";
import { readMaintenanceDeviceHistory, formatMapDate, maintenanceMapStatusLabel, type MaintenanceDeviceEvent } from "@/lib/alinflow/maintenance-map";
import { Back, Btn, Card, Field, Gradient, Layout } from "@/components/alinflow/LayoutPrimitives";
import { PostalCodeCityFields } from "@/components/alinflow/PostalCodeCityFields";
import { AppointmentItemsEditor } from "@/components/alinflow/AppointmentItemsEditor";
import { WorkPhotosPanel } from "@/components/alinflow/WorkPhotosPanel";
import { AppointmentDevicesPanel } from "@/components/alinflow/AppointmentDevicesPanel";
import { WorkSectionIcon, type WorkSectionIconName } from "@/components/alinflow/WorkSectionIcon";
import { WorkSectionToggleButton } from "@/components/alinflow/WorkSectionToggleButton";
import { DocumentActionButtons, documentStatusClass, type SendPdfDocuments } from "@/components/alinflow/DocumentCards";
import { displayAddress, ft, mapsHref, telHref, todayIso } from "@/lib/alinflow/format";
import {
  cleanQuoteItems,
  climateQuoteItems,
  climateSummary,
  isExtraQuoteItem,
  isCustomQuoteItem,
  itemName,
  itemQuantity,
  itemDeviceTotal,
  itemInstallTotal,
  quoteInstallTotal,
  itemTotal,
  itemUnitPrice,
  prod,
  qty,
  sortProducts,
  total,
} from "@/lib/alinflow/products";
import type { View } from "@/lib/alinflow/types";
import { appointmentSummaryLabel, appointmentTypeLabel, firstAppointmentTime, isInstallationAppointment, normalizeAppointmentType } from "@/lib/alinflow/appointments";
import { billingAmountsForAppointment, billingDueDateIso, billingPaymentMethodLabel, billingUiConfig, type BillingInvoiceKind, type BillingPaymentMethod } from "@/lib/alinflow/billing";
import { normalizeStatus } from "@/lib/alinflow/constants";
import type { WorkspaceSettings } from "@/lib/alinflow/workspace-settings";
import type { SharedMaintenanceInstallation, SharedMaintenanceResult } from "@/lib/alinflow/shared-maintenance";
import { maintenanceDeclinedAt, maintenanceDeviceDeclinedAt, preferenceDeclinesDevice, type MaintenanceContactChoice, type MaintenanceContactPreference } from "@/lib/alinflow/maintenance-contact-choice";
import { MaintenanceChoiceControls, MaintenanceRefusalDate } from "./MaintenanceChoiceControls";

type MaterialItem = {
  name: string;
  qty: string;
  unit: string;
  isExtra?: boolean;
};

type DocumentRow = { action: string; title: string; status: string; appointmentType?: AppointmentType; reportId?: string; appointmentId?: string; reportDate?: string; reportTime?: string; reportDateLabel?: string; relatedClimateSummary?: string; relatedClimateAddress?: string; providerName?: string; sourceInstallationId?: string; selectedDevices?: MaintenanceDeviceSelection[] | null };
type WorkActionDates = {
  appointmentEmail?: string;
  workReport?: string;
  workDone?: string;
  surveyDone?: string;
  maintenanceDone?: string;
  fullClose?: string;
  cancelled?: string;
};

function workIdentity(work: Customer) {
  return work.activeAppointmentId || `${work.id}:${work.appointmentType || "work"}:${work.date || ""}:${work.time || ""}`;
}

function uniqueWorkList(works: Customer[]) {
  const byKey = new Map<string, Customer>();
  works.forEach((work) => {
    const key = workIdentity(work);
    if (!byKey.has(key)) byKey.set(key, work);
  });
  return Array.from(byKey.values());
}

function compareWorkByDateDesc(a: Customer, b: Customer) {
  return String(b.date || "").localeCompare(String(a.date || "")) || String(b.time || "").localeCompare(String(a.time || ""));
}

function workDateTimeLabel(work: Customer) {
  return work.date ? `${work.date.replaceAll("-", ".")} · ${work.time || ""}` : "dátum nélkül";
}

function workAddressLabel(work: Pick<Customer, "city" | "address" | "postalCode">) {
  return displayAddress(work);
}

function isCancelledWork(work: Customer) {
  return normalizeStatus(work.status || "") === "Lemondva";
}

function hasInstalledClimateItems(work: Customer) {
  return climateQuoteItems(work.quoteItems).length > 0;
}

function isInstalledClimateWork(work: Customer) {
  return isInstallationAppointment(work.appointmentType)
    && Boolean(work.activeAppointmentId)
    && !isCancelledWork(work)
    && hasInstalledClimateItems(work);
}

function maintenanceInstallationDateLabel(installation: MaintenanceInstallationSummary) {
  return installation.date ? `${installation.date.replaceAll("-", ".")} · ${installation.time || ""}` : "";
}

function maintenanceInstallationIdsFor(work: Customer) {
  return work.maintenanceInstallationIds || work.maintenanceInstallations?.map((installation) => installation.appointmentId) || [];
}

function maintenanceWorksForInstallation(installation: Customer, maintenanceWorks: Customer[]) {
  if (!installation.activeAppointmentId) return [];
  return maintenanceWorks
    .filter((work) => maintenanceInstallationIdsFor(work).includes(installation.activeAppointmentId || ""))
    .sort(compareWorkByDateDesc);
}

// Partner results are display-only summaries, never local appointments or documents.
function sharedMaintenanceHistoryRows(customerId: string, installations: Customer[], results: SharedMaintenanceResult[]): DocumentRow[] {
  const ownInstallations = new Map(installations.filter(work => work.id === customerId && isInstalledClimateWork(work))
    .map(work => [work.activeAppointmentId, work]));
  return results.flatMap(result => {
    const installation = ownInstallations.get(result.installationId);
    if (!installation || result.status !== "Lezárva" || !result.date) return [];
    return [{ action: "SharedMaintenance", title: "Partner által végzett karbantartás", status: result.status,
      reportDate: result.date, reportDateLabel: result.date.replaceAll("-", "."), providerName: result.providerName,
      sourceInstallationId: result.installationId, selectedDevices: result.selectedDevices,
      relatedClimateSummary: result.selectedDevices
        ? result.selectedDevices.map(device => `${device.productName} · ${device.unitNumber}. készülék`).join(", ")
        : climateSummary(installation.quoteItems),
      relatedClimateAddress: workAddressLabel(installation) }];
  }).sort((a, b) => String(b.reportDate).localeCompare(String(a.reportDate)));
}

function maintenancePreferenceForInstallation(installationId: string | undefined, preferences: MaintenanceContactPreference[], received: SharedMaintenanceInstallation[]) {
  if (!installationId) return undefined;
  const direct = preferences.find(preference => preference.installationId === installationId);
  if (direct) return direct;
  const source = received.find(item => item.targetInstallationId === installationId);
  return source ? preferences.find(preference => !preference.isSource
    && preference.sourceWorkspaceId === source.sourceWorkspaceId && preference.sourceInstallationId === source.installationId) : undefined;
}

function ClimateMaintenanceHistory({
  works,
  sharedRows = [],
  addressLabel,
  installationId,
  onOpenWorkVersion,
}: {
  works: Customer[];
  sharedRows?: DocumentRow[];
  addressLabel?: string;
  installationId?: string;
  onOpenWorkVersion: (customer: Customer) => void;
}) {
  if (!works.length && !sharedRows.length) return null;
  const entries = [...works.map(work => ({ work, row: undefined as DocumentRow | undefined, date: work.date || "" })),
    ...sharedRows.map(row => ({ work: undefined as Customer | undefined, row, date: row.reportDate || "" }))]
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="mt-3 rounded-2xl border border-emerald-300/15 bg-emerald-400/10 p-3">
      <p className="text-xs font-black uppercase tracking-wide text-emerald-200">Karbantartások ennél a klímánál</p>
      {addressLabel ? <p className="mt-1 text-sm font-bold text-slate-300">Cím: {addressLabel}</p> : null}
      <div className="mt-2 space-y-2">
        {entries.map(({ work, row }, index) => work ? (
          <button
            key={workIdentity(work)}
            type="button"
            onClick={() => onOpenWorkVersion(work)}
            className="w-full rounded-xl bg-white/10 px-3 py-2 text-left text-sm font-bold text-slate-100 hover:bg-white/15"
          >
            <span>{workDateTimeLabel(work)}</span>
            <span className="ml-2 text-slate-400">· {work.status || "Folyamatban"}</span>
            {installationId && maintenanceSelectionFor(work, installationId) ? <span className="mt-1 block text-slate-300">
              {maintenanceSelectionFor(work, installationId)!.map(device => `${device.productName} · ${device.unitNumber}. készülék`).join(", ")}
            </span> : null}
          </button>
        ) : (
          <div key={`shared-${index}`} className="rounded-xl bg-white/10 px-3 py-2 text-sm font-bold text-slate-100">
            <span>{row!.reportDateLabel}</span>
            <span className="ml-2 text-slate-400">· {row!.status}</span>
            <p className="mt-1 text-slate-300">Karbantartó: {row!.providerName || "Karbantartó partner"}</p>
            {row!.selectedDevices ? <p className="mt-1 text-slate-300">{row!.relatedClimateSummary}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function InstalledClimateMaintenanceCard({
  installation,
  works,
  sharedRows = [],
  onOpenWorkVersion,
  onToggleMaintenanceOptOut,
  maintenanceContactPreference,
  originalInstallerAvailable = false,
  maintenancePreferenceBusy = false,
  onChangeMaintenancePreference,
  onChangeMaintenanceDevicePreference,
  inheritedHistory = [],
}: {
  installation: Customer;
  works: Customer[];
  sharedRows?: DocumentRow[];
  onOpenWorkVersion: (customer: Customer) => void;
  onToggleMaintenanceOptOut: (customer: Customer, checked: boolean) => void;
  maintenanceContactPreference?: MaintenanceContactPreference;
  originalInstallerAvailable?: boolean;
  maintenancePreferenceBusy?: boolean;
  onChangeMaintenancePreference?: (customer: Customer, choice: MaintenanceContactChoice) => void;
  onChangeMaintenanceDevicePreference?: (customer: Customer, device: MaintenanceDeviceSelection, checked: boolean) => void;
  inheritedHistory?: MaintenanceDeviceEvent[];
}) {
  const addressLabel = workAddressLabel(installation);
  const optedOut = maintenanceContactPreference ? maintenanceContactPreference.choice === "declined" : Boolean(installation.maintenanceOptOut);
  const declinedAt = maintenanceDeclinedAt(maintenanceContactPreference, Boolean(installation.maintenanceOptOut), installation.maintenanceOptOutAt);
  const deviceHistory = readMaintenanceDeviceHistory(installation.quoteItems, installation.date, [
    ...works.filter(work => normalizeStatus(work.status) === "Lezárva").map(work => ({ date: work.date,
      selectedDevices: maintenanceSelectionFor(work, installation.activeAppointmentId || "") })),
    ...sharedRows.map(row => ({ date: row.reportDate, selectedDevices: row.selectedDevices, providerName: row.providerName })),
    ...inheritedHistory,
  ]);
  const devices = deviceHistory.devices.map(device => ({ ...device,
    declined: preferenceDeclinesDevice(maintenanceContactPreference, device, Boolean(installation.maintenanceOptOut)),
    declinedAt: maintenanceDeviceDeclinedAt(maintenanceContactPreference, device, Boolean(installation.maintenanceOptOut), installation.maintenanceOptOutAt),
  }));
  const inheritedRows: DocumentRow[] = inheritedHistory.filter(event => event.date).map(event => ({
    action: "SharedMaintenance", title: "Partner által végzett karbantartás", status: "Lezárva",
    reportDate: event.date, reportDateLabel: formatMapDate(event.date), providerName: event.providerName || undefined,
    selectedDevices: event.selectedDevices, relatedClimateSummary: event.selectedDevices
      ? event.selectedDevices.map(device => `${device.productName} · ${device.unitNumber}. készülék`).join(", ")
      : climateSummary(installation.quoteItems),
  }));

  return (
    <article className={`rounded-3xl border p-4 ${optedOut ? "border-zinc-300/25 bg-zinc-500/15" : "border-emerald-300/15 bg-emerald-400/10"}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-black text-slate-100">{climateSummary(installation.quoteItems) || "Telepített klíma"}</p>
          {addressLabel ? <p className="mt-1 text-sm font-bold text-slate-300">Cím: {addressLabel}</p> : null}
          <p className="mt-1 text-sm font-bold text-slate-400">Telepítés: {workDateTimeLabel(installation)}</p>
        </div>
        {devices.length <= 1 && !onChangeMaintenancePreference ? <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-2xl border border-zinc-300/20 bg-white/5 px-3 py-2 text-sm font-black text-slate-100">
          <input
            type="checkbox"
            className="h-5 w-5 accent-zinc-400"
            checked={optedOut}
            onChange={(event) => onToggleMaintenanceOptOut(installation, event.target.checked)}
          />
          <span>Nem kéri{optedOut ? <MaintenanceRefusalDate at={declinedAt} /> : null}</span>
        </label> : null}
      </div>
      {devices.length <= 1 && onChangeMaintenancePreference ? <MaintenanceChoiceControls
        choice={maintenanceContactPreference?.choice}
        legacyOptOut={Boolean(installation.maintenanceOptOut)}
        allowOriginalInstaller={originalInstallerAvailable}
        busy={maintenancePreferenceBusy}
        declinedAt={declinedAt}
        onChange={(choice) => onChangeMaintenancePreference(installation, choice)}
      /> : null}
      {deviceHistory.invalid ? <p className="mt-3 text-sm font-bold text-amber-200">A készülékek adatai ellenőrzést igényelnek; az egyedi karbantartási állapot nem állapítható meg.</p> : null}
      {devices.length > 1 ? <div className="mt-3 space-y-2">
        {devices.map(device => <div key={maintenanceDeviceKey(device)} className="rounded-xl bg-white/5 p-3 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="font-black">{device.productName} · {device.unitNumber}. készülék</span>
            <span className={`font-bold ${device.declined ? "text-slate-400" : device.status === "ok" ? "text-emerald-300" : device.status === "overdue" ? "text-red-300" : "text-amber-200"}`}>
              {device.declined ? "Nem kéri" : maintenanceMapStatusLabel(device.status)}
            </span>
          </div>
          <p className="mt-1 text-slate-300">Utolsó karbantartás: {formatMapDate(device.lastMaintenanceDate)}</p>
          <p className="text-slate-300">Következő esedékes: {formatMapDate(device.nextMaintenanceDue)}</p>
          {device.providerName ? <p className="text-slate-300">Karbantartó: {device.providerName}</p> : null}
          <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 p-2 font-bold">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-zinc-400 disabled:cursor-wait disabled:opacity-50"
              aria-label={`Nem kéri a karbantartást: ${device.productName} · ${device.unitNumber}. készülék`}
              checked={device.declined} disabled={maintenancePreferenceBusy || !onChangeMaintenanceDevicePreference}
              onChange={event => onChangeMaintenanceDevicePreference?.(installation, { productName: device.productName, unitNumber: device.unitNumber }, event.target.checked)} />
            <span>Nem kéri a karbantartást{device.declined ? <MaintenanceRefusalDate at={device.declinedAt} /> : null}</span>
          </label>
        </div>)}
      </div> : null}
      {works.length || sharedRows.length || inheritedRows.length ? (
        <ClimateMaintenanceHistory works={works} sharedRows={[...sharedRows, ...inheritedRows]} installationId={installation.activeAppointmentId} onOpenWorkVersion={onOpenWorkVersion} />
      ) : (
        <p className="mt-3 rounded-2xl bg-white/5 p-3 text-sm font-bold text-slate-400">Még nincs rögzített karbantartás ennél a klímánál.</p>
      )}
    </article>
  );
}

type WorkPagePanelProps = {
  quoteActions?: ReactNode;
  quoteDocuments?: ReactNode;
  initialDocumentsOpen?: boolean;
  selected: Customer;
  userId?: string;
  workspaceId?: string | null;
  scheduleDate: string;
  scheduleTime: string;
  shownTime: string;
  message: string;
  saving?: boolean;
  editCustomer: boolean;
  quoteItems: QuoteItem[];
  products: ClimateProduct[];
  materials: MaterialItem[];
  workResourceEditLocked: boolean;
  allowWorkResourceEdit: boolean;
  canEditWorkResources: boolean;
  quoteEmailBusy: boolean;
  appointmentEmailBusy: boolean;
  thankYouEmailBusy: boolean;
  currentWorkChecklist: WorkChecklistState;
  checklistDates: WorkChecklistCompletedAt;
  actionDates: WorkActionDates;
  documentRows: DocumentRow[];
  maintenanceRows: DocumentRow[];
  sharedMaintenanceResults?: SharedMaintenanceResult[];
  maintenanceContactPreferences?: MaintenanceContactPreference[];
  sharedMaintenanceInstallations?: SharedMaintenanceInstallation[];
  maintenancePreferenceBusyIds?: string[];
  onChangeMaintenancePreference?: (customer: Customer, choice: MaintenanceContactChoice) => void;
  onChangeMaintenanceDevicePreference?: (customer: Customer, device: MaintenanceDeviceSelection, checked: boolean) => void;
  workHistory: Customer[];
  workspaceSettings: WorkspaceSettings;
  onBack: () => void;
  onCloseWork: (sendThankYouEmail: boolean) => void;
  onRememberExternalCustomer: (customer: Customer, returnView?: View) => void;
  onRecordCustomerPhoneCall: (customer: Customer, returnView?: View) => void;
  phoneCallNotes?: ReactNode;
  onSaveCustomerData: () => void;
  onSetEditCustomer: (value: boolean) => void;
  onUpdateSelectedField: (field: keyof Customer, value: string) => void;
  onSetScheduleDate: (value: string) => void;
  onSetScheduleTime: (value: string) => void;
  onSetScheduleAppointmentType: (value: AppointmentType) => void;
  onSetView: (view: View) => void;
  onUpdateQuoteItem: (index: number, key: keyof QuoteItem, value: string | number | boolean) => void;
  onUpdateQuoteProduct: (index: number, productId: string) => void;
  onRemoveQuoteItem: (index: number) => void;
  onAddQuoteItem: () => void;
  onAddExtraQuoteItem: () => void;
  onChangeQuoteItems: (items: QuoteItem[]) => void;
  onSetAllowWorkResourceEdit: (value: boolean) => void;
  onSaveWorkChanges: () => void;
  onAddExtraMaterial: () => void;
  onUpdateMaterial: (index: number, key: "name" | "qty" | "unit", value: string) => void;
  onFinalMaterialQty: (material: MaterialItem) => string;
  onUpdateFinalMaterialQty: (materialName: string, value: string) => void;
  onMaterialDisplayUnit: (material: MaterialItem) => string;
  onClimateCountForMaterials: () => number;
  onOpenDocumentPreview: (customer: Customer, type: DocumentPreviewType, reportId?: string) => void;
  onOpenWorkReportFor: (customer: Customer, reportId?: string) => void;
  onReviewQuote: () => void;
  onSendAppointmentEmailFor: (customer: Customer) => void;
  onSendThankYouEmailFor: (customer: Customer) => void;
  onSendPdf?: SendPdfDocuments;
  pdfEmailBusy?: boolean;
  onOpenWorkReport: () => void;
  onMarkInstallationDone: () => void;
  onCancelAppointment: () => void;
  onStartMaintenanceForCustomer: (customer: Customer) => void;
  onToggleMaintenanceOptOut: (customer: Customer, checked: boolean) => void;
  onToggleChecklist: (key: WorkChecklistItemKey) => void;
  onCreateInvoice: (kind: BillingInvoiceKind, amount: string, paymentMethod: BillingPaymentMethod, sendEmail: boolean) => void;
  onMarkManualInvoice: (kind: BillingInvoiceKind) => void;
  invoiceBusy: BillingInvoiceKind | null;
  onOpenWorkVersion: (customer: Customer) => void;
};

export function WorkPagePanel({
  quoteActions,
  quoteDocuments,
  initialDocumentsOpen = false,
  selected,
  userId,
  workspaceId,
  scheduleDate,
  scheduleTime,
  shownTime,
  saving = false,
  editCustomer,
  quoteItems,
  products,
  materials,
  workResourceEditLocked,
  allowWorkResourceEdit,
  canEditWorkResources,
  quoteEmailBusy,
  appointmentEmailBusy,
  thankYouEmailBusy,
  currentWorkChecklist,
  checklistDates,
  actionDates,
  documentRows,
  maintenanceRows,
  sharedMaintenanceResults = [],
  maintenanceContactPreferences = [],
  sharedMaintenanceInstallations = [],
  maintenancePreferenceBusyIds = [],
  onChangeMaintenancePreference,
  onChangeMaintenanceDevicePreference,
  workHistory,
  workspaceSettings,
  onBack,
  onCloseWork,
  onRememberExternalCustomer,
  onRecordCustomerPhoneCall,
  phoneCallNotes,
  onSaveCustomerData,
  onSetEditCustomer,
  onUpdateSelectedField,
  onSetScheduleDate,
  onSetScheduleTime,
  onSetScheduleAppointmentType,
  onSetView,
  onUpdateQuoteItem,
  onUpdateQuoteProduct,
  onRemoveQuoteItem,
  onAddQuoteItem,
  onAddExtraQuoteItem,
  onChangeQuoteItems,
  onSetAllowWorkResourceEdit,
  onSaveWorkChanges,
  onAddExtraMaterial,
  onUpdateMaterial,
  onFinalMaterialQty,
  onUpdateFinalMaterialQty,
  onMaterialDisplayUnit,
  onClimateCountForMaterials,
  onOpenDocumentPreview,
  onOpenWorkReportFor,
  onReviewQuote,
  onSendAppointmentEmailFor,
  onSendThankYouEmailFor,
  onSendPdf,
  pdfEmailBusy,
  onOpenWorkReport,
  onMarkInstallationDone,
  onCancelAppointment,
  onStartMaintenanceForCustomer,
  onToggleMaintenanceOptOut,
  onToggleChecklist,
  onCreateInvoice,
  onMarkManualInvoice,
  invoiceBusy,
  onOpenWorkVersion,
}: WorkPagePanelProps) {
  const currentAppointmentType = normalizeAppointmentType(selected.appointmentType);
  const isInstallation = isInstallationAppointment(currentAppointmentType);
  const isSurvey = currentAppointmentType === "survey";
  const isMaintenance = currentAppointmentType === "maintenance";
  const isOther = currentAppointmentType === "other";
  const [showServiceBilling, setShowServiceBilling] = useState(false);
  const installationFinished = isInstallation && (selected.status === "Szerelés kész – admin folyamatban" || selected.status === "Lezárva");
  const maintenanceFinished = isMaintenance && selected.status === "Lezárva";
  const canStartMaintenance = installationFinished || maintenanceFinished;
  const [showMaterials, setShowMaterials] = useState(false);
  const [showPhotos, setShowPhotos] = useState(false);
  const [showDocuments, setShowDocuments] = useState(initialDocumentsOpen);
  const currentQuoteRow = documentRows.find((row) => row.action === "Ajánlat");
  const [showMaintenance, setShowMaintenance] = useState(false);
  const [showWorkHistory, setShowWorkHistory] = useState(false);
  const [showWorkItems, setShowWorkItems] = useState(false);
  const [sendThankYouEmailOnClose, setSendThankYouEmailOnClose] = useState(true);
  const thankYouEmailSent = documentRows.some((row) => row.action === "KoszonoEmail" && row.status.startsWith("Elküldve"));
  const canSendThankYouEmailOnClose = Boolean(selected.email?.trim()) && selected.status !== "Lezárva" && !thankYouEmailSent;
  const pendingChoice = isInstallation && selected.quotePricingMode === "alternatives" && (selected.quoteItems?.length > 1 || quoteItems.length > 1);
  const { labor: defaultLaborAmount, device: defaultDeviceAmount, combined: defaultCombinedAmount } = billingAmountsForAppointment(pendingChoice ? [] : quoteItems, currentAppointmentType);
  const [laborInvoiceAmount, setLaborInvoiceAmount] = useState(String(defaultLaborAmount));
  const [deviceInvoiceAmount, setDeviceInvoiceAmount] = useState(String(defaultDeviceAmount));
  const [combinedInvoiceAmount, setCombinedInvoiceAmount] = useState(String(defaultCombinedAmount));
  const [maintenanceInvoiceAmount, setMaintenanceInvoiceAmount] = useState("0");
  const [lineAmountDrafts, setLineAmountDrafts] = useState<Record<string, string>>({});
  const defaultPaymentMethod = workspaceSettings.billingSettings.defaultPaymentMethod;
  const defaultInvoiceEmail = workspaceSettings.billingSettings.sendInvoiceEmailByDefault;
  const [laborPaymentMethod, setLaborPaymentMethod] = useState<BillingPaymentMethod>(defaultPaymentMethod);
  const [devicePaymentMethod, setDevicePaymentMethod] = useState<BillingPaymentMethod>(defaultPaymentMethod);
  const [maintenancePaymentMethod, setMaintenancePaymentMethod] = useState<BillingPaymentMethod>(defaultPaymentMethod);
  const [laborInvoiceSendEmail, setLaborInvoiceSendEmail] = useState(defaultInvoiceEmail);
  const [deviceInvoiceSendEmail, setDeviceInvoiceSendEmail] = useState(defaultInvoiceEmail);
  const [maintenanceInvoiceSendEmail, setMaintenanceInvoiceSendEmail] = useState(defaultInvoiceEmail);
  const billingConfig = billingUiConfig(workspaceSettings);
  const allMaintenanceWorks = uniqueWorkList([
    ...(isMaintenance ? [selected] : []),
    ...workHistory.filter((work) => normalizeAppointmentType(work.appointmentType) === "maintenance"),
  ])
    .filter((work) => work.activeAppointmentId !== selected.activeAppointmentId || isMaintenance)
    .filter((work) => !isCancelledWork(work));
  const installationWorksForMaintenance = uniqueWorkList([
    ...(isInstallation ? [selected] : []),
    ...workHistory.filter((work) => isInstallationAppointment(work.appointmentType)),
  ])
    .filter(isInstalledClimateWork)
    .sort(compareWorkByDateDesc);
  const previousInstallationWorks = uniqueWorkList(workHistory)
    .filter(isInstalledClimateWork)
    .filter((work) => work.activeAppointmentId !== selected.activeAppointmentId)
    .filter((work) => !selected.date || !work.date || work.date !== selected.date)
    .sort(compareWorkByDateDesc);
  const partnerMaintenanceRows = sharedMaintenanceHistoryRows(selected.id, installationWorksForMaintenance, sharedMaintenanceResults);
  const selectedMaintenanceInstallations = isMaintenance ? selected.maintenanceInstallations || [] : [];
  const maintenanceClimateItems = climateQuoteItems(quoteItems);
  const hasMaintenanceClimateDetails = selectedMaintenanceInstallations.length > 0 || maintenanceClimateItems.length > 0;
  const hasMaintenanceSection = installationWorksForMaintenance.length > 0 || maintenanceRows.length > 0 || canStartMaintenance;
  const workItemsTitle = isSurvey
    ? "Felmérési időpont"
    : isMaintenance
    ? "Karbantartott klímák"
    : isOther ? "Munka tételei" : "Időponthoz tartozó klímák";
  const workStatusValue = selected.status === "Szerelés kész – admin folyamatban" ? `${appointmentTypeLabel(selected.appointmentType)} kész – admin folyamatban` : selected.status || "Folyamatban";
  const maintenanceBillingDone = Boolean(currentWorkChecklist.alinInvoice);

  useEffect(() => {
    setShowMaintenance(false);
    setShowServiceBilling(false);
    setShowWorkItems(false);
    setSendThankYouEmailOnClose(true);
  }, [workspaceId, selected.id, selected.activeAppointmentId, isSurvey]);

  useEffect(() => {
    setLaborInvoiceAmount(String(defaultLaborAmount));
    setDeviceInvoiceAmount(String(defaultDeviceAmount));
    setCombinedInvoiceAmount(String(defaultCombinedAmount));
  }, [selected.id, selected.activeAppointmentId, defaultLaborAmount, defaultDeviceAmount, defaultCombinedAmount]);

  useEffect(() => {
    if (isMaintenance) setMaintenanceInvoiceAmount("0");
  }, [selected.id, selected.activeAppointmentId, isMaintenance]);

  useEffect(() => {
    setLineAmountDrafts({});
  }, [selected.id, selected.activeAppointmentId]);

  useEffect(() => {
    setLaborPaymentMethod(defaultPaymentMethod);
    setDevicePaymentMethod(defaultPaymentMethod);
    setMaintenancePaymentMethod(defaultPaymentMethod);
    setLaborInvoiceSendEmail(defaultInvoiceEmail);
    setDeviceInvoiceSendEmail(defaultInvoiceEmail);
    setMaintenanceInvoiceSendEmail(defaultInvoiceEmail);
  }, [selected.id, selected.activeAppointmentId, defaultPaymentMethod, defaultInvoiceEmail]);

  function lineAmountDraftKey(index: number, kind: "device" | "labor") {
    return `${selected.activeAppointmentId || selected.id || "work"}:${index}:${kind}`;
  }

  function lineAmountValue(index: number, kind: "device" | "labor", fallback: number) {
    const key = lineAmountDraftKey(index, kind);
    return lineAmountDrafts[key] ?? String(fallback);
  }

  function updateLineAmount(index: number, kind: "device" | "labor", value: string, applyValue: (amount: number) => void) {
    const key = lineAmountDraftKey(index, kind);
    setLineAmountDrafts((prev) => ({ ...prev, [key]: value }));
    if (value === "") return;
    applyValue(amountInputValue(value));
  }

  function clearLineAmountDraft(index: number, kind: "device" | "labor") {
    const key = lineAmountDraftKey(index, kind);
    setLineAmountDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function renderDocumentRow(row: DocumentRow) {
    return (
      <DocumentRowCard
        key={`${row.title}-${row.reportId || row.reportDateLabel || row.reportDate || row.action || "main"}`}
        selected={selected}
        row={row}
        quoteEmailBusy={quoteEmailBusy}
        appointmentEmailBusy={appointmentEmailBusy}
        thankYouEmailBusy={thankYouEmailBusy}
        onOpenDocumentPreview={onOpenDocumentPreview}
        onOpenWorkReportFor={onOpenWorkReportFor}
        onReviewQuote={onReviewQuote}
        onSendAppointmentEmailFor={onSendAppointmentEmailFor}
        onSendThankYouEmailFor={onSendThankYouEmailFor}
        onSendPdf={onSendPdf}
        pdfEmailBusy={pdfEmailBusy}
      />
    );
  }

  function renderMaintenanceSection() {
    if (!hasMaintenanceSection) return null;

    return (
      <>
        <WorkSectionToggleButton
          label="Klímák karbantartási állapota"
          icon="maintenance"
          open={showMaintenance}
          onClick={() => setShowMaintenance((open) => !open)}
        />

        {showMaintenance ? (
          <Card title="Klímák karbantartási állapota">
            {installationWorksForMaintenance.length ? (
              <div className="space-y-3">
                {installationWorksForMaintenance.map((installation) => (
                  <InstalledClimateMaintenanceCard
                    key={workIdentity(installation)}
                    installation={installation}
                    works={maintenanceWorksForInstallation(installation, allMaintenanceWorks)}
                    sharedRows={partnerMaintenanceRows.filter(row => row.sourceInstallationId === installation.activeAppointmentId)}
                    inheritedHistory={sharedMaintenanceInstallations.find(item => item.targetInstallationId === installation.activeAppointmentId)?.maintenanceHistory}
                    onOpenWorkVersion={onOpenWorkVersion}
                    onToggleMaintenanceOptOut={onToggleMaintenanceOptOut}
                    maintenanceContactPreference={maintenancePreferenceForInstallation(installation.activeAppointmentId, maintenanceContactPreferences, sharedMaintenanceInstallations)}
                    originalInstallerAvailable={installation.maintenanceOrigin !== "external" || sharedMaintenanceInstallations.some(item => item.targetInstallationId === installation.activeAppointmentId)}
                    maintenancePreferenceBusy={maintenancePreferenceBusyIds.includes(installation.activeAppointmentId || "")}
                    onChangeMaintenancePreference={onChangeMaintenancePreference}
                    onChangeMaintenanceDevicePreference={onChangeMaintenanceDevicePreference}
                  />
                ))}
              </div>
            ) : null}
            <MaintenanceHistory
              selected={selected}
              rows={partnerMaintenanceRows.length ? [...maintenanceRows, ...partnerMaintenanceRows]
                .sort((a, b) => String(b.reportDate || "").localeCompare(String(a.reportDate || ""))) : maintenanceRows}
              canStartMaintenance={canStartMaintenance}
              quoteEmailBusy={quoteEmailBusy}
              appointmentEmailBusy={appointmentEmailBusy}
              thankYouEmailBusy={thankYouEmailBusy}
              onOpenDocumentPreview={onOpenDocumentPreview}
              onOpenWorkReportFor={onOpenWorkReportFor}
              onReviewQuote={onReviewQuote}
              onSendAppointmentEmailFor={onSendAppointmentEmailFor}
              onSendThankYouEmailFor={onSendThankYouEmailFor}
              onStartMaintenanceForCustomer={onStartMaintenanceForCustomer}
              onSendPdf={onSendPdf}
              pdfEmailBusy={pdfEmailBusy}
            />
          </Card>
        ) : null}
      </>
    );
  }

  return (
    <>
      <Back onClick={onBack} disabled={saving || quoteEmailBusy || appointmentEmailBusy || thankYouEmailBusy || Boolean(pdfEmailBusy) || Boolean(invoiceBusy)} />
      <fieldset disabled={saving || quoteEmailBusy || appointmentEmailBusy || thankYouEmailBusy || Boolean(pdfEmailBusy) || Boolean(invoiceBusy)} aria-busy={saving || quoteEmailBusy || appointmentEmailBusy || thankYouEmailBusy || Boolean(pdfEmailBusy) || Boolean(invoiceBusy)} className="min-w-0 border-0 p-0 disabled:pointer-events-none">
      <Layout>
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
          <Card title="Ügyféladatok">
            <CustomerGrid
              c={selected}
              editable={editCustomer}
              onChange={onUpdateSelectedField}
              onExternalOpen={() => onRememberExternalCustomer(selected, "work")}
              phoneCallNotes={phoneCallNotes}
            />
            <div className="mt-4 flex flex-wrap gap-3">
              {selected.phone ? <a href={telHref(selected.phone)} onClick={() => onRecordCustomerPhoneCall(selected, "work")} className="rounded-2xl bg-emerald-400 px-5 py-4 font-black text-slate-950">Hívás</a> : null}
              {workspaceId && userId && isSmsReminderAppointment(selected, smsReminderToday()) ? (
                <AppointmentSmsRemindersButton key={`${workspaceId}:${userId}:${selected.activeAppointmentId}`} workspaceId={workspaceId} userId={userId}
                  appointmentId={selected.activeAppointmentId} customerId={selected.id} disabled={editCustomer || saving} />
              ) : null}
              {editCustomer ? <Btn color="green" disabled={saving} onClick={onSaveCustomerData}>{saving ? "Mentés..." : "Ügyféladatok mentése"}</Btn> : <Btn color="blue" onClick={() => onSetEditCustomer(true)}>Ügyféladatok szerkesztése</Btn>}
              {editCustomer ? <button onClick={() => onSetEditCustomer(false)} className="rounded-2xl border border-white/10 bg-white/10 px-5 py-4 font-black text-cyan-200">Mégse</button> : null}
            </div>
          </Card>

          {previousInstallationWorks.length ? (
            <div>
              <button
                type="button"
                onClick={() => setShowWorkHistory((open) => !open)}
                aria-expanded={showWorkHistory}
                className="rounded-2xl bg-white/10 px-5 py-4 font-black text-cyan-100 ring-1 ring-white/10"
              >
                <WorkSectionIcon name="history" className="mr-2 inline-block h-6 w-6 align-middle" />
                Más klímaszerelések
                <span aria-hidden="true" className="ml-3">{showWorkHistory ? "−" : "+"}</span>
              </button>
            </div>
          ) : null}

          {showWorkHistory ? (
            <Card title="Más klímaszerelések ennél az ügyfélnél">
              <div className="space-y-3">
                {previousInstallationWorks.map((work) => (
                  <button
                    key={workIdentity(work)}
                    type="button"
                    onClick={() => onOpenWorkVersion(work)}
                    className="w-full rounded-2xl border border-white/10 bg-slate-900/80 p-4 text-left hover:border-cyan-300/40"
                  >
                    <p className="font-black">{climateSummary(work.quoteItems) || "Korábbi szerelés"}</p>
                    {workAddressLabel(work) ? <p className="mt-1 text-sm font-bold text-slate-300">{workAddressLabel(work)}</p> : null}
                    <p className="mt-1 text-sm font-bold text-slate-400">{workDateTimeLabel(work)} · {work.status || "Folyamatban"}</p>
                  </button>
                ))}
              </div>
            </Card>
          ) : null}

          <div className="xl:hidden">
            <Gradient title="Munka státusz" value={workStatusValue} />
          </div>

          {hasMaintenanceSection ? <div className="flex flex-col gap-6 xl:hidden">
            {renderMaintenanceSection()}
          </div> : null}

          <div>
            <WorkSectionToggleButton
              label={workItemsTitle}
              icon={isSurvey ? "survey" : "climate"}
              open={showWorkItems}
              onClick={() => setShowWorkItems((open) => !open)}
            />
          </div>

          {showWorkItems ? <Card title={workItemsTitle}>
            {selected.date ? (
              <div className="mb-4 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Időpont</p>
                    <p className="text-base font-black text-slate-100">{appointmentSummaryLabel(selected) || `${selected.date.replaceAll("-", ".")} · ${selected.time || shownTime}`}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSetScheduleDate(selected.date || todayIso());
                      onSetScheduleTime(firstAppointmentTime(selected.time));
                      onSetScheduleAppointmentType(normalizeAppointmentType(selected.appointmentType));
                      onSetView("schedule");
                    }}
                    className="shrink-0 rounded-2xl bg-cyan-300/15 px-4 py-3 text-sm font-black text-cyan-100 ring-1 ring-cyan-200/20"
                  >
                    {pendingChoice && !selected.stockDeducted ? "Időpont módosítása · Klíma kiválasztása" : "Időpont módosítása"}
                  </button>
                </div>
              </div>
            ) : null}
            {isInstallation && quoteItems.length === 0 ? <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 text-sm font-bold text-slate-300">Nincs rögzített klíma.</div> : null}
            {isMaintenance && !hasMaintenanceClimateDetails ? <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 text-sm font-bold text-slate-300">Nincs rögzített klíma.</div> : null}
            {isMaintenance && selectedMaintenanceInstallations.length ? (
              <div className="space-y-3">
                {selectedMaintenanceInstallations.map((installation) => {
                  const addressLabel = installation.address || workAddressLabel(selected);
                  const dateLabel = maintenanceInstallationDateLabel(installation);
                  return (
                    <div key={installation.appointmentId} className="rounded-3xl border border-emerald-300/15 bg-emerald-400/10 p-4">
                      <p className="font-black">{climateSummary(installation.quoteItems) || "Karbantartott klíma"}</p>
                      {installation.selectedDevices ? <p className="mt-1 text-sm font-bold text-slate-300">
                        {installation.selectedDevices.map(device => `${device.productName} · ${device.unitNumber}. készülék`).join(", ")}
                      </p> : null}
                      {addressLabel ? <p className="mt-1 text-sm font-bold text-slate-300">Cím: {addressLabel}</p> : null}
                      {dateLabel ? <p className="mt-1 text-xs font-bold text-slate-400">Telepítés: {dateLabel}</p> : null}
                    </div>
                  );
                })}
              </div>
            ) : isMaintenance && maintenanceClimateItems.length ? (
              <div className="space-y-3">
                {maintenanceClimateItems.map((it, i) => (
                  <div key={i} className="rounded-3xl border border-white/10 bg-slate-900/80 p-4">
                    <p className="font-black">{isCustomQuoteItem(it) ? it.customName || "Egyedi klíma" : prod(it.productId).name || "Klíma"}</p>
                    {workAddressLabel(selected) ? <p className="mt-1 text-sm font-bold text-slate-300">Cím: {workAddressLabel(selected)}</p> : null}
                    <p className="mt-1 text-sm text-slate-400">{Number(it.quantity) || 1} db</p>
                  </div>
                ))}
              </div>
            ) : null}
            {isOther ? <fieldset disabled={!canEditWorkResources || selected.status === "Lemondva"}><AppointmentItemsEditor extraOnly items={quoteItems} products={products} onChange={onChangeQuoteItems} /></fieldset> : null}
            {isInstallation ? <div className="space-y-3">
              {quoteItems.map((it, i) => (
                <div key={i} className="rounded-3xl border border-white/10 bg-slate-900/80 p-4">
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(220px,1.4fr)_90px_130px_120px_150px_44px] xl:items-end">
                    {isCustomQuoteItem(it) ? (
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-black uppercase tracking-wide text-slate-500">{isExtraQuoteItem(it) ? "Egyéb tétel" : "Egyedi klíma"}</span>
                        <input className="input disabled:cursor-not-allowed disabled:opacity-60" disabled={!canEditWorkResources} value={it.customName || ""} onChange={(event) => onUpdateQuoteItem(i, "customName", event.target.value)} placeholder={isExtraQuoteItem(it) ? "Tétel megnevezése" : "Klíma megnevezése"} />
                      </label>
                    ) : (
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-black uppercase tracking-wide text-slate-500">Klíma</span>
                        <ProductSelect products={products} value={it.productId} snapshotName={it.productName} onChange={(value) => onUpdateQuoteProduct(i, value)} disabled={!canEditWorkResources} />
                      </label>
                    )}
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-black uppercase tracking-wide text-slate-500">Db</span>
                      <input className="input disabled:cursor-not-allowed disabled:opacity-60" type="number" min={1} value={it.quantity} disabled={!canEditWorkResources} onChange={(event) => onUpdateQuoteItem(i, "quantity", numericInputValue(event.target.value))} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-black uppercase tracking-wide text-slate-500">{isExtraQuoteItem(it) ? "Tétel ára" : "Készülék ár"}</span>
                      <input
                        className="input disabled:cursor-not-allowed disabled:opacity-60"
                        type="number"
                        min={0}
                        disabled={!canEditWorkResources}
                        value={lineAmountValue(i, "device", itemDeviceTotal(it))}
                        onChange={(event) => updateLineAmount(i, "device", event.target.value, (deviceTotal) => {
                          onUpdateQuoteItem(i, "customPrice", unitPriceFromLineTotals(deviceTotal, itemInstallTotal(it), it));
                        })}
                        onBlur={() => clearLineAmountDraft(i, "device")}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-black uppercase tracking-wide text-slate-500">Munkadíj</span>
                      <input
                        className="input disabled:cursor-not-allowed disabled:opacity-60"
                        type="number"
                        min={0}
                        disabled={!canEditWorkResources}
                        value={lineAmountValue(i, "labor", itemInstallTotal(it))}
                        onChange={(event) => updateLineAmount(i, "labor", event.target.value, (laborTotal) => {
                          onUpdateQuoteItem(i, "customInstallPrice", unitPriceFromTotal(laborTotal, it));
                          onUpdateQuoteItem(i, "customPrice", unitPriceFromLineTotals(itemDeviceTotal(it), laborTotal, it));
                        })}
                        onBlur={() => clearLineAmountDraft(i, "labor")}
                      />
                    </label>
                    <InlineAmount label="Összesen" value={ft(itemTotal(it))} />
                    <button className="min-h-[48px] rounded-xl bg-white/10 font-black disabled:cursor-not-allowed disabled:opacity-40" disabled={!canEditWorkResources} onClick={() => onRemoveQuoteItem(i)}>×</button>
                  </div>
                </div>
              ))}
              <div className="rounded-3xl bg-cyan-300 p-5 text-slate-950">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  {pendingChoice ? <p className="font-bold">{selected.stockDeducted
                    ? "Korábbi alternatív ajánlat. A felszerelt típust a munkalap alapján ellenőrizd."
                    : "Ezek választható típusok. Az elfogadott klímát az időpont módosításánál válaszd ki."}</p> : <>
                    <b className="text-xl">Teljes összeg</b>
                    <b className="text-2xl">{ft(total(quoteItems))}</b>
                  </>}
                </div>
              </div>
            </div> : null}
            {isInstallation || (isOther && selected.status !== "Lemondva") ? <div className="mt-4 flex flex-col gap-3 md:flex-row md:flex-wrap">
              {isInstallation ? <button className="rounded-2xl bg-cyan-300 px-5 py-4 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!canEditWorkResources} onClick={onAddQuoteItem}>+ Klíma hozzáadása</button> : null}
              {isInstallation ? <button type="button" className="rounded-2xl bg-amber-300 px-5 py-4 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!canEditWorkResources} onClick={onAddExtraQuoteItem}>+ Egyéb tétel</button> : null}
              {workResourceEditLocked && !allowWorkResourceEdit ? <button className="rounded-2xl bg-amber-300 px-5 py-4 font-black text-slate-950" onClick={() => onSetAllowWorkResourceEdit(true)}>Módosítás engedélyezése</button> : null}
              {canEditWorkResources ? <button disabled={saving} className="rounded-2xl bg-emerald-400 px-5 py-4 font-black text-slate-950 disabled:cursor-wait disabled:opacity-60" onClick={onSaveWorkChanges}>{saving ? "Mentés..." : "Módosítás mentése az időpontra"}</button> : null}
            </div> : null}
          </Card> : null}

          <div>
            <WorkSectionToggleButton
              label="Munkafotók"
              icon="photos"
              open={showPhotos}
              onClick={() => setShowPhotos((open) => !open)}
            />
          </div>

          {showPhotos ? <WorkPhotosPanel
            key={`${workspaceId || ""}:${selected.id}:${selected.activeAppointmentId || ""}`}
            customer={selected}
            workspaceId={workspaceId}
          >
            {isInstallation ? <AppointmentDevicesPanel
              key={`${workspaceId || ""}:${selected.id}:${selected.activeAppointmentId || ""}`}
              customer={{ ...selected, quoteItems }} workspaceId={workspaceId || null}
            /> : null}
          </WorkPhotosPanel> : null}

          {isInstallation ? (
            <div>
              <WorkSectionToggleButton
                label="Felhasznált anyagok"
                icon="materials"
                open={showMaterials}
                onClick={() => setShowMaterials((open) => !open)}
              />
            </div>
          ) : null}

          {isInstallation && showMaterials ? <Card title="Felhasznált anyagok">
            <div className="mb-4 flex justify-end">
              <button className="rounded-2xl bg-cyan-300 px-5 py-4 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50" disabled={!canEditWorkResources} onClick={onAddExtraMaterial}>+ Egyéb anyag</button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {materials.map((material, index) => (
                <div key={index} className="rounded-3xl border border-white/10 bg-slate-900/80 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {material.isExtra ? <input className="input disabled:cursor-not-allowed disabled:opacity-60" disabled={!canEditWorkResources} value={material.name} onChange={(event) => onUpdateMaterial(index, "name", event.target.value)} /> : <p className="font-black">{material.name}</p>}
                      {material.isExtra ? <p className="mt-1 text-xs text-slate-400">Egyéb anyag</p> : null}
                    </div>
                    {!material.isExtra ? <span className="rounded-full bg-cyan-300/10 px-3 py-1 text-xs font-black text-cyan-200">x{onClimateCountForMaterials()}</span> : null}
                  </div>

                  <div className="mt-4">
                    {material.name === "Konzol" ? (
                      <select className="input disabled:cursor-not-allowed disabled:opacity-60" disabled={!canEditWorkResources} value={material.qty} onChange={(event) => onUpdateMaterial(index, "qty", event.target.value)}>
                        <option>450-es konzol</option>
                        <option>550-es konzol</option>
                        <option>Egyedi konzol</option>
                      </select>
                    ) : (
                      <input className="input disabled:cursor-not-allowed disabled:opacity-60" disabled={!canEditWorkResources} value={onFinalMaterialQty(material)} onChange={(event) => onUpdateFinalMaterialQty(material.name, event.target.value)} />
                    )}
                  </div>

                  <div className="mt-3 rounded-2xl bg-white/5 p-3 text-sm">
                    <span className="text-slate-400">Egység / mennyiség:</span>
                    <b className="ml-2">{onMaterialDisplayUnit(material)}</b>
                  </div>

                  {material.isExtra ? <div className="mt-3"><input className="input disabled:cursor-not-allowed disabled:opacity-60" disabled={!canEditWorkResources} value={material.unit} onChange={(event) => onUpdateMaterial(index, "unit", event.target.value)} placeholder="egység" /></div> : null}
                </div>
              ))}
            </div>
          </Card> : null}
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <div className="hidden xl:block">
            <Gradient title="Munka státusz" value={workStatusValue} />
          </div>

          <WorkSectionToggleButton
            label="Dokumentumok"
            icon="documents"
            open={showDocuments}
            onClick={() => setShowDocuments((open) => !open)}
          />

          {showDocuments ? <Card title="Dokumentumok">
            <div className="space-y-3">
              {quoteDocuments || quoteActions ? (
                <section aria-label="Árajánlatok" className="min-w-0 space-y-3">
                  <h3 className="text-lg font-black">Árajánlatok</h3>
                  {quoteDocuments && currentQuoteRow ? renderDocumentRow({ ...currentQuoteRow, title: "Aktuális ajánlat", status: "" }) : null}
                  {quoteActions}
                  {quoteDocuments}
                </section>
              ) : null}
              {documentRows.filter((row) => !quoteDocuments || row.action !== "Ajánlat").map(renderDocumentRow)}
            </div>
          </Card> : null}

          {hasMaintenanceSection ? <div className="hidden flex-col gap-6 xl:flex">
            {renderMaintenanceSection()}
          </div> : null}

          <div id="work-close-actions" className="scroll-mt-4">
            <Card title={isMaintenance ? "Karbantartás műveletei" : "Lezárási műveletek"}>
              <div className="space-y-3">
              {isSurvey ? null : (
                <ActionButton
                  color="cyan"
                  onClick={onOpenWorkReport}
                  label={isMaintenance ? "Karbantartási munkalap és aláírás" : "Munkalap és egyszerű aláírás"}
                  icon="signature"
                  doneAt={actionDates.workReport}
                />
              )}
              {isInstallation && currentWorkChecklist.signature ? (
                <div className="rounded-2xl border border-slate-400/40 p-3 text-sm font-bold" role="status">
                  {currentWorkChecklist.purchaseDeclaration
                    ? "Vásárlási nyilatkozat · aláírva és mentve"
                    : selected.status === "Lezárva"
                      ? "Korábbi lezárás · a nyilatkozat külön ellenőrizendő"
                      : "A munkalap aláírva. A vásárlási nyilatkozat mentése még nincs igazolva."}
                </div>
              ) : null}
              {isInstallation ? <ActionButton
                color="blue"
                onClick={() => onToggleChecklist("nkvh")}
                label="NKVH"
                doneAt={currentWorkChecklist.nkvh ? checklistDates.nkvh : undefined}
                icon="registry"
                indicator={currentWorkChecklist.nkvh ? "✓" : "○"}
                pressed={Boolean(currentWorkChecklist.nkvh)}
              /> : null}
              {isSurvey ? (
                <ActionButton color="green" icon="survey" onClick={onMarkInstallationDone} label="Felmérés kész – árajánlat készítése" doneAt={actionDates.surveyDone} />
              ) : isMaintenance ? (
                <>
                  <MaintenanceBillingPanel
                    amount={maintenanceInvoiceAmount}
                    done={maintenanceBillingDone}
                    doneAt={checklistDates.alinInvoice}
                    paymentMethod={maintenancePaymentMethod}
                    sendEmail={maintenanceInvoiceSendEmail}
                    onAmountChange={setMaintenanceInvoiceAmount}
                    onPaymentMethodChange={setMaintenancePaymentMethod}
                    onSendEmailChange={setMaintenanceInvoiceSendEmail}
                    onCreateInvoice={() => onCreateInvoice("maintenance", maintenanceInvoiceAmount, maintenancePaymentMethod, maintenanceInvoiceSendEmail)}
                    onManualComplete={() => onMarkManualInvoice("maintenance")}
                    invoiceBusy={invoiceBusy}
                    billingConfig={billingConfig}
                    quoteItems={quoteItems}
                    customerEmail={selected.email}
                  />
                  {selected.status !== "Lezárva" ? <ActionButton color="green" icon="complete" onClick={onMarkInstallationDone} label="Karbantartás lezárása" doneAt={actionDates.maintenanceDone} /> : null}
                </>
              ) : isOther ? (
                <>
                  <WorkSectionToggleButton label="Számlázás" icon="billing" color="orange" open={showServiceBilling} onClick={() => setShowServiceBilling(value => !value)} />
                  {showServiceBilling ? <InvoicePrepCard
                    title={billingConfig.laborTitle}
                    invoiceLineNames={cleanQuoteItems(quoteItems).map(itemName)}
                    amount={laborInvoiceAmount} parsedAmount={parseAmount(laborInvoiceAmount)}
                    done={Boolean(currentWorkChecklist.alinInvoice)} doneAt={checklistDates.alinInvoice}
                    paymentMethod={laborPaymentMethod} sendEmail={laborInvoiceSendEmail}
                    dueDate={billingDueDateIso(laborPaymentMethod, new Date(), billingConfig.transferDueDays)}
                    onAmountChange={setLaborInvoiceAmount} onPaymentMethodChange={setLaborPaymentMethod} onSendEmailChange={setLaborInvoiceSendEmail}
                    onCreateInvoice={() => onCreateInvoice("labor", laborInvoiceAmount, laborPaymentMethod, laborInvoiceSendEmail)}
                    onManualComplete={() => onMarkManualInvoice("labor")} invoiceBusy={invoiceBusy === "labor"} customerEmail={selected.email}
                  /> : null}
                  {selected.status !== "Lezárva" && selected.status !== "Lemondva" ? <ActionButton color="green" icon="complete" onClick={onMarkInstallationDone} label="Munka lezárása" /> : null}
                </>
              ) : (
                <BillingPreparationPanel
                  laborAmount={laborInvoiceAmount}
                  deviceAmount={deviceInvoiceAmount}
                  combinedAmount={combinedInvoiceAmount}
                  laborDone={Boolean(currentWorkChecklist.alinInvoice)}
                  deviceDone={Boolean(currentWorkChecklist.amovaInvoice)}
                  laborDoneAt={checklistDates.alinInvoice}
                  deviceDoneAt={checklistDates.amovaInvoice}
                  onLaborAmountChange={setLaborInvoiceAmount}
                  onDeviceAmountChange={setDeviceInvoiceAmount}
                  onCombinedAmountChange={setCombinedInvoiceAmount}
                  laborPaymentMethod={laborPaymentMethod}
                  devicePaymentMethod={devicePaymentMethod}
                  laborSendEmail={laborInvoiceSendEmail}
                  deviceSendEmail={deviceInvoiceSendEmail}
                  onLaborPaymentMethodChange={setLaborPaymentMethod}
                  onDevicePaymentMethodChange={setDevicePaymentMethod}
                  onLaborSendEmailChange={setLaborInvoiceSendEmail}
                  onDeviceSendEmailChange={setDeviceInvoiceSendEmail}
                  onCreateLaborInvoice={() => onCreateInvoice("labor", laborInvoiceAmount, laborPaymentMethod, laborInvoiceSendEmail)}
                  onCreateDeviceInvoice={() => onCreateInvoice("device", deviceInvoiceAmount, devicePaymentMethod, deviceInvoiceSendEmail)}
                  onCreateCombinedInvoice={() => onCreateInvoice("combined", combinedInvoiceAmount, devicePaymentMethod, deviceInvoiceSendEmail)}
                  onMarkManualInvoice={onMarkManualInvoice}
                  invoiceBusy={invoiceBusy}
                  billingConfig={billingConfig}
                  quoteItems={quoteItems}
                  customerEmail={selected.email}
                />
              )}
              {isInstallation ? (
                <ActionButton
                  color="green"
                  icon="complete"
                  onClick={() => onCloseWork(canSendThankYouEmailOnClose && sendThankYouEmailOnClose)}
                  label="Teljes lezárás"
                  doneAt={actionDates.fullClose}
                  emailOption={{
                    checked: canSendThankYouEmailOnClose && sendThankYouEmailOnClose,
                    disabled: !canSendThankYouEmailOnClose,
                    description: thankYouEmailSent ? "Már elküldve." : !selected.email?.trim() ? "Nincs email-cím megadva." : selected.status === "Lezárva" ? "A Dokumentumok között küldhető el." : selected.email,
                    onChange: setSendThankYouEmailOnClose,
                  }}
                />
              ) : null}
              {selected.status !== "Lezárva" ? <ActionButton color="red" icon="cancel" onClick={onCancelAppointment} label={isMaintenance ? "Karbantartási időpont lemondása" : "Időpont törlése / lemondva"} doneAt={actionDates.cancelled} indicator="×" /> : null}
              </div>
            </Card>
          </div>

        </aside>
      </Layout>
      </fieldset>
    </>
  );
}


function InlineAmount({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-2 text-slate-200 ring-1 ring-white/10">
      <p className="text-[11px] font-black uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 font-black">{value}</p>
    </div>
  );
}


function BillingPreparationPanel({
  laborAmount,
  deviceAmount,
  combinedAmount,
  laborDone,
  deviceDone,
  laborDoneAt,
  deviceDoneAt,
  laborPaymentMethod,
  devicePaymentMethod,
  laborSendEmail,
  deviceSendEmail,
  onLaborAmountChange,
  onDeviceAmountChange,
  onCombinedAmountChange,
  onLaborPaymentMethodChange,
  onDevicePaymentMethodChange,
  onLaborSendEmailChange,
  onDeviceSendEmailChange,
  onCreateLaborInvoice,
  onCreateDeviceInvoice,
  onCreateCombinedInvoice,
  onMarkManualInvoice,
  invoiceBusy,
  billingConfig,
  quoteItems,
  customerEmail,
}: {
  laborAmount: string;
  deviceAmount: string;
  combinedAmount: string;
  laborDone: boolean;
  deviceDone: boolean;
  laborDoneAt?: string;
  deviceDoneAt?: string;
  laborPaymentMethod: BillingPaymentMethod;
  devicePaymentMethod: BillingPaymentMethod;
  laborSendEmail: boolean;
  deviceSendEmail: boolean;
  onLaborAmountChange: (value: string) => void;
  onDeviceAmountChange: (value: string) => void;
  onCombinedAmountChange: (value: string) => void;
  onLaborPaymentMethodChange: (value: BillingPaymentMethod) => void;
  onDevicePaymentMethodChange: (value: BillingPaymentMethod) => void;
  onLaborSendEmailChange: (value: boolean) => void;
  onDeviceSendEmailChange: (value: boolean) => void;
  onCreateLaborInvoice: () => void;
  onCreateDeviceInvoice: () => void;
  onCreateCombinedInvoice: () => void;
  onMarkManualInvoice: (kind: BillingInvoiceKind) => void;
  invoiceBusy: BillingInvoiceKind | null;
  billingConfig: ReturnType<typeof billingUiConfig>;
  quoteItems: QuoteItem[];
  customerEmail: string;
}) {
  const laborValue = parseAmount(laborAmount);
  const deviceValue = parseAmount(deviceAmount);
  const combinedValue = parseAmount(combinedAmount);
  const laborDueDate = billingDueDateIso(laborPaymentMethod, new Date(), billingConfig.transferDueDays);
  const deviceDueDate = billingDueDateIso(devicePaymentMethod, new Date(), billingConfig.transferDueDays);
  const deviceInvoiceLines = invoicePreviewLines("device", quoteItems, billingConfig);
  const laborInvoiceLines = invoicePreviewLines("labor", quoteItems, billingConfig);
  const combinedInvoiceLines = invoicePreviewLines("combined", quoteItems, billingConfig);
  const [isOpen, setIsOpen] = useState(false);
  const combinedDone = laborDone && deviceDone;
  const combinedDoneAt = deviceDoneAt || laborDoneAt;

  return (
    <div className="space-y-3">
      <WorkSectionToggleButton
        label="Számlázás"
        icon="billing"
        open={isOpen}
        onClick={() => setIsOpen((value) => !value)}
        color="orange"
      />
      {isOpen ? (
        billingConfig.invoiceMode === "single" ? (
          <InvoicePrepCard
            title={billingConfig.combinedTitle}
            invoiceLineNames={combinedInvoiceLines}
            amount={combinedAmount}
            parsedAmount={combinedValue}
            done={combinedDone}
            doneAt={combinedDoneAt}
            paymentMethod={devicePaymentMethod}
            sendEmail={deviceSendEmail}
            dueDate={deviceDueDate}
            onAmountChange={onCombinedAmountChange}
            onPaymentMethodChange={onDevicePaymentMethodChange}
            onSendEmailChange={onDeviceSendEmailChange}
            onCreateInvoice={onCreateCombinedInvoice}
            onManualComplete={() => onMarkManualInvoice("combined")}
            invoiceBusy={invoiceBusy === "combined"}
            customerEmail={customerEmail}
          />
        ) : (
        <>
          <InvoicePrepCard
            title={billingConfig.deviceTitle}
            invoiceLineNames={deviceInvoiceLines}
            amount={deviceAmount}
            parsedAmount={deviceValue}
            done={deviceDone}
            doneAt={deviceDoneAt}
            paymentMethod={devicePaymentMethod}
            sendEmail={deviceSendEmail}
            dueDate={deviceDueDate}
            onAmountChange={onDeviceAmountChange}
            onPaymentMethodChange={onDevicePaymentMethodChange}
            onSendEmailChange={onDeviceSendEmailChange}
            onCreateInvoice={onCreateDeviceInvoice}
            onManualComplete={() => onMarkManualInvoice("device")}
            invoiceBusy={invoiceBusy === "device"}
            customerEmail={customerEmail}
          />
          <InvoicePrepCard
            title={billingConfig.laborTitle}
            invoiceLineNames={laborInvoiceLines}
            amount={laborAmount}
            parsedAmount={laborValue}
            done={laborDone}
            doneAt={laborDoneAt}
            paymentMethod={laborPaymentMethod}
            sendEmail={laborSendEmail}
            dueDate={laborDueDate}
            onAmountChange={onLaborAmountChange}
            onPaymentMethodChange={onLaborPaymentMethodChange}
            onSendEmailChange={onLaborSendEmailChange}
            onCreateInvoice={onCreateLaborInvoice}
            onManualComplete={() => onMarkManualInvoice("labor")}
            invoiceBusy={invoiceBusy === "labor"}
            customerEmail={customerEmail}
          />
          <div className="rounded-2xl bg-slate-950/60 p-4 text-sm font-black text-slate-200">
            Összesen számlázandó: {ft(laborValue + deviceValue)}
          </div>
        </>
        )
      ) : null}
    </div>
  );
}

function MaintenanceBillingPanel({
  amount,
  done,
  doneAt,
  paymentMethod,
  sendEmail,
  onAmountChange,
  onPaymentMethodChange,
  onSendEmailChange,
  onCreateInvoice,
  onManualComplete,
  invoiceBusy,
  billingConfig,
  quoteItems,
  customerEmail,
}: {
  amount: string;
  done: boolean;
  doneAt?: string;
  paymentMethod: BillingPaymentMethod;
  sendEmail: boolean;
  onAmountChange: (value: string) => void;
  onPaymentMethodChange: (value: BillingPaymentMethod) => void;
  onSendEmailChange: (value: boolean) => void;
  onCreateInvoice: () => void;
  onManualComplete: () => void;
  invoiceBusy: BillingInvoiceKind | null;
  billingConfig: ReturnType<typeof billingUiConfig>;
  quoteItems: QuoteItem[];
  customerEmail: string;
}) {
  const parsedAmount = parseAmount(amount);
  const dueDate = billingDueDateIso(paymentMethod, new Date(), billingConfig.transferDueDays);
  const invoiceLines = invoicePreviewLines("maintenance", quoteItems, billingConfig);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="space-y-3">
      <WorkSectionToggleButton
        label="Számlázás"
        icon="billing"
        open={isOpen}
        onClick={() => setIsOpen((value) => !value)}
        color="orange"
      />
      {isOpen ? (
        <InvoicePrepCard
          title={billingConfig.maintenanceTitle}
          invoiceLineNames={invoiceLines}
          amount={amount}
          parsedAmount={parsedAmount}
          done={done}
          doneAt={doneAt}
          paymentMethod={paymentMethod}
          sendEmail={sendEmail}
          dueDate={dueDate}
          onAmountChange={onAmountChange}
          onPaymentMethodChange={onPaymentMethodChange}
          onSendEmailChange={onSendEmailChange}
          onCreateInvoice={onCreateInvoice}
          onManualComplete={onManualComplete}
          invoiceBusy={invoiceBusy === "maintenance"}
          customerEmail={customerEmail}
        />
      ) : null}
    </div>
  );
}

function InvoicePrepCard({
  title,
  invoiceLineNames,
  amount,
  parsedAmount,
  done,
  doneAt,
  paymentMethod,
  sendEmail,
  dueDate,
  onAmountChange,
  onPaymentMethodChange,
  onSendEmailChange,
  onCreateInvoice,
  onManualComplete,
  invoiceBusy,
  customerEmail,
}: {
  title: string;
  invoiceLineNames: string[];
  amount: string;
  parsedAmount: number;
  done: boolean;
  doneAt?: string;
  paymentMethod: BillingPaymentMethod;
  sendEmail: boolean;
  dueDate: string;
  onAmountChange: (value: string) => void;
  onPaymentMethodChange: (value: BillingPaymentMethod) => void;
  onSendEmailChange: (value: boolean) => void;
  onCreateInvoice: () => void;
  onManualComplete: () => void;
  invoiceBusy: boolean;
  customerEmail: string;
}) {
  const hasCustomerEmail = Boolean(customerEmail?.trim());

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-black text-slate-100">{title}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-black ${done ? "bg-emerald-400 text-slate-950" : "bg-white/10 text-slate-200"}`}>
            {done ? "Kész" : "Előkészítve"}
          </span>
          {!done ? (
            <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-orange-300 px-2.5 py-1.5 text-[11px] font-black text-slate-950 shadow-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#ff5a1f]"
                checked={done}
                disabled={invoiceBusy}
                onChange={(event) => {
                  if (event.target.checked) onManualComplete();
                }}
              />
              Kézi számlázás
            </label>
          ) : null}
        </div>
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-2xl bg-slate-900/90 p-2">
        <button
          type="button"
          onClick={() => onPaymentMethodChange("cash")}
          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-black ${paymentMethod === "cash" ? "bg-cyan-300 text-slate-950" : "bg-white/10 text-slate-100"}`}
        >
          <WorkSectionIcon name="cash" className="h-5 w-5 shrink-0" />
          KP
        </button>
        <button
          type="button"
          onClick={() => onPaymentMethodChange("transfer")}
          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-black ${paymentMethod === "transfer" ? "bg-cyan-300 text-slate-950" : "bg-white/10 text-slate-100"}`}
        >
          <WorkSectionIcon name="transfer" className="h-5 w-5 shrink-0" />
          Utalás
        </button>
      </div>
      <label className="invoice-amount-field block rounded-2xl bg-slate-900/90 p-4">
        <span className="text-sm font-bold text-slate-400">Számla összege</span>
        <input
          type="number"
          min="0"
          step="1000"
          inputMode="numeric"
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          className="invoice-amount-input mt-2 w-full bg-transparent text-2xl font-black text-slate-100 outline-none"
        />
      </label>
      <label className={`mt-3 flex items-start gap-3 rounded-2xl border border-white/10 bg-slate-900/80 p-4 text-sm font-bold ${hasCustomerEmail ? "text-slate-200" : "text-slate-500"}`}>
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 accent-[#ff5a1f]"
          checked={hasCustomerEmail && sendEmail}
          disabled={!hasCustomerEmail || done || invoiceBusy}
          onChange={(event) => onSendEmailChange(event.target.checked)}
        />
        <span>
          <span className="block font-black">Számla küldése emailben</span>
          <span className="mt-1 block text-xs">{hasCustomerEmail ? customerEmail : "Nincs email cím megadva, a számla csak elkészül."}</span>
        </span>
      </label>
      <div className="mt-3 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-4 text-sm font-bold text-slate-200">
        <p className="font-black text-cyan-100">Előnézet</p>
        <div className="mt-2">
          <p>Tételek:</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {invoiceLineNames.map((lineName, index) => <li key={`${lineName}-${index}`}>{lineName}</li>)}
          </ul>
        </div>
        <p>Fizetési mód: {billingPaymentMethodLabel(paymentMethod)}</p>
        <p>Fizetési határidő: {dueDate.replaceAll("-", ".")}</p>
        {doneAt ? <p>Elkészült: {formatDoneAt(doneAt)}</p> : null}
      </div>
      <button
        type="button"
        onClick={onCreateInvoice}
        disabled={done || invoiceBusy || parsedAmount <= 0}
        className="mt-3 flex w-full items-center justify-center gap-3 rounded-2xl bg-blue-400 px-5 py-4 font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <WorkSectionIcon name="billing" className="h-6 w-6 shrink-0" />
        <span>{done ? "Számla elkészült" : invoiceBusy ? "Számla készítése..." : "Számla létrehozása Számlázz.hu-ban"}</span>
      </button>
    </div>
  );
}

function parseAmount(value: string) {
  const amount = Number(String(value || "").replace(/\s/g, ""));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
}

function invoiceQuantityPrefix(quantity: number) {
  return quantity > 1 ? `${quantity} db ` : "";
}

function invoicePreviewLines(kind: BillingInvoiceKind, items: QuoteItem[], config: ReturnType<typeof billingUiConfig>) {
  if (kind === "maintenance") {
    const quantity = qty(items);
    return [`${invoiceQuantityPrefix(quantity)}${config.maintenanceLineName}`];
  }

  if (kind === "labor") {
    const quantity = qty(items);
    return [`${invoiceQuantityPrefix(quantity)}${config.laborLineName}`];
  }

  if (kind === "combined") {
    const cleanItems = cleanQuoteItems(items);
    const deviceLines = cleanItems.map((item) => {
      const quantity = itemQuantity(item);
      return `${invoiceQuantityPrefix(quantity)}${itemName(item)}${isExtraQuoteItem(item) ? "" : " + szerelési anyagok"}`;
    });
    const laborQuantity = qty(cleanItems);
    const laborLine = quoteInstallTotal(cleanItems) > 0 ? `${invoiceQuantityPrefix(laborQuantity)}${config.laborLineName}` : "";
    const lines = [...deviceLines, laborLine].filter(Boolean);
    return lines.length ? lines : [config.combinedLineName];
  }

  const lines = cleanQuoteItems(items).map((item) => {
    const quantity = itemQuantity(item);
    return `${invoiceQuantityPrefix(quantity)}${itemName(item)}${isExtraQuoteItem(item) ? "" : " + szerelési anyagok"}`;
  });
  return lines.length ? lines : [`${config.deviceLineName} + szerelési anyagok`];
}


function formatDoneAt(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("hu-HU", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ActionButton({
  label,
  doneAt,
  color = "cyan",
  icon,
  indicator = "→",
  pressed,
  onClick,
  emailOption,
}: {
  label: string;
  doneAt?: string;
  color?: "cyan" | "green" | "blue" | "amber" | "red";
  icon: WorkSectionIconName;
  indicator?: string;
  pressed?: boolean;
  onClick?: () => void;
  emailOption?: {
    checked: boolean;
    disabled: boolean;
    description: string;
    onChange: (checked: boolean) => void;
  };
}) {
  const colorClass = {
    cyan: "from-cyan-300 to-sky-400 text-slate-950 shadow-cyan-500/20",
    green: "from-emerald-400 to-green-500 text-slate-950 shadow-emerald-500/20",
    blue: "from-blue-400 to-indigo-500 text-white shadow-blue-500/20",
    amber: "from-amber-300 to-orange-400 text-slate-950 shadow-amber-500/20",
    red: "from-red-500 to-rose-500 text-white shadow-red-500/20",
  }[color];

  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`group flex min-h-[72px] w-full items-center justify-between gap-3 rounded-3xl bg-gradient-to-br ${colorClass} px-5 py-4 text-left font-black shadow-xl transition ${emailOption ? "" : "hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99]"} disabled:cursor-wait disabled:opacity-60`}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/5">
          <WorkSectionIcon name={icon} />
        </span>
        <span className="min-w-0">
          <span className="block leading-tight">{label}</span>
          {doneAt ? <span className="mt-1 block text-xs font-black opacity-75">{formatDoneAt(doneAt)}</span> : null}
        </span>
      </span>
      <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/10 text-sm transition group-hover:translate-x-1 ${emailOption ? "invisible" : ""}`}>{indicator}</span>
    </button>
  );

  if (!emailOption) return button;

  return (
    <div className="relative transition hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.99]">
      {button}
      <label
        title={`Köszönő email küldése lezáráskor. ${emailOption.description}`}
        className={`absolute inset-y-0 right-4 flex w-11 flex-col items-center justify-center gap-0.5 text-slate-950 ${emailOption.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
      >
        <input
          type="checkbox"
          aria-label={`Köszönő email küldése lezáráskor. ${emailOption.description}`}
          checked={emailOption.checked}
          disabled={emailOption.disabled}
          onChange={(event) => emailOption.onChange(event.target.checked)}
          className="h-5 w-5 cursor-inherit accent-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950"
        />
        <span aria-hidden="true" className="text-[10px] font-black leading-3">Email</span>
      </label>
    </div>
  );
}

function DocumentRowCard({
  selected,
  row,
  quoteEmailBusy,
  appointmentEmailBusy,
  thankYouEmailBusy,
  onOpenDocumentPreview,
  onOpenWorkReportFor,
  onReviewQuote,
  onSendAppointmentEmailFor,
  onSendThankYouEmailFor,
  onSendPdf,
  pdfEmailBusy,
}: {
  selected: Customer;
  row: DocumentRow;
  quoteEmailBusy: boolean;
  appointmentEmailBusy: boolean;
  thankYouEmailBusy: boolean;
  onOpenDocumentPreview: (customer: Customer, type: DocumentPreviewType, reportId?: string) => void;
  onOpenWorkReportFor: (customer: Customer, reportId?: string) => void;
  onReviewQuote: () => void;
  onSendAppointmentEmailFor: (customer: Customer) => void;
  onSendThankYouEmailFor: (customer: Customer) => void;
  onSendPdf?: SendPdfDocuments;
  pdfEmailBusy?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-black">{row.title}</p>
          {row.reportDateLabel ? <p className="mt-1 text-xs font-bold text-slate-400">{row.reportDateLabel}</p> : null}
        </div>
        {row.status ? <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-black ${documentStatusClass(row.status)}`}>{row.status}</span> : null}
      </div>
      <DocumentActionButtons
        customer={selected}
        row={row}
        onPreview={onOpenDocumentPreview}
        onEditWorkReport={onOpenWorkReportFor}
        onReviewQuote={onReviewQuote}
        onSendAppointment={onSendAppointmentEmailFor}
        quoteEmailBusy={quoteEmailBusy}
        appointmentEmailBusy={appointmentEmailBusy}
        thankYouEmailBusy={thankYouEmailBusy}
        onSendThankYou={onSendThankYouEmailFor}
        onSendPdf={onSendPdf}
        pdfEmailBusy={pdfEmailBusy}
      />
    </div>
  );
}

function MaintenanceHistory({
  selected,
  rows,
  canStartMaintenance,
  onOpenDocumentPreview,
  onOpenWorkReportFor,
  onStartMaintenanceForCustomer,
  onSendPdf,
  pdfEmailBusy,
}: {
  selected: Customer;
  rows: DocumentRow[];
  canStartMaintenance: boolean;
  quoteEmailBusy: boolean;
  appointmentEmailBusy: boolean;
  thankYouEmailBusy: boolean;
  onOpenDocumentPreview: (customer: Customer, type: DocumentPreviewType, reportId?: string) => void;
  onOpenWorkReportFor: (customer: Customer, reportId?: string) => void;
  onReviewQuote: () => void;
  onSendAppointmentEmailFor: (customer: Customer) => void;
  onSendThankYouEmailFor: (customer: Customer) => void;
  onStartMaintenanceForCustomer: (customer: Customer) => void;
  onSendPdf?: SendPdfDocuments;
  pdfEmailBusy?: boolean;
}) {
  if (!rows.length && !canStartMaintenance) return null;

  const reportRows = rows.filter((row) => row.action !== "MaintenanceBundle");
  const printableReportRows = reportRows.filter((row) => row.action === "MaintenanceReport" && Boolean(row.reportId));
  const maintenanceCustomerBase = { ...selected, appointmentType: "maintenance" as AppointmentType };

  function rowCustomer(row: DocumentRow): Customer {
    return {
      ...maintenanceCustomerBase,
      date: row.reportDate || selected.date,
      time: row.reportTime || selected.time,
      activeWorkReportId: row.reportId,
      activeAppointmentId: row.appointmentId,
    };
  }

  return (
    <div className="mt-4 rounded-3xl border border-white/10 bg-slate-950/40 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-lg font-black text-slate-100">Karbantartási napló</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {printableReportRows.length ? (
            <button
              type="button"
              onClick={() => onOpenDocumentPreview(maintenanceCustomerBase, "all_work_reports")}
              className="document-action-button rounded-2xl bg-white/10 px-4 py-3 text-sm font-black text-emerald-100 ring-1 ring-emerald-300/10"
            >
              Összes munkalap
            </button>
          ) : null}
          {canStartMaintenance ? (
            <button
              type="button"
              onClick={() => onStartMaintenanceForCustomer(selected)}
              className="rounded-2xl bg-emerald-400 px-4 py-3 text-sm font-black text-slate-950"
            >
              Új karbantartás
            </button>
          ) : null}
        </div>
      </div>

      {reportRows.length ? (
        <div className="mt-4 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60">
          {reportRows.map((row, index) => {
            const label = row.reportDateLabel || row.reportDate || row.title || "Dátum nélkül";
            const isCancelled = row.action === "MaintenanceCancelled" || row.status.includes("Lemond");
            const hasReport = row.action === "MaintenanceReport" && Boolean(row.reportId);
            const isShared = row.action === "SharedMaintenance";
            const customerForRow = isShared ? selected : rowCustomer(row);
            return (
              <div key={isShared ? `shared-${index}` : `${row.action}-${row.reportId || row.reportDateLabel || row.reportDate || row.title}`} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-100">{label}</p>
                  {isShared ? <p className="mt-1 text-sm font-bold text-slate-300">Karbantartó: {row.providerName || "Karbantartó partner"}</p> : null}
                  {row.relatedClimateSummary ? <p className="mt-1 text-xs font-bold text-emerald-200">Klíma: {row.relatedClimateSummary}</p> : null}
                  {row.relatedClimateAddress ? <p className="mt-1 text-xs font-bold text-slate-300">Cím: {row.relatedClimateAddress}</p> : null}
                  {isCancelled ? <p className="mt-1 text-xs font-black text-red-200">Lemondva</p> : row.status ? <p className="mt-1 text-xs font-bold text-slate-400">{row.status}</p> : null}
                </div>
                {isCancelled || isShared ? null : hasReport ? (
                  <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenDocumentPreview(customerForRow, "work_report", row.reportId)}
                    className="document-action-button shrink-0 rounded-xl bg-white/10 px-4 py-3 text-sm font-black text-white hover:bg-white/15"
                  >
                    Megtekintés
                  </button>
                  {onSendPdf ? <button type="button" disabled={pdfEmailBusy}
                    className="document-action-button rounded-xl bg-emerald-400/20 px-4 py-3 text-sm font-black text-emerald-100 disabled:opacity-50"
                    onClick={() => onSendPdf(customerForRow, "work_report")}>{pdfEmailBusy ? "Küldés..." : "PDF emailben"}</button> : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenWorkReportFor(customerForRow, row.reportId)}
                    className="document-action-button shrink-0 rounded-xl bg-emerald-400/20 px-4 py-3 text-sm font-black text-emerald-100 hover:bg-emerald-400/30"
                  >
                    Munkalap
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-white/10 bg-slate-900/60 p-4 text-sm font-bold text-slate-400">Még nincs karbantartási bejegyzés.</p>
      )}
    </div>
  );
}

function CustomerGrid({
  c,
  editable = false,
  onChange,
  onExternalOpen,
  phoneCallNotes,
}: {
  c: Customer;
  editable?: boolean;
  onChange?: (field: keyof Customer, value: string) => void;
  onExternalOpen?: () => void;
  phoneCallNotes?: ReactNode;
}) {
  if (editable) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <EditField label="Név" value={c.name} onChange={(value) => onChange?.("name", value)} />
        <EditField label="Telefonszám" value={c.phone} onChange={(value) => onChange?.("phone", value)} />
        <EditField label="Email" value={c.email || ""} onChange={(value) => onChange?.("email", value)} />
        <PostalCodeCityFields
          postalCode={c.postalCode || ""}
          city={c.city}
          onChange={(field, value) => onChange?.(field, value)}
        />
        <EditField label="Cím" value={c.address} onChange={(value) => onChange?.("address", value)} />
        <div className="rounded-2xl bg-slate-900/80 p-4 md:col-span-2">
          <label>
          <span className="text-sm text-slate-400">Telefonos jegyzet</span>
          <textarea className="mt-2 min-h-28 w-full bg-transparent text-base font-bold leading-relaxed outline-none" value={c.notes || ""} onChange={(event) => onChange?.("notes", event.target.value)} placeholder="Hívás közbeni megjegyzés..." />
          </label>
          {phoneCallNotes}
        </div>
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
      <Field label="Település" value={[c.postalCode, c.city].filter(Boolean).join(" ") || "nincs megadva"} />
      <div className="rounded-2xl bg-slate-900/80 p-4">
        <p className="text-sm text-slate-400">Cím</p>
        <p className="mt-1 text-lg font-black">{displayAddress(c) || "nincs megadva"}</p>
        {c.address || c.city || c.postalCode ? <a href={mapsHref(c)} target="_blank" rel="noreferrer" onClick={onExternalOpen} className="mt-3 block rounded-xl bg-cyan-300 px-4 py-3 text-center font-black text-slate-950">Útvonal tervezése</a> : null}
      </div>
      <div className="rounded-2xl bg-slate-900/80 p-4 md:col-span-2">
        <p className="text-sm text-slate-400">Telefonos jegyzet</p>
        <p className="mt-2 whitespace-pre-wrap text-base font-bold leading-relaxed text-slate-100">{c.notes || "nincs megjegyzés"}</p>
        {phoneCallNotes}
      </div>
    </div>
  );
}

function EditField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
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

function ProductSelect({ products, value, snapshotName, onChange, disabled = false }: { products: ClimateProduct[]; value: string; snapshotName?: string; onChange: (value: string) => void; disabled?: boolean }) {
  const sorted = sortProducts(products);
  const archived = Boolean(value && snapshotName && !sorted.some((product) => product.id === value));
  const selectValue = archived || sorted.some((product) => product.id === value) ? value : "";
  return (
    <select value={selectValue} onChange={(event) => onChange(event.target.value)} disabled={disabled} className="input disabled:cursor-not-allowed disabled:opacity-60">
      <option value="">Válassz klímát...</option>
      {archived ? <option value={value}>{snapshotName} (archivált)</option> : null}
      {sorted.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
    </select>
  );
}

function numericInputValue(value: string) {
  if (value === "") return "";
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(1, numeric) : "";
}

function amountInputValue(value: string) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
}

function unitPriceFromTotal(totalValue: number, item: QuoteItem) {
  return Math.round(Math.max(0, totalValue) / itemQuantity(item));
}

function unitPriceFromLineTotals(deviceTotal: number, laborTotal: number, item: QuoteItem) {
  return unitPriceFromTotal(deviceTotal + laborTotal, item);
}
