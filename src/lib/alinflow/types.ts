import type { PrivacyNoticeSnapshot } from "./privacy-notice";

export type View =
  | "dashboard"
  | "lead"
  | "quote"
  | "additionalQuote"
  | "quotePreview"
  | "schedule"
  | "work"
  | "workReport"
  | "warehouse"
  | "tasks"
  | "archive"
  | "documents"
  | "settings"
  | "maintenanceMap"
  | "documentPreview";

export type CalendarMode = "week" | "month";
export type DocumentPreviewType = "work_report" | "purchase_declaration" | "appointment_confirmation" | "quote_document" | "quote_version" | "all_work_reports";
export type QuotePricingMode = "bundle" | "alternatives";
export type AppointmentType = "installation" | "survey" | "maintenance" | "other";
export type MaintenanceOrigin = "own" | "external";
export type CustomerTimelineTone = "emerald" | "cyan" | "violet" | "blue" | "amber" | "slate";

export type Workspace = {
  id: string;
  name: string;
  slug?: string;
};

export type CustomerTimelineItem = {
  label: string;
  value?: string;
  hint?: string;
  tone?: CustomerTimelineTone;
  muted?: boolean;
};

export type CustomerTimelineState = {
  inquiredAt?: string;
  calledAt?: string;
  quoteSentAt?: string;
  appointmentBookedAt?: string;
  appointmentUpdatedAt?: string;
  surveyBookedAt?: string;
  maintenanceBookedAt?: string;
  updatedAt?: string;
};

export type QuoteItem = {
  /** Omitted on legacy rows, which remain climate items. */
  itemType?: "climate" | "extra";
  productId: string;
  productName?: string;
  quantity: number | "";
  customPrice?: number | "";
  /** Legacy item without a confirmed price. Never silently promote a catalogue estimate. */
  estimatedPrice?: boolean;
  customInstallPrice?: number | "";
  customName?: string;
  isManual?: boolean;
};

export type SellerCompany = {
  id: string;
  name: string;
  taxNumber: string;
  representative: string;
  isDefault?: boolean;
  active?: boolean;
};

export type ClimateProduct = {
  id: string;
  name: string;
  price: number;
  installPrice: number;
  priceText?: string;
  active?: boolean;
  externalSource?: string;
  externalKey?: string;
  productUrl?: string;
  imageUrl?: string;
  lastSyncedAt?: string;
};

export type KlimalinCatalogProduct = {
  externalKey: string;
  name: string;
  price: number;
  installPrice: number;
  productUrl: string;
  imageUrl?: string;
};

export type InventoryItem = {
  productId: string;
  stock: number;
};

export type MaintenanceDeviceSelection = {
  productName: string;
  unitNumber: number;
};

export type MaintenanceInstallationSummary = {
  appointmentId: string;
  date?: string;
  time?: string;
  address?: string;
  quoteItems: QuoteItem[];
  selectedDevices?: MaintenanceDeviceSelection[] | null;
};

export type Customer = {
  id: string;
  name: string;
  city: string;
  postalCode?: string;
  phone: string;
  email: string;
  address: string;
  workAddress?: string;
  source: string;
  status: string;
  need: string;
  notes?: string;
  date?: string;
  time?: string;
  appointmentType?: AppointmentType;
  activeAppointmentId?: string;
  activeQuoteId?: string;
  activeWorkReportId?: string;
  createdAt?: string;
  updatedAt?: string;
  lastCalledAt?: string;
  quoteSentAt?: string;
  quoteReceiptScope?: {
    quoteId: string;
    appointmentId?: string;
    notBefore: string;
    notAfter?: string;
  };
  appointmentBookedAt?: string;
  appointmentUpdatedAt?: string;
  /** Read from appointments.cancelled_at; scheduling clears this display guard. */
  appointmentCancelledAt?: string;
  timeline?: CustomerTimelineState;
  quoteItems: QuoteItem[];
  productId?: string;
  quotePricingMode?: QuotePricingMode;
  isFresh?: boolean;
  stockDeducted?: boolean;
  stockDeductedAt?: string;
  materialUsage?: {
    materials: Array<{ name: string; qty: string; unit: string; isExtra?: boolean }>;
    overrides: Record<string, string>;
  };
  maintenanceInstallationIds?: string[];
  maintenanceDeviceSelections?: Record<string, MaintenanceDeviceSelection[]>;
  maintenanceInstallations?: MaintenanceInstallationSummary[];
  maintenanceOptOut?: boolean;
  maintenanceOptOutAt?: string;
  maintenanceOrigin?: MaintenanceOrigin;
  /** Derived locally for historical equipment imports. Never written to the appointment. */
  historicalInstallation?: boolean;
  maintenanceSourceName?: string;
  mapLatitude?: number;
  mapLongitude?: number;
  mapGeocodedAt?: string;
  mapGeocodeStatus?: "pending" | "ok" | "failed" | "manual";
  mapGeocodeError?: string;
};


export type WorkReportSnapshot = {
  customerName: string;
  customerAddress: string;
  customerEmail: string;
  customerPhone: string;
  climateSummary: string;
};

export type WorkReport = {
  /** Editor only. Never persisted, exported or included in a PDF payload. */
  pendingDeclaration?: { workspaceId: string; seller: SellerCompany; items: QuoteItem[] };
  id?: string;
  customerId?: string;
  appointmentId?: string;
  legacySourceKey?: string;
  appointmentType?: AppointmentType;
  workDate?: string;
  workTime?: string;
  workDescription: string;
  notes: string;
  signatureDataUrl: string;
  signerName: string;
  signedAt?: string;
  documentSnapshot?: WorkReportSnapshot;
  privacyNotice?: PrivacyNoticeSnapshot;
  privacyConsentRevokedAt?: string;
  emailSentAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type PurchaseDeclaration = {
  id?: string;
  customerId: string;
  appointmentId?: string;
  workReportId?: string;
  sellerCompanyId?: string;
  sellerName: string;
  sellerTaxNumber: string;
  sellerRepresentative: string;
  quoteItems: QuoteItem[];
  signatureDataUrl?: string;
  signerName?: string;
  signedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type DocumentRecord = {
  id?: string;
  customerId: string;
  appointmentId?: string;
  type: string;
  title: string;
  status: string;
  sentAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type LeadImportCandidate = {
  id: string;
  rowNumber: number;
  name: string;
  phone: string;
  email: string;
  city?: string;
  postalCode?: string;
  inquiredAt?: string;
  duplicate: boolean;
  duplicateReason?: string;
  invalid?: boolean;
  invalidReason?: string;
  mergedRows?: number;
};

export type WorkChecklistItemKey =
  | "worksheet"
  | "signature"
  | "purchaseDeclaration"
  | "alinInvoice"
  | "amovaInvoice"
  | "nkvh"
  | "docsSent";

export type WorkChecklistCompletedAt = Partial<Record<WorkChecklistItemKey, string>>;

export type WorkChecklistState = Record<WorkChecklistItemKey, boolean> & {
  completedAt?: WorkChecklistCompletedAt;
};

export type ReturnContext = {
  customerId: string;
  appointmentId?: string;
  view: View;
  at: number;
};

export type CustomerDraft = {
  customer: Customer;
  quoteItems: QuoteItem[];
  scheduleDate: string;
  scheduleTime: string;
  scheduleAppointmentType?: AppointmentType;
  view: View;
  editCustomer: boolean;
  allowWorkResourceEdit: boolean;
  at: number;
};

export type WorkPhotoContext = {
  workspaceId: string;
  customerId: string;
  appointmentId: string;
  appointmentType: AppointmentType;
  workDate: string;
  workTime: string;
  deviceId?: string;
  deviceSide?: "indoor" | "outdoor";
};

export type WorkPhoto = WorkPhotoContext & {
  id: string;
  storagePath: string;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
  url?: string;
  urlError?: string;
};
