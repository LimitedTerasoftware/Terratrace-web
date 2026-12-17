// src/utils/accessControl.ts

export interface User {
  id: number;
  name: string;
  email: string;
  company_id: string;
  created_at: string;
  updated_at: string;
}

const VIEW_ONLY_EMAILS = ["aditisamanta@terasoftware.com","wb@terasoftware.com","priyachowdhury@tearsoftware.com",
  "joydipbagchi@terasoftware.com",
  "harunkowshik@terasoftware.com",
"srayaseemajhi@terasoftware.com",
"debdiproy@terasoftware.com",
"ranikahamed@terasoftware.com"
];
// View + export (download) only users
const VIEW_EXPORT_EMAILS = [
  "bendangarunchal@gmail.com",
  "vijayarajuayimala582@gmail.com",
  "kanhapatel6@gmail.com",
  "hemendrakumardeepak@terasoftware.com"
];
const DOWNLOAD_EMAILS =["nexus@terasoftware.com","debdiproy@terasoftware.com", ...VIEW_EXPORT_EMAILS];
const SmartInvViewEmail = "survey@terasoftware.com";
const SmartInvView = ["survey@terasoftware.com"];
const DOWNLOAD_ONLY_EMAILS = ["nexus@terasoftware.com", ...VIEW_EXPORT_EMAILS];
const constructionAccessEmails = ["vijaykumar.d@amilionn.com"];

// Restricted user who cannot access file operations (Upload KMZ/KML, Download, External Files)
const RESTRICTED_FILE_OPS_EMAIL = "survey@terasoftware.com";

// IE user with limited sidebar access (Survey, GIS Inventory, Route Planning only)
const IE_USER_EMAILS = ["ie@terasoftware.com", "ncc@terasoftware.com", "atwb@terasoftware.com"];

// IE-type users who additionally get Progress Map + Download MB (Link/Block) on Construction
const IE_MB_ACCESS_EMAILS = ["atwb@terasoftware.com"];

// IE-type users whose sidebar shows only the Underground List
const IE_UG_LIST_ONLY_EMAILS = ["atwb@terasoftware.com"];

// IE-type users who additionally get Aerial (Aerial Dashboard + Aerial List) access
const IE_AERIAL_ACCESS_EMAILS = ["ncc@terasoftware.com"];

// NG user with extremely limited sidebar access (Survey ONLY)
const NG_USER_EMAIL = "ng@terasoftware.com";

// Admin user with full access
const ADMIN_EMAIL = ["Krishnakapil.s@terasoftware.com",
"ravindrababu.y@terasoftware.com",
"saipavanmudhiraj304@gmail.com",
"jayhender.sharan@terasoftware.com",
"prameela.b@terasoftware.com",
"neelima.v@terasoftware.com",
"mahesh.v@tersoftware.com",
"srinivas.g@terasoftware.com",
"kesava@terasoftware.com",
"Mamatha.gr@terasoftware.com",
"girish.t@terasoftware.in",
"rajeshroy@terasoftware.com",
"tirumalarao@terasoftware.com",
"brahmareddy.v@terasoftware.in",
"admin@terasoftware.com","laxminarayana.p@terasoftware.com",
"umamahesh.y@terasoftware.com","Nikhitha.m@terasoftware.com","Annapurna.t@terasoftware.com",
"saipavan.k@terasoftware.com"
];

// Only these users can see and open the Payments page
const PAYMENTS_ACCESS_EMAILS = [
  "ravindrababu.y@terasoftware.com",
  "girish.t@terasoftware.in",
  "brahmareddy.v@terasoftware.in",
];

// Users with installation page access
const INSTALLATION_ACCESS_EMAILS = ["survey@terasoftware.com","wb@terasoftware.com"];

export const getUser = (): User | null => {
  const user = localStorage.getItem("userData");
  return user ? JSON.parse(user) as User : null;
};

/**
 * Headers identifying the logged-in admin and their company, required by
 * endpoints such as /states, /districtsdata, /blocksdata and /gpdata.
 */
export const getAuthHeaders = (): Record<string, string> => {
  const user = getUser();
  if (!user) return {};
  return {
    "x-company-id": String(user.company_id ?? ""),
    "x-admin-id": String(user.id ?? ""),
  };
};

export const hasViewOnlyAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return VIEW_ONLY_EMAILS.includes(email ?? "") || DOWNLOAD_EMAILS.includes(email ?? "") || email === SmartInvViewEmail;
};
/**
 * View + export users: sidebar limited to Construction and Installation,
 * read-only with export/download allowed.
 */
export const isViewExportUser = (): boolean => {
  const email = getUser()?.email?.toLowerCase();
  return VIEW_EXPORT_EMAILS.includes(email ?? "");
};

export const hasConstructionAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return constructionAccessEmails.includes(email ?? "");
}
  
export const hasDownloadAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return DOWNLOAD_ONLY_EMAILS.includes(email ?? "") || ADMIN_EMAIL.includes(user?.email ?? "");
};

export const hasInvOnlyAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
    return (
    SmartInvView.includes(email ?? "") ||
    ADMIN_EMAIL.includes(user?.email ?? "")
  );
};

/**
 * Check if user is restricted from file operations
 * Returns true if user should NOT see Upload KMZ/KML, Download, and External Files buttons
 */
export const isRestrictedFromFileOperations = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return email === RESTRICTED_FILE_OPS_EMAIL.toLowerCase();
};

/**
 * Check if user can access file operations (Upload/Download/External Files)
 * Returns true if user CAN see the file operation buttons
 */
export const canAccessFileOperations = (): boolean => {
  return !isRestrictedFromFileOperations();
};

/**
 * Check if user is IE user with limited sidebar access
 * Returns true if user can only see Survey, GIS Inventory, and Route Planning
 */
export const isIEUser = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return IE_USER_EMAILS.includes(email ?? "");
};

/**
 * Check if IE user also has Aerial access (Aerial Dashboard + Aerial List)
 */
export const hasIEAerialAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return IE_AERIAL_ACCESS_EMAILS.includes(email ?? "");
};

/**
 * Check if IE user also gets Progress Map + Download MB buttons on Construction
 */
export const hasIEMBAccess = (): boolean => {
  const email = getUser()?.email?.toLowerCase();
  return IE_MB_ACCESS_EMAILS.includes(email ?? "");
};

/**
 * IE user whose sidebar shows only the Underground List (/construction)
 */
export const isUGListOnlyUser = (): boolean => {
  const email = getUser()?.email?.toLowerCase();
  return IE_UG_LIST_ONLY_EMAILS.includes(email ?? "");
};

// Per-IE-user state config: default state + the states they may pick from
type IEStateRef = { state_id: string; state_code: string };
const IE_STATE_CONFIG: Record<string, { default: IEStateRef; allowed: IEStateRef[] }> = {
  "ie@terasoftware.com": {
    default: { state_id: "6", state_code: "19" },
    allowed: [
      { state_id: "6", state_code: "19" },
      { state_id: "1", state_code: "35" },
    ],
  },
  "ncc@terasoftware.com": {
    default: { state_id: "5", state_code: "13" },
    allowed: [{ state_id: "5", state_code: "13" }],
  },
  "atwb@terasoftware.com": {
    default: { state_id: "6", state_code: "19" },
    allowed: [{ state_id: "6", state_code: "19" }],
  },
};

const getIEStateConfig = () => {
  const email = getUser()?.email?.toLowerCase() ?? "";
  return IE_STATE_CONFIG[email] ?? null;
};

/** Default state_id for the logged-in IE user ('' if not an IE user) */
export const getIEDefaultStateId = (): string =>
  getIEStateConfig()?.default.state_id ?? "";

/** Default state_code for the logged-in IE user ('' if not an IE user) */
export const getIEDefaultStateCode = (): string =>
  getIEStateConfig()?.default.state_code ?? "";

/**
 * Whether a state is visible to the logged-in IE user.
 * defaultOnly = true limits it to the user's default state.
 */
export const isIEAllowedState = (
  state: { state_id: unknown; state_code: unknown },
  defaultOnly = false,
): boolean => {
  const config = getIEStateConfig();
  if (!config) return true;
  const list = defaultOnly ? [config.default] : config.allowed;
  return list.some(
    (s) =>
      String(state.state_id) === s.state_id ||
      String(state.state_code) === s.state_code,
  );
};

/**
 * Check if user is NG user with extremely limited sidebar access
 * Returns true if user can only see Survey tab
 */
export const isNGUser = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return email === NG_USER_EMAIL.toLowerCase();
};

/**
 * Check if user is Admin user with full access
 * Returns true if user has access to all features
 */
export const isAdminUser = (): boolean => {
  const user = getUser();
  const email = user?.email;
  return  ADMIN_EMAIL.includes(email ?? "");
};

/**
 * Check if user has installation page access
 * Returns true if user can access the installation section
 */
export const hasInstallationAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return INSTALLATION_ACCESS_EMAILS.includes(email ?? "");
};

/**
 * Check if user can access the Payments page
 */
export const hasPaymentsAccess = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  return PAYMENTS_ACCESS_EMAILS.includes(email ?? "");
};

/**
 * Check if user can access HOTO Survey
 * Returns false for IE users
 */
export const canAccessHotoSurvey = (): boolean => {
  return !isIEUser();
};

/**
 * Check if user can access Construction tab
 * Returns true for admin, wb@terasoftware.com and all non-InvOnly users
 */
export const canAccessConstruction = (): boolean => {
  const user = getUser();
  const email = user?.email?.toLowerCase();
  
  // Admin has full access
  if (ADMIN_EMAIL.includes(user?.email ?? "")) return true;
  
  // Allow wb user, plus anyone who doesn't have InvOnly access
  return  VIEW_ONLY_EMAILS.includes(email?? "") || !SmartInvView.includes(email ?? "");
};