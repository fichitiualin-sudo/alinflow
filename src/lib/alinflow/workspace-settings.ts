import { normalizePrivacyNoticeConfig, type PrivacyNoticeConfig } from "./privacy-notice";

export type PaymentMethod = "cash" | "transfer";
export type BillingInvoiceMode = "split" | "single";

export type WorkspaceSettings = {
  companyProfile: {
    displayName: string;
    legalName: string;
    phone: string;
    email: string;
    manualCalendarEmail: string;
    address: string;
    website: string;
    secondaryWebsite: string;
    logoUrl: string;
  };
  quoteSettings: {
    title: string;
    subtitle: string;
    validityDays: number;
    bundleIntro: string;
    alternativesIntro: string;
    acceptanceText: string;
    installationSectionTitle: string;
    installationSectionContent: string;
    qualitySectionTitle: string;
    qualitySectionContent: string;
    footerText: string;
  };
  emailSettings: {
    senderName: string;
    footerText: string;
    appointmentHeaderText: string;
    thankYouTitle: string;
    thankYouIntro: string;
    googleReviewUrl: string;
    facebookReviewUrl: string;
    customReviewUrl: string;
    customReviewLabel: string;
  };
  billingSettings: {
    defaultPaymentMethod: PaymentMethod;
    transferDueDays: number;
    invoiceMode: BillingInvoiceMode;
    deviceInvoiceLabel: string;
    laborInvoiceLabel: string;
    maintenanceInvoiceLabel: string;
    combinedInvoiceLabel: string;
    sendInvoiceEmailByDefault: boolean;
  };
  documentSettings: {
    workReportFooterText: string;
    quoteFooterText: string;
    privacyNotice?: PrivacyNoticeConfig;
  };
};

export type WorkspaceSettingsRow = {
  updated_at?: string | null;
  workspace_id?: string | null;
  company_profile?: Record<string, unknown> | null;
  quote_settings?: Record<string, unknown> | null;
  email_settings?: Record<string, unknown> | null;
  billing_settings?: Record<string, unknown> | null;
  document_settings?: Record<string, unknown> | null;
};

type WorkspaceLike = {
  id?: string;
  name?: string;
  slug?: string;
} | null | undefined;

const DEFAULT_INSTALLATION_SECTION_CONTENT = [
  "max. 3 m szigetelt rézcső-pár / klíma",
  "1 db faláttörés, tömítés és esztétikus lezárás",
  "kondenzvíz elvezetés kialakítása gravitációsan, megfelelő lejtéssel, adottság szerint",
  "kültéri fali konzol vastag rezgéscsillapítókkal, max. 4 m szerelési magasságig, létraállással",
  "kábelcsatorna és rögzítők a szükséges mértékben",
  "betáp kábel max. 5 m-ig",
  "nyomáspróba + vákuumozás + beüzemelés, működési teszt",
  "felhasználói betanítás, rendrakás",
].join("\n");

const DEFAULT_QUALITY_SECTION_CONTENT = [
  "Alukasírozott, hőszigetelt rézcső-pár.",
  "Időjárásálló gumikábel a teljes nyomvonalon.",
  "Stabil konzol + vastag rezgéscsillapítók a kültéri egységnél.",
  "Szakszerű faláttörés, tömítés és esztétikus lezárás.",
  "Nyomáspróba + vákuumozás, majd beüzemelés és működési teszt.",
  "Betanítás, szűrőtisztítás ismertetése + rendrakás a végén.",
].join("\n");

const GENERIC_SETTINGS: WorkspaceSettings = {
  companyProfile: {
    displayName: "AlinFlow",
    legalName: "",
    phone: "",
    email: "",
    manualCalendarEmail: "",
    address: "",
    website: "",
    secondaryWebsite: "",
    logoUrl: "",
  },
  quoteSettings: {
    title: "Klíma árajánlat",
    subtitle: "Klímaberendezés alapszereléssel együtt",
    validityDays: 7,
    bundleIntro: "A telefonos / online egyeztetés alapján az alábbi klímás ajánlatot küldjük. Az árak bruttó összegek, és alapszereléssel együtt értendők.",
    alternativesIntro: "A telefonos / online egyeztetés alapján az alábbi választható klímás ajánlatokat küldjük. Az árak bruttó összegek, alapszereléssel együtt, és külön-külön értendők.",
    acceptanceText: "Amennyiben megfelel Önnek az ajánlat, válasz emailben vagy telefonon tudunk időpontot egyeztetni.",
    installationSectionTitle: "Alapszerelés tartalma",
    installationSectionContent: DEFAULT_INSTALLATION_SECTION_CONTENT,
    qualitySectionTitle: "Minőségi kivitelezés",
    qualitySectionContent: DEFAULT_QUALITY_SECTION_CONTENT,
    footerText: "",
  },
  emailSettings: {
    senderName: "AlinFlow",
    footerText: "",
    appointmentHeaderText: "időpont visszaigazolás",
    thankYouTitle: "Köszönjük, hogy minket választottak!",
    thankYouIntro: "Köszönjük a bizalmat és a korrekt együttműködést.",
    googleReviewUrl: "",
    facebookReviewUrl: "",
    customReviewUrl: "",
    customReviewLabel: "Értékelés",
  },
  billingSettings: {
    defaultPaymentMethod: "cash",
    transferDueDays: 2,
    invoiceMode: "split",
    deviceInvoiceLabel: "Készülék és anyag",
    laborInvoiceLabel: "Munkadíj",
    maintenanceInvoiceLabel: "Légkondicionáló karbantartás",
    combinedInvoiceLabel: "Készülék, anyag és munkadíj",
    sendInvoiceEmailByDefault: true,
  },
  documentSettings: {
    workReportFooterText: "",
    quoteFooterText: "",
  },
};

const KLIMALIN_SETTINGS: WorkspaceSettings = {
  companyProfile: {
    displayName: "KLIMAlin",
    legalName: "Adorján Alin E.V.",
    phone: "06 30 700 4908",
    email: "klima.alin@gmail.com",
    manualCalendarEmail: "",
    address: "",
    website: "klimalin.hu",
    secondaryWebsite: "legkondikalkulator.hu",
    logoUrl: "/alin-klima-logo.png",
  },
  quoteSettings: {
    title: "KLIMAlin árajánlat",
    subtitle: "Klímaberendezés alapszereléssel együtt",
    validityDays: 7,
    bundleIntro: "A telefonos / online egyeztetés alapján az alábbi klímás ajánlatot küldjük. Az árak bruttó összegek, és alapszereléssel együtt értendők.",
    alternativesIntro: "A telefonos / online egyeztetés alapján az alábbi választható klímás ajánlatokat küldjük. Az árak bruttó összegek, alapszereléssel együtt, és külön-külön értendők.",
    acceptanceText: "Amennyiben megfelel Önnek az ajánlat, válasz emailben vagy telefonon tudunk időpontot egyeztetni.",
    installationSectionTitle: "Alapszerelés tartalma",
    installationSectionContent: DEFAULT_INSTALLATION_SECTION_CONTENT,
    qualitySectionTitle: "Minőségi kivitelezés",
    qualitySectionContent: DEFAULT_QUALITY_SECTION_CONTENT,
    footerText: "Adorján Alin · KLIMAlin\nklimalin.hu · legkondikalkulator.hu · 06 30 700 4908",
  },
  emailSettings: {
    senderName: "KLIMAlin",
    footerText: "Adorján Alin · KLIMAlin\nklimalin.hu · legkondikalkulator.hu · 06 30 700 4908",
    appointmentHeaderText: "időpont visszaigazolás",
    thankYouTitle: "Köszönjük, hogy minket választottak!",
    thankYouIntro: "Örülünk, hogy ránk bízták a klíma telepítését. Használják egészséggel, sok kellemesen hűvös napot kívánunk!",
    googleReviewUrl: "https://g.page/r/CaTB2608T1bZEBM/review",
    facebookReviewUrl: "https://www.facebook.com/profile.php?id=100094506956317&sk=reviews",
    customReviewUrl: "",
    customReviewLabel: "Értékelés",
  },
  billingSettings: {
    defaultPaymentMethod: "cash",
    transferDueDays: 2,
    invoiceMode: "split",
    deviceInvoiceLabel: "Készülék és anyag",
    laborInvoiceLabel: "Munkadíj",
    maintenanceInvoiceLabel: "Légkondicionáló karbantartás",
    combinedInvoiceLabel: "Készülék, anyag és munkadíj",
    sendInvoiceEmailByDefault: true,
  },
  documentSettings: {
    workReportFooterText: "Adorján Alin · KLIMAlin\nklimalin.hu · legkondikalkulator.hu · 06 30 700 4908",
    quoteFooterText: "Adorján Alin · KLIMAlin\nklimalin.hu · legkondikalkulator.hu · 06 30 700 4908",
  },
};

function cloneSettings(settings: WorkspaceSettings): WorkspaceSettings {
  return JSON.parse(JSON.stringify(settings));
}

function normalizedText(value: unknown, fallback: string) {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function optionalText(value: unknown, fallback = "") {
  const text = String(value ?? "").trim();
  return text || fallback;
}

function reviewUrl(value: unknown, fallback: string) {
  // Clearing a review field is intentional; only an absent field inherits.
  return value === undefined ? fallback : String(value ?? "").trim();
}

export function normalizeManualCalendarEmail(value: unknown) {
  if (typeof value !== "string") return "";
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

function normalizedDays(value: unknown, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.round(parsed);
}

function normalizedPaymentMethod(value: unknown, fallback: PaymentMethod): PaymentMethod {
  return value === "transfer" ? "transfer" : fallback;
}

function normalizedBillingInvoiceMode(value: unknown, fallback: BillingInvoiceMode): BillingInvoiceMode {
  return value === "single" ? "single" : fallback;
}

function workspaceUsesLegacyKlimalinDefaults(workspace: WorkspaceLike) {
  return !workspace || workspace.slug === "alinflow-existing";
}

export function defaultWorkspaceSettings(workspace?: WorkspaceLike): WorkspaceSettings {
  const settings = workspaceUsesLegacyKlimalinDefaults(workspace) ? cloneSettings(KLIMALIN_SETTINGS) : cloneSettings(GENERIC_SETTINGS);
  if (!workspaceUsesLegacyKlimalinDefaults(workspace) && workspace?.name) {
    settings.companyProfile.displayName = workspace.name;
    settings.emailSettings.senderName = workspace.name;
    settings.quoteSettings.title = `${workspace.name} árajánlat`;
  }
  return settings;
}

export function normalizeWorkspaceSettings(value: unknown, fallback = defaultWorkspaceSettings()): WorkspaceSettings {
  const source = (value || {}) as Partial<WorkspaceSettings>;
  return {
    companyProfile: {
      displayName: normalizedText(source.companyProfile?.displayName, fallback.companyProfile.displayName),
      legalName: optionalText(source.companyProfile?.legalName, fallback.companyProfile.legalName),
      phone: optionalText(source.companyProfile?.phone, fallback.companyProfile.phone),
      email: optionalText(source.companyProfile?.email, fallback.companyProfile.email),
      manualCalendarEmail: normalizeManualCalendarEmail(source.companyProfile?.manualCalendarEmail ?? fallback.companyProfile.manualCalendarEmail),
      address: optionalText(source.companyProfile?.address, fallback.companyProfile.address),
      website: optionalText(source.companyProfile?.website, fallback.companyProfile.website),
      secondaryWebsite: optionalText(source.companyProfile?.secondaryWebsite, fallback.companyProfile.secondaryWebsite),
      logoUrl: optionalText(source.companyProfile?.logoUrl, fallback.companyProfile.logoUrl),
    },
    quoteSettings: {
      title: normalizedText(source.quoteSettings?.title, fallback.quoteSettings.title),
      subtitle: normalizedText(source.quoteSettings?.subtitle, fallback.quoteSettings.subtitle),
      validityDays: normalizedDays(source.quoteSettings?.validityDays, fallback.quoteSettings.validityDays),
      bundleIntro: normalizedText(source.quoteSettings?.bundleIntro, fallback.quoteSettings.bundleIntro),
      alternativesIntro: normalizedText(source.quoteSettings?.alternativesIntro, fallback.quoteSettings.alternativesIntro),
      acceptanceText: normalizedText(source.quoteSettings?.acceptanceText, fallback.quoteSettings.acceptanceText),
      installationSectionTitle: normalizedText(source.quoteSettings?.installationSectionTitle, fallback.quoteSettings.installationSectionTitle),
      installationSectionContent: normalizedText(source.quoteSettings?.installationSectionContent, fallback.quoteSettings.installationSectionContent),
      qualitySectionTitle: normalizedText(source.quoteSettings?.qualitySectionTitle, fallback.quoteSettings.qualitySectionTitle),
      qualitySectionContent: normalizedText(source.quoteSettings?.qualitySectionContent, fallback.quoteSettings.qualitySectionContent),
      footerText: optionalText(source.quoteSettings?.footerText, fallback.quoteSettings.footerText),
    },
    emailSettings: {
      senderName: normalizedText(source.emailSettings?.senderName, fallback.emailSettings.senderName),
      footerText: optionalText(source.emailSettings?.footerText, fallback.emailSettings.footerText),
      appointmentHeaderText: normalizedText(source.emailSettings?.appointmentHeaderText, fallback.emailSettings.appointmentHeaderText),
      thankYouTitle: normalizedText(source.emailSettings?.thankYouTitle, fallback.emailSettings.thankYouTitle),
      thankYouIntro: normalizedText(source.emailSettings?.thankYouIntro, fallback.emailSettings.thankYouIntro),
      googleReviewUrl: reviewUrl(source.emailSettings?.googleReviewUrl, fallback.emailSettings.googleReviewUrl),
      facebookReviewUrl: reviewUrl(source.emailSettings?.facebookReviewUrl, fallback.emailSettings.facebookReviewUrl),
      customReviewUrl: reviewUrl(source.emailSettings?.customReviewUrl, fallback.emailSettings.customReviewUrl),
      customReviewLabel: normalizedText(source.emailSettings?.customReviewLabel, fallback.emailSettings.customReviewLabel),
    },
    billingSettings: {
      defaultPaymentMethod: normalizedPaymentMethod(source.billingSettings?.defaultPaymentMethod, fallback.billingSettings.defaultPaymentMethod),
      transferDueDays: normalizedDays(source.billingSettings?.transferDueDays, fallback.billingSettings.transferDueDays),
      invoiceMode: normalizedBillingInvoiceMode(source.billingSettings?.invoiceMode, fallback.billingSettings.invoiceMode),
      deviceInvoiceLabel: normalizedText(source.billingSettings?.deviceInvoiceLabel, fallback.billingSettings.deviceInvoiceLabel),
      laborInvoiceLabel: normalizedText(source.billingSettings?.laborInvoiceLabel, fallback.billingSettings.laborInvoiceLabel),
      maintenanceInvoiceLabel: normalizedText(source.billingSettings?.maintenanceInvoiceLabel, fallback.billingSettings.maintenanceInvoiceLabel),
      combinedInvoiceLabel: normalizedText(source.billingSettings?.combinedInvoiceLabel, fallback.billingSettings.combinedInvoiceLabel),
      sendInvoiceEmailByDefault: typeof source.billingSettings?.sendInvoiceEmailByDefault === "boolean" ? source.billingSettings.sendInvoiceEmailByDefault : fallback.billingSettings.sendInvoiceEmailByDefault,
    },
    documentSettings: {
      workReportFooterText: optionalText(source.documentSettings?.workReportFooterText, fallback.documentSettings.workReportFooterText),
      quoteFooterText: optionalText(source.documentSettings?.quoteFooterText, fallback.documentSettings.quoteFooterText),
      privacyNotice: normalizePrivacyNoticeConfig(source.documentSettings?.privacyNotice ?? fallback.documentSettings.privacyNotice),
    },
  };
}

export function workspaceSettingsFromRow(row: WorkspaceSettingsRow | null | undefined, fallback: WorkspaceSettings): WorkspaceSettings {
  if (!row) return fallback;
  return normalizeWorkspaceSettings({
    companyProfile: row.company_profile || {},
    quoteSettings: row.quote_settings || {},
    emailSettings: row.email_settings || {},
    billingSettings: row.billing_settings || {},
    documentSettings: row.document_settings || {},
  }, fallback);
}

export function workspaceSettingsToRow(settings: WorkspaceSettings, workspaceId: string, updatedBy?: string | null) {
  const normalized = normalizeWorkspaceSettings(settings, settings);
  return {
    workspace_id: workspaceId,
    company_profile: normalized.companyProfile,
    quote_settings: normalized.quoteSettings,
    email_settings: normalized.emailSettings,
    billing_settings: normalized.billingSettings,
    document_settings: normalized.documentSettings,
    updated_by: updatedBy || null,
    updated_at: new Date().toISOString(),
  };
}

/** Only changed fields are overlaid on the latest raw JSON, including unknown
 * fields added by newer clients. A privacy notice is one inseparable choice. */
export function settingsEditPatch(base: WorkspaceSettings, draft: WorkspaceSettings,
  latest: WorkspaceSettingsRow, fallback: WorkspaceSettings, workspaceId: string, userId: string | null) {
  const before = workspaceSettingsToRow(base, workspaceId);
  const next = workspaceSettingsToRow(draft, workspaceId, userId);
  const current = workspaceSettingsToRow(workspaceSettingsFromRow(latest, fallback), workspaceId);
  const patch: Record<string, unknown> = {};
  const conflicts: string[] = [];
  const labels = { company_profile: "Vállalkozás", quote_settings: "Árajánlat", email_settings: "E-mail",
    billing_settings: "Számlázás", document_settings: "Dokumentumok" };
  const describe = (value: unknown) => typeof value === "object" ? "Összetett beállítás" : String(value ?? "üres").slice(0, 100);
  for (const column of Object.keys(labels) as Array<keyof typeof labels>) {
    const raw = { ...latest[column] };
    const original: Record<string, unknown> = before[column];
    const saved: Record<string, unknown> = current[column];
    for (const [key, value] of Object.entries(next[column])) {
      if (JSON.stringify(value) === JSON.stringify(original[key]) || JSON.stringify(value) === JSON.stringify(saved[key])) continue;
      if (JSON.stringify(original[key]) !== JSON.stringify(saved[key])) {
        if (key === "privacyNotice") throw new Error("A nyilatkozat közben megváltozott. Ellenőrizd a friss változatot a további mentés előtt.");
        conflicts.push(`${labels[column]} · ${key}\nKözben mentve: ${describe(saved[key])}\nSaját érték: ${describe(value)}`);
      }
      raw[key] = value;
      patch[column] = raw;
    }
  }
  if (Object.keys(patch).length) {
    patch.updated_by = next.updated_by;
    const previous = Date.parse(latest.updated_at || "");
    patch.updated_at = new Date(Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0)).toISOString();
  }
  return { patch, conflicts };
}

export function settingsFooterLines(settings: WorkspaceSettings, source: "quote" | "email" | "workReport" = "email") {
  const text =
    source === "quote"
      ? settings.quoteSettings.footerText || settings.documentSettings.quoteFooterText || settings.emailSettings.footerText
      : source === "workReport"
      ? settings.documentSettings.workReportFooterText || settings.emailSettings.footerText
      : settings.emailSettings.footerText || settings.quoteSettings.footerText;

  const fallback = [
    settings.companyProfile.legalName || settings.companyProfile.displayName,
    [settings.companyProfile.website, settings.companyProfile.secondaryWebsite, settings.companyProfile.phone].filter(Boolean).join(" · "),
  ].filter(Boolean);

  return (text ? text.split(/\r?\n/) : fallback).map((line) => line.trim()).filter(Boolean);
}

export function settingsCustomerDocumentFooterLines(settings: WorkspaceSettings, source: "quote" | "email") {
  const hiddenParts = new Set(
    [settings.companyProfile.secondaryWebsite, settings.companyProfile.phone]
      .map((value) => value.trim().toLocaleLowerCase("hu-HU"))
      .filter(Boolean),
  );

  return settingsFooterLines(settings, source)
    .map((line) =>
      line
        .split(/\s*·\s*/)
        .map((part) => part.trim())
        .filter((part) => part && !hiddenParts.has(part.toLocaleLowerCase("hu-HU")))
        .join(" · "),
    )
    .filter(Boolean);
}

export function settingsBrandName(settings: WorkspaceSettings) {
  return settings.companyProfile.displayName || settings.emailSettings.senderName || "AlinFlow";
}

export function settingsContactLine(settings: WorkspaceSettings) {
  return settings.companyProfile.website;
}

export function settingsPrimaryContact(settings: WorkspaceSettings) {
  return settings.companyProfile.phone || settings.companyProfile.email || settings.companyProfile.website || "";
}

export function settingsContentLines(value: string) {
  return String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[•\-*]\s*/, ""))
    .filter(Boolean);
}
