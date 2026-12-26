export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type ReportStatus =
  | 'OPEN'
  | 'VERIFIED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'REJECTED';

export interface BoundingBoxDto {
  className: string;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  areaRatio: number;
}

export interface CoordinatesDto {
  latitude: number;
  longitude: number;
}

export interface DetectionPreviewResponse {
  detectionId: string;
  potholeCount: number;
  severity: SeverityLevel;
  severityScore: number;
  maxConfidence: number;
  boxes: BoundingBoxDto[];
  modelName: string;
  confThreshold: number;
  inferenceMs: number;
  imageWidth: number;
  imageHeight: number;
  exifGps: CoordinatesDto | null;
  originalRotated: boolean;
  originalImageUrl: string;
  annotatedImageUrl: string;
  expiresAt: string;
}

export interface CreateReportRequest {
  detectionId: string;
  title?: string;
  description?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  areaName?: string;
}

export interface DetectionItemDto {
  id: number;
  className: string;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  areaRatio: number;
}

export interface StatusHistoryItemDto {
  id: number;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus;
  note: string | null;
  updatedBy: string | null;
  changedAt: string;
}

export interface ReportSummaryResponse {
  id: string;
  code: string;
  title: string | null;
  landmark: string | null;
  severity: SeverityLevel;
  severityScore: number;
  potholeCount: number;
  maxConfidence: number;
  status: ReportStatus;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  areaName: string | null;
  originalImageUrl: string;
  annotatedImageUrl: string;
  modelName: string;
  upvotes: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface ReportDetailResponse extends ReportSummaryResponse {
  description: string | null;
  repairedImageUrl: string | null;
  confThreshold: number;
  inferenceMs: number;
  detections: DetectionItemDto[];
  statusHistory: StatusHistoryItemDto[];
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface NearbyReportDto {
  id: string;
  code: string;
  title: string | null;
  landmark: string | null;
  severity: SeverityLevel;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  distanceMeters: number;
  annotatedImageUrl: string;
  createdAt: string;
}

export interface UpvoteResponse {
  reportId: string;
  upvotes: number;
  newlyAdded: boolean;
}

export interface ReverseGeocodeResponse {
  address: string | null;
  areaName: string | null;
  available: boolean;
}

export interface DailyTrendPoint {
  date: string;
  count: number;
}

export interface AreaHotspot {
  areaName: string;
  count: number;
  highSeverityCount: number;
}

export interface StatsResponse {
  totalReports: number;
  openReports: number;
  verifiedReports: number;
  inProgressReports: number;
  resolvedReports: number;
  rejectedReports: number;
  highSeverityOpen: number;
  totalPotholesDetected: number;
  avgResolutionHours: number | null;
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  dailyTrend: DailyTrendPoint[];
  topAreas: AreaHotspot[];
}

export interface ProblemDetailPayload {
  title?: string;
  status?: number;
  detail?: string;
  correlationId?: string;
  errors?: Record<string, string>;
}

export interface HealthSnapshot {
  status: 'UP' | 'DOWN' | 'UNKNOWN';
  dbStatus: string;
  mlStatus: string;
  modelName: string | null;
}

export interface AuthUserResponse {
  id: string;
  username: string;
  role: 'ADMIN';
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  user: AuthUserResponse;
}

export interface UpdateReportStatusRequest {
  status: ReportStatus;
  note?: string;
}
