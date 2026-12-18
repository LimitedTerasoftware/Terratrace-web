import axios from 'axios';
import { Search, User, Eye, X, PenIcon, View, Download } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UGConstructionSurveyData } from '../../types/survey';
import moment from 'moment';
import * as XLSX from 'xlsx';
import DataTable, { TableColumn } from 'react-data-table-component';
import { AddConstModal } from './AddConstModal';
import { UpdateConstModal } from './UpdateConstModal';
import { EditLinkModal } from './EditLinkModal';
import { getAuthHeaders, getUser, isAdminUser, isIEUser } from '../../utils/accessControl';
import { setProgressMapIdParams } from '../../utils/progressMapIds';
import { ToastContainer, toast } from 'react-toastify';

interface ReportProps {
  Data: {
    selectedState: string | null;
    selectedDistrict: string | null;
    selectedBlock: string | null;
    selectedStatus: number[];
    worktype: string[];
    constType: string;
    cords: string;
    fromdate: string;
    todate: string;
    globalsearch: string;
    excel: boolean;
    kml: boolean;
    filtersReady: boolean;
    preview: boolean;
    progressmap: boolean;
    isAddModalOpen: boolean;
    selectedConnection: string | null;
    connectionStart?: string;
    connectionEnd?: string;
    page?: number;
    mergeSurveys: boolean;
    editLink?: boolean;
    selectedVendor?: string | null;
    downloadMBLink?: boolean;
    calculate3D?: boolean;
  };
  Onexcel: () => void;
  OnPreview: () => void;
  OnProgressMap: () => void;
  OnKml: () => void;
  OnModal: () => void;
  OnData: (data:any) => void;
  OnPageChange?: (page: number) => void;
  OnMergeSurveys: () => void;
  OnMergeLoadingChange: (loading: boolean) => void;
  OnEditLink?: () => void;
  OnDownloadMBLink?: () => void;
  OnDownloadMBLinkLoadingChange?: (loading: boolean) => void;
  OnCalculate3D?: () => void;
  OnCalculate3DLoadingChange?: (loading: boolean) => void;
}

const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;

const hasValue = (val: any) =>
  val !== null && val !== undefined && val !== '' && val !== 'null';

const escapeXml = (val: any) =>
  String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const getUgFields = (activity: any): [string, any][] => [
  ['Survey ID', activity.survey_id],
  ['ID', activity.id],
  ['Event Type', activity.eventType],
  ['Area Type', activity.area_type],
  ['Route Belongs To', activity.routeBelongsTo],
  ['Road Type', activity.roadType],
  ['Road Margin (Side)', activity.road_margin],
  ['Road Width', activity.roadWidth],
  ['Soil Type', activity.soilType],
  ['Cable Laid On', activity.cableLaidOn],
  ['Road Feasibility', activity.Roadfesibility],
  ['Crossing Type', activity.crossingType],
  ['Crossing Length', activity.crossingLength],
  ['Depth (Meters)', activity.depthMeters],
  ['Distance (Meters)', activity.distance],
  ['Offset', activity.offset],
  ['Execution Modality', activity.executionModality],
  ['Cable Stack', activity.cable_stack],
  ['DGPS Accuracy', activity.dgps_accuracy],
  ['DGPS SIV', activity.dgps_siv],
  ['Landmark Type', activity.landmark_type],
  ['Landmark Description', activity.landmark_description],
];

const getAerialFields = (activity: any): [string, any][] => [
  ['Survey ID', activity.survey_id],
  ['ID', activity.id],
  ['Event Type', activity.eventType],
  ['Pole Type', activity.pole_type],
  ['Existing Pole', activity.existing_pole],
  ['New Pole', activity.new_pole],
  ['Distance', activity.distance],
  ['Remarks',activity.remark],
];

const getLatLongForEvent = (row: any, isAerial: boolean): string | null => {
  if (isAerial) {
    if (row.latitude != null && row.longitude != null) {
      return `${row.latitude},${row.longitude}`;
    }
    return null;
  }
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
      return row.blowingLatLong;
    case 'ROUTEFEATURE':
      return row.routeFeatureLatLong;
    default:
      return null;
  }
};

// Google Earth renders the description's HTML in the balloon popup.
const buildDescription = (fields: [string, any][], lat: number, lng: number) => {
  const rows = fields
    .filter(([, value]) => hasValue(value))
    .map(([label, value]) => `<b>${label}:</b> ${value}`)
    .join('<br/>\n             ');

  return `${rows}<br/>\n             <b>Coordinates:</b> ${lat}, ${lng}`;
};

// QGIS (and most GIS software) ignore description HTML and instead read
// ExtendedData as individual attribute-table columns.
const buildExtendedData = (fields: [string, any][]) => {
  const rows = fields
    .filter(([, value]) => hasValue(value))
    .map(
      ([label, value]) =>
        `<Data name="${escapeXml(label)}"><value>${escapeXml(value)}</value></Data>`,
    )
    .join('\n          ');

  return rows ? `<ExtendedData>\n          ${rows}\n        </ExtendedData>` : '';
};

const Report: React.FC<ReportProps> = ({
  Data,
  Onexcel,
  OnPreview,
  OnProgressMap,
  OnKml,
  OnModal,
  OnData,
  OnPageChange,
  OnMergeSurveys,
  OnMergeLoadingChange,
  OnEditLink,
  OnDownloadMBLink,
  OnDownloadMBLinkLoadingChange,
  OnCalculate3D,
  OnCalculate3DLoadingChange,
}) => {
  const AdminAcess = isAdminUser();
  const IEUser = isIEUser();
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<UGConstructionSurveyData[]>([]);
  const [perPage, setPerPage] = useState<number>(10);
  const [totalRows, setTotalRows] = useState<number>(0);
  const [initialPage] = useState<number>(Data.page || 1);
  const [selectedMap, setSelectedMap] = useState<
    Map<number, UGConstructionSurveyData>
  >(new Map());
  const selectedRows = useMemo(
    () => Array.from(selectedMap.values()),
    [selectedMap],
  );
  const [selectedSurvey, setSelectedSurvey] =
    useState<UGConstructionSurveyData | null>(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [surveyToUpdate, setSurveyToUpdate] =
    useState<UGConstructionSurveyData | null>(null);
  const [isEditLinkModalOpen, setIsEditLinkModalOpen] = useState(false);
  const navigate = useNavigate();
  const [kmlLoading, setKmlLoading] = useState(false);
  // Not applicable to the Aerial list, which shares this table
  const showOfcRouteType = Data.constType !== 'Aerial';
  const user = getUser();

  useEffect(() => {
    const fetchSurveyData = async () => {
      try {
        setLoading(true);
        setError('');
        const params: any = {};
        if (Data.selectedState) params.state_id = Data.selectedState;
        if (Data.selectedDistrict) params.district_id = Data.selectedDistrict;
        if (Data.selectedBlock) params.block_id = Data.selectedBlock;
        if (Data.connectionStart) params.start = Data.connectionStart;
        if (Data.connectionEnd) params.end = Data.connectionEnd;
        if (Data.fromdate) params.from_date = Data.fromdate;
        if (Data.todate) params.to_date = Data.todate;
        if (Data.selectedStatus.length > 0)
          params.status = Data.selectedStatus.join(',');
        if (Data.worktype.length > 0) params.worktype = Data.worktype.join(',');
        if (Data.constType !== '') params.construction_type = Data.constType;
        if (Data.globalsearch.trim()) params.search = Data.globalsearch.trim();
        if (Data.cords !== '') params.coords = Data.cords;
        if (Data.selectedVendor) params.firm_id = Data.selectedVendor;
        params.page = Data.page || 1;
        params.limit = perPage;

        const response = await axios.get<{
          status: boolean;
          count: number;
          totalCount: number;
          totalPages: number;
          currentPage: number;
          pageSize: number;
          data: UGConstructionSurveyData[];
        }>(`${TraceBASEURL}/get-survey-data`, {
          headers: getAuthHeaders(),
          params });

        if (response.data.status) {
          setData(response.data.data);
          setTotalRows(response.data.totalCount ?? response.data.count ?? 0);
          OnData(response.data);
        } else {
          console.error('API returned status=false', response.data);
          setData([]);
          setTotalRows(0);
        }
      } catch (error) {
        console.error('Error fetching survey data', error);
        setError('Failed to fetch survey data');
        setData([]);
        setTotalRows(0);
      } finally {
        setLoading(false);
      }
    };

    if (!Data.filtersReady) return;
    fetchSurveyData();
  }, [
    Data.selectedState,
    Data.selectedDistrict,
    Data.selectedBlock,
    Data.connectionStart,
    Data.connectionEnd,
    Data.fromdate,
    Data.todate,
    Data.filtersReady,
    Data.selectedStatus,
    Data.worktype,
    Data.constType,
    Data.globalsearch,
    Data.isAddModalOpen,
    Data.cords,
    Data.page,
    Data.selectedVendor,
    perPage,
  ]);

  const handleView = async (
    row: UGConstructionSurveyData | UGConstructionSurveyData[] | number[],
    check: boolean,
  ) => {
    const selectedRows = Array.isArray(row)
      ? filteredData.filter((d) => row.includes(d.id as any))
      : [row];

    const hasAerial = selectedRows.some(
      (d) => d.construction_type === 'Aerial',
    );

    if (
      hasAerial ||
      Data.constType === 'Aerial' ||
      (check && filteredData.some((d) => d.construction_type === 'Aerial'))
    ) {
      navigate('/pole-stringing-details-aerial', {
        state: {
          row,
          multipreview: check,
          selectedState: Data.selectedState,
          selectedDistrict: Data.selectedDistrict,
          selectedBlock: Data.selectedBlock,
        },
      });
    } else {
      navigate('/construction-details', {
        state: {
          row,
          multipreview: check,
          selectedState: Data.selectedState,
          selectedDistrict: Data.selectedDistrict,
          selectedBlock: Data.selectedBlock,
        },
      });
    }
  };
  const handleProgressMap = (
    rows: { id: number; workType?: string | null }[],
  ) => {
    const params = new URLSearchParams();
    const ofcSurveyIds =
      Data.constType !== 'Aerial'
        ? rows
            .filter((row) => row.workType == 'OFC Blowing/ JointChamber')
            .map((row) => row.id)
        : [];
    setProgressMapIdParams(params, {
      surveyIds: rows.map((row) => row.id),
      ofcSurveyIds,
    });

    if (Data.selectedState) params.set('selectedState', Data.selectedState);
    if (Data.selectedDistrict)
      params.set('selectedDistrict', Data.selectedDistrict);
    if (Data.selectedBlock) params.set('selectedBlock', Data.selectedBlock);

    const url =
      Data.constType === 'Aerial'
        ? `/aerial-progress-map?${params.toString()}`
        : `/construction-progress-map?${params.toString()}`;
    const opened = window.open(url, '_blank');
    if (opened) {
      opened.opener = null;
      return;
    }

    navigate(url);
  };
  const handleUpdate = (id: number) => {
    const survey = data.find((item) => item.id === id) || null;
    setSurveyToUpdate(survey);
    setIsUpdateModalOpen(true);
  };

  const handleDownloadMB = async (id: number) => {
    try {
      const response = await axios.get(`${TraceBASEURL}/download-mb/${id}`, {
        responseType: 'blob',
      });

      const disposition = response.headers['content-disposition'];
      let filename = `MB_Book_${id}`;
      const match = disposition?.match(/filename="?([^"]+)"?/);
      if (match?.[1]) filename = match[1];

      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading MB book', error);
      toast.error('Failed to download MB book');
    }
  };

  const filteredData = useMemo(() => {
    if (!Data.globalsearch.trim()) return data;

    const lowerSearch = Data.globalsearch.toLowerCase();

    return data.filter((row: UGConstructionSurveyData) =>
      Object.values(row).some(
        (value) =>
          (typeof value === 'string' || typeof value === 'number') &&
          value.toString().toLowerCase().includes(lowerSearch),
      ),
    );
  }, [Data.globalsearch, data]);

  const handleClearRows = () => {
    setSelectedMap(new Map());
  };

  const getStatusBadge = () => {
    return (
      <span className="px-3 py-1 rounded-full text-xs font-medium border bg-green-100 text-green-800 border-green-200">
        Active
      </span>
    );
  };

  const customStyles = {
    headCells: {
      style: {
        fontSize: '11px',
        fontWeight: '500',
        textTransform: 'uppercase' as const,
        letterSpacing: '0.5px',
        color: '#9CA3AF',
        backgroundColor: '#F9FAFB',
        borderBottom: '1px solid #E5E7EB',
        paddingLeft: '16px',
        paddingRight: '16px',
        paddingTop: '12px',
        paddingBottom: '12px',
      },
    },
    cells: {
      style: {
        paddingLeft: '16px',
        paddingRight: '16px',
        paddingTop: '12px',
        paddingBottom: '12px',
        fontSize: '14px',
        color: '#111827',
        borderBottom: '1px solid #F3F4F6',
      },
    },
    rows: {
      style: {
        '&:hover': {
          backgroundColor: '#F9FAFB',
        },
      },
    },
  };
  const linkColumn: TableColumn<UGConstructionSurveyData> = {
    name: 'Link Name',
    selector: () => Data?.selectedConnection || '-',
    wrap: true,
    sortable: true,
  };

  const columns: TableColumn<UGConstructionSurveyData>[] = [
    
    {
      name: (
        <input
          type="checkbox"
          aria-label="Select all rows on this page"
          checked={
            filteredData.length > 0 &&
            filteredData.every((row) => selectedMap.has(row.id))
          }
          ref={(el) => {
            if (!el) return;
            const someSelected = filteredData.some((row) =>
              selectedMap.has(row.id),
            );
            const allSelected =
              filteredData.length > 0 &&
              filteredData.every((row) => selectedMap.has(row.id));
            el.indeterminate = someSelected && !allSelected;
          }}
          onChange={(e) => {
            const checked = e.target.checked;
            setSelectedMap((prev) => {
              const next = new Map(prev);
              filteredData.forEach((row) => {
                if (checked) next.set(row.id, row);
                else next.delete(row.id);
              });
              return next;
            });
          }}
          className="h-4 w-4 rounded border-gray-300"
        />
      ),
      cell: (row:UGConstructionSurveyData) => (
        <input
          type="checkbox"
          aria-label={`Select row ${row.id}`}
          checked={selectedMap.has(row.id)}
          onChange={(e) => {
            const checked = e.target.checked;
            setSelectedMap((prev) => {
              const next = new Map(prev);
              if (checked) next.set(row.id, row);
              else next.delete(row.id);
              return next;
            });
          }}
          className="h-4 w-4 rounded border-gray-300"
        />
      ),
      ignoreRowClick: true,
      width: '48px',
    },
   
    {
      name: 'Survey ID',
      selector: (row) => row.id,
      sortable: true,
    },
    {
      name: 'State',
      selector: (row) => row.state_name,
      sortable: true,
      wrap: true,
      cell: (row) => <span title={row.state_name}>{row.state_name}</span>,
    },
    {
      name: 'District',
      selector: (row) => row.district_name,
      sortable: true,
      maxWidth: '150px',
      wrap: true,
      cell: (row) => <span title={row.district_name}>{row.district_name}</span>,
    },
    {
      name: 'Block',
      selector: (row) => row.block_name,
      sortable: true,
      maxWidth: '130px',
      wrap: true,
      cell: (row) => <span title={row.block_name}>{row.block_name}</span>,
    },
    {
      name: 'Construction Type',
      selector: (row) => row.construction_type || '-',
      sortable: true,
      minWidth: '150px',
      cell: (row) => (
        <span
          title={row.construction_type || '-'}
          className="px-2 py-1 text-xs font-medium rounded-full bg-purple-100 text-purple-800 border border-purple-200 whitespace-nowrap truncate"
        >
          {row.construction_type || '-'}
        </span>
      ),
    },
    {
      name: 'Work Type',
      selector: (row) => row.workType || '-',
      sortable: true,
      wrap: true,
      minWidth: '120px',
      cell: (row) => (
        <span title={row.workType || '-'}>{row.workType || '-'}</span>
      ),
    },
    {
      name: 'Cable Type',
      selector: (row) => row.cableType || '-',
      sortable: true,
      wrap: true,
      minWidth: '120px',
      cell: (row) => (
        <span title={row.cableType || '-'}>{row.cableType || '-'}</span>
      ),
    },
    ...(showOfcRouteType
      ? [
          {
            name: 'OFC Route Type',
            selector: (row: UGConstructionSurveyData) =>
              row.ofc_route_type || '-',
            sortable: true,
            wrap: true,
            minWidth: '150px',
            cell: (row: UGConstructionSurveyData) => (
              <span title={row.ofc_route_type || '-'}>
                {row.ofc_route_type || '-'}
              </span>
            ),
          },
        ]
      : []),
    {
      name: 'Start GP',
      selector: (row) => row.start_lgd_name,
      sortable: true,
      maxWidth: '160px',
      wrap: true,
      cell: (row) => (
        <span title={row.start_lgd_name}>{row.start_lgd_name}</span>
      ),
    },
    {
      name: 'End GP',
      selector: (row) => row.end_lgd_name,
      sortable: true,
      maxWidth: '160px',
      wrap: true,
      cell: (row) => <span title={row.end_lgd_name}>{row.end_lgd_name}</span>,
    },
    ...(Data?.selectedConnection ? [linkColumn] : []),
     ...(IEUser
      ? []
      : [
    {
      name: 'Distance (m)',
      selector: (row: UGConstructionSurveyData) => row.total_distance || '0.00',
      sortable: true,
    },
    {
      name: 'OFC Distance (m)',
      selector: (row: UGConstructionSurveyData) => row.ofc_distance || '0.00',
      sortable: true,
    },
   
    {
            name: 'Firm Name',
            selector: (row: UGConstructionSurveyData) => row.firm_name || '-',
            sortable: true,
            wrap: true,
          } as TableColumn<UGConstructionSurveyData>,
      
   
     {
       name:'DGPS Id',
      selector:(row: UGConstructionSurveyData)=>row.dgps_id || '-',
      sortable:true,
      wrap:true
    },
    ]),
     {
       name:'Machine Id',
      selector:(row)=>row.machine_id || '-',
      sortable:true,
      wrap:true
    },
   
      ...(IEUser
      ? [] : [
      {
      name: 'Versions',
      selector: (row:UGConstructionSurveyData) => row.versions || '-',
      sortable: true,
    },
    {
      name: 'Surveyor',
      cell: (row: UGConstructionSurveyData) => {
        return (
          <div className="flex items-center min-w-0 w-full">
            <User className="w-3 h-3 text-gray-600 mr-1 flex-shrink-0" />
            <div className="min-w-0">
              <div className=" text-sm font-medium">{row.user_name}</div>
              <div className=" text-xs text-gray-500">{row.user_mobile}</div>
            </div>
          </div>
        );
      },
      minWidth: '150px',
      maxWidth: '200px',
    },
    {
      name: 'Updated By',
      cell: (row: UGConstructionSurveyData) => {
        return (
          <div className="flex items-center min-w-0 w-full">
            <User className="w-3 h-3 text-gray-600 mr-1 flex-shrink-0" />
            <div className="min-w-0">
              <div className=" text-sm font-medium">{row.admin_name}</div>
              <div className=" text-xs text-gray-500">{row.admin_email}</div>
            </div>
          </div>
        );
      },
      minWidth: '150px',
      maxWidth: '200px',
    },
    {
      name: 'Status',
      selector: (row: UGConstructionSurveyData) => row.is_active,
      sortable: true,
      cell: (row: UGConstructionSurveyData) => {
        const status = row.is_active as 0 | 1 | 2;
        const statusConfig = {
          0: { label: 'Pending', className: 'bg-yellow-100 text-yellow-800' },
          1: { label: 'Accepted', className: 'bg-green-100 text-green-800' },
          2: { label: 'Rejected', className: 'bg-red-100 text-red-800' },
        };
        const config = statusConfig[status] || {
          label: 'Unknown',
          className: 'bg-gray-100 text-gray-800',
        };

        return (
          <span
            className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${config.className}`}
          >
            {config.label}
          </span>
        );
      },
    },
    {
       name:'Remark',
      selector:(row:UGConstructionSurveyData)=>row.remark || '-',
      sortable:true,
      wrap:true
    },
  ]),
   
    {
      name: 'Created',
      selector: (row) => row.created_at,
      sortable: true,
      maxWidth: '140px',
      cell: (row) => moment(row.created_at).format('DD/MM/YYYY'),
    },
    {
      name: 'Actions',
      cell: (row) => (
        <div className="flex ">
          <button
            onClick={() => handleView(row, false)}
            className="px-1 py-1 text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 outline-none"
          >
            <View className="w-4 h-4" />
          </button>
        
          {AdminAcess && (
            <>
            <button
            onClick={() => setSelectedSurvey(row)}
            className="p-1 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>
            <button
              onClick={() => handleUpdate(row.id)}
              className="p-1 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
              title="Update"
            >
              <PenIcon className="w-4 h-4" />
            </button>
            </>
          )}
          {user?.email === 'admin@terasoftware.com' &&  (
            <button
              onClick={() => handleDownloadMB(row.id)}
              className="p-1 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
              title="Download MB Book"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
      ignoreRowClick: true,
      allowOverflow: true,
      button: true,
      maxWidth: '180px',
    },
  ];

  useEffect(() => {
    if (Data.excel === true) {
      if (selectedRows.length === 0) {
        alert('Please select at least one row to export.');
        Onexcel();
        return;
      }
      const exportExcel = async () => {
        setLoading(true);
        const workbook = XLSX.utils.book_new();
        const headers = [
          'Survey ID',
          'State Name',
          'District Name',
          'Block Name',
          'Start Location',
          'End Location',
          'Construction Type',
          'Work Type',
          'Cable Type',
          ...(showOfcRouteType ? ['OFC Route Type'] : []),
          ...(IEUser
            ? []
            : [
                'Distance (m)',
                'Surveyor Name',
                'Surveyor Mobile',
                'Status',
                'Firm Name',
              ]),
          'Machine Id',
          ...(IEUser ? [] : ['DGPS ID', 'Version', 'Remarks','Updated By','Updated At',]),
          'Created At',
        ];

        const dataRows = selectedRows.map((row) => [
          row.id,
          row.state_name,
          row.district_name,
          row.block_name,
          row.start_lgd_name,
          row.end_lgd_name,
          row.construction_type || '-',
          row.workType || '-',
          row.cableType || '-',
          ...(showOfcRouteType ? [row.ofc_route_type || '-'] : []),
          ...(IEUser
            ? []
            : [
                row.total_distance || '0.00',
                row.user_name,
                row.user_mobile,
                row.is_active === 0
                  ? 'Pending'
                  : row.is_active === 1
                    ? 'Accepted'
                    : 'Rejected',
                row.firm_name,
              ]),
          row.machine_id,
          ...(IEUser ? [] : [row.dgps_id, row.versions,row.remark, row.admin_name]),
          row.created_at,
          row.updated_at,
        ]);

        const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
        const isAerialTab = Data.constType === 'Aerial';
        const exportTitle = isAerialTab
          ? 'Aerial Construction'
          : 'Underground Construction';
        XLSX.utils.book_append_sheet(workbook, worksheet, exportTitle);

        if (!IEUser) {
          try {
            const { activities, isAerial } = await fetchDetailActivities();

            if (activities.length > 0) {
              const rowById = new Map(selectedRows.map((row) => [row.id, row]));
              const extraLabels = (isAerial ? getAerialFields({}) : getUgFields({}))
                .slice(3)
                .map(([label]) => label);

              const detailHeaders = [
                '#',
                'Survey ID',
                'ID',
                'State',
                'District',
                'Block',
                'Link',
                'Event Type',
                ...extraLabels,
                'Latitude',
                'Longitude',
              ];

              const detailRows = activities.map((activity: any, idx: number) => {
                const linkRow = rowById.get(Number(activity.survey_id));
                const fields = isAerial ? getAerialFields(activity) : getUgFields(activity);
                const extraValues = fields
                  .slice(3)
                  .map(([, value]) => (hasValue(value) ? value : '-'));
                const latLongStr = getLatLongForEvent(activity, isAerial);
                const [lat, lng] = latLongStr
                  ? latLongStr.split(',').map((v) => v.trim())
                  : ['-', '-'];

                return [
                  idx + 1,
                  activity.survey_id ?? '-',
                  activity.id ?? '-',
                  linkRow?.state_name ?? '-',
                  linkRow?.district_name ?? '-',
                  linkRow?.block_name ?? '-',
                  linkRow ? `${linkRow.start_lgd_name}-${linkRow.end_lgd_name}` : '-',
                  activity.eventType ?? '-',
                  ...extraValues,
                  lat,
                  lng,
                ];
              });

              const detailSheet = XLSX.utils.aoa_to_sheet([
                detailHeaders,
                ...detailRows,
              ]);
              XLSX.utils.book_append_sheet(workbook, detailSheet, 'Activity Details');
            }
          } catch (err) {
            console.error('Error fetching activity details for excel', err);
            toast.error('Could not fetch full activity details; exported summary only.');
          }
        }

        XLSX.writeFile(workbook, `${exportTitle.replace(/ /g, '_')}.xlsx`, {
          compression: true,
        });
        Onexcel();
        setLoading(false);
      };
      exportExcel();
    }
  }, [Data.excel]);

  useEffect(() => {
    if (Data.preview === true) {
      if (selectedRows.length === 0) {
        alert('Please select at least one row to preview the data.');
        return;
      }
      const rowIds = selectedRows.map((row) => row.id);
      handleView(rowIds, true);
      OnPreview();
    }
  }, [Data.preview]);

  useEffect(() => {
    if (Data.progressmap === true) {
      if (selectedRows.length === 0) {
        alert('Please select at least one row to view the progress map.');
        OnProgressMap();
        return;
      }

      handleProgressMap(selectedRows);
      OnProgressMap();
    }
  }, [Data.progressmap]);

  useEffect(() => {
    if (!Data.kml) return;
    if (selectedRows.length === 0) {
      alert('Please select at least one row to kml the data.');
      OnKml();
      return;
    }
    handleGenerateKML();
  }, [Data.kml]);

  useEffect(() => {
    if (!Data.mergeSurveys) return;
    if (selectedRows.length === 0) {
      alert('Please select at least one row to merge.');
      OnMergeSurveys();
      return;
    }
    handleMergeSurveys();
  }, [Data.mergeSurveys]);

  useEffect(() => {
    if (!Data.editLink) return;
    if (selectedRows.length === 0) {
      alert('Please select at least one row to edit link.');
      OnEditLink?.();
      return;
    }
    setIsEditLinkModalOpen(true);
  }, [Data.editLink]);

  const handleMergeSurveys = async () => {
    OnMergeLoadingChange(true);
    try {
      const surveyIds = selectedRows.map((row) => row.id);
      const mergeUrl =
        Data.constType === 'Aerial'
          ? `${TraceBASEURL}/poles/merge-survey`
          : `${TraceBASEURL}/find-connected-surveys`;
      const resp = await axios.post(mergeUrl, {
        survey_ids: surveyIds,
      });

      if (resp.status === 200 || resp.status === 201) {
        toast.success('Surveys merged successfully!');
      } else {
        toast.error('Failed to merge surveys');
      }
    } catch (error) {
      console.error('Error merging surveys:', error);
      toast.error('Error merging surveys');
    } finally {
      OnMergeLoadingChange(false);
      OnMergeSurveys();
    }
  };

  useEffect(() => {
    if (!Data.calculate3D) return;
    if (selectedRows.length === 0) {
      alert('Please select at least one row to calculate 3D distance.');
      OnCalculate3D?.();
      return;
    }
    handleCalculate3DDistance();
  }, [Data.calculate3D]);

  const handleCalculate3DDistance = async () => {
    OnCalculate3DLoadingChange?.(true);
    try {
      const surveyIds = selectedRows
        .filter((row) => row.construction_type === 'Aerial')
        .map((row) => row.id);

      if (surveyIds.length === 0) {
        toast.error('Please select at least one Aerial survey.');
        return;
      }

      const resp = await axios.post(
        `${TraceBASEURL}/poles/calculate-3d-distance`,
        { survey_ids: surveyIds },
        { headers: { 'Content-Type': 'application/json' } },
      );

      if (resp.status === 200 || resp.status === 201) {
        toast.success(resp.data?.message || '3D distance calculated successfully!');
      } else {
        toast.error('Failed to calculate 3D distance');
      }
    } catch (error) {
      console.error('Error calculating 3D distance:', error);
      toast.error('Error calculating 3D distance');
    } finally {
      OnCalculate3DLoadingChange?.(false);
      OnCalculate3D?.();
    }
  };

  useEffect(() => {
    if (!Data.downloadMBLink) return;
    if (selectedRows.length === 0) {
      alert('Please select at least one row to download the MB link.');
      OnDownloadMBLink?.();
      return;
    }
    handleDownloadMBLink();
  }, [Data.downloadMBLink]);

  const handleDownloadMBLink = async () => {
    OnDownloadMBLinkLoadingChange?.(true);
    try {
      const surveyIds = selectedRows.map((row) => row.id);
      const response = await axios.post(
        `${TraceBASEURL}/download-mb-link`,
        { survey_ids: surveyIds },
        { responseType: 'blob' },
      );

      const disposition = response.headers['content-disposition'];
      let filename = `MB_Link_${Date.now()}`;
      const match = disposition?.match(/filename="?([^"]+)"?/);
      if (match?.[1]) filename = match[1];

      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading MB link', error);
      toast.error('Failed to download MB link');
    } finally {
      OnDownloadMBLinkLoadingChange?.(false);
      OnDownloadMBLink?.();
    }
  };

  const fetchDetailActivities = async (): Promise<{
    activities: any[];
    isAerial: boolean;
  }> => {
    const surveyIds = selectedRows.map((row) => row.id).join(',');
    let baseurl = 'construction-forms';
    let isAerial = false;

    if (
      Data.constType === 'Aerial' ||
      filteredData.some((d) => d.construction_type === 'Aerial')
    ) {
      baseurl = 'get-pole-stringing';
      isAerial = true;
    }

    const resp = await axios.get(`${TraceBASEURL}/${baseurl}`, {
      params: { survey_ids: surveyIds },
    });

    if (resp.status !== 200 && resp.status !== 201) {
      throw new Error('Failed to fetch survey data');
    }

    const activities = isAerial
      ? Object.values(resp.data?.data || {}).flat()
      : resp.data?.data.filter((data: any) => data.status == 0) || [];

    return { activities, isAerial };
  };

  const handleGenerateKML = async () => {
    if (selectedRows.length === 0) {
      alert('No rows selected');
      return;
    }

    const selectedEventTypes = [
      'STARTSURVEY',
      'DEPTH',
      'ROADCROSSING',
      'FPOI',
      'JOINTCHAMBER',
      'MANHOLES',
      'ROUTEINDICATOR',
      'LANDMARK',
      'FIBERTURN',
      'KILOMETERSTONE',
      'STARTPIT',
      'ENDPIT',
      'ENDSURVEY',
      'HOLDSURVEY',
      'BLOWING',
      'ROUTEFEATURE',
      'DUCT',
    ];

    const UG_ICON_MAP: Record<string, string> = {
      STARTSURVEY: 'http://maps.google.com/mapfiles/kml/paddle/grn-circle.png',
      ENDSURVEY: 'http://maps.google.com/mapfiles/kml/paddle/red-circle.png',
      DEPTH: 'http://maps.google.com/mapfiles/kml/paddle/blu-circle.png',
      ROADCROSSING: 'http://maps.google.com/mapfiles/kml/paddle/ylw-circle.png',
      FPOI: 'http://maps.google.com/mapfiles/kml/paddle/red-stars.png',
      JOINTCHAMBER:
        'http://maps.google.com/mapfiles/kml/paddle/purple-circle.png',
      MANHOLES: 'http://maps.google.com/mapfiles/kml/paddle/ltblu-circle.png',
      STARTPIT: 'http://maps.google.com/mapfiles/kml/paddle/wht-circle.png',
      ENDPIT: 'http://maps.google.com/mapfiles/kml/paddle/wht-square.png',
      HOLDSURVEY:
        'http://maps.google.com/mapfiles/kml/paddle/orange-circle.png',
    };
    const AERIAL_ICON_MAP: Record<string, string> = {
      POLE: 'http://maps.google.com/mapfiles/kml/paddle/blu-circle.png',
      'JOINT ENCLOUSER':
        'http://maps.google.com/mapfiles/kml/paddle/purple-circle.png',
      LANDMARK: 'http://maps.google.com/mapfiles/kml/paddle/grn-circle.png',
    };
    const AERIAL_EVENT_TYPES = ['POLE', 'JOINT ENCLOUSER', 'LANDMARK'];
    const defaultIcon =
      'http://maps.google.com/mapfiles/kml/paddle/blu-circle.png';

    let allPlacemarks = '';
    const allCoords: { lat: number; lng: number }[] = [];

    setKmlLoading(true);

    let isAerial = false;

    try {
      const detail = await fetchDetailActivities();
      const activities = detail.activities;
      isAerial = detail.isAerial;

      if (activities.length === 0) {
        alert('No survey data found for selected rows');
        setKmlLoading(false);
        OnKml();
        return;
      }

      // ── Group activities by survey_id for polyline drawing ─────────────────
      // STARTSURVEY/ENDSURVEY are excluded from the route line itself (they're
      // still plotted as point placemarks above) and the remaining points are
      // connected in order_index order rather than API/array order.
      const POLYLINE_EXCLUDED_EVENT_TYPES = ['STARTSURVEY', 'ENDSURVEY'];
      const surveyGroups: Record<
        string,
        { lat: number; lng: number; order_index: number }[]
      > = {};

      const activeEventTypes = isAerial
        ? AERIAL_EVENT_TYPES
        : selectedEventTypes;
      const iconMap = isAerial ? AERIAL_ICON_MAP : UG_ICON_MAP;

      activities.forEach((activity: any) => {
        const eventType = activity.eventType;
        if (!activeEventTypes.includes(eventType)) return;

        const latLongStr = getLatLongForEvent(activity, isAerial);
        if (!latLongStr) return;

        const [latStr, lngStr] = latLongStr.split(',');
        const lat = parseFloat(latStr?.trim());
        const lng = parseFloat(lngStr?.trim());
        if (isNaN(lat) || isNaN(lng)) return;

        // Collect every valid coord for the LookAt bounding box
        allCoords.push({ lat, lng });

        const icon = iconMap[eventType] ?? defaultIcon;

        const fields = isAerial ? getAerialFields(activity) : getUgFields(activity);
        const description = buildDescription(fields, lat, lng);
        const extendedData = buildExtendedData(fields);

        allPlacemarks += `
      <Placemark>
        <name>${eventType}</name>
        <description><![CDATA[
          ${description}
        ]]></description>
        ${extendedData}
        <Style>
          <IconStyle>
            <scale>1.1</scale>
            <Icon><href>${icon}</href></Icon>
          </IconStyle>
          <LabelStyle><scale>0</scale></LabelStyle>
        </Style>
        <Point>
          <coordinates>${lng},${lat},0</coordinates>
        </Point>
      </Placemark>`;

        // Collect points per survey for route polyline — STARTSURVEY/ENDSURVEY
        // are point-only and never part of the connecting line.
        if (!POLYLINE_EXCLUDED_EVENT_TYPES.includes(eventType)) {
          const sid = String(activity.survey_id || activity.id);
          if (!surveyGroups[sid]) surveyGroups[sid] = [];
          surveyGroups[sid].push({
            lat,
            lng,
            order_index: Number(activity.order_index) || 0,
          });
        }
      });

      // ── Polyline per survey_id ──────────────────────────────────────────────
      Object.entries(surveyGroups).forEach(([sid, points]) => {
        if (points.length < 2) return;
        const orderedPoints = [...points].sort(
          (a, b) => a.order_index - b.order_index,
        );
        const coords = orderedPoints
          .map(({ lat, lng }) => `${lng},${lat},0`)
          .join('\n              ');
        allPlacemarks += `
      <Placemark>
        <name>Route ${sid}</name>
        <Style>
          <LineStyle>
            <color>ff0000ff</color>
            <width>3</width>
          </LineStyle>
          <PolyStyle><fill>0</fill></PolyStyle>
        </Style>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>${coords}</coordinates>
        </LineString>
      </Placemark>`;
      });
    } catch (err) {
      console.error('Error fetching survey data:', err);
      alert('Failed to generate KML');
      setKmlLoading(false);
      return;
    }

    setKmlLoading(false);

    if (!allPlacemarks || allCoords.length === 0) {
      alert('No valid coordinates found for KML generation');
      OnKml();
      return;
    }

    // ── Compute bounding box center + range for LookAt ─────────────────────────
    const lats = allCoords.map((c) => c.lat);
    const lngs = allCoords.map((c) => c.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;

    // Rough altitude: 1 degree ≈ 111 km; scale so all points fit in view
    const spanDeg = Math.max(maxLat - minLat, maxLng - minLng, 0.001);
    const altitudeMeters = Math.min(spanDeg * 111_000 * 2.5, 2_000_000);

    const surveyLabel = isAerial ? 'Aerial Survey' : 'Ground Survey';
    const kmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${selectedRows[0]?.block_name || 'Const'} ${surveyLabel}</name>
    <LookAt>
      <longitude>${centerLng}</longitude>
      <latitude>${centerLat}</latitude>
      <altitude>0</altitude>
      <heading>0</heading>
      <tilt>0</tilt>
      <range>${altitudeMeters}</range>
      <altitudeMode>relativeToGround</altitudeMode>
    </LookAt>
    ${allPlacemarks}
  </Document>
</kml>`;

    const blob = new Blob([kmlContent], {
      type: 'application/vnd.google-earth.kml+xml',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedRows[0]?.block_name || 'Const'}_${surveyLabel.replace(' ', '')}.kml`;
    a.click();
    URL.revokeObjectURL(url);
    OnKml();
  };

  if (error) {
    return (
      <div
        className="p-4 mb-4 text-sm text-red-700 bg-red-100 rounded-lg dark:bg-red-200 dark:text-red-800"
        role="alert"
      >
        <span className="font-medium">Error loading data:</span> {error}
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {(loading || kmlLoading) && (
        <div className="absolute inset-0 bg-white bg-opacity-70 flex justify-center items-center z-50">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-lg border border-gray-100">
        {/* Selection Actions */}
        {selectedRows.length > 0 && (
          <div className="p-4 bg-blue-50 border-b border-blue-200 flex items-center justify-between">
            <span className="text-sm text-blue-700 font-medium">
              {selectedRows.length} item(s) selected
            </span>
            <button
              onClick={handleClearRows}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              Clear Selection
            </button>
          </div>
        )}

        {filteredData.length === 0 && !loading ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No construction data found
            </h3>
            <p className="text-gray-500">
              {Data.globalsearch
                ? 'Try adjusting your search or filter criteria.'
                : 'There is no construction data available.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              data={filteredData}
              pagination
              paginationServer
              paginationTotalRows={totalRows}
              paginationPerPage={perPage}
              paginationRowsPerPageOptions={[10, 25, 50, 100,150,200,250,500]}
              highlightOnHover
              pointerOnHover
              striped={false}
              dense={false}
              responsive
              customStyles={customStyles}
              noHeader
              paginationDefaultPage={initialPage}
              onChangePage={(p) => OnPageChange?.(p)}
              onChangeRowsPerPage={(newPerPage) => {
                setPerPage(newPerPage);
                OnPageChange?.(1);
              }}
              progressPending={loading}
              progressComponent={
                <div className="flex items-center justify-center py-8">
                  <svg
                    className="animate-spin h-8 w-8 text-blue-500"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                </div>
              }
            />
          </div>
        )}

        {/* Survey Details Modal */}
        {selectedSurvey && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-xl font-semibold text-gray-900">
                    Underground Construction Details
                  </h3>
                  <button
                    onClick={() => setSelectedSurvey(null)}
                    className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      State
                    </label>
                    <p className="text-gray-900 font-medium">
                      {selectedSurvey.state_name}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      District
                    </label>
                    <p className="text-gray-900">
                      {selectedSurvey.district_name}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Block
                    </label>
                    <p className="text-gray-900">{selectedSurvey.block_name}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Status
                    </label>
                    {getStatusBadge()}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Start Location
                    </label>
                    <p className="text-gray-900">
                      {selectedSurvey.start_lgd_name}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      End Location
                    </label>
                    <p className="text-gray-900">
                      {selectedSurvey.end_lgd_name}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Surveyor Name
                    </label>
                    <p className="text-gray-900">{selectedSurvey.user_name}</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Surveyor Mobile
                    </label>
                    <p className="text-gray-900">
                      {selectedSurvey.user_mobile}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Created At
                    </label>
                    <p className="text-gray-900 text-sm">
                      {moment(selectedSurvey.created_at).format(
                        'DD/MM/YYYY, hh:mm A',
                      )}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">
                      Last Updated
                    </label>
                    <p className="text-gray-900 text-sm">
                      {moment(selectedSurvey.updated_at).format(
                        'DD/MM/YYYY, hh:mm A',
                      )}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-6 border-t border-gray-200 flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setSelectedSurvey(null);
                    handleView(selectedSurvey, false);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  View Details
                </button>
                <button
                  onClick={() => setSelectedSurvey(null)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <AddConstModal
        isOpen={Data.isAddModalOpen}
        onClose={() => OnModal()}
        onSuccess={() => {
          OnModal();
        }}
        baseUrl={TraceBASEURL}
      />
      <UpdateConstModal
        isOpen={isUpdateModalOpen}
        showOfcRouteType={showOfcRouteType}
        onClose={() => setIsUpdateModalOpen(false)}
        onSuccess={() => {
          setIsUpdateModalOpen(false);
          if (Data.filtersReady) {
            const fetchSurveyData = async () => {
              try {
                setLoading(true);
                const params: any = {};
                if (Data.selectedState) params.state_id = Data.selectedState;
                if (Data.selectedDistrict)
                  params.district_id = Data.selectedDistrict;
                if (Data.selectedBlock) params.block_id = Data.selectedBlock;
                if (Data.connectionStart) params.start = Data.connectionStart;
                if (Data.connectionEnd) params.end = Data.connectionEnd;
                if (Data.fromdate) params.from_date = Data.fromdate;
                if (Data.todate) params.to_date = Data.todate;
                if (Data.selectedStatus.length > 0)
                  params.status = Data.selectedStatus.join(',');
                if (Data.worktype.length > 0) params.worktype = Data.worktype.join(',');
                if (Data.globalsearch.trim())
                  params.search = Data.globalsearch.trim();
                params.page = Data.page || 1;
                params.limit = perPage;

                const response = await axios.get<{
                  status: boolean;
                  count: number;
                  totalCount: number;
                  data: UGConstructionSurveyData[];
                }>(`${TraceBASEURL}/get-survey-data`, { 
                  headers: getAuthHeaders(),
                  params });

                if (response.data.status) {
                  setData(response.data.data);
                  setTotalRows(
                    response.data.totalCount ?? response.data.count ?? 0,
                  );
                  OnData(response.data.data);
                }
              } catch (error) {
                console.error('Error fetching survey data', error);
              } finally {
                setLoading(false);
              }
            };
            fetchSurveyData();
          }
        }}
        surveyData={surveyToUpdate}
      />
      <EditLinkModal
        isOpen={isEditLinkModalOpen}
        onClose={() => {
          setIsEditLinkModalOpen(false);
          OnEditLink?.();
        }}
        onSuccess={() => {
          setIsEditLinkModalOpen(false);
          OnEditLink?.();
          handleClearRows();
          toast.success('Link updated successfully!');
          if (Data.filtersReady) {
            const fetchSurveyData = async () => {
              try {
                setLoading(true);
                const params: any = {};
                if (Data.selectedState) params.state_id = Data.selectedState;
                if (Data.selectedDistrict)
                  params.district_id = Data.selectedDistrict;
                if (Data.selectedBlock) params.block_id = Data.selectedBlock;
                if (Data.connectionStart) params.start = Data.connectionStart;
                if (Data.connectionEnd) params.end = Data.connectionEnd;
                if (Data.fromdate) params.from_date = Data.fromdate;
                if (Data.todate) params.to_date = Data.todate;
                if (Data.selectedStatus.length > 0)
                  params.status = Data.selectedStatus.join(',');
                if (Data.worktype.length > 0) params.worktype = Data.worktype.join(',');
                if (Data.globalsearch.trim())
                  params.search = Data.globalsearch.trim();
                params.page = Data.page || 1;
                params.limit = perPage;

                const response = await axios.get<{
                  status: boolean;
                  count: number;
                  totalCount: number;
                  data: UGConstructionSurveyData[];
                }>(`${TraceBASEURL}/get-survey-data`, { 
                  headers: getAuthHeaders(),
                  params });

                if (response.data.status) {
                  setData(response.data.data);
                  setTotalRows(
                    response.data.totalCount ?? response.data.count ?? 0,
                  );
                  OnData(response.data.data);
                }
              } catch (error) {
                console.error('Error fetching survey data', error);
              } finally {
                setLoading(false);
              }
            };
            fetchSurveyData();
          }
        }}
        blockId={Data.selectedBlock}
        surveyIds={selectedRows.map((row) => row.id)}
        baseUrl={TraceBASEURL}
      />
      <ToastContainer />
    </div>
  );
};

export default Report;
