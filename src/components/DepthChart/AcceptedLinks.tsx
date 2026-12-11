import axios from 'axios';
import { useEffect, useState } from 'react';
import { Search, PenIcon, Check, X, Trash2, ChevronDown, ChevronRight, Map as MapIcon } from 'lucide-react';
import moment from 'moment';
import DataTable, { TableColumn } from 'react-data-table-component';
import { ToastContainer, toast } from 'react-toastify';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import TricadIcon from '../../images/logo/favicon.png';
import { getAuthHeaders, isAdminUser } from '../../utils/accessControl';
import SearchableSelect from '../Forms/SearchableSelect';

interface VendorBreakdown {
  firm_name: string;
  type: string;
  machine_ids: string[];
  survey_count: number;
  bore_distance_meters: number;
  ofc_distance_meters: number;
  share_percent: number;
}

interface AcceptedLinkRow {
  id: number;
  state_id: number;
  district_id: number;
  block_id: number;
  start_location: number;
  end_location: number;
  link_name: string;
  total_distance_meters: number | null;
  actual_distance_meters: number | null;
  survey_count: number;
  updated_at: string;
  state_name: string;
  district_name: string;
  block_name: string;
  completion_percent: number | null;
  ofc_distance_meters:number | null;
  distance_diff_meters:number | null;
  status:number;
  ofc_status:number;
  ofc_distance_diff_meters:number;
  route_indicators:string;
  otdr_length:string;
  joint_chambers:string;
  firm_names:string;
  machine_ids:number;
  vendor_breakdown?: VendorBreakdown[];
  merger_status:string,
  joint_chamber_status:string,
  route_indicator_status:string,
  link_status:string,
  cable_type?: string | null;
  workType?: string | null;
}

interface AcceptedLinksSummary {
  totalLinks: number;
  totalDistanceMeters: number;
  actualDistanceMeters: number;
  ofcDistanceMeters: number;
  totalSurveyCount: number;
  overallCompletionPercent: number | null;
  totalJointChambers?: number;
  totalRouteIndicators?: number;
}

export const QC_STATUS_OPTIONS = {
  merger_status: ['Completed', 'Pending', 'Gaps Identified'],
  joint_chamber_status: ['Completed', 'Pending', 'Not Fully Captured'],
  route_indicator_status: ['Completed', 'Pending', 'Not Fully Captured'],
  link_status: ['Completed', 'Pending', 'Partially Completed'],
} as const;

export type QcStatusKey = keyof typeof QC_STATUS_OPTIONS;
export type QcStatusFilters = Record<QcStatusKey, string>;

export const QC_STATUS_KEYS = Object.keys(QC_STATUS_OPTIONS) as QcStatusKey[];

export const QC_STATUS_LABELS: Record<QcStatusKey, string> = {
  merger_status: 'Merger Status',
  joint_chamber_status: 'Joint Chamber Status',
  route_indicator_status: 'Route Indicator Status',
  link_status: 'Link Status',
};

export const EMPTY_QC_FILTERS: QcStatusFilters = {
  merger_status: '',
  joint_chamber_status: '',
  route_indicator_status: '',
  link_status: '',
};

const qcStatusClass = (value: string) => {
  switch (value) {
    case 'Completed':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'Pending':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'Gaps Identified':
    case 'Not Fully Captured':
    case 'Partially Completed':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

interface AcceptedLinksProps {
  selectedState: string | null;
  selectedDistrict: string | null;
  selectedBlock: string | null;
  selectedvendor:string|null;
  globalsearch: string;
  filtersReady: boolean;
  tdStatus?: string;
  ofcStatus?: string;
  qcFilters?: QcStatusFilters;
  cableType?: string;
  workType?: string[];
  onSummaryChange?: (summary: AcceptedLinksSummary | null) => void;
  excel?: boolean;
  onExcel?: () => void;
  onExcelLoadingChange?: (loading: boolean) => void;
  pdf?: boolean;
  onPdf?: () => void;
  onPdfLoadingChange?: (loading: boolean) => void;
  sync?: boolean;
  onSync?: () => void;
  onSyncLoadingChange?: (loading: boolean) => void;
}

export type { AcceptedLinksSummary };

const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;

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

const AcceptedLinks: React.FC<AcceptedLinksProps> = ({
  selectedState,
  selectedDistrict,
  selectedBlock,
  selectedvendor,
  globalsearch,
  filtersReady,
  tdStatus,
  ofcStatus,
  qcFilters = EMPTY_QC_FILTERS,
  cableType,
  workType = [],
  onSummaryChange,
  excel,
  onExcel,
  onExcelLoadingChange,
  pdf,
  onPdf,
  onPdfLoadingChange,
  sync,
  onSync,
  onSyncLoadingChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AcceptedLinkRow[]>([]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalRows, setTotalRows] = useState(0);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [editingOtdrId, setEditingOtdrId] = useState<number | null>(null);
  const [otdrEditValue, setOtdrEditValue] = useState('');
  const [savingOtdrId, setSavingOtdrId] = useState<number | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [progressMapLoadingId, setProgressMapLoadingId] = useState<number | null>(null);
  const [qcUpdating, setQcUpdating] = useState<string | null>(null);
  const [cableTypeUpdatingId, setCableTypeUpdatingId] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const workTypeKey = workType.join(',');
  const [expandedFirmIds, setExpandedFirmIds] = useState<Set<number>>(new Set());

  const toggleFirmExpand = (id: number) => {
    setExpandedFirmIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const adminAccess = isAdminUser();

  useEffect(() => {
    if (!filtersReady) return;

    const fetchAcceptedLinks = async () => {
      try {
        setLoading(true);
        setError(null);
        const params: Record<string, string | number> = {
          page,
          limit: perPage,
        };
        if (selectedState) params.state_id = selectedState;
        if (selectedDistrict) params.district_id = selectedDistrict;
        if (selectedBlock) params.block_id = selectedBlock;
        if(selectedvendor) params.firm_id = selectedvendor;
        if (globalsearch.trim()) params.search = globalsearch.trim();
        if (tdStatus) params.td_status = tdStatus;
        if (ofcStatus) params.ofc_status = ofcStatus;
        if (cableType) params.cable_type = cableType;
        if (workType.length > 0) params.workType = workType.join(',');
        QC_STATUS_KEYS.forEach((key) => {
          if (qcFilters[key]) params[key] = qcFilters[key];
        });

        const response = await axios.get<{
          status: boolean;
          count: number;
          totalCount: number;
          totalPages: number;
          currentPage: number;
          pageSize: number;
          data: AcceptedLinkRow[];
          summary?: AcceptedLinksSummary;
        }>(`${TraceBASEURL}/get-accepted-links`, { params ,
           headers: getAuthHeaders()
          },
        );

        if (response.data.status) {
          setData(response.data.data);
          setTotalRows(response.data.totalCount ?? response.data.count ?? 0);
          onSummaryChange?.(response.data.summary ?? null);
        } else {
          setData([]);
          setTotalRows(0);
          onSummaryChange?.(null);
        }
      } catch (err) {
        console.error('Error fetching accepted links', err);
        setError('Failed to fetch accepted links');
        setData([]);
        setTotalRows(0);
        onSummaryChange?.(null);
      } finally {
        setLoading(false);
      }
    };

    fetchAcceptedLinks();
  }, [
    selectedState,
    selectedDistrict,
    selectedBlock,
    selectedvendor,
    globalsearch,
    tdStatus,
    ofcStatus,
    qcFilters,
    cableType,
    workTypeKey,
    filtersReady,
    page,
    perPage,
    refreshKey,
  ]);

  useEffect(() => {
    setPage(1);
  }, [selectedState, selectedDistrict, selectedBlock, selectedvendor,globalsearch, tdStatus, ofcStatus, qcFilters, cableType, workTypeKey]);

  const startEdit = (row: AcceptedLinkRow) => {
    setEditingId(row.id);
    setEditValue(
      row.actual_distance_meters != null ? String(row.actual_distance_meters) : '',
    );
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue('');
  };

  const saveEdit = async (row: AcceptedLinkRow) => {
    const trimmed = editValue.trim();
    const parsed = Number(trimmed);
    if (trimmed === '' || Number.isNaN(parsed)) {
      toast.error('Enter a valid number for actual distance.');
      return;
    }

    setSavingId(row.id);
    try {
      await axios.post(`${TraceBASEURL}/update-link`, {
        link_id: String(row.id),
        actual_distance_meters: String(parsed),
      });

      setData((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? { ...item, actual_distance_meters: parsed }
            : item,
        ),
      );
      setEditingId(null);
      setEditValue('');
      toast.success('BOQ distance updated.');
    } catch (err) {
      console.error('Error updating BOQ distance', err);
      toast.error('Failed to update BOQ distance.');
    } finally {
      setSavingId(null);
    }
  };

  const handleCableTypeUpdate = async (row: AcceptedLinkRow, value: string) => {
    if (!value || row.cable_type === value) return;
    setCableTypeUpdatingId(row.id);
    try {
      await axios.post(
        `${TraceBASEURL}/link-tracker/${row.id}/qc-status`,
        { cable_type: value },
        { headers: getAuthHeaders() },
      );
      setData((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, cable_type: value } : item,
        ),
      );
      toast.success('Cable type updated.');
    } catch (err) {
      console.error('Error updating cable type', err);
      toast.error('Failed to update cable type.');
    } finally {
      setCableTypeUpdatingId(null);
    }
  };

  const startOtdrEdit = (row: AcceptedLinkRow) => {
    setEditingOtdrId(row.id);
    setOtdrEditValue(row.otdr_length != null ? String(row.otdr_length) : '');
  };

  const cancelOtdrEdit = () => {
    setEditingOtdrId(null);
    setOtdrEditValue('');
  };

  const saveOtdrEdit = async (row: AcceptedLinkRow) => {
    const trimmed = otdrEditValue.trim();
    const parsed = Number(trimmed);
    if (trimmed === '' || Number.isNaN(parsed)) {
      toast.error('Enter a valid number for OTDR distance.');
      return;
    }

    setSavingOtdrId(row.id);
    try {
      await axios.post(`${TraceBASEURL}/update-link`, {
        link_id: String(row.id),
        otdr_length: String(parsed),
      });

      setData((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, otdr_length: String(parsed) } : item,
        ),
      );
      setEditingOtdrId(null);
      setOtdrEditValue('');
      toast.success('OTDR distance updated.');
    } catch (err) {
      console.error('Error updating OTDR distance', err);
      toast.error('Failed to update OTDR distance.');
    } finally {
      setSavingOtdrId(null);
    }
  };

  const handleStatusChange = async (
    row: AcceptedLinkRow,
    field: 'status' | 'ofc_status',
    value: number,
  ) => {
    const newStatus = field === 'status' ? value : row.status;
    const newOfcStatus = field === 'ofc_status' ? value : row.ofc_status;

    setStatusUpdatingId(row.id);
    try {
      await axios.post(`${TraceBASEURL}/update-link-status`, {
        link_id: String(row.id),
        status: newStatus,
        ofc_status: newOfcStatus,
      });

      setData((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? { ...item, status: newStatus, ofc_status: newOfcStatus }
            : item,
        ),
      );
      toast.success('Status updated.');
    } catch (err) {
      console.error('Error updating status', err);
      toast.error('Failed to update status.');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleProgressMap = async (row: AcceptedLinkRow) => {
    setProgressMapLoadingId(row.id);
    try {
      const response = await axios.get(`${TraceBASEURL}/link-tracker/surveys`, {
        params: { ids: String(row.id) },
        headers: getAuthHeaders(),
      });
      const linkData = (response.data?.data ?? []).find(
        (d: any) => String(d.link_id) === String(row.id),
      ) ?? response.data?.data?.[0];
      const surveyIds: number[] = linkData?.survey_ids?.all ?? [];
      const ofcSurveyIds: number[] = linkData?.survey_ids?.ofc_blowing ?? [];

      if (surveyIds.length === 0) {
        toast.info('No surveys found for this link.');
        return;
      }

      const params = new URLSearchParams();
      params.set('survey_ids', surveyIds.join(','));
      if (ofcSurveyIds.length > 0) {
        params.set('ofc_survey_ids', ofcSurveyIds.join(','));
      }
      if (row.state_id) params.set('selectedState', String(row.state_id));
      if (row.district_id) params.set('selectedDistrict', String(row.district_id));
      if (row.block_id) params.set('selectedBlock', String(row.block_id));

      const url = `/construction-progress-map?${params.toString()}`;
      const opened = window.open(url, '_blank');
      if (opened) {
        opened.opener = null;
      } else {
        window.location.assign(url);
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || 'Failed to load surveys for this link.',
      );
    } finally {
      setProgressMapLoadingId(null);
    }
  };

  const handleDeleteLink = async (row: AcceptedLinkRow) => {
    if (
      !window.confirm(`Delete link "${row.link_name}"? This cannot be undone.`)
    )
      return;

    setDeletingId(row.id);
    try {
      await axios.post(`${TraceBASEURL}/delete-link/${row.id}`);
      setData((prev) => prev.filter((item) => item.id !== row.id));
      setTotalRows((prev) => Math.max(0, prev - 1));
      toast.success('Link deleted.');
    } catch (err) {
      console.error('Error deleting link', err);
      toast.error('Failed to delete link.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSync = async () => {
    onSyncLoadingChange?.(true);
    try {
      const response = await axios.get(
        `${TraceBASEURL}/api/reconcile`,
         { headers: getAuthHeaders() },
      );
      if (response.data?.status === false) {
        toast.error(response.data?.message || 'Sync failed.');
        return;
      }
      toast.success(response.data?.message || 'Sync completed.');
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      console.error('Error syncing links', err);
      toast.error('Failed to sync links.');
    } finally {
      onSyncLoadingChange?.(false);
      onSync?.();
    }
  };

  useEffect(() => {
    if (!sync) return;
    handleSync();
  }, [sync]);

  const statusLabel = (status: number) => (status === 1 ? 'Completed' : 'Pending');

  const handleQcStatusChange = async (
    row: AcceptedLinkRow,
    key: QcStatusKey,
    value: string,
  ) => {
    if (row[key] === value) return;
    const updatingKey = `${row.id}-${key}`;
    setQcUpdating(updatingKey);
    try {
      await axios.post(
        `${TraceBASEURL}/link-tracker/${row.id}/qc-status`,
        { [key]: value },
        { headers: getAuthHeaders() },
      );
      setData((prev) =>
        prev.map((item) => (item.id === row.id ? { ...item, [key]: value } : item)),
      );
      toast.success(`${QC_STATUS_LABELS[key]} updated.`);
    } catch (err) {
      console.error('Error updating QC status', err);
      toast.error(`Failed to update ${QC_STATUS_LABELS[key]}.`);
    } finally {
      setQcUpdating(null);
    }
  };

  const renderQcStatusCell = (row: AcceptedLinkRow, key: QcStatusKey) => {
    const value = row[key] || '';
    const className = qcStatusClass(value);
    if (!adminAccess) {
      return value ? (
        <span
          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border whitespace-nowrap ${className}`}
        >
          {value}
        </span>
      ) : (
        '-'
      );
    }
    return (
      <select
        value={value}
        disabled={qcUpdating === `${row.id}-${key}`}
        onChange={(e) => handleQcStatusChange(row, key, e.target.value)}
        className={`text-xs font-semibold rounded-full px-2 py-1 border outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        {!value && <option value="">Select</option>}
        {QC_STATUS_OPTIONS[key].map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  };

  const handleExportExcel = async () => {
    try {
      onExcelLoadingChange?.(true);
      const params: Record<string, string | number> = {
        page: 1,
        limit: totalRows > 0 ? totalRows : 10000,
      };
      if (selectedState) params.state_id = selectedState;
      if (selectedDistrict) params.district_id = selectedDistrict;
      if (selectedBlock) params.block_id = selectedBlock;
      if(selectedvendor) params.firm_id =selectedvendor;
      if (globalsearch.trim()) params.search = globalsearch.trim();
      if (tdStatus) params.td_status = tdStatus;
      if (ofcStatus) params.ofc_status = ofcStatus;
      if (cableType) params.cable_type = cableType;
        if (workType.length > 0) params.workType = workType.join(',');
      QC_STATUS_KEYS.forEach((key) => {
        if (qcFilters[key]) params[key] = qcFilters[key];
      });

      const response = await axios.get<{
        status: boolean;
        data: AcceptedLinkRow[];
      }>(`${TraceBASEURL}/get-accepted-links`, { params ,
         headers: getAuthHeaders()
      },
        
      );

      const rows = response.data.status ? response.data.data : [];
      if (rows.length === 0) {
        toast.error('No data available to export.');
        return;
      }

      const headers = [
        'State',
        'District',
        'Block',
        'Link Name',
        'Cable Type',
        'Work Type',
        'Survey Count',
        'BOQ Distance (m)',
        'T&D Distance (m)',
        'BOQ - T&D Distance Difference (m)',
        'Completion %',
        'OTDR Distance',
        'T&D Status',
        'OFC/Blowing Distance',
        'T&D - OFC Distance Difference (m)',
        'OFC Completion %',
        'OFC Status',
        'JointChamber Count',
        'ROuteIndicator Count',
        'Merger Status',
        'Joint Chamber Status',
        'Route Indicator Status',
        'Link Status',
        'Updated At',
      ];

      const dataRows = rows.map((row) => [
        row.state_name,
        row.district_name,
        row.block_name,
        row.link_name,
        row.cable_type || '-',
        row.workType || '-',
        row.survey_count,
        row.actual_distance_meters != null
          ? row.actual_distance_meters.toFixed(2)
          : '-',
        (row.total_distance_meters ?? 0).toFixed(2),
        (row.distance_diff_meters ?? 0).toFixed(2),
        row.completion_percent != null ? `${row.completion_percent}%` : '-',
        row.otdr_length,
        statusLabel(row.status),
        (row.ofc_distance_meters ?? 0).toFixed(2),
        (row.ofc_distance_diff_meters ?? 0).toFixed(2),
        '-',
        statusLabel(row.ofc_status),
        row.joint_chambers,
        row.route_indicators,
        row.merger_status,
        row.joint_chamber_status,
        row.route_indicator_status,
        row.link_status,
        moment(row.updated_at).format('DD/MM/YYYY, hh:mm A'),
      ]);

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Accepted Links');
      XLSX.writeFile(workbook, 'Accepted_Links.xlsx', { compression: true });
    } catch (err) {
      console.error('Error exporting accepted links', err);
      toast.error('Failed to export data.');
    } finally {
      onExcelLoadingChange?.(false);
      onExcel?.();
    }
  };

  useEffect(() => {
    if (!excel) return;
    handleExportExcel();
  }, [excel]);

  const generatePDF = async () => {
    onPdfLoadingChange?.(true);
    try {
      const params: Record<string, string | number> = {
        page: 1,
        limit: totalRows > 0 ? totalRows : 10000,
      };
      if (selectedState) params.state_id = selectedState;
      if (selectedDistrict) params.district_id = selectedDistrict;
      if (selectedBlock) params.block_id = selectedBlock;
      if(selectedvendor) params.firm_id =selectedvendor;
      if (globalsearch.trim()) params.search = globalsearch.trim();
      if (tdStatus) params.td_status = tdStatus;
      if (ofcStatus) params.ofc_status = ofcStatus;
      if (cableType) params.cable_type = cableType;
        if (workType.length > 0) params.workType = workType.join(',');
      QC_STATUS_KEYS.forEach((key) => {
        if (qcFilters[key]) params[key] = qcFilters[key];
      });

      const response = await axios.get<{
        status: boolean;
        data: AcceptedLinkRow[];
      }>(`${TraceBASEURL}/get-accepted-links`, {
        params,
        headers: getAuthHeaders(),
      });

      const rows = response.data.status ? response.data.data : [];
      if (rows.length === 0) {
        toast.error('No data available to export.');
        return;
      }

      const totals = rows.reduce(
        (acc, row) => {
          acc.boq += row.actual_distance_meters ?? 0;
          acc.td += row.total_distance_meters ?? 0;
          acc.ofc += row.ofc_distance_meters ?? 0;
          acc.jointChambers += Number(row.joint_chambers) || 0;
          acc.routeIndicators += Number(row.route_indicators) || 0;
          return acc;
        },
        { boq: 0, td: 0, ofc: 0, jointChambers: 0, routeIndicators: 0 },
      );

      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const now = new Date();

      // ── Background header band ──────────────────────────────────────────
      doc.setFillColor(239, 246, 255);
      doc.rect(0, 0, pageWidth, 38, 'F');

      // Accent stripe
      doc.setFillColor(59, 130, 246);
      doc.rect(0, 38, pageWidth, 2, 'F');

      // ── Header text ────────────────────────────────────────────────────
      const logoWidth = 18;
      const logoHeight = 18;

      doc.addImage(TricadIcon, 'PNG', 14, 8, logoWidth, logoHeight);

      doc.setTextColor(15, 40, 80);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text('Accepted T&D Links Report', 38, 18);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(60, 80, 120);
      doc.text('Construction Tracking System', 38, 25);

      doc.setTextColor(15, 40, 80);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(60, 80, 120);
      doc.text(`Generated: ${now.toLocaleString('en-IN')}`, pageWidth - 14, 20, { align: 'right' });

      let yPos = 48;

      // ── Summary cards row ──────────────────────────────────────────────
      const cardW = (pageWidth - 28 - 5 * 4) / 6;
      const cardData = [
        { label: 'Total Links', value: String(rows.length), bg: [239, 246, 255] as [number, number, number], border: [59, 130, 246] as [number, number, number], text: [29, 78, 216] as [number, number, number] },
        { label: 'BOQ Distance (km)', value: (totals.boq / 1000).toFixed(2), bg: [236, 253, 245] as [number, number, number], border: [16, 185, 129] as [number, number, number], text: [4, 120, 87] as [number, number, number] },
        { label: 'T&D Distance (km)', value: (totals.td / 1000).toFixed(2), bg: [245, 243, 255] as [number, number, number], border: [139, 92, 246] as [number, number, number], text: [109, 40, 217] as [number, number, number] },
        { label: 'OFC Distance (km)', value: (totals.ofc / 1000).toFixed(2), bg: [255, 251, 235] as [number, number, number], border: [245, 158, 11] as [number, number, number], text: [180, 83, 9] as [number, number, number] },
        { label: 'JointChamber Count', value: String(totals.jointChambers), bg: [238, 242, 255] as [number, number, number], border: [99, 102, 241] as [number, number, number], text: [67, 56, 202] as [number, number, number] },
        { label: 'RouteIndicator Count', value: String(totals.routeIndicators), bg: [240, 253, 250] as [number, number, number], border: [20, 184, 166] as [number, number, number], text: [15, 118, 110] as [number, number, number] },
      ];

      cardData.forEach((card, i) => {
        const cx = 14 + i * (cardW + 4);
        doc.setFillColor(card.bg[0], card.bg[1], card.bg[2]);
        doc.setDrawColor(card.border[0], card.border[1], card.border[2]);
        doc.setLineWidth(0.4);
        doc.roundedRect(cx, yPos, cardW, 18, 2, 2, 'FD');
        doc.setTextColor(card.text[0], card.text[1], card.text[2]);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(card.value, cx + cardW / 2, yPos + 10, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text(card.label, cx + cardW / 2, yPos + 15.5, { align: 'center' });
      });

      yPos += 24;

      // ── Section title ──────────────────────────────────────────────────
      doc.setTextColor(15, 40, 80);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Link Details', 14, yPos);
      doc.setDrawColor(59, 130, 246);
      doc.setLineWidth(0.5);
      doc.line(14, yPos + 1.5, 14 + 50, yPos + 1.5);

      yPos += 6;

      // ── Table ──────────────────────────────────────────────────────────
      const tableRows = rows.map((row, idx) => [
        String(idx + 1),
        row.state_name || '-',
        row.district_name || '-',
        row.block_name || '-',
        row.firm_names || '-',
        row.link_name || '-',
        row.workType || '-',
        row.actual_distance_meters != null ? row.actual_distance_meters.toFixed(2) : '-',
        (row.total_distance_meters ?? 0).toFixed(2),
        row.otdr_length ? Number(row.otdr_length).toFixed(2) : '-',
        (row.ofc_distance_meters ?? 0).toFixed(2),
        row.joint_chambers || '-',
        row.route_indicators || '-',
      ]);

      autoTable(doc, {
        startY: yPos,
        head: [['#', 'State', 'District', 'Block','Vendor', 'Link (Start TO End)', 'Work Type', 'BOQ Distance(mt)', 'T&D Distance(mt)', 'OTDR Distance(mt)', 'OFC Distance(mt)', 'JointChamberCount', 'RouteIndicator Count']],
        body: tableRows,
        theme: 'grid',
        styles: {
          fontSize: 8,
          cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
          textColor: [30, 40, 60],
          lineColor: [210, 220, 235],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [239, 246, 255],
          textColor: [15, 40, 80],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'center',
          lineColor: [59, 130, 246],
          lineWidth: 0.2,
        },
        alternateRowStyles: { fillColor: [245, 249, 255] },
        columnStyles: {
          0: { halign: 'center', cellWidth: 8 },
          5: { halign: 'center' },
          6: { halign: 'center' },
          7: { halign: 'center' },
          8: { halign: 'center' },
          9: { halign: 'center' },
          10: { halign: 'center' },
          11: { halign: 'center' },
          12: { halign: 'center' },
        },
        didDrawPage: (hookData) => {
          const pg = hookData.pageNumber;
          const totalPages = (doc as any).internal.getNumberOfPages();
          doc.setFillColor(245, 247, 250);
          doc.rect(0, pageHeight - 10, pageWidth, 10, 'F');
          doc.setDrawColor(59, 130, 246);
          doc.setLineWidth(0.3);
          doc.line(0, pageHeight - 10, pageWidth, pageHeight - 10);
          doc.setTextColor(60, 80, 120);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.text('CONFIDENTIAL — For internal use only', 14, pageHeight - 4);
          doc.text(`Page ${pg} of ${totalPages}`, pageWidth - 14, pageHeight - 4, { align: 'right' });
        },
      });

      doc.save(`T&D_links_${now.toISOString().split('T')[0]}.pdf`);
    } catch (err) {
      console.error('PDF generation failed', err);
      toast.error('Failed to generate PDF.');
    } finally {
      onPdfLoadingChange?.(false);
      onPdf?.();
    }
  };

  useEffect(() => {
    if (!pdf) return;
    generatePDF();
  }, [pdf]);

  const columns: TableColumn<AcceptedLinkRow>[] = [
 
    {
      name: 'State',
      selector: (row) => row.state_name,
      sortable: true,
      wrap: true,
    },
    {
      name: 'District',
      selector: (row) => row.district_name,
      sortable: true,
      wrap: true,
    },
    {
      name: 'Block',
      selector: (row) => row.block_name,
      sortable: true,
      wrap: true,
    },
    {
      name:'Firm Name',
      selector:row=> row.firm_names,
      sortable:true,
      wrap:true,
      minWidth: '220px',
      cell: (row) => {
        const breakdown = row.vendor_breakdown ?? [];
        const isOpen = expandedFirmIds.has(row.id);
        return (
          <div className="flex flex-col w-full py-1">
            <div className="flex items-center gap-1">
              {breakdown.length > 0 && (
                <button
                  type="button"
                  onClick={() => toggleFirmExpand(row.id)}
                  className="p-0.5 rounded text-gray-500 hover:bg-gray-100 hover:text-blue-600"
                  title={isOpen ? 'Hide vendor details' : 'Show vendor details'}
                >
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
              )}
              <span>{row.firm_names || '-'}</span>
            </div>
            {isOpen && breakdown.length > 0 && (
              <div className="flex flex-col gap-1.5 mt-1.5 w-full">
                {breakdown.map((v, i) => (
                  <div key={`${v.firm_name}-${i}`} className="rounded border border-gray-200 bg-gray-50 px-2 py-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-800">{v.firm_name}</span>
                      <span className="rounded bg-blue-100 px-1.5 text-blue-700">{v.share_percent}%</span>
                    </div>
                    <div className="text-gray-600">T&D: {Number(v.bore_distance_meters ?? 0).toFixed(2)} m</div>
                    <div className="text-gray-600">OFC: {Number(v.ofc_distance_meters ?? 0).toFixed(2)} m</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
    {
      name: 'Link Name',
      selector: (row) => row.link_name,
      sortable: true,
      wrap: true,
      minWidth: '220px',
      cell: (row) => {
        const isMapLoading = progressMapLoadingId === row.id;
        return (
          <div className="flex items-center gap-1.5">
            <span>{row.link_name}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleProgressMap(row);
              }}
              disabled={isMapLoading}
              className="p-1 text-blue-600 hover:bg-blue-50 rounded disabled:opacity-50 shrink-0"
              title="Progress Map"
            >
              {isMapLoading ? (
                <span className="block w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              ) : (
                <MapIcon className="w-4 h-4" />
              )}
            </button>
          </div>
        );
      },
    },
    {
      name: 'Cable Type',
      selector: (row) => row.cable_type || '',
      sortable: true,
      minWidth: '150px',
      cell: (row) => {
        const value = row.cable_type || '';
        const className =
          value === 'Incremental'
            ? 'bg-green-100 text-green-800 border-green-200'
            : value === 'Proposed'
              ? 'bg-red-100 text-red-800 border-red-200'
              : 'bg-gray-100 text-gray-700 border-gray-200';

        if (!adminAccess) {
          return value ? (
            <span className={`px-2 py-1 text-xs font-medium rounded-full border ${className}`}>
              {value}
            </span>
          ) : (
            '-'
          );
        }

        return (
          <select
            value={value}
            disabled={cableTypeUpdatingId === row.id}
            onChange={(e) => handleCableTypeUpdate(row, e.target.value)}
            className={`text-xs font-semibold rounded-full px-2 py-1 border outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
          >
            {!value && <option value="">Select</option>}
            <option value="Incremental">Incremental</option>
            <option value="Proposed">Proposed</option>
          </select>
        );
      },
    },
    {
      name: 'Work Type',
      selector: (row) => row.workType || '',
      sortable: true,
      wrap: true,
      minWidth: '160px',
      cell: (row) => (
        <span title={row.workType || '-'}>{row.workType || '-'}</span>
      ),
    },
    {
      name: 'Survey Count',
      selector: (row) => row.survey_count,
      sortable: true,
    },
     {
      name: 'BOQ Distance (m)',
      minWidth: '170px',
      cell: (row) => {
        if (adminAccess && editingId === row.id) {
          const isSaving = savingId === row.id;
          return (
            <div className="flex items-center gap-1">
              <input
                type="number"
                autoFocus
                value={editValue}
                disabled={isSaving}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveEdit(row);
                  if (e.key === 'Escape') cancelEdit();
                }}
                className="w-20 px-2 py-1 text-sm border border-gray-300 rounded outline-none focus:border-blue-400 disabled:opacity-50"
              />
              <button
                onClick={() => saveEdit(row)}
                disabled={isSaving}
                className="p-1 text-green-600 hover:bg-green-50 rounded disabled:opacity-50"
                title="Save"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={cancelEdit}
                disabled={isSaving}
                className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-50"
                title="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        }
        return (
          <div className="flex items-center gap-2">
            <span>
              {row.actual_distance_meters != null
                ? row.actual_distance_meters.toFixed(2)
                : '-'}
            </span>
            {adminAccess && (
              <button
                onClick={() => startEdit(row)}
                className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                title="Edit actual distance"
              >
                <PenIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      },
    },
    {
      name: 'T&D Distance (m)',
      selector: (row) => row.total_distance_meters ?? 0,
      sortable: true,
      cell: (row) => (row.total_distance_meters ?? 0).toFixed(2),
    },
    {
      name :'BOQ - T&D Distance Difference (mt)',
      selector:(row)=>row.distance_diff_meters ?? 0,
      sortable: true,
      cell: (row) =>(row.distance_diff_meters ?? 0).toFixed(2) ,

    },
    {
      name: 'Completion %',
      selector: (row) => row.completion_percent ?? 0,
      sortable: true,
      cell: (row) =>
        row.completion_percent != null ? `${row.completion_percent}%` : '-',
    },
    {
      name :'OTDR Distance(mt)',
      minWidth: '170px',
      selector:(row)=>row.otdr_length ?? 0,
      sortable: true,
      cell: (row) => {
        if (adminAccess && editingOtdrId === row.id) {
          const isSaving = savingOtdrId === row.id;
          return (
            <div className="flex items-center gap-1">
              <input
                type="number"
                autoFocus
                value={otdrEditValue}
                disabled={isSaving}
                onChange={(e) => setOtdrEditValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveOtdrEdit(row);
                  if (e.key === 'Escape') cancelOtdrEdit();
                }}
                className="w-20 px-2 py-1 text-sm border border-gray-300 rounded outline-none focus:border-blue-400 disabled:opacity-50"
              />
              <button
                onClick={() => saveOtdrEdit(row)}
                disabled={isSaving}
                className="p-1 text-green-600 hover:bg-green-50 rounded disabled:opacity-50"
                title="Save"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={cancelOtdrEdit}
                disabled={isSaving}
                className="p-1 text-gray-500 hover:bg-gray-100 rounded disabled:opacity-50"
                title="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        }
        return (
          <div className="flex items-center gap-2">
            <span>{(Number(row.otdr_length) || 0).toFixed(2)}</span>
            {adminAccess && (
              <button
                onClick={() => startOtdrEdit(row)}
                className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                title="Edit OTDR distance"
              >
                <PenIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      },
    },
      {
      name: 'T & D Status',
      selector: (row) => row.status,
      sortable: true,
      cell: (row) => {
        const status = row.status as 0 | 1 ;
        const statusConfig = {
          0: { label: 'Pending', className: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
          1: { label: 'Completed', className: 'bg-green-100 text-green-800 border-green-200' },
        };
        const config = statusConfig[status] || {
          label: 'Unknown',
          className: 'bg-gray-100 text-gray-800 border-gray-200',
        };

        if (!adminAccess) {
          return (
            <span
              className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${config.className}`}
            >
              {config.label}
            </span>
          );
        }

        const isUpdating = statusUpdatingId === row.id;

        return (
          <select
            value={status}
              disabled={isUpdating}
            onChange={(e) =>
              handleStatusChange(row, 'status', Number(e.target.value))
              }
            className={`text-xs font-semibold rounded-full px-2 py-1 border outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${config.className}`}
          >
            <option value={0}>Pending</option>
            <option value={1}>Completed</option>
          </select>
        );
      },
    },
    {
      name :'OFC/Blowing Distance',
      selector:(row)=>row.ofc_distance_meters ?? 0,
     sortable: true,
      cell: (row) =>(row.ofc_distance_meters ?? 0).toFixed(2),
    },
    {
      name :'T&D - OFC Distance Difference(mt)',
      selector:(row)=>row.ofc_distance_diff_meters ?? 0,
      sortable: true,
      cell: (row) =>(row.ofc_distance_diff_meters ?? 0).toFixed(2),

    },
   {
      name: 'OFC Completion %',
      selector: (row) => 0,
      sortable: true,
      cell: (row) =>
        '-',
    },
      {
      name: 'OFC Status',
      selector: (row) => row.ofc_status,
      sortable: true,
      cell: (row) => {
        const status = row.ofc_status as 0 | 1 ;
        const statusConfig = {
          0: { label: 'Pending', className: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
          1: { label: 'Completed', className: 'bg-green-100 text-green-800 border-green-200' },
        };
        const config = statusConfig[status] || {
          label: 'Unknown',
          className: 'bg-gray-100 text-gray-800 border-gray-200',
        };

        if (!adminAccess) {
          return (
            <span
              className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${config.className}`}
            >
              {config.label}
            </span>
          );
        }

        const isUpdating = statusUpdatingId === row.id;

        return (
          <select
            value={status}
              disabled={isUpdating}
            onChange={(e) =>
              handleStatusChange(row, 'ofc_status', Number(e.target.value))
              }
            className={`text-xs font-semibold rounded-full px-2 py-1 border outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${config.className}`}
          >
            <option value={0}>Pending</option>
            <option value={1}>Completed</option>
          </select>
        );
      },
    },
    {
      name :'JointChamber Count',
      selector:(row)=> row.joint_chambers || '-',
     sortable: true,
      cell: (row) => row.joint_chambers|| '-',
    },
    {
      name :'RouteIndicator Count',
      selector:(row)=> row.route_indicators || '-',
     sortable: true,
      cell: (row) => row.route_indicators|| '-',
    },
    ...QC_STATUS_KEYS.map((key) => ({
      name: QC_STATUS_LABELS[key],
      selector: (row: AcceptedLinkRow) => row[key] || '',
      sortable: true,
      minWidth: '190px',
      cell: (row: AcceptedLinkRow) => renderQcStatusCell(row, key),
    })),
    {
      name: 'Updated',
      selector: (row) => row.updated_at,
      sortable: true,
      maxWidth: '160px',
      cell: (row) => moment(row.updated_at).format('DD/MM/YYYY, hh:mm A'),
    },
    ...(adminAccess
      ? [
          {
            name: 'Actions',
            cell: (row: AcceptedLinkRow) => {
              const isDeleting = deletingId === row.id;
              return (
                <button
                  onClick={() => handleDeleteLink(row)}
                  disabled={isDeleting}
                  className="p-1 text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
                  title="Delete link"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              );
            },
            ignoreRowClick: true,
            allowOverflow: true,
            button: true,
            width: '80px',
          } as TableColumn<AcceptedLinkRow>,
        ]
      : []),
  ];

  if (error) {
    return (
      <div
        className="p-4 mb-4 text-sm text-red-700 bg-red-100 rounded-lg"
        role="alert"
      >
        <span className="font-medium">Error loading data:</span> {error}
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="bg-white rounded-xl shadow-lg border border-gray-100">
        {data.length === 0 && !loading ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No accepted links found
            </h3>
            <p className="text-gray-500">
              {globalsearch
                ? 'Try adjusting your search or filter criteria.'
                : 'There are no accepted links available.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              data={data}
              pagination
              paginationServer
              paginationTotalRows={totalRows}
              paginationPerPage={perPage}
              paginationRowsPerPageOptions={[10, 25, 50, 100,150,200,250,300,400,500]}
              highlightOnHover
              pointerOnHover
              responsive
              customStyles={customStyles}
              noHeader
              onChangePage={(p) => setPage(p)}
              onChangeRowsPerPage={(newPerPage) => {
                setPerPage(newPerPage);
                setPage(1);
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
      </div>
      <ToastContainer />
    </div>
  );
};

export default AcceptedLinks;
