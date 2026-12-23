import axios from 'axios';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, X, ZoomIn, Camera, RefreshCw, Download } from 'lucide-react';
import moment from 'moment';
import GoogleMapsLoader from '../hooks/googleMapsLoader';
import { Activity, JointChamberData } from '../../types/survey';
import type {
  DesktopPlanningApiResponse,
  PlacemarkCategory,
  ProcessedDesktopPlanning,
} from '../../types/kmz';
import { processDesktopPlanningData } from '../SmartInventory/PlaceMark';
import {
  chunkArray,
  loadProgressMapIds,
  SURVEY_ID_BATCH_SIZE,
} from '../../utils/progressMapIds';

const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;

export const DESKTOP_PLANNING_CATEGORIES = [
  'Desktop: GP',
  'Desktop: FPOI',
  'Desktop: BHQ',
  'Desktop: SJC',
  'Desktop: BJC',
  'Desktop: ROUTEINDICATOR',
  'Desktop: Block Router',
  'Desktop: Proposed Cable',
  'Desktop : Block to FPOI Cable',
  'Desktop : Offset Cable',
  'Desktop: Incremental Cable',
];

// Planning layers left unchecked in the legend (and hidden on the map) on load.
const DEFAULT_HIDDEN_PLANNING_CATEGORIES = [
  'Desktop : Offset Cable',
  'Desktop: ROUTEINDICATOR',
  'Desktop: SJC',
  'Desktop: BJC',
];

interface ProgressMapLocationState {
  row?: number | number[];
  surveyIds?: number[];
  selectedState?: string | null;
  selectedDistrict?: string | null;
  selectedBlock?: string | null;
  ofcSurveyIds?: number[];
}

interface ProgressMarker {
  id: number;
  lat: number;
  lng: number;
  eventType: string;
  surveyId: number;
  indexId: number;
  workType: string | null;
  /** Set for DEPTH / STARTPIT / ENDPIT markers — sent in those arrays of the final shape payload */
  depthMeters?: string | null;
  /** Set for joint chamber point markers (pointA/B/C) — the id of the parent JOINTCHAMBER Activity */
  parentId?: number;
  /** Set for joint chamber point markers — which point this marker represents */
  pointKey?: 'pointA' | 'pointB' | 'pointC';
}

interface IntegratedGp {
  id: number;
  name: string;
  lattitude: string;
  longitude: string;
  type: string;
  blk_code: string;
  blk_name: string;
  dt_code: string;
  dt_name: string;
  st_code: string;
  st_name: string;
  lgd_code: string;
  remark: string | null;
  integrated: number;
  created_at: string;
  updated_at: string;
}

interface UGProgressMapCompProps {
  markers: ProgressMarker[];
  planningPlacemarks: ProcessedDesktopPlanning[];
  planningCategories: PlacemarkCategory[];
  visiblePlanningCategories: Set<string>;
  onPlanningCategoryVisibilityChange: (
    categoryId: string,
    visible: boolean,
  ) => void;
  integratedGps: IntegratedGp[];
  ofcSurveyIds: Set<number>;
  events: Activity[];
}

const parseSurveyIds = (value: unknown): number[] => {
  if (Array.isArray(value)) {
    return value
      .map((item) => Number(item))
      .filter((item) => Number.isFinite(item));
  }

  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? [numericValue] : [];
};

const parseSurveyIdsParam = (value: string | null): number[] => {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item));
};

const getLatLongForEvent = (row: Activity) => {
  switch (row.eventType) {
    case 'FPOI':
      return row.fpoiLatLong;
    case 'DEPTH':
      return row.depthLatlong;
    case 'JOINTCHAMBER':
      return row.jointChamberLatLong;
    case 'MANHOLES':
      return row.manholeLatLong;
    case 'LANDMARK':
      return row.landmarkLatLong;
    case 'KILOMETERSTONE':
      return row.kilometerstoneLatLong;
    case 'FIBERTURN':
      return row.fiberTurnLatLong;
    case 'ROUTEINDICATOR':
      return row.routeIndicatorLatLong;
    case 'STARTPIT':
      return row.startPitLatlong;
    case 'ENDPIT':
      return row.endPitLatlong;
    case 'STARTSURVEY':
      return row.startPointCoordinates;
    case 'ENDSURVEY':
      return row.endPointCoordinates;
    case 'ROADCROSSING':
      return row.crossingLatlong;
    case 'HOLDSURVEY':
      return row.holdLatlong;
    case 'BLOWING':
    case 'OFCBLOWING':
      return row.blowingLatLong;
    case 'ROUTEFEATURE':
      return row.routeFeatureLatLong;
    default:
      return null;
  }
};

const baseUrl = import.meta.env.VITE_Image_URL;

const EVENT_PHOTO_FIELDS: Partial<Record<string, keyof Activity>> = {
  FPOI: 'fpoiPhotos',
  DEPTH: 'depthPhoto',
  JOINTCHAMBER: 'jointChamberPhotos',
  MANHOLES: 'manholePhotos',
  LANDMARK: 'landmarkPhotos',
  KILOMETERSTONE: 'kilometerstonePhotos',
  FIBERTURN: 'fiberTurnPhotos',
  ROUTEINDICATOR: 'routeIndicatorPhotos',
  STARTPIT: 'startPitPhotos',
  ENDPIT: 'endPitPhotos',
  HOLDSURVEY: 'holdPhotos',
  BLOWING: 'blowingPhotos',
  OFCBLOWING: 'blowingPhotos',
  ROUTEFEATURE: 'routeFeaturePhotos',
};

const parseEventPhotos = (rawPhotoData: unknown): string[] => {
  if (typeof rawPhotoData !== 'string' || rawPhotoData.trim() === '') return [];
  try {
    const parsed = JSON.parse(rawPhotoData);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (photo): photo is string =>
          typeof photo === 'string' && photo.trim() !== '',
      );
    }
    if (typeof parsed === 'string' && parsed.trim() !== '') return [parsed.trim()];
  } catch {
    return [rawPhotoData.trim()];
  }
  return [];
};

const getEventPhotos = (event: Activity): string[] => {
  const photos = new Set<string>();
  const photoField = EVENT_PHOTO_FIELDS[event.eventType];
  if (photoField) {
    parseEventPhotos(event[photoField]).forEach((photo) => photos.add(photo));
  }
  // Depth photos are often captured alongside joint-chamber/manhole events.
  if (event.eventType === 'JOINTCHAMBER' || event.eventType === 'MANHOLES') {
    parseEventPhotos(event.depthPhoto).forEach((photo) => photos.add(photo));
  }
  return Array.from(photos);
};

const getEventVideoUrl = (event: Activity): string | null => {
  if (
    typeof event.video === 'string' &&
    event.video.trim() !== '' &&
    event.video !== 'null'
  ) {
    return event.video.trim();
  }
  if (typeof event.videoDetails === 'string') {
    try {
      const parsed = JSON.parse(event.videoDetails);
      const url = parsed?.videoUrl?.trim().replace(/(^"|"$)/g, '');
      if (url) return url;
    } catch {
      return null;
    }
  }
  return null;
};

const JOINT_CHAMBER_POINT_KEYS = ['pointA', 'pointB', 'pointC'] as const;
const JOINT_CHAMBER_POINT_LABELS: Record<string, string> = {
  pointA: 'Point A',
  pointB: 'Point B',
  pointC: 'Point C',
};

const parseJointChamberData = (
  data: string | JointChamberData | null | undefined,
): JointChamberData | null => {
  if (!data) return null;
  if (typeof data === 'object') return data;
  if (typeof data === 'string' && data.trim() !== '' && data !== 'null') {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  return null;
};

const isSameLocation = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  epsilon = 0.0003,
) => Math.abs(a.lat - b.lat) < epsilon && Math.abs(a.lng - b.lng) < epsilon;

const parseLatLong = (value: string | null | undefined) => {
  if (!value || !value.includes(',')) return null;
  const [latStr, lngStr] = value.split(',');
  const lat = Number(latStr.trim());
  const lng = Number(lngStr.trim());

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return null;
  }

  return { lat, lng };
};

// For surveys whose work type is "OFC Blowing/ JointChamber" there is no
// excavation path, so pit/survey-endpoint markers don't apply — only the
// event's own markers (e.g. JOINTCHAMBER, OFCBLOWING) should be shown.
const NON_PATH_EVENT_TYPES = new Set(['STARTPIT', 'ENDPIT']);

const buildMarkers = (
  events: Activity[],
  ofcSurveyIds: Set<number>,
): ProgressMarker[] =>
  events
    .filter(
      (event) =>
        event.status === 0 &&
        event.eventType !== 'STARTSURVEY' &&
        event.eventType !== 'ENDSURVEY' &&
        event.eventType !== 'ROADCROSSING' &&
        event.eventType !== 'FIBERTURN' &&
        !(ofcSurveyIds.has(event.survey_id) && NON_PATH_EVENT_TYPES.has(event.eventType)),
    )
    .flatMap((event): ProgressMarker[] => {
      const result: ProgressMarker[] = [];
      const coords = parseLatLong(getLatLongForEvent(event));
      if (coords) {
        result.push({
          id: event.id,
          lat: coords.lat,
          lng: coords.lng,
          eventType: event.eventType,
          surveyId: event.survey_id,
          indexId: event.order_index,
          workType: event.work_type?.trim() || null,
          // DEPTH, STARTPIT and ENDPIT all carry the same keys in the payloads.
          ...(CONNECT_EVENT_TYPES.has(event.eventType) && {
            depthMeters: event.depthMeters ?? null,
          }),
        });
      }

      if (event.eventType === 'JOINTCHAMBER') {
        const jointChamberData = parseJointChamberData(event.jointChamberData);
        if (jointChamberData) {
          JOINT_CHAMBER_POINT_KEYS.forEach((key, idx) => {
            const point = jointChamberData[key];
            if (
              point?.latitude != null &&
              point?.longitude != null &&
              Math.abs(point.latitude) <= 90 &&
              Math.abs(point.longitude) <= 180
            ) {
              result.push({
                id: -(event.id * 10 + idx + 1),
                lat: point.latitude,
                lng: point.longitude,
                eventType: `JOINTCHAMBER_${key.slice(-1)}`,
                surveyId: event.survey_id,
                indexId: event.order_index,
                workType: event.work_type?.trim() || null,
                parentId: event.id,
                pointKey: key,
              });
            }
          });
        }
      }

      return result;
    });

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return entities[char] ?? char;
  });

const LoadingState: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex h-full min-h-[420px] items-center justify-center">
    <div className="flex items-center gap-3 text-sm font-medium text-gray-600">
      <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
      {label}
    </div>
  </div>
);

const ErrorState: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex h-full min-h-[420px] items-center justify-center">
    <div className="flex max-w-md items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-red-700">
      <AlertCircle className="mt-0.5 h-5 w-5 flex-none" />
      <div>
        <p className="font-semibold">Unable to load progress map</p>
        <p className="mt-1 text-sm">{message}</p>
      </div>
    </div>
  </div>
);

const INTEGRATED_GP_COLOR = '#16A34A';
const CONSTRUCTION_PATH_COLOR = '#9C27B0';
const RECTIFICATION_PATH_COLOR = '#854419';

const isRectification = (workType: string | null | undefined) =>
  workType?.trim().toLowerCase() === 'rectification';

const getPathColor = (workType: string | null) =>
  isRectification(workType) ? RECTIFICATION_PATH_COLOR : CONSTRUCTION_PATH_COLOR;

type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond';

const EVENT_POINT_STYLES: Record<
  string,
  { color: string; label: string; shape: MarkerShape }
> = {
  JOINTCHAMBER: { color: '#F97316', label: 'Joint Chamber', shape: 'square' },
  ROUTEINDICATOR: {
    color: '#0EA5E9',
    label: 'Route Indicator',
    shape: 'triangle',
  },
  JOINTCHAMBER_A: {
    color: '#C2410C',
    label: 'Joint Chamber - Point A',
    shape: 'diamond',
  },
  JOINTCHAMBER_B: {
    color: '#EA580C',
    label: 'Joint Chamber - Point B',
    shape: 'diamond',
  },
  JOINTCHAMBER_C: {
    color: '#FB923C',
    label: 'Joint Chamber - Point C',
    shape: 'diamond',
  },
};

// Only these event types are connected into the construction-path polyline.
// Every other event type is shown as a standalone point marker.
const CONNECT_EVENT_TYPES = new Set(['STARTPIT', 'ENDPIT', 'DEPTH']);

const DEFAULT_POINT_STYLE: { color: string; shape: MarkerShape } = {
  color: '#6B7280',
  shape: 'circle',
};

const humanizeEventType = (eventType: string) =>
  eventType
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

const getPointStyle = (
  eventType: string,
): { color: string; label: string; shape: MarkerShape } =>
  EVENT_POINT_STYLES[eventType] ?? {
    ...DEFAULT_POINT_STYLE,
    label: humanizeEventType(eventType),
  };

const buildLabeledCircleIcon = (
  color: string,
  radius: number,
  strokeWidth = 2,
): google.maps.Icon => {
  const diameter = radius * 2 + strokeWidth * 2;
  const center = diameter / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${diameter}" height="${diameter}"><circle cx="${center}" cy="${center}" r="${radius}" fill="${color}" stroke="#ffffff" stroke-width="${strokeWidth}"/></svg>`;

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(diameter, diameter),
    anchor: new google.maps.Point(center, center),
    labelOrigin: new google.maps.Point(center, -8),
  };
};

const buildLabeledShapeIcon = (
  shape: MarkerShape,
  color: string,
  size = 16,
  strokeWidth = 2,
): google.maps.Icon => {
  const dimension = size + strokeWidth * 2;
  const center = dimension / 2;
  const inset = strokeWidth;

  let shapeSvg: string;
  switch (shape) {
    case 'square':
      shapeSvg = `<rect x="${inset}" y="${inset}" width="${size}" height="${size}" fill="${color}" stroke="#ffffff" stroke-width="${strokeWidth}"/>`;
      break;
    case 'diamond':
      shapeSvg = `<polygon points="${center},${inset} ${dimension - inset},${center} ${center},${dimension - inset} ${inset},${center}" fill="${color}" stroke="#ffffff" stroke-width="${strokeWidth}"/>`;
      break;
    case 'triangle':
      shapeSvg = `<polygon points="${center},${inset} ${dimension - inset},${dimension - inset} ${inset},${dimension - inset}" fill="${color}" stroke="#ffffff" stroke-width="${strokeWidth}"/>`;
      break;
    default:
      shapeSvg = `<circle cx="${center}" cy="${center}" r="${size / 2}" fill="${color}" stroke="#ffffff" stroke-width="${strokeWidth}"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dimension}" height="${dimension}">${shapeSvg}</svg>`;

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(dimension, dimension),
    anchor: new google.maps.Point(center, center),
    labelOrigin: new google.maps.Point(center, -8),
  };
};

const ShapeSwatch: React.FC<{ shape: MarkerShape; color: string }> = ({
  shape,
  color,
}) => {
  if (shape === 'square') {
    return <span className="h-2.5 w-2.5 flex-none" style={{ backgroundColor: color }} />;
  }
  if (shape === 'diamond') {
    return (
      <span
        className="h-2 w-2 flex-none rotate-45"
        style={{ backgroundColor: color }}
      />
    );
  }
  if (shape === 'triangle') {
    return (
      <span
        className="h-0 w-0 flex-none border-l-[5px] border-r-[5px] border-b-[9px] border-l-transparent border-r-transparent"
        style={{ borderBottomColor: color }}
      />
    );
  }
  return (
    <span
      className="h-2 w-2 flex-none rounded-full"
      style={{ backgroundColor: color }}
    />
  );
};

const MarkerDetailsPanel: React.FC<{
  event: Activity;
  pointKey?: 'pointA' | 'pointB' | 'pointC' | null;
  onClose: () => void;
  onImageClick: (url: string) => void;
}> = ({ event, pointKey, onClose, onImageClick }) => {
  const jointChamberPoint = pointKey
    ? parseJointChamberData(event.jointChamberData)?.[pointKey]
    : null;

  const style = pointKey
    ? getPointStyle(`JOINTCHAMBER_${pointKey.slice(-1)}`)
    : getPointStyle(event.eventType);
  const coords = pointKey
    ? jointChamberPoint?.latitude != null && jointChamberPoint?.longitude != null
      ? { lat: jointChamberPoint.latitude, lng: jointChamberPoint.longitude }
      : null
    : parseLatLong(getLatLongForEvent(event));
  const photos = pointKey
    ? jointChamberPoint?.photo
      ? [jointChamberPoint.photo]
      : []
    : getEventPhotos(event);
  const videoUrl = pointKey ? null : getEventVideoUrl(event);

  return (
    <div className="bg-white rounded-lg shadow-lg max-w-sm w-80 max-h-[26rem] overflow-hidden">
      <div
        className="p-4 text-white"
        style={{ backgroundColor: style.color }}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">{style.label}</h3>
          <button
            onClick={onClose}
            className="text-white/90 hover:text-white transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="p-4 max-h-[22rem] overflow-y-auto space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">Survey ID:</span>
          <span className="font-medium">{event.survey_id}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Event ID:</span>
          <span className="font-medium">{event.id}</span>
        </div>
       {event.start_lgd_name && event.end_lgd_name && (
          <div className="flex justify-between">
            <span className="text-gray-600">Link Name:</span>
            <span className="font-medium">
              {event.start_lgd_name}_{event.end_lgd_name}
            </span>
          </div>
        )}
        {pointKey && (
          <div className="flex justify-between">
            <span className="text-gray-600">Point:</span>
            <span className="font-medium">
              {JOINT_CHAMBER_POINT_LABELS[pointKey]}
            </span>
          </div>
        )}
        {coords && (
          <div className="flex justify-between">
            <span className="text-gray-600">Coordinates:</span>
            <span className="font-medium">
              {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            </span>
          </div>
        )}
        {pointKey && jointChamberPoint?.structureName && (
          <div className="flex justify-between">
            <span className="text-gray-600">Structure Name:</span>
            <span className="font-medium">
              {jointChamberPoint.structureName}
            </span>
          </div>
        )}
        {pointKey && jointChamberPoint?.distance && (
          <div className="flex justify-between">
            <span className="text-gray-600">Distance:</span>
            <span className="font-medium">{jointChamberPoint.distance}</span>
          </div>
        )}
        {!pointKey && event.eventType === 'DEPTH' && event.depthMeters && (
          <div className="flex justify-between">
            <span className="text-gray-600">Depth:</span>
            <span className="font-medium">{event.depthMeters}m</span>
          </div>
        )}
        {event.landmark_type && (
          <div className="flex justify-between">
            <span className="text-gray-600">Landmark Type:</span>
            <span className="font-medium">{event.landmark_type}</span>
          </div>
        )}
        {event.landmark_description && (
          <div className="flex justify-between">
            <span className="text-gray-600">Landmark Description:</span>
            <span className="font-medium">{event.landmark_description}</span>
          </div>
        )}
        {event.soilType && (
          <div className="flex justify-between">
            <span className="text-gray-600">Soil Type:</span>
            <span className="font-medium">{event.soilType}</span>
          </div>
        )}
        {event.roadType && (
          <div className="flex justify-between">
            <span className="text-gray-600">Road Type:</span>
            <span className="font-medium">{event.roadType}</span>
          </div>
        )}
      

        {photos.length > 0 && (
          <div className="pt-1">
            <h4 className="text-xs font-medium text-gray-700 mb-2 flex items-center gap-1">
              <Camera size={12} /> Photos
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {photos.slice(0, 6).map((photo, index) => (
                <div
                  key={index}
                  className="relative aspect-square bg-gray-100 rounded-md overflow-hidden cursor-pointer hover:opacity-80 transition-opacity group"
                  onClick={() => onImageClick(`${baseUrl}${photo}`)}
                >
                  <img
                    src={`${baseUrl}${photo}`}
                    alt={`${style.label} photo ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                    <ZoomIn
                      className="text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      size={16}
                    />
                  </div>
                </div>
              ))}
            </div>
            {photos.length > 6 && (
              <p className="text-xs text-gray-500 mt-1">
                +{photos.length - 6} more photos
              </p>
            )}
          </div>
        )}

        {videoUrl && (
          <div className="pt-1">
            <h4 className="text-xs font-medium text-gray-700 mb-2">Video</h4>
            <iframe
              width="100%"
              height="160"
              src={`${baseUrl}${videoUrl}`}
              frameBorder="0"
              allow="autoplay; encrypted-media"
              allowFullScreen
              title={`Video-${event.eventType}`}
            />
          </div>
        )}
      </div>
    </div>
  );
};

const UGProgressMapComp: React.FC<UGProgressMapCompProps> = ({
  markers,
  planningPlacemarks,
  planningCategories,
  visiblePlanningCategories,
  onPlanningCategoryVisibilityChange,
  integratedGps,
  ofcSurveyIds,
  events,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const eventPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const planningMarkersRef = useRef<google.maps.Marker[]>([]);
  const planningPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const integratedGpMarkersRef = useRef<google.maps.Marker[]>([]);
  const eventPointMarkersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Activity | null>(null);
  const [selectedPointKey, setSelectedPointKey] = useState<
    'pointA' | 'pointB' | 'pointC' | null
  >(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [showConstructionPath, setShowConstructionPath] = useState(true);
  const [showIntegratedGps, setShowIntegratedGps] = useState(true);
  const [hiddenEventTypes, setHiddenEventTypes] = useState<Set<string>>(
    new Set(),
  );
  const [downloadingShape, setDownloadingShape] = useState(false);

  // Builds { <legend key>: [...items] } for every layer checked in the legend.
  // Construction path is sent as the DEPTH array (no STARTPIT / ENDPIT);
  // integrated GPs are intentionally excluded.
  const buildFinalShapePayload = () => {
    const payload: Record<string, unknown[]> = {};

    planningCategories
      .filter(
        (category) =>
          category.name !== 'Desktop : Offset Cable' &&
          visiblePlanningCategories.has(category.id),
      )
      .forEach((category) => {
        const items = planningPlacemarks.filter(
          (placemark) => placemark.category === category.name,
        );

        // Route indicators keep the name of their source type:
        // type "RI" -> "Desktop: RI", type "ROUTEINDICATOR" -> "Desktop: ROUTEINDICATOR".
        if (category.name === 'Desktop: ROUTEINDICATOR') {
          items.forEach((placemark) => {
            const key =
              String(placemark.pointType ?? '').trim().toUpperCase() === 'RI'
                ? 'Desktop: RI'
                : 'Desktop: ROUTEINDICATOR';
            if (!payload[key]) payload[key] = [];
            payload[key].push(placemark);
          });
          return;
        }

        // SJC and BJC are sent together as a single desktop joint-chamber layer.
        if (
          category.name === 'Desktop: SJC' ||
          category.name === 'Desktop: BJC'
        ) {
          const key = 'Desktop: JOINTCHAMBER';
          payload[key] = [...(payload[key] ?? []), ...items];
          return;
        }

        payload[category.name] = items;
      });

    if (showConstructionPath) {
      // Only DEPTH goes to /download-final-shape; STARTPIT / ENDPIT are sent
      // in the ABD payload only.
      payload.DEPTH = markers
        .filter(
          (marker) =>
            marker.eventType === 'DEPTH' &&
            !ofcSurveyIds.has(marker.surveyId),
        )
        .sort(
          (a, b) =>
            a.surveyId - b.surveyId ||
            (a.indexId ?? Number.MAX_SAFE_INTEGER) -
              (b.indexId ?? Number.MAX_SAFE_INTEGER) ||
            a.id - b.id,
        );
    }

    markers
      .filter(
        (marker) =>
          (!CONNECT_EVENT_TYPES.has(marker.eventType) ||
            ofcSurveyIds.has(marker.surveyId)) &&
          !hiddenEventTypes.has(marker.eventType),
      )
      .forEach((marker) => {
        if (!payload[marker.eventType]) payload[marker.eventType] = [];
        payload[marker.eventType].push(marker);
      });
    if (events.length > 0) {
      return {
        ...payload,
        codes: {
          st_code: events[0].state_code,
          dt_code: events[0].dist_code,
          blk_code: events[0].block_code,
        },
      };
    }

    return payload;
  };

  const handleDownloadFinalShape = async () => {
    setDownloadingShape(true);
    try {
      const response = await axios.post(
        `${TraceBASEURL}/download-final-shape`,
        buildFinalShapePayload(),
        {
          headers: { 'Content-Type': 'application/json' },
          responseType: 'blob',
        },
      );

      const disposition: string =
        response.headers['content-disposition'] ?? '';
      const fileNameMatch = disposition.match(
        /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i,
      );
      const fileName = fileNameMatch
        ? decodeURIComponent(fileNameMatch[1].trim())
        : 'final-shape.zip';

      const blob = new Blob([response.data], { type: 'application/zip' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading final shape:', err);
      alert('Failed to download shapefile');
    } finally {
      setDownloadingShape(false);
    }
  };
  const toggleEventType = (eventType: string) => {
    setHiddenEventTypes((prev) => {
      const next = new Set(prev);
      if (next.has(eventType)) {
        next.delete(eventType);
      } else {
        next.add(eventType);
      }
      return next;
    });
  };
  const visiblePlanningKey = useMemo(
    () => Array.from(visiblePlanningCategories).sort().join('|'),
    [visiblePlanningCategories],
  );
  const eventRoutePaths = useMemo(() => {
    const grouped = markers
      .filter(
        (marker) =>
          CONNECT_EVENT_TYPES.has(marker.eventType) &&
          !ofcSurveyIds.has(marker.surveyId),
      )
      .reduce<Record<number, ProgressMarker[]>>((acc, marker) => {
        if (!acc[marker.surveyId]) acc[marker.surveyId] = [];
        acc[marker.surveyId].push(marker);
        return acc;
      }, {});

    return Object.entries(grouped)
      .map(([surveyId, items]) => {
        const sorted = [...items].sort(
          (a, b) =>
            (a.indexId ?? Number.MAX_SAFE_INTEGER) -
              (b.indexId ?? Number.MAX_SAFE_INTEGER) || a.id - b.id,
        );
        const path = sorted.map((item) => ({ lat: item.lat, lng: item.lng }));
        const workType =
          sorted.find((item) => item.workType)?.workType ?? null;
        return { surveyId: Number(surveyId), path, workType };
      })
      .filter((entry) => entry.path.length > 1);
  }, [markers, ofcSurveyIds]);

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      setError('Google Maps API key is not configured');
      setIsLoading(false);
      return;
    }

    let mounted = true;
    GoogleMapsLoader.getInstance()
      .loadGoogleMaps(apiKey, ['places', 'geometry'])
      .then(() => {
        if (!mounted) return;
        setIsLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err.message || 'Failed to load Google Maps');
        setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isLoading || error || !mapRef.current || map) return;

    const firstMarker = markers[0];
    const mapInstance = new google.maps.Map(mapRef.current, {
      center: firstMarker
        ? { lat: firstMarker.lat, lng: firstMarker.lng }
        : { lat: 20.5937, lng: 78.9629 },
      zoom: firstMarker ? 14 : 5,
      mapTypeId: google.maps.MapTypeId.ROADMAP,
      streetViewControl: false,
      fullscreenControl: true,
      mapTypeControl: true,
      zoomControl: true,
      styles: [
        {
          featureType: 'poi',
          elementType: 'labels',
          stylers: [{ visibility: 'off' }],
        },
      ],
    });

    infoWindowRef.current = new google.maps.InfoWindow();
    setMap(mapInstance);
  }, [error, isLoading, map, markers]);

  useEffect(() => {
    if (!map) return;

    eventPolylinesRef.current.forEach((polyline) => polyline.setMap(null));

    if (!showConstructionPath) {
      eventPolylinesRef.current = [];
      return;
    }

    eventPolylinesRef.current = eventRoutePaths.flatMap(({ surveyId, path, workType }) => {
      // outline/casing - drawn first, wider, white
      const casing = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: '#ffffff',
        strokeOpacity: 1,
        strokeWeight: 7,
        zIndex: 998,
        map,
      });

      // main colored line on top
      const polyline = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: getPathColor(workType),
        strokeOpacity: 0.95,
        strokeWeight: 4,
        zIndex: 999,
        map,
      });


      polyline.addListener('mouseover', (e: google.maps.MapMouseEvent) => {
        if (e.latLng) {
          infoWindowRef.current?.setContent(`
              <div style="padding:4px 4px;font-size:13px;line-height:1.5">
                <div style="font-weight:700;color:#111827">Survey ID: ${surveyId}</div>
                ${workType ? `<div style="color:#374151">Work Type: ${escapeHtml(workType)}</div>` : ''}
              </div>
            `);
          infoWindowRef.current?.setPosition(e.latLng);
          infoWindowRef.current?.open(map);
        }
      });

      polyline.addListener('mouseout', () => {
        infoWindowRef.current?.close();
      });
    return [casing, polyline];


      // return polyline;
    });

    return () => {
      eventPolylinesRef.current.forEach((polyline) => polyline.setMap(null));
      eventPolylinesRef.current = [];
    };
  }, [eventRoutePaths, map, showConstructionPath]);

  useEffect(() => {
    if (!map) return;

    eventPointMarkersRef.current.forEach((marker) => marker.setMap(null));
    eventPointMarkersRef.current = markers
      .filter(
        (marker) =>
          (!CONNECT_EVENT_TYPES.has(marker.eventType) ||
            ofcSurveyIds.has(marker.surveyId)) &&
          !hiddenEventTypes.has(marker.eventType),
      )
      .map((marker) => {
        const style = getPointStyle(marker.eventType);
        const eventMarker = new google.maps.Marker({
          position: { lat: marker.lat, lng: marker.lng },
          map,
          title: style.label,
          zIndex: 997,
          icon: buildLabeledShapeIcon(
            style.shape,
            style.color,
            marker.pointKey ? 10 : 14,
          ),
        });

        eventMarker.addListener('click', () => {
          infoWindowRef.current?.close();

          if (marker.pointKey && marker.parentId != null) {
            const parentEvent = events.find(
              (event) => event.id === marker.parentId,
            );
            if (parentEvent) {
              setSelectedEvent(parentEvent);
              setSelectedPointKey(marker.pointKey);
              return;
            }
          }

          const fullEvent = events.find((event) => event.id === marker.id);
          if (fullEvent) {
            setSelectedEvent(fullEvent);
            setSelectedPointKey(null);
          } else {
            infoWindowRef.current?.setContent(`
              <div style="padding:4px 4px;font-size:13px;line-height:1.5">
                <div style="font-weight:700;color:${style.color}">${escapeHtml(style.label)}</div>
                <div>Survey ID: ${marker.surveyId}</div>
                <div>Event ID: ${marker.parentId ?? marker.id}</div>
              </div>
            `);
            infoWindowRef.current?.open(map, eventMarker);
          }
        });

        return eventMarker;
      });

    return () => {
      eventPointMarkersRef.current.forEach((marker) => marker.setMap(null));
      eventPointMarkersRef.current = [];
    };
  }, [markers, map, ofcSurveyIds, events, hiddenEventTypes]);

  useEffect(() => {
    if (!map || !mapRef.current) return;

    const resizeObserver = new ResizeObserver(() => {
      google.maps.event.trigger(map, 'resize');
    });
    resizeObserver.observe(mapRef.current);

    return () => resizeObserver.disconnect();
  }, [map]);

  useEffect(() => {
    if (!map) return;

    planningMarkersRef.current.forEach((marker) => marker.setMap(null));
    planningPolylinesRef.current.forEach((polyline) => polyline.setMap(null));
    planningMarkersRef.current = [];
    planningPolylinesRef.current = [];

    planningPlacemarks.forEach((placemark) => {
      const category = planningCategories.find(
        (item) => item.name === placemark.category,
      );
      const categoryId =
        category?.id ??
        placemark.category.toLowerCase().replace(/[^a-z0-9]/g, '-');

      if (!visiblePlanningCategories.has(categoryId)) return;

      const color = category?.color ?? '#6B7280';
      if (placemark.type === 'point') {
        const coord = placemark.coordinates as { lat: number; lng: number };

        // Skip planned GP points already represented by an Integrated GP
        // marker at (roughly) the same spot, so their labels don't overlap.
        if (
          placemark.category === 'Desktop: GP' &&
          integratedGps.some((gp) => {
            if (
              placemark.lgdCode &&
              gp.lgd_code &&
              placemark.lgdCode === gp.lgd_code
            ) {
              return true;
            }
            const lat = Number(gp.lattitude);
            const lng = Number(gp.longitude);
            return (
              Number.isFinite(lat) &&
              Number.isFinite(lng) &&
              isSameLocation(coord, { lat, lng })
            );
          })
        ) {
          return;
        }

        const marker = new google.maps.Marker({
          position: coord,
          map,
          title: placemark.name,
          label: {
            text: placemark.name,
            color: '#111827',
            fontSize: '10px',
            fontWeight: '600',
          },
          icon: buildLabeledCircleIcon(color, 8),
        });

        marker.addListener('click', () => {
          const rows: string[] = [
            `<div>Category: ${escapeHtml(placemark.category)}</div>`,
          ];
          if (placemark.pointType) {
            rows.push(`<div>Point Type: ${escapeHtml(placemark.pointType)}</div>`);
          }
          if (placemark.assetType) {
            rows.push(`<div>Asset Type: ${escapeHtml(placemark.assetType)}</div>`);
          }
          if (placemark.status) {
            rows.push(`<div>Status: ${escapeHtml(placemark.status)}</div>`);
          }
          if (placemark.ring) {
            rows.push(`<div>Ring: ${escapeHtml(placemark.ring)}</div>`);
          }
          if (placemark.connectionType) {
            rows.push(
              `<div>Connection Type: ${escapeHtml(placemark.connectionType)}</div>`,
            );
          }
          if (placemark.length) {
            rows.push(`<div>Length: ${escapeHtml(placemark.length)}</div>`);
          }
          if (placemark.lgdCode && placemark.lgdCode !== 'NULL') {
            rows.push(`<div>LGD Code: ${escapeHtml(placemark.lgdCode)}</div>`);
          }
          if (placemark.networkId) {
            rows.push(`<div>Network ID: ${escapeHtml(String(placemark.networkId))}</div>`);
          }

          infoWindowRef.current?.setContent(`
            <div style="padding:4px 4px;font-size:13px;line-height:1.6">
              <div style="font-weight:700;color:#111827;margin-bottom:2px">${escapeHtml(placemark.name)}</div>
              ${rows.join('')}
            </div>
          `);
          infoWindowRef.current?.open(map, marker);
        });

        planningMarkersRef.current.push(marker);
        return;
      }

      const polyline = new google.maps.Polyline({
        path: placemark.coordinates as { lat: number; lng: number }[],
        geodesic: true,
        strokeColor: color,
        strokeOpacity: 0.75,
        strokeWeight: 2,
        map,
      });
      planningPolylinesRef.current.push(polyline);
    });

    return () => {
      planningMarkersRef.current.forEach((marker) => marker.setMap(null));
      planningPolylinesRef.current.forEach((polyline) => polyline.setMap(null));
      planningMarkersRef.current = [];
      planningPolylinesRef.current = [];
    };
  }, [
    map,
    planningCategories,
    planningPlacemarks,
    visiblePlanningCategories,
    visiblePlanningKey,
    integratedGps,
  ]);

  useEffect(() => {
    if (!map) return;

    integratedGpMarkersRef.current.forEach((marker) => marker.setMap(null));

    if (!showIntegratedGps) {
      integratedGpMarkersRef.current = [];
      return;
    }

    integratedGpMarkersRef.current = integratedGps
      .map((gp) => {
        const lat = Number(gp.lattitude);
        const lng = Number(gp.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

        const marker = new google.maps.Marker({
          position: { lat, lng },
          map,
          title: gp.name,
          zIndex: 1000,
          label: {
            text: gp.name,
            color: '#111827',
            fontSize: '10px',
            fontWeight: '600',
          },
          icon: buildLabeledCircleIcon(INTEGRATED_GP_COLOR, 9),
        });

        marker.addListener('click', () => {
          infoWindowRef.current?.setContent(`
            <div style="padding:4px 4px;font-size:13px;line-height:1.6">
              <div style="font-weight:700;color:#111827;margin-bottom:2px">${escapeHtml(gp.name)}</div>
              <div>Type: ${escapeHtml(gp.type)}</div>
              <div>Block: ${escapeHtml(gp.blk_name)}</div>
              <div>District: ${escapeHtml(gp.dt_name)}</div>
              <div>State: ${escapeHtml(gp.st_name)}</div>
              <div style="color:${INTEGRATED_GP_COLOR};font-weight:600">Integrated GP</div>
            </div>
          `);
          infoWindowRef.current?.open(map, marker);
        });

        return marker;
      })
      .filter((marker): marker is google.maps.Marker => marker !== null);

    return () => {
      integratedGpMarkersRef.current.forEach((marker) => marker.setMap(null));
      integratedGpMarkersRef.current = [];
    };
  }, [map, integratedGps, showIntegratedGps]);

  useEffect(() => {
    if (!map) return;

    const bounds = new google.maps.LatLngBounds();
    let points = 0;

    markers.forEach((marker) => {
      bounds.extend({ lat: marker.lat, lng: marker.lng });
      points += 1;
    });

    planningPlacemarks.forEach((placemark) => {
      const category = planningCategories.find(
        (item) => item.name === placemark.category,
      );
      const categoryId =
        category?.id ??
        placemark.category.toLowerCase().replace(/[^a-z0-9]/g, '-');

      if (!visiblePlanningCategories.has(categoryId)) return;

      if (placemark.type === 'point') {
        bounds.extend(placemark.coordinates as { lat: number; lng: number });
        points += 1;
        return;
      }

      (placemark.coordinates as { lat: number; lng: number }[]).forEach(
        (coord) => {
          bounds.extend(coord);
          points += 1;
        },
      );
    });

    integratedGps.forEach((gp) => {
      const lat = Number(gp.lattitude);
      const lng = Number(gp.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      bounds.extend({ lat, lng });
      points += 1;
    });

    if (points === 0) return;
    map.fitBounds(bounds, 48);
    if (points === 1) map.setZoom(16);
  }, [
    map,
    markers,
    integratedGps,
    planningCategories,
    planningPlacemarks,
    visiblePlanningCategories,
    visiblePlanningKey,
  ]);

  if (isLoading) return <LoadingState label="Loading map..." />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="relative h-full w-full">
      <div ref={mapRef} className="h-full w-full" />

      {(planningCategories.length > 0 || integratedGps.length > 0) && (
        <div className="absolute right-4 top-10 z-10 max-w-xs rounded-md border border-gray-200 bg-white p-3 shadow-lg">
          <div className="flex items-center gap-2">
            <div className="text-sm font-semibold text-gray-800">
              Approved KMZ
            </div>
            <button
              onClick={handleDownloadFinalShape}
              disabled={downloadingShape}
              className="ml-auto flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloadingShape ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Download className="h-3 w-3" />
              )}
              {downloadingShape ? 'Downloading...' : 'Download'}
            </button>
          </div>
          <div className="mt-2 max-h-56 space-y-1 overflow-auto text-xs text-gray-600">
            {planningCategories
              .filter((category) => category.name !== 'Desktop : Offset Cable')
              .map((category) => {
                const isVisible = visiblePlanningCategories.has(category.id);
                return (
                  <label
                    key={category.id}
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(event) =>
                        onPlanningCategoryVisibilityChange(
                          category.id,
                          event.target.checked,
                        )
                      }
                    />
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                    <span className="flex-1 truncate">
                      {category.name.replace(/^Desktop\s*/, '')}
                    </span>
                    <span className="font-medium">{category.count}</span>
                  </label>
                );
              })}
            <div className="mt-2 border-t border-gray-200 pt-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showConstructionPath}
                  onChange={(event) =>
                    setShowConstructionPath(event.target.checked)
                  }
                />
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: CONSTRUCTION_PATH_COLOR }}
                />
                <span className="flex-1 truncate">Construction Path</span>
              </label>
              {eventRoutePaths.some((entry) => isRectification(entry.workType)) && (
                <label className="mt-1 flex cursor-pointer items-center gap-2 text-gray-500">
                  <span className="w-[13px]" />
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: RECTIFICATION_PATH_COLOR }}
                  />
                  <span className="flex-1 truncate">Rectification Path</span>
                </label>
              )}
              {integratedGps.length > 0 && (
                <label className="mt-1 flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showIntegratedGps}
                    onChange={(event) =>
                      setShowIntegratedGps(event.target.checked)
                    }
                  />
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: INTEGRATED_GP_COLOR }}
                  />
                  <span className="flex-1 truncate">Integrated GP</span>
                  <span className="font-medium">{integratedGps.length}</span>
                </label>
              )}
              {Array.from(
                new Set(
                  markers
                    .filter(
                      (marker) =>
                        !CONNECT_EVENT_TYPES.has(marker.eventType) ||
                        ofcSurveyIds.has(marker.surveyId),
                    )
                    .map((marker) => marker.eventType),
                ),
              ).map((eventType) => {
                const style = getPointStyle(eventType);
                const count = markers.filter(
                  (marker) => marker.eventType === eventType,
                ).length;
                if (count === 0) return null;

                return (
                  <label
                    key={eventType}
                    className="mt-1 flex cursor-pointer items-center gap-2"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenEventTypes.has(eventType)}
                      onChange={() => toggleEventType(eventType)}
                    />
                    <ShapeSwatch shape={style.shape} color={style.color} />
                    <span className="flex-1 truncate">{style.label}</span>
                    <span className="font-medium">{count}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {selectedEvent && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30">
          <MarkerDetailsPanel
            event={selectedEvent}
            pointKey={selectedPointKey}
            onClose={() => {
              setSelectedEvent(null);
              setSelectedPointKey(null);
            }}
            onImageClick={setZoomImage}
          />
        </div>
      )}

      {zoomImage && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-80 z-50"
          onClick={() => setZoomImage(null)}
        >
          <img
            src={zoomImage}
            alt="Zoomed"
            className="max-w-full max-h-full p-4 rounded-lg"
          />
        </div>
      )}
    </div>
  );
};

const parseOfcDetails = (data: unknown) => {
  if (!data) return null;
  if (typeof data === 'object') return data;
  if (typeof data === 'string' && data.trim() !== '' && data !== 'null') {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  return null;
};

// ABD payload carries DEPTH, STARTPIT, ENDPIT and OFC events (plus Desktop FPOI); other event types are ignored.
const ABD_LINK_DETAILS = {
  package: '9/ WEST BENGAL',
  pia: 'Tera Software',
};

const buildAbdPayload = (
  markers: ProgressMarker[],
  events: Activity[],
  planningPlacemarks: ProcessedDesktopPlanning[],
) => {
  const eventsById = new Map(events.map((event) => [event.id, event]));
  const linkEvent = events.find(
    (event) => event.start_lgd_name || event.end_lgd_name,
  );
  // DEPTH, STARTPIT and ENDPIT are sent as separate arrays with the same keys.
  const buildPathEvents = (eventType: string) =>
    markers
      .filter((marker) => marker.eventType === eventType)
      .sort(
        (a, b) =>
          a.surveyId - b.surveyId ||
          (a.indexId ?? Number.MAX_SAFE_INTEGER) -
            (b.indexId ?? Number.MAX_SAFE_INTEGER) ||
          a.id - b.id,
      )
      .map(({ id, lat, lng, eventType, surveyId, indexId, workType, depthMeters }) => ({
        id,
        lat,
        lng,
        eventType,
        surveyId,
        indexId,
        workType,
        depthMeters: depthMeters ?? null,
        construction_method: eventsById.get(id)?.construction_method ?? null,
      }));

  const DEPTH = buildPathEvents('DEPTH');
  const STARTPIT = buildPathEvents('STARTPIT');
  const ENDPIT = buildPathEvents('ENDPIT');

  const desktopFpoi = planningPlacemarks
    .filter(
      (placemark) =>
        placemark.category === 'Desktop: FPOI' && placemark.type === 'point',
    )
    .map((placemark) => {
      const coords = placemark.coordinates as { lat: number; lng: number };
      return {
        id: placemark.id,
        name: placemark.name,
        lat: coords.lat,
        lng: coords.lng,
        lgdCode: placemark.lgdCode ?? null,
        status: placemark.status ?? null,
      };
    });

  const jointChamberEvents = events.filter(
    (event) =>
      event.status === 0 &&
      event.eventType === 'JOINTCHAMBER' &&
      parseLatLong(event.jointChamberLatLong),
  );

  const OFC = events
    .filter((event) => event.status === 0 && event.eventType === 'OFC')
    .map((event) => {
      // OFC events carry no coordinates of their own, so use the closest
      // JOINTCHAMBER event (by order) in the same survey.
      const nearestJointChamber = jointChamberEvents
        .filter((jc) => jc.survey_id === event.survey_id)
        .sort(
          (a, b) =>
            Math.abs(a.order_index - event.order_index) -
            Math.abs(b.order_index - event.order_index),
        )[0];
      const coords = parseLatLong(nearestJointChamber?.jointChamberLatLong);
      return {
        surveyId: event.survey_id,
        ...(coords && { lat: coords.lat, lng: coords.lng }),
        start_ofc: parseOfcDetails(event.start_ofc),
        end_ofc: parseOfcDetails(event.end_ofc),
      };
    });

  return {
    link: {
      ...ABD_LINK_DETAILS,
      from: linkEvent?.start_lgd_name ?? null,
      to: linkEvent?.end_lgd_name ?? null,
    },
    DEPTH,
    STARTPIT,
    ENDPIT,
    OFC,
    'Desktop: FPOI': desktopFpoi,
    ...(events.length > 0 && {
      codes: {
        st_code: events[0].state_code,
        dt_code: events[0].dt_census_code,
        blk_code: events[0].block_code,
      },
    }),
  };
};

const getResponseErrorMessage = async (err: unknown, fallback: string) => {
  if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
    try {
      const parsed = JSON.parse(await err.response.data.text());
      return parsed?.message || parsed?.error || fallback;
    } catch {
      return fallback;
    }
  }
  return err instanceof Error ? err.message : fallback;
};

const AbdDownloadModal: React.FC<{
  markers: ProgressMarker[];
  events: Activity[];
  planningPlacemarks: ProcessedDesktopPlanning[];
  onClose: () => void;
}> = ({ markers, events, planningPlacemarks, onClose }) => {
  const [payloadFile, setPayloadFile] = useState<File | null>(null);
  const [shapeFile, setShapeFile] = useState<File | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const depthCount = markers.filter((m) => m.eventType === 'DEPTH').length;
  const pitCount = markers.filter(
    (m) => m.eventType === 'STARTPIT' || m.eventType === 'ENDPIT',
  ).length;
  const ofcCount = events.filter(
    (e) => e.status === 0 && e.eventType === 'OFC',
  ).length;

  const handleExportPayload = () => {
    const payload = buildAbdPayload(markers, events, planningPlacemarks);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'payload.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleDownloadAbd = async () => {
    if (!payloadFile || !shapeFile) return;
    setDownloading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('payload', payloadFile);
      formData.append('files', shapeFile);

      const response = await axios.post(
        `${TraceBASEURL}/link-diagram`,
        formData,
        { responseType: 'blob' },
      );

      // File name comes from the API response, not built on the client.
      const disposition: string =
        response.headers['content-disposition'] ?? '';
      const fileNameMatch = disposition.match(
        /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i,
      );
      const fileName = fileNameMatch
        ? decodeURIComponent(fileNameMatch[1].trim())
        : '';

      const blob = new Blob([response.data], {
        type: response.headers['content-type'] || 'application/octet-stream',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      setMessage({ type: 'success', text: 'ABD downloaded successfully.' });
    } catch (err) {
      console.error('Error downloading ABD:', err);
      setMessage({
        type: 'error',
        text: await getResponseErrorMessage(err, 'Failed to download ABD'),
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">ABD Download</h2>
          <button
            onClick={onClose}
            className="rounded p-1 text-gray-500 hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-md border border-gray-200 p-3">
          <h3 className="text-sm font-semibold text-gray-800">
            Step 1: Export Payload
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            {depthCount} DEPTH | {pitCount} PIT | {ofcCount} OFC events
          </p>
          <button
            onClick={handleExportPayload}
            className="mt-3 flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export Payload
          </button>
        </div>

        <div className="mt-4 rounded-md border border-gray-200 p-3">
          <h3 className="text-sm font-semibold text-gray-800">
            Step 2: Download ABD
          </h3>
          <label className="mt-2 block text-xs font-medium text-gray-600">
            Payload (.json)
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => setPayloadFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm"
            />
          </label>
          <label className="mt-2 block text-xs font-medium text-gray-600">
            Shape file (.zip / .rar)
            <input
              type="file"
              accept=".zip,.rar,application/zip,application/vnd.rar,application/x-rar-compressed"
              onChange={(e) => setShapeFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm"
            />
          </label>
          <button
            onClick={handleDownloadAbd}
            disabled={!payloadFile || !shapeFile || downloading}
            className="mt-3 flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading ? 'Downloading...' : 'Download ABD'}
          </button>
          {message && (
            <p
              className={`mt-2 text-xs ${
                message.type === 'success' ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {message.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

const UGProgressMap: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = (location.state || {}) as ProgressMapLocationState;

  const storedIds = useMemo(
    () => loadProgressMapIds(searchParams.get('ids_key')),
    [searchParams],
  );

  const surveyIds = useMemo(() => {
    if (storedIds && storedIds.surveyIds.length > 0) return storedIds.surveyIds;
    const fromQuery = parseSurveyIdsParam(searchParams.get('survey_ids'));
    if (fromQuery.length > 0) return fromQuery;
    return parseSurveyIds(state.surveyIds ?? state.row);
  }, [searchParams, storedIds, state.row, state.surveyIds]);

  const selectedState =
    searchParams.get('selectedState') ?? state.selectedState ?? '';
  const selectedDistrict =
    searchParams.get('selectedDistrict') ?? state.selectedDistrict ?? '';
  const selectedBlock =
    searchParams.get('selectedBlock') ?? state.selectedBlock ?? '';
  const surveyIdsKey = surveyIds.join(',');

  const ofcSurveyIds = useMemo(() => {
    if (storedIds) return new Set<number>(storedIds.ofcSurveyIds ?? []);
    const fromQuery = parseSurveyIdsParam(searchParams.get('ofc_survey_ids'));
    if (fromQuery.length > 0) return new Set(fromQuery);
    return new Set(parseSurveyIds(state.ofcSurveyIds));
  }, [searchParams, storedIds, state.ofcSurveyIds]);

  const [events, setEvents] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [planningPlacemarks, setPlanningPlacemarks] = useState<
    ProcessedDesktopPlanning[]
  >([]);
  const [planningCategories, setPlanningCategories] = useState<
    PlacemarkCategory[]
  >([]);
  const [visiblePlanningCategories, setVisiblePlanningCategories] = useState<
    Set<string>
  >(new Set());
  const [integratedGps, setIntegratedGps] = useState<IntegratedGp[]>([]);
  const [syncingGps, setSyncingGps] = useState(false);
  const [showAbdModal, setShowAbdModal] = useState(false);
  const [syncGpsMessage, setSyncGpsMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const markers = useMemo(
    () => buildMarkers(events, ofcSurveyIds),
    [events, ofcSurveyIds],
  );

  useEffect(() => {
    if (surveyIds.length === 0) {
      setEvents([]);
      setError('Please select at least one survey to view the progress map.');
      setLoading(false);
      return;
    }

    let mounted = true;
    const fetchProgressData = async () => {
      try {
        setLoading(true);
        setError(null);
        // Split into batches so each GET stays under URL length limits.
        const responses = await Promise.all(
          chunkArray(surveyIdsKey.split(','), SURVEY_ID_BATCH_SIZE).map(
            (batch) =>
              axios.get(`${TraceBASEURL}/construction-forms`, {
                params: { survey_ids: batch.join(',') },
              }),
          ),
        );

        if (!mounted) return;
        if (responses.every((r) => r.status === 200 || r.status === 201)) {
          setEvents(responses.flatMap((r) => r.data?.data ?? []));
        } else {
          setError('Error occurred while loading progress data.');
          setEvents([]);
        }
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'An error occurred');
        setEvents([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchProgressData();
    return () => {
      mounted = false;
    };
  }, [surveyIds.length, surveyIdsKey]);

  useEffect(() => {
    if (!selectedState || !selectedDistrict || !selectedBlock) return;

    let mounted = true;
    const fetchDesktopPlanning = async () => {
      try {
        const response = await axios.post(
          `${TraceBASEURL}/get-desktop-planning`,
          {
            stateId: selectedState,
            districtId: selectedDistrict,
            blockId: selectedBlock,
            type: 'Approved KMZ',
          },
          { headers: { 'Content-Type': 'application/json' } },
        );

        if (!mounted) return;
        const result: DesktopPlanningApiResponse = response.data;
        if (
          (response.status === 200 || response.status === 201) &&
          result.status &&
          result.data.length > 0
        ) {
          const { placemarks, categories } = processDesktopPlanningData(result);
          const filteredPlacemarks = placemarks.filter((point) =>
            DESKTOP_PLANNING_CATEGORIES.includes(point.category),
          );
          const filteredCategories = categories.filter((category) =>
            DESKTOP_PLANNING_CATEGORIES.includes(category.name),
          );

          setPlanningPlacemarks(filteredPlacemarks);
          setPlanningCategories(filteredCategories);
          setVisiblePlanningCategories(
            new Set(
              filteredCategories
                .filter((category) => category.visible)
                .filter(
                  (category) =>
                    !DEFAULT_HIDDEN_PLANNING_CATEGORIES.includes(category.name),
                )
                .map((category) => category.id),
            ),
          );
        } else {
          setPlanningPlacemarks([]);
          setPlanningCategories([]);
          setVisiblePlanningCategories(new Set());
        }
      } catch (err) {
        if (!mounted) return;
        console.error('Error fetching desktop planning data', err);
        setPlanningPlacemarks([]);
        setPlanningCategories([]);
        setVisiblePlanningCategories(new Set());
      }
    };

    fetchDesktopPlanning();
    return () => {
      mounted = false;
    };
  }, [selectedBlock, selectedDistrict, selectedState]);

  const fetchIntegratedGps = useCallback(async () => {
    if (!selectedBlock) {
      setIntegratedGps([]);
      return;
    }
    try {
      const response = await axios.get(`${TraceBASEURL}/getIntegratedGps`, {
        params: { block_id: selectedBlock },
      });

      if (response.data?.status && Array.isArray(response.data.data)) {
        setIntegratedGps(
          response.data.data.filter(
            (gp: IntegratedGp) => Number(gp.integrated) === 1,
          ),
        );
      } else {
        setIntegratedGps([]);
      }
    } catch (err) {
      console.error('Error fetching integrated GPs', err);
      setIntegratedGps([]);
    }
  }, [selectedBlock]);

  useEffect(() => {
    fetchIntegratedGps();
  }, [fetchIntegratedGps]);

  const handleSyncGps = async () => {
    setSyncingGps(true);
    setSyncGpsMessage(null);
    try {
      await axios.get(
        `${TraceBASEURL}/sync-gps`,
      );
      setSyncGpsMessage({ type: 'success', text: 'GPS synced successfully.' });
      await fetchIntegratedGps();
    } catch (err) {
      console.error('Error syncing GPS:', err);
      setSyncGpsMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to sync GPS',
      });
    } finally {
      setSyncingGps(false);
    }
  };

  const handlePlanningCategoryVisibilityChange = (
    categoryId: string,
    visible: boolean,
  ) => {
    setVisiblePlanningCategories((prev) => {
      const next = new Set(prev);
      if (visible) {
        next.add(categoryId);
      } else {
        next.delete(categoryId);
      }
      return next;
    });
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-white">
      <div className="absolute left-50 top-0 z-20 max-w-md rounded-md border border-gray-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">
              Progress Map
            </h1>
            <p className="text-sm text-gray-500">
              {surveyIds.length} survey selected
              {surveyIds.length === 1 ? '' : 's'} | {markers.length} mapped
              events
            </p>
          </div>
          <button
            onClick={handleSyncGps}
            disabled={syncingGps}
            className="ml-auto flex flex-none items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {syncingGps ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {syncingGps ? 'Syncing...' : 'Sync GPS'}
          </button>
          <button
            onClick={() => setShowAbdModal(true)}
            disabled={loading || events.length === 0}
            className="flex flex-none items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            ABD
          </button>
        </div>
        {syncGpsMessage && (
          <p
            className={`mt-2 text-xs ${
              syncGpsMessage.type === 'success'
                ? 'text-green-600'
                : 'text-red-600'
            }`}
          >
            {syncGpsMessage.text}
          </p>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading progress data..." />
      ) : error ? (
        <ErrorState message={error} />
      ) : (
        <UGProgressMapComp
          markers={markers}
          planningPlacemarks={planningPlacemarks}
          planningCategories={planningCategories}
          visiblePlanningCategories={visiblePlanningCategories}
          onPlanningCategoryVisibilityChange={
            handlePlanningCategoryVisibilityChange
          }
          integratedGps={integratedGps}
          ofcSurveyIds={ofcSurveyIds}
          events={events}
        />
      )}

      {showAbdModal && (
        <AbdDownloadModal
          markers={markers}
          events={events}
          planningPlacemarks={planningPlacemarks}
          onClose={() => setShowAbdModal(false)}
        />
      )}
    </div>
  );
};

export default UGProgressMap;
