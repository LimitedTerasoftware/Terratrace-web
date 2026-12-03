import axios from 'axios';
import { Firm } from '../../types/firm';
import {
  APIResponseLiveMachine,
  LiveMachines,
  MachineDataApiResponse,
  UGConstructionSurveyData,
  UpdateSurveyPayload,
} from '../../types/survey';
import {
  ApiResponse,
  MachineDetailsResponse,
  MachineLinkStatsResponse,
  MachineListApiResponse,
} from '../../types/machine';
import { useCallback, useEffect, useState } from 'react';
import { Activity, ApiResponseMachine, FilterState } from '../../types/survey';
import { EditPayload } from '../../types/aerial-survey';
import {
  BlockChecklistResponse,
  RouterData,
  RackResponse,
  ATRouterData,
  ATBlockListResponse,
  ATRouterBlockListResponse,
} from '../../types/block-router-checklist';
import { getAuthHeaders } from '../../utils/accessControl';
import {
  ConstructionApiResponse,
  DesktopPlanningApiResponse,
} from '../../types/kmz';

const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;

export const getFirms = async (): Promise<Firm[]> => {
  try {
    const resp = await axios.get(`${TraceBASEURL}/get-all-firms`);
    if (resp.status === 200 || resp.status === 201) {
      return resp.data.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const fetchMachineData = async (
  machineId: string,
  fromDate?: string,
  toDate?: string,
): Promise<MachineDataApiResponse> => {
  try {
    let url = `${TraceBASEURL}/get-daily-distances?machine_id=${machineId}`;

    if (fromDate) {
      url += `&from_date=${fromDate}`;
    }

    if (toDate) {
      url += `&to_date=${toDate}`;
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data: MachineDataApiResponse = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching machine data:', error);
    throw error;
  }
};

export const getMachineOptions = async (firm_id?: string) => {
  try {
    const resp = await axios.get(`${TraceBASEURL}/get-all-machines`, {
      params: { firm_id: firm_id },
    });
    if (resp.status === 200 || resp.status === 201) {
      return resp.data.machines;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
};

export const getMachinePerformance = () => {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (filters: FilterState) => {
    setLoading(true);
    setError(null);

    try {
      const url = `${TraceBASEURL}/machine-monthly-amount?machine_id=${filters.machineId}&month=${filters.month}&year=${filters.year}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result: ApiResponse = await response.json();

      if (!result.status) {
        throw new Error('API returned error status');
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'An error occurred while fetching data',
      );
      console.error('API Error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return { data, loading, error, fetchData };
};

export const useActivities = (
  selectedState: string | null,
  selectedDistrict: string | null,
  selectedBlock: string | null,
  Machine: string | null,
) => {
  const [activities, setActivities] = useState<LiveMachines[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;
  const [machineData, setMachineData] = useState<{
    [key: string]: {
      machine_id: number;
      registration_number: string;
      authorised_person: string;
      activities: Activity[];
    };
  }>();

  const fetchActivities = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();

      if (selectedState) params.append('state_id', selectedState);
      if (selectedDistrict) params.append('district_id', selectedDistrict);
      if (selectedBlock) params.append('block_id', selectedBlock);
      if (Machine) params.append('machine_id', Machine);

      const response = await fetch(
        `${TraceBASEURL}/get-depth-record?${params.toString()}`,
      );
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: APIResponseLiveMachine = await response.json();

      if (data.status && data.data) {
        // const allActivities: Activity[] = [];
        // Object.values(data.latestActivities).forEach((machineInfo) => {
        //   if (machineInfo.activities && machineInfo.activities.length > 0) {
        //     allActivities.push(...machineInfo.activities);
        //   }
        // });

        setTotalCount(data.data.length);
        setActivities(data.data);
        // setMachineData(data.latestActivities);
      } else {
        setActivities([]);
        setMachineData({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setActivities([]);
      setMachineData({});
    } finally {
      setIsLoading(false);
    }
  }, [selectedState, selectedDistrict, selectedBlock, Machine]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // Auto refresh every 30 seconds
  // useEffect(() => {
  //   const interval = setInterval(() => {
  //     fetchActivities();
  //   }, 30000);

  //   return () => clearInterval(interval);
  // }, [fetchActivities]);

  return {
    activities,
    machineData,
    totalCount,
    isLoading,
    error,
    refetch: fetchActivities,
  };
};

export const getStateData = async (headers?: Record<string, string>) => {
  try {
    const resp = await axios.get(`${TraceBASEURL}/states`, {
      headers: headers ?? getAuthHeaders(),
    });
    if (resp.status === 200 || resp.status === 201) {
      return resp.data.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    throw error;
  }
};

export const getDistrictData = async (
  selectedState: string | null,
  headers?: Record<string, string>,
) => {
  try {
    const resp = await axios.get(
      `${TraceBASEURL}/districtsdata?state_code=${selectedState}`,
      { headers: headers ?? getAuthHeaders() },
    );
    if (resp.status === 200 || resp.status === 201) {
      return resp.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    throw error;
  }
};

export const getBlockData = async (
  selectedDistrict: string | null,
  headers?: Record<string, string>,
) => {
  try {
    const resp = await axios.get(
      `${TraceBASEURL}/blocksdata?district_code=${selectedDistrict}`,
      { headers: headers ?? getAuthHeaders() },
    );
    if (resp.status === 200 || resp.status === 201) {
      return resp.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    throw error;
  }
};

export const getGpData = async (
  page: number = 1,
  st_code: string,
  dt_code: string,
  blk_code: string,
) => {
  try {
    const params: any = {};
    if (page) params.page = page;
    if (st_code) params.st_code = st_code;
    if (dt_code) params.dt_code = dt_code;
    if (blk_code) params.blk_code = blk_code;

    const resp = await axios.get(`${TraceBASEURL}/gpslist`, { params });
    if (resp.status === 200 || resp.status === 201) {
      return resp.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    throw error;
  }
};

export interface GPChecklistData {
  id: number;
  state_id: number;
  district_id: number;
  block_id: number;
  gp_id: string;
  gp_name: string;
  latitude: string;
  longitude: string;
  site_images: string;
  building_images: string;
  building_type: string;
  user_id: string | null;
  status: number;
  created_at: string;
  updated_at: string;
}
export interface Pagination {
  currentPage: number;
  limit: number;
  totalPages: number;
  totalRows: number;
}
export interface GPChecklistResponse {
  status: boolean;
  message: string;
  data: GPChecklistData[];
  pagination: Pagination;
}

export const getChecklistData = async (filters: {
  state_id?: string;
  district_id?: string;
  block_id?: string;
  gp_id?: string;
  from_date?: string;
  to_date?: string;
  search?: string;
  page?: number;
  per_page?: number;
}): Promise<GPChecklistResponse> => {
  try {
    const params = new URLSearchParams();
    if (filters.state_id) params.append('state_id', filters.state_id);
    if (filters.district_id) params.append('district_id', filters.district_id);
    if (filters.block_id) params.append('block_id', filters.block_id);
    if (filters.gp_id) params.append('gp_id', filters.gp_id);
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.per_page)
      params.append('per_page', filters.per_page.toString());

    const queryString = params.toString();
    const urlSuffix = queryString ? `?${queryString}` : '';

    const resp = await axios.get(`${TraceBASEURL}/get-checklist${urlSuffix}`);
    if (resp.status === 200 || resp.status === 201) {
      return resp.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    console.error('Error fetching checklist data:', error);
    throw error;
  }
};

export interface ChecklistItem {
  id: number;
  gp_main_id: number;
  gp_id: string | null;
  form_type: string;
  item_name: string;
  status: number;
  images: string | null;
  remark: string | null;
  item_type: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChecklistMain {
  id: number;
  state_id: number;
  district_id: number;
  block_id: number;
  gp_id: string;
  gp_name: string;
  latitude: string;
  longitude: string;
  site_images: string;
  building_images: string;
  building_type: string;
  user_id: string | null;
  status: number;
  created_at: string;
  updated_at: string;
  state_name: string;
  district_name: string;
  block_name: string;
}

export interface GPChecklistPreviewResponse {
  status: boolean;
  message: string;
  data: {
    main: ChecklistMain;
    items: ChecklistItem[];
  };
}

export const getChecklistPreview = async (
  gpMainId: number,
): Promise<GPChecklistPreviewResponse> => {
  try {
    const resp = await axios.get(
      `${TraceBASEURL}/get-checklist-preview?gp_main_id=${gpMainId}`,
    );
    if (resp.status === 200 || resp.status === 201) {
      return resp.data;
    } else {
      throw new Error(`HTTP error! status: ${resp.status}`);
    }
  } catch (error) {
    console.error('Error fetching checklist preview:', error);
    throw error;
  }
};

export const updateChecklistItem = async (
  itemId: number,
  data: {
    status?: number;
    images?: string[];
    remark?: string;
    item_type?: string;
  },
): Promise<any> => {
  try {
    const resp = await axios.put(`${TraceBASEURL}/update-checklist-item`, {
      item_id: itemId,
      ...data,
    });
    return resp.data;
  } catch (error) {
    console.error('Error updating checklist item:', error);
    throw error;
  }
};

export const updateChecklistItems = async (
  gpMainId: number,
  items: Array<{
    id?: number;
    form_type: string;
    item_name: string;
    item_type?: string;
    status: number;
    images?: string[];
    remark?: string;
  }>,
): Promise<any> => {
  try {
    const resp = await axios.post(`${TraceBASEURL}/update-checklist-items`, {
      gp_main_id: gpMainId,
      items,
    });

    return resp.data;
  } catch (error) {
    console.error('Error updating checklist items:', error);
    throw error;
  }
};

export const updateAerialData = async (payload: EditPayload): Promise<any> => {
  try {
    const response = await fetch(`${TraceBASEURL}/aerial/update-by-type`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Update failed: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error updating aerial data:', error);
    throw error;
  }
};

export const machineApi = {
  getMachineDetails: async (
    stateId?: string,
  ): Promise<MachineDetailsResponse> => {
    const params = new URLSearchParams();
    if (stateId) {
      params.append('state_id', stateId);
    }
    const queryString = params.toString();
    const url = queryString
      ? `${TraceBASEURL}/api/getMachineDetails?${queryString}`
      : `${TraceBASEURL}/api/getMachineDetails`;
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error('Failed to fetch machine details');
    }
    return response.json();
  },

  getMachineLinkStats: async (
    machineId: number,
    firmid?: string,
    stateId?: string,
    districtId?: string,
    blockId?: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<MachineLinkStatsResponse> => {
    const params = new URLSearchParams({
      machine_id: machineId?.toString() || '',
      state_id: stateId?.toString() || '',
      district_id: districtId?.toString() || '',
      block_id: blockId?.toString() || '',
      from_date: fromDate || '',
      to_date: toDate || '',
      firm_id: firmid || '',
    });

    const response = await fetch(
      `${TraceBASEURL}/api/machine-link-stats?${params}`,
      { headers: getAuthHeaders() },
    );
    if (!response.ok) {
      throw new Error('Failed to fetch machine link stats');
    }
    return response.json();
  },

  getFirmDistanceStats: async (
    stateId?: string,
    districtId?: string,
    blockId?: string,
    fromDate?: string,
    toDate?: string,
    search?: string,
    firmId?: string,
    workType?: string,
    Type?:string,
  ): Promise<MachineDetailsResponse> => {
    const params = new URLSearchParams();
    if (stateId) {
      params.append('state_id', stateId);
    }
    if (districtId) {
      params.append('district_id', districtId);
    }
    if (blockId) {
      params.append('block_id', blockId);
    }
    if (fromDate) {
      params.append('from_date', fromDate);
    }
    if (toDate) {
      params.append('to_date', toDate);
    }
    if (search) {
      params.append('search', search);
    }
    if (firmId) {
      params.append('firm_id', firmId);
    }
    if (workType) {
      params.append('workType', workType);
    }
    if(Type){
        params.append('Type', Type);
    }
    const queryString = params.toString();
    const url = queryString
      ? `${TraceBASEURL}/api/getFirmDistanceStats?${queryString}`
      : `${TraceBASEURL}/api/getFirmDistanceStats`;
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error('Failed to fetch firm distance stats');
    }
    return response.json();
  },

  getMachineBlockKML: async (
    blockId?: string,
    machineId?: string,
    stateId?: string,
    districtId?: string,
  ) => {
    const params = new URLSearchParams();
    if (blockId) params.append('block_id', blockId);
    if (machineId) params.append('machine_id', machineId);
    if (stateId) params.append('state_id', stateId);
    if (districtId) params.append('district_id', districtId);
    const queryString = params.toString();
    const url = queryString
      ? `${TraceBASEURL}/api/getMachineBlockKML?${queryString}`
      : `${TraceBASEURL}/api/getMachineBlockKML`;
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error('Failed to fetch machine block KML');
    }
    return response.json();
  },

  getConstructionPath: async (
    blockId?: string,
    machineId?: string,
    stateId?: string,
    districtId?: string,
  ) => {
    const params = new URLSearchParams();
    if (blockId) params.append('blockId', blockId);
    if (machineId) params.append('machineId', machineId);
    if (stateId) params.append('stateId', stateId);
    if (districtId) params.append('districtId', districtId);
    const queryString = params.toString();
    const url = queryString
      ? `${TraceBASEURL}/api/getConstructionPath?${queryString}`
      : `${TraceBASEURL}/api/getConstructionPath`;
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error('Failed to fetch construction path');
    }
    return response.json();
  },

  getKmTrend: async (
    stateId?: string,
    districtId?: string,
    blockId?: string,
    fromDate?: string,
    toDate?: string,
    firmId?: string,
    workType?: string,
  ): Promise<{
    status: boolean;
    summary: {
      total_km: string;
      total_days: string;
      average_km_per_day: string;
    };
    data: Array<{ date: string; daily_km: string; cumulative_km: string }>;
  }> => {
    const params = new URLSearchParams();
    if (stateId) params.append('state_id', stateId);
    if (districtId) params.append('district_id', districtId);
    if (blockId) params.append('block_id', blockId);
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);
    if (firmId) params.append('firm_id', firmId);
    if (workType) params.append('workType', workType);
    const queryString = params.toString();
    const url = queryString
      ? `${TraceBASEURL}/api/km-trend?${queryString}`
      : `${TraceBASEURL}/api/km-trend`;
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error('Failed to fetch km trend');
    }
    return response.json();
  },

  getIssues: async (
    stateId?: string,
    districtId?: string,
    blockId?: string,
    fromDate?: string,
    toDate?: string,
    firmId?: string,
    issueType?: string,
    status?: string,
  ): Promise<{
    status: boolean;
    summary: {
      total: number;
      critical: number;
      warning: number;
      missing: number;
      depth_compliance: string;
      invalid_coords: number;
    };
    data: Array<{
      issue_type: string;
      category: string;
      severity: string;
      survey_id: number;
      point_id: number;
      depth: string;
      location: string;
      vendor: string;
      machine: string;
      timestamp: string;
      status: string;
    }>;
  }> => {
    const params = new URLSearchParams();
    if (stateId) params.append('state_id', stateId);
    if (districtId) params.append('district_id', districtId);
    if (blockId) params.append('block_id', blockId);
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);
    if (firmId) params.append('firm_id', firmId);
    if (issueType) params.append('category', issueType);
    if (status) params.append('status', status);
    const queryString = params.toString();
    const url = queryString
      ? `${TraceBASEURL}/api/get-issues?${queryString}`
      : `${TraceBASEURL}/api/get-issues`;
    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error('Failed to fetch issues');
    }
    return response.json();
  },

  updateIssueStatus: async (payload: {
    survey_id: number;
    point_id?: number;
    category: string;
    issue_type: string;
    status: string;
    remarks: string;
  }): Promise<{ status: boolean; message?: string }> => {
    const response = await fetch(`${TraceBASEURL}/api/update-status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error('Failed to update issue status');
    }
    return response.json();
  },
};

export interface ReorderItem {
  id: number;
  order_index: number;
}

export const reorderSurvey = async (
  surveyId: number,
  reorderedData: ReorderItem[],
): Promise<any> => {
  try {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');

    const resp = await axios.post(`${TraceBASEURL}/reorder-survey`, {
      survey_id: surveyId,
      reorderedData,
      user_id:userData.id,
      user_name:userData.name
    });
    return resp.data;
  } catch (error) {
    console.error('Error reordering survey:', error);
    throw error;
  }
};

export interface PoleReorderItem {
  row_id: number;
  order_index: number;
}

export interface AddImageWatermarkPayload {
  imagePath: string;
  latitude: string | number;
  longitude: string | number;
  linkName?: string;
  createdTime?: string;
}

const toCoordinate = (value: string | number) => {
  const num = Number(value);
  return value !== '' && Number.isFinite(num) ? num : value;
};

export const addImageWatermark = async (
  payload: AddImageWatermarkPayload | AddImageWatermarkPayload[],
): Promise<any> => {
  const images = (Array.isArray(payload) ? payload : [payload]).map((img) => ({
    ...img,
    latitude: toCoordinate(img.latitude),
    longitude: toCoordinate(img.longitude),
  }));
  try {
    const resp = await axios.post(`${TraceBASEURL}/add-single-watermark`, {
      images,
    });
    return resp.data;
  } catch (error) {
    console.error('Error adding watermark:', error);
    throw error;
  }
};

export const watermarkConstruction = async (surveyId: number): Promise<any> => {
  try {
    const resp = await axios.post(`${TraceBASEURL}/watermark-construction`, {
      survey_id: surveyId,
    });
    return resp.data;
  } catch (error) {
    console.error('Error watermarking construction:', error);
    throw error;
  }
};

export const removeWatermark = async (
  imagePaths: string | string[],
): Promise<any> => {
  try {
    const resp = await axios.post(`${TraceBASEURL}/remove-watermark`, {
      imagePaths: Array.isArray(imagePaths) ? imagePaths : [imagePaths],
    });
    return resp.data;
  } catch (error) {
    console.error('Error removing watermark:', error);
    throw error;
  }
};

export const reorderPoleSurvey = async (
  surveyId: number,
  order: PoleReorderItem[],
): Promise<any> => {
  try {
    const resp = await axios.post(`${TraceBASEURL}/poles/reorder-survey`, {
      survey_id: surveyId,
      order,
    });
    return resp.data;
  } catch (error) {
    console.error('Error reordering pole survey:', error);
    throw error;
  }
};

export const movePolesSurvey = async (
  surveyId: number,
  poleStringingIds: number[],
  location: {
    state_id: number;
    district_id: number;
    block_id: number;
    startLocation: number;
    endLocation: number;
  },
): Promise<any> => {
  try {
    const resp = await axios.post(`${TraceBASEURL}/move-poles-survey`, {
      survey_id: surveyId,
      pole_stringing_ids: poleStringingIds,
      state_id: location.state_id,
      district_id: location.district_id,
      block_id: location.block_id,
      startLocation: location.startLocation,
      endLocation: location.endLocation,
    });
    return resp.data;
  } catch (error) {
    console.error('Error splitting pole survey:', error);
    throw error;
  }
};

export const getRFMSData = async (blockId: string): Promise<RouterData> => {
  try {
    const resp = await axios.get(`${TraceBASEURL}/get-rfms-data/${blockId}`);
    return resp.data;
  } catch (error) {
    console.error('Error fetching RFMS data:', error);
    throw error;
  }
};

export const getBlockRouterData = async (
  blockId: string,
): Promise<RouterData> => {
  try {
    const resp = await axios.get(
      `${TraceBASEURL}/get-blockrouter-data/${blockId}`,
    );
    return resp.data;
  } catch (error) {
    console.error('Error fetching Block Router data:', error);
    throw error;
  }
};
export const getBlockRackData = async (
  blockId: string,
): Promise<RackResponse> => {
  try {
    const resp = await axios.get(
      `${TraceBASEURL}/get-smartrack-data/${blockId}`,
    );
    return resp.data;
  } catch (error) {
    throw error;
  }
};

export const getATBlockRackData = async (
  blockId: string,
): Promise<RouterData> => {
  try {
    const resp = await axios.get(`${TraceBASEURL}/block-rack-at/${blockId}`);
    return resp.data;
  } catch (error) {
    throw error;
  }
};

export const getATBlockRouterData = async (
  blockId: string,
): Promise<ATRouterData> => {
  try {
    const resp = await axios.get(
      `${TraceBASEURL}/block-checklist-router/${blockId}`,
    );
    return resp.data;
  } catch (error) {
    throw error;
  }
};
export const getBlocksChecklist = async (filters: {
  state_id?: string;
  district_id?: string;
  block_id?: string;
  from_date?: string;
  to_date?: string;
  search?: string;
  page?: number;
  per_page?: number;
  status?: number;
}): Promise<BlockChecklistResponse> => {
  try {
    const params = new URLSearchParams();
    if (filters.state_id) params.append('state_id', filters.state_id);
    if (filters.district_id) params.append('district_id', filters.district_id);
    if (filters.block_id) params.append('block_id', filters.block_id);
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.search) params.append('search', filters.search);
    if (filters.status) params.append('status', filters.status.toString());
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.per_page)
      params.append('per_page', filters.per_page.toString());
    const queryString = params.toString();
    const urlSuffix = queryString ? `?${queryString}` : '';

    const resp = await axios.get(
      `${TraceBASEURL}/get-blocks-checklist${urlSuffix}`,
    );
    return resp.data;
  } catch (error) {
    console.error('Error fetching blocks checklist:', error);
    throw error;
  }
};

export const getATBlocksList = async (filters: {
  state_id?: string;
  district_id?: string;
  block_id?: string;
  from_date?: string;
  to_date?: string;
  search?: string;
  page?: number;
  per_page?: number;
}): Promise<ATBlockListResponse> => {
  try {
    const params = new URLSearchParams();
    if (filters.state_id) params.append('state_id', filters.state_id);
    if (filters.district_id) params.append('district_id', filters.district_id);
    if (filters.block_id) params.append('block_id', filters.block_id);
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.per_page)
      params.append('per_page', filters.per_page.toString());
    const queryString = params.toString();
    const urlSuffix = queryString ? `?${queryString}` : '';

    const resp = await axios.get(
      `${TraceBASEURL}/get-blocks-Atlist${urlSuffix}`,
    );
    return resp.data;
  } catch (error) {
    console.error('Error fetching AT blocks list:', error);
    throw error;
  }
};

export const getATBlockRouterList = async (filters: {
  state_id?: string;
  district_id?: string;
  block_id?: string;
  from_date?: string;
  to_date?: string;
  search?: string;
  page?: number;
  per_page?: number;
}): Promise<ATRouterBlockListResponse> => {
  try {
    const params = new URLSearchParams();
    if (filters.state_id) params.append('state_id', filters.state_id);
    if (filters.district_id) params.append('district_id', filters.district_id);
    if (filters.block_id) params.append('block_id', filters.block_id);
    if (filters.from_date) params.append('from_date', filters.from_date);
    if (filters.to_date) params.append('to_date', filters.to_date);
    if (filters.search) params.append('search', filters.search);
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.per_page)
      params.append('per_page', filters.per_page.toString());
    const queryString = params.toString();
    const urlSuffix = queryString ? `?${queryString}` : '';

    const resp = await axios.get(
      `${TraceBASEURL}/block-checklist-router${urlSuffix}`,
    );
    return resp.data;
  } catch (error) {
    console.error('Error fetching AT block router list:', error);
    throw error;
  }
};
export const updateSurvey = async (payload: UpdateSurveyPayload) => {
  const response = await axios.post(`${TraceBASEURL}/survey/update`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  return response.data;
};

export interface DistrictSummaryResponse {
  status: boolean;
  page: number;
  limit: number;
  totalDistricts: number;
  totalPages: number;
  data: Array<{
    District: string;
    total_blocks?: number;
    total_gps?: number;
    installed: number;
    ACCEPT: number;
    REJECT: number;
    PENDING: number;
  }>;
}

export const getBlockSummary = async (params: {
  page?: number;
  limit?: number;
  state_code?: string;
  district_code?: string;
  from_date?: string;
  to_date?: string;
}): Promise<DistrictSummaryResponse> => {
  try {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.state_code) queryParams.append('state_code', params.state_code);
    if (params.district_code)
      queryParams.append('district_code', params.district_code);
    if (params.from_date) queryParams.append('from_date', params.from_date);

    if (params.to_date) queryParams.append('to_date', params.to_date);

    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-block-summary?${queryString}`
      : `${TraceBASEURL}/get-block-summary`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Failed to fetch block summary');
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching block summary:', error);
    throw error;
  }
};

export const getGPSummary = async (params: {
  page?: number;
  limit?: number;
  state_code?: string;
  district_code?: string;
  from_date?: string;
  to_date?: string;
}): Promise<DistrictSummaryResponse> => {
  try {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.state_code) queryParams.append('state_code', params.state_code);
    if (params.district_code)
      queryParams.append('district_code', params.district_code);
    if (params.from_date) queryParams.append('from_date', params.from_date);

    if (params.to_date) queryParams.append('to_date', params.to_date);

    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-gp-summary?${queryString}`
      : `${TraceBASEURL}/get-gp-summary`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('Failed to fetch GP summary');
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching GP summary:', error);
    throw error;
  }
};

export interface Remark {
  id: number;
  user_id: number;
  user_name: string;
  type: string;
  remarks: string;
  created_at: string;
  updated_at: string;
  name: string;
  survey_id: number;
}

export interface RemarksHistoryResponse {
  status: boolean;
  total: number;
  limit: number;
  offset: number;
  data: Remark[];
}

export interface PoleDashboardResponse {
  status: boolean;
  filters: {
    state_id: string;
    district_id: string;
    block_id: string;
  };
  data: {
    total_poles: number;
    new_poles: number;
    existing_poles: number;
    pending_poles?: number;
    accepted_poles?: number;
    rejected_poles?: number;
    total_distance_km: number;
    total_distance_3d_km?: number;
    poles_missing_3d?: number;
    new_poles_distance_km: number;
    existing_poles_distance_km: number;
    completion_rate: number;
    new_poles_by_muff_type: {
      Muff: number;
      Mold: number;
      Unknown: number;
      [key: string]: number;
    };
  };
}

export const getPoleDashboard = async (params: {
  state_id?: string;
  district_id?: string;
  block_id?: string;
  from_date?: string | null;
  to_date?: string | null;
  start?:string|null;
  end?:string|null;
}): Promise<PoleDashboardResponse> => {
  try {
    const queryParams = new URLSearchParams();
    if (params.state_id) queryParams.append('state_id', params.state_id);
    if (params.district_id)
      queryParams.append('district_id', params.district_id);
    if (params.block_id) queryParams.append('block_id', params.block_id);
    if (params.from_date) queryParams.append('from_date', params.from_date);
    if (params.to_date) queryParams.append('to_date', params.to_date);
    if(params.start) queryParams.append('start',params.start);
    if(params.end) queryParams.append('end',params.end);


    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-pole-dashboard?${queryString}`
      : `${TraceBASEURL}/get-pole-dashboard`;

    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching pole dashboard:', error);
    throw error;
  }
};

export interface AcceptedPolesResponse {
  status: boolean;
  total_records: number;
  data: {
    id: number;
    survey_id: number;
    pole_type: string;
    latitude: number;
    longitude: number;
    distance: number;
    created_at: string;
    state_id: number;
    district_id: number;
    block_id: number;
    startLocation: number;
    endLocation: number;
    is_active: number;
    construction_type: string;
    state_name: string;
    district_name: string;
    block_name: string;
    block_code: number;
  }[];
}

export const getAcceptedPoles = async (params: Record<string, string | number | undefined>): Promise<AcceptedPolesResponse> => {
  try {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, value.toString());
      }
    });

    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-accepted-poles?${queryString}`
      : `${TraceBASEURL}/get-accepted-poles`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching accepted poles:', error);
    throw error;
  }
};

export interface OverallConstructionPoint {
  point_id: number;
  eventType: string;
  depth: number | null;
  coordinates: [number, number]; // [longitude, latitude]
}

export interface OverallConstructionSurvey {
  survey_id: number;
  machine_id: string;
  distance?: number;
  coordinates: OverallConstructionPoint[];
}

export interface OverallConstructionBlock {
  state_id: number;
  district_id: number;
  block_id: number;
  state_name: string;
  district_name: string;
  block_name: string;
  surveys: OverallConstructionSurvey[];
}

export interface OverallConstructionResponse {
  status: boolean;
  total_blocks: number;
  data: OverallConstructionBlock[];
}

export const getOverallConstruction = async (params: {
  stateId?: string;
  district_id?: string;
  block_id?: string;
}): Promise<OverallConstructionResponse> => {
  try {
    const queryParams = new URLSearchParams();
    if (params.stateId) queryParams.append('stateId', params.stateId);
    if (params.district_id)
      queryParams.append('district_id', params.district_id);
    if (params.block_id) queryParams.append('block_id', params.block_id);

    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-overall-costruction?${queryString}`
      : `${TraceBASEURL}/get-overall-costruction`;

    const response = await fetch(url, { headers: getAuthHeaders() });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching overall construction data:', error);
    throw error;
  }
};

export const getRemarksHistory = async (params: {
  offset?: number;
  limit?: number;
  from_date?: string;
  to_date?: string;
  type?: string;
  user_id?: string;
  survey_id?: string;
}): Promise<RemarksHistoryResponse> => {
  try {
    const queryParams = new URLSearchParams();
    if (params.offset !== undefined)
      queryParams.append('offset', params.offset.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.from_date) queryParams.append('from_date', params.from_date);
    if (params.to_date) queryParams.append('to_date', params.to_date);
    if (params.type) queryParams.append('type', params.type);
    if (params.user_id) queryParams.append('user_id', params.user_id);
    if (params.survey_id) queryParams.append('survey_id', params.survey_id);

    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-remarks-history?${queryString}`
      : `${TraceBASEURL}/get-remarks-history`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching remarks history:', error);
    throw error;
  }
};

// GET /get-construction-data — same endpoint SmartInventory's construction
// tab uses, keyed by block_id and processed with processConstructionData()
// from SmartInventory/PlaceMark.tsx into DEPTH/STARTPIT/ENDPIT placemarks.
export const getConstructionData = async (params: {
  state_id?: string | number;
  district_id?: string | number;
  block_id?: string | number;
}): Promise<ConstructionApiResponse> => {
  try {
    const queryParams: Record<string, string> = {};
    if (params.state_id !== undefined) queryParams.state_id = String(params.state_id);
    if (params.district_id !== undefined) queryParams.district_id = String(params.district_id);
    if (params.block_id !== undefined) queryParams.block_id = String(params.block_id);

    const response = await axios.get(`${TraceBASEURL}/get-construction-data`, {
      params: queryParams,
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching construction data:', error);
    throw error;
  }
};

// POST /get-desktop-planning — same call SmartInventory/ExecutiveConstructionView
// use for the "Approved KMZ" desktop-planning overlay, processed with
// processDesktopPlanningData() from SmartInventory/PlaceMark.tsx.
export const getDesktopPlanning = async (params: {
  stateId: string | number;
  districtId?: string | number;
  blockId: string | number;
  type?: string;
}): Promise<DesktopPlanningApiResponse> => {
  try {
    const response = await axios.post(
      `${TraceBASEURL}/get-desktop-planning`,
      {
        stateId: params.stateId,
        districtId: params.districtId ?? '',
        blockId: params.blockId,
        type: params.type ?? 'Approved KMZ',
      },
      { headers: { 'Content-Type': 'application/json' } },
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching desktop planning data:', error);
    throw error;
  }
};

// Every numeric field here has been observed null (not just absent) when a
// state_id/district_id/block_id filter matches no data — always null-check
// before formatting, never assume the summary object being present implies
// its numbers are.
export interface ExecutiveDashboardConstructionSummary {
  totalSurveys: number | null;
  acceptedSurveys: number | null;
  pendingSurveys: number | null;
  rejectedSurveys: number | null;
  totalDistanceMeters: number | null;
  totalKm: number | null;
}

export interface ExecutiveDashboardAlertsSummary {
  total: number | null;
  missing_depth: number | null;
  low_depth: number | null;
  high_depth: number | null;
  split: number | null;
  checked: number | null;
  open: number | null;
}

export interface ExecutiveDashboardAlert {
  issue_type: string;
  category: string;
  severity: string;
  survey_id: number;
  point_id: number;
  depth: string;
  location: string;
  vendor: string;
  machine: string;
  timestamp: string;
  status: string;
  checked_by: string | null;
  remark: string | null;
  checked_at: string | null;
  [key: string]: unknown;
}

export interface ExecutiveDashboardResponse {
  survey_distance_km: number | null;
  construction_built: {
    status: boolean;
    summary: ExecutiveDashboardConstructionSummary;
  };
  survey_const_match_pct: number | null;
  gps_integrated_count: number | null;
  gps_completed_count: number | null;
  open_gis_alerts: {
    status: boolean;
    filters: { type: string; category: string | null; status: string | null };
    summary: ExecutiveDashboardAlertsSummary;
    data: ExecutiveDashboardAlert[];
  };
}

// GET /get-executive-dashboard — powers the KPI cards at the top of
// OverallMap. Optional state_id/district_id/block_id scope the numbers to
// the currently selected block; omitted, it returns the project-wide totals.
export const getExecutiveDashboard = async (params: {
  state_id?: string | number;
  district_id?: string | number;
  block_id?: string | number;
}): Promise<ExecutiveDashboardResponse> => {
  try {
    const queryParams = new URLSearchParams();
    if (params.state_id !== undefined) queryParams.append('state_id', String(params.state_id));
    if (params.district_id !== undefined) queryParams.append('district_id', String(params.district_id));
    if (params.block_id !== undefined) queryParams.append('block_id', String(params.block_id));

    const queryString = queryParams.toString();
    const url = queryString
      ? `${TraceBASEURL}/get-executive-dashboard?${queryString}`
      : `${TraceBASEURL}/get-executive-dashboard`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  } catch (error) {
    console.error('Error fetching executive dashboard:', error);
    throw error;
  }
};
