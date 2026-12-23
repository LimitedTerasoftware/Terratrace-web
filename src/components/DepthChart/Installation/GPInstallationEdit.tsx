import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
// import 'react-toastify/dist/ReactToastify.css';
import {
  ArrowLeft,
  Save,
  X,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { Header } from '../../Breadcrumbs/Header';
import { set } from 'date-fns';
import { getAuthHeaders } from '../../../utils/accessControl';

interface GPInstallationData {
  id: number;
  user_id: number;
  state_code: string;
  district_code: string;
  block_code: string;
  gp_code: string;
  gp_name: string;
  gp_latitude: string;
  gp_longitude: string;
  gp_photos: string;
  smart_rack: string;
  fdms_shelf: string;
  ip_mpls_router: string;
  sfp_10g_40: any;
  sfp_1g_10: any;
  sfp_10g_10: any;
  sfp_100g_40?: any;
  sfp_100g_80?: any;
  sfp_10g_80?: any;
  power_system_with_mppt: string;
  power_system_with_out_mppt: string;
  mppt_solar_1kw: string;
  equipment_photo: string;
  electricity_meter: string;
  earthpit: string;
  gp_contact: string;
  key_person: string;
  created_at: string;
  updated_at: string;
  state_name: string;
  district_name: string;
  block_name: string;
  RFMS_FILTERS: any;
}

interface SmartRackItem {
  video?: string;
  type: string;
  photo: string;
  make: string;
  serial_no: string;
}

interface EquipmentItem {
  video?: string;
  make: string;
  type: string;
  model: string;
  serial_no: string;
  photo: string;
  front_photo?: string;
  left_photo?: string;
  right_photo?: string;
  qr_photo?: string;
}

interface PowerSystemItem {
  video?: string;
  make: string;
  photo: string[];
  serial_no: string;
  available?: boolean;
  battery_sno?: string;
  solar_pannel_sno?: string;
  ups_sno?: string;
}
interface earthpitItem {
  video?: string;
  capacity: string;
  latitude: string;
  longitude: string;
  photo: string;
}

interface ElectricityMeterItem {
  video?: string;
  meter_no: string;
  photo: string;
}
interface ContactInfo {
  name: string;
  phone: string;
  email: string;
  designation: string;
}

interface SFPItem {
  video?: string;
  make: string;
  serial_no: string;
  count: string;
  photo: string;
}

interface RFMSFiltersItem {
  type: string;
  data: {
    make: string;
    photo: string;
    serial: string;
    video?: string;
  };
}

const EXTRA_SFP_FIELDS = [
  { key: 'sfp_100g_40', label: 'SFP 100G/40' },
  { key: 'sfp_100g_80', label: 'SFP 100G/80' },
  { key: 'sfp_10g_80', label: 'SFP 10G/80' },
] as const;

type ExtraSfpKey = (typeof EXTRA_SFP_FIELDS)[number]['key'];

const emptyExtraSfp = (): Record<ExtraSfpKey, SFPItem[]> => ({
  sfp_100g_40: [],
  sfp_100g_80: [],
  sfp_10g_80: [],
});

const BASEURL = import.meta.env.VITE_TraceAPI_URL;
const ViteBASEURL = import.meta.env.VITE_API_BASE;
const ImgbaseUrl = import.meta.env.VITE_Image_URL;

// A newly picked (not yet uploaded) video is held as a blob: URL until save.
const isLocalVideo = (value?: string) => !!value && value.startsWith('blob:');

const VideoField = ({
  value,
  onChange,
  onPick,
  label = 'Video',
}: {
  value?: string;
  onChange: (value: string) => void;
  onPick: (file: File) => string;
  label?: string;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      {value ? (
        <div className="relative mb-2">
          <video
            src={isLocalVideo(value) ? value : `${ImgbaseUrl}/${value}`}
            controls
            className="h-32 w-full rounded-md border border-gray-200 bg-black"
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
      >
        <Upload className="h-4 w-4" />
        {value ? 'Change Video' : 'Upload Video'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onChange(onPick(file));
          e.target.value = '';
        }}
      />
    </div>
  );
};

const GPInstallationEdit = () => {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [installationData, setInstallationData] =
    useState<GPInstallationData | null>(null);

  const gpPhotoFileInput = useRef<HTMLInputElement>(null);
  const equipmentPhotoFileInput = useRef<HTMLInputElement>(null);
  const smartRackFileInput = useRef<HTMLInputElement>(null);
  const powerSystemFileInput = useRef<HTMLInputElement>(null);
  const fdmsFrontFileInput = useRef<HTMLInputElement>(null);
  const fdmsLeftFileInput = useRef<HTMLInputElement>(null);
  const fdmsRightFileInput = useRef<HTMLInputElement>(null);
  const fdmsQrFileInput = useRef<HTMLInputElement>(null);
  const [sfp10gPhotoIndex, setSfp10gPhotoIndex] = useState<number | null>(null);
  const [sfp1gPhotoIndex, setSfp1gPhotoIndex] = useState<number | null>(null);
  const [sfp100gPhotoIndex, setSfp100gPhotoIndex] = useState<number | null>(
    null,
  );
  const sfp10gFileInput = useRef<HTMLInputElement>(null);
  const sfp1gFileInput = useRef<HTMLInputElement>(null);
  const sfp100gFileInput = useRef<HTMLInputElement>(null);
  const routerFileInput = useRef<HTMLInputElement>(null);
  const earthpitFileInput = useRef<HTMLInputElement>(null);
  const rfmsPhotoFileInput = useRef<HTMLInputElement>(null);
  const electricityMeterFileInput = useRef<HTMLInputElement>(null);

  const [routerPhotoIndex, setRouterPhotoIndex] = useState<number | null>(null);
  const [earthpitPhotoIndex, setEarthpitPhotoIndex] = useState<number | null>(
    null,
  );
  const [rfmsPhotoIndex, setRfmsPhotoIndex] = useState<number | null>(null);

  const [smartRackPhotoIndex, setSmartRackPhotoIndex] = useState<number | null>(
    null,
  );
  const [fdmsPhotoIndex, setFdmsPhotoIndex] = useState<number | null>(null);
  const [fdmsPhotoType, setFdmsPhotoType] = useState<
    'front' | 'left' | 'right' | 'qr' | null
  >(null);
  const [powerSystemPhotoIndex, setPowerSystemPhotoIndex] = useState<{
    type: string;
    index: number;
  } | null>(null);

  // Video files picked in this session, keyed by their blob: preview URL.
  const pendingVideos = useRef<Map<string, File>>(new Map());
  const pickVideo = (file: File) => {
    const url = URL.createObjectURL(file);
    pendingVideos.current.set(url, file);
    return url;
  };
  const setItemVideo = <T extends { video?: string }>(
    setter: React.Dispatch<React.SetStateAction<T[]>>,
    index: number,
    value: string,
  ) => {
    setter((prev) =>
      prev.map((item, i) => (i === index ? { ...item, video: value } : item)),
    );
  };

  // Form state - Basic Information
  const [stateCode, setStateCode] = useState<string>('');
  const [stateName, setStateName] = useState<string>('');
  const [districtName, setDistrictName] = useState<string>('');
  const [districtCode, setDistrictCode] = useState<string>('');
  const [blockCode, setBlockCode] = useState<string>('');
  const [blockName, setBlockName] = useState<string>('');
  const [gpCode, setGpCode] = useState<string>('');
  const [gpName, setGpName] = useState<string>('');
  const [gpLatitude, setGpLatitude] = useState<string>('');
  const [gpLongitude, setGpLongitude] = useState<string>('');
  const [gpPhotos, setGpPhotos] = useState<string[]>([]);

  // Equipment State
  const [smartRack, setSmartRack] = useState<SmartRackItem[]>([]);
  const [fdmsShelf, setFdmsShelf] = useState<EquipmentItem[]>([]);
  const [ipMplsRouter, setIpMplsRouter] = useState<SmartRackItem[]>([]);
  const [sfp10g, setSfp10g] = useState<SFPItem[]>([]);
  const [sfp1g, setSfp1g] = useState<SFPItem[]>([]);
  const [sfp100g, setSfp100g] = useState<SFPItem[]>([]);
  const [extraSfp, setExtraSfp] =
    useState<Record<ExtraSfpKey, SFPItem[]>>(emptyExtraSfp);
  const extraSfpFileInput = useRef<HTMLInputElement>(null);
  const [extraSfpPhotoTarget, setExtraSfpPhotoTarget] = useState<{
    key: ExtraSfpKey;
    index: number;
  } | null>(null);
  const [equipmentPhotos, setEquipmentPhotos] = useState<string[]>([]);

  // Power Systems
  const [powerSystemWithMppt, setPowerSystemWithMppt] = useState<
    PowerSystemItem[]
  >([]);
  const [powerSystemWithoutMppt, setPowerSystemWithoutMppt] = useState<
    PowerSystemItem[]
  >([]);
  const [mpptSolar1kw, setMpptSolar1kw] = useState<PowerSystemItem[]>([]);
  const [earthpit, setEarthpit] = useState<earthpitItem[]>([]);
  const [rfmsFilters, setRfmsFilters] = useState<RFMSFiltersItem[]>([]);
  const [electricityMeter, setElectricityMeter] =
    useState<ElectricityMeterItem>({ meter_no: '', photo: '' });

  // Contact Information
  const [gpContact, setGpContact] = useState<ContactInfo>({
    name: '',
    phone: '',
    email: '',
    designation: '',
  });
  const [keyPerson, setKeyPerson] = useState<ContactInfo>({
    name: '',
    phone: '',
    email: '',
    designation: '',
  });

  const { id } = useParams();
  const navigate = useNavigate();

  const fetchInstallationData = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${BASEURL}/get-gp-installation`,{
        headers: getAuthHeaders()
      });

      if (response.data.status && response.data.data) {
        const foundRecord = response.data.data.find(
          (item: GPInstallationData) => item.id.toString() === id,
        );

        if (foundRecord) {
          setInstallationData(foundRecord);

          // Set basic information
          setStateCode(foundRecord.state_code);
          setStateName(foundRecord.state_name);
          setDistrictName(foundRecord.district_name);
          setDistrictCode(foundRecord.district_code);
          setBlockCode(foundRecord.block_code);
          setBlockName(foundRecord.block_name);
          setGpCode(foundRecord.gp_code);
          setGpName(foundRecord.gp_name);
          setGpLatitude(foundRecord.gp_latitude);
          setGpLongitude(foundRecord.gp_longitude);

          // Parse photos
          if (foundRecord.gp_photos) {
            try {
              const parsed = JSON.parse(foundRecord.gp_photos);
              setGpPhotos(Array.isArray(parsed) ? parsed : [parsed]);
            } catch {
              setGpPhotos([]);
            }
          }

          if (foundRecord.equipment_photo) {
            try {
              const parsed = JSON.parse(foundRecord.equipment_photo);
              setEquipmentPhotos(Array.isArray(parsed) ? parsed : [parsed]);
            } catch {
              setEquipmentPhotos([]);
            }
          }

          // Parse and set equipment data
          parseAndSetEquipmentData(foundRecord);
        } else {
          setError('Installation record not found');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch installation data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const normalizePowerSystemItems = (parsed: any): PowerSystemItem[] => {
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items.map((item) => ({
      ...item,
      photo: Array.isArray(item.photo)
        ? item.photo.filter(Boolean)
        : item.photo
          ? [item.photo]
          : [],
    }));
  };

  // Field may arrive as a JSON string or as an already-parsed object/array.
  // Each field is parsed independently so one bad field can't wipe the rest.
  const parseField = (value: any, field: string): any => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value);
    } catch (e) {
      console.error(`Error parsing ${field}:`, e);
      return null;
    }
  };

  const toArray = (parsed: any) =>
    parsed == null ? [] : Array.isArray(parsed) ? parsed : [parsed];

  const parseAndSetEquipmentData = (data: GPInstallationData) => {
    const p = (key: keyof GPInstallationData) =>
      parseField((data as any)[key], key as string);

    const smartRackData = p('smart_rack');
    if (smartRackData) setSmartRack(toArray(smartRackData));

    const fdmsData = p('fdms_shelf');
    if (fdmsData) setFdmsShelf(toArray(fdmsData));

    const routerData = p('ip_mpls_router');
    if (routerData) setIpMplsRouter(toArray(routerData));

    const sfp10gData = p('sfp_10g_40');
    if (sfp10gData) setSfp10g(toArray(sfp10gData));

    const sfp1gData = p('sfp_1g_10');
    if (sfp1gData) setSfp1g(toArray(sfp1gData));

    const sfp100gData = p('sfp_10g_10');
    if (sfp100gData) setSfp100g(toArray(sfp100gData));

    const extra = emptyExtraSfp();
    EXTRA_SFP_FIELDS.forEach(({ key }) => {
      extra[key] = toArray(p(key));
    });
    setExtraSfp(extra);

    const withMppt = p('power_system_with_mppt');
    if (withMppt) setPowerSystemWithMppt(normalizePowerSystemItems(withMppt));

    const withoutMppt = p('power_system_with_out_mppt');
    if (withoutMppt)
      setPowerSystemWithoutMppt(normalizePowerSystemItems(withoutMppt));

    const solar = p('mppt_solar_1kw');
    if (solar) setMpptSolar1kw(normalizePowerSystemItems(solar));

    // Earthpit
    const earthpitData = p('earthpit');
    if (earthpitData) {
      setEarthpit(
        toArray(earthpitData).map((item: any) => ({
          capacity: item?.capacity ?? '',
          latitude: item?.latitude ?? '',
          longitude: item?.longitude ?? '',
          photo: item?.photo ?? '',
          ...(item?.video !== undefined ? { video: item.video } : {}),
        })),
      );
    }

    // Electricity Meter
    const meterData = p('electricity_meter');
    if (meterData) {
      const item = Array.isArray(meterData) ? meterData[0] : meterData;
      setElectricityMeter({
        meter_no: item?.meter_no || '',
        photo: item?.photo || '',
        ...(item?.video !== undefined ? { video: item.video } : {}),
      });
    }

    // RFMS Filters
    const rfmsData = p('RFMS_FILTERS' as keyof GPInstallationData);
    if (rfmsData) setRfmsFilters(toArray(rfmsData));

    // Contacts
    const contact = p('gp_contact');
    if (contact) setGpContact(contact);

    const keyPersonData = p('key_person');
    if (keyPersonData) setKeyPerson(keyPersonData);
  };

  useEffect(() => {
    fetchInstallationData();
  }, [id]);

  const uploadVideosToServer = async (files: File[]): Promise<string[]> => {
    if (files.length === 0) return [];
    const formData = new FormData();
    files.forEach((file) => formData.append('videos[]', file));
    const response = await fetch(`${ViteBASEURL}/upload-image`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) throw new Error('Video upload failed');
    const data = await response.json();
    return data.data?.videos || [];
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      const filteredGpPhotos = gpPhotos.filter((photo) => photo.trim());
      const filteredEquipmentPhotos = equipmentPhotos.filter((photo) =>
        photo.trim(),
      );

      const newGpPhotoUrls = filteredGpPhotos.filter((photo) =>
        isDataUrl(photo),
      );
      const existingGpPhotoUrls = filteredGpPhotos.filter(
        (photo) => !isDataUrl(photo),
      );

      const newEquipmentPhotoUrls = filteredEquipmentPhotos.filter((photo) =>
        isDataUrl(photo),
      );
      const existingEquipmentPhotoUrls = filteredEquipmentPhotos.filter(
        (photo) => !isDataUrl(photo),
      );

      let uploadedGpUrls: string[] = [];
      let uploadedEquipmentUrls: string[] = [];

      if (newGpPhotoUrls.length > 0) {
        uploadedGpUrls = await uploadImagesToServer(newGpPhotoUrls);
      }

      if (newEquipmentPhotoUrls.length > 0) {
        uploadedEquipmentUrls = await uploadImagesToServer(
          newEquipmentPhotoUrls,
        );
      }

      const finalGpPhotos = [...existingGpPhotoUrls, ...uploadedGpUrls];
      const finalEquipmentPhotos = [
        ...existingEquipmentPhotoUrls,
        ...uploadedEquipmentUrls,
      ];

      const processEquipmentPhotos = async (items: PowerSystemItem[]) => {
        const results = [];
        for (const item of items) {
          if (!item.make) continue;

          const photos = item.photo || [];
          const newPhotoUrls = photos.filter((photo) => isDataUrl(photo));
          const existingPhotoUrls = photos.filter(
            (photo) => !isDataUrl(photo),
          );
          const uploadedUrls =
            newPhotoUrls.length > 0
              ? await uploadImagesToServer(newPhotoUrls)
              : [];

          results.push({
            ...item,
            photo: [...existingPhotoUrls, ...uploadedUrls],
          });
        }
        return results;
      };

      const processSmartRackPhotos = async (items: SmartRackItem[]) => {
        const results = [];
        for (const item of items) {
          if (!item.make && !item.type && !item.serial_no) continue;

          const newItem = { ...item };
          if (item.photo && isDataUrl(item.photo)) {
            const uploadedUrls = await uploadImagesToServer([item.photo]);
            newItem.photo = uploadedUrls[0] || '';
          }
          results.push(newItem);
        }
        return results;
      };
      const processFdmsPhotos = async (items: any[]) => {
        const results = [];
        for (const item of items) {
          if (!item.make && !item.type && !item.model) continue;

          const newItem = { ...item };
          const photoFields = [
            'front_photo',
            'left_photo',
            'right_photo',
            'qr_photo',
          ] as const;

          for (const field of photoFields) {
            if (newItem[field] && isDataUrl(newItem[field])) {
              const uploadedUrls = await uploadImagesToServer([newItem[field]]);
              newItem[field] = uploadedUrls[0] || '';
            }
          }
          results.push(newItem);
        }
        return results;
      };
      const processSFPPhotos = async (items: SFPItem[]) => {
        const results = [];
        for (const item of items) {
          if (!item.make) continue;

          const newItem = { ...item };
          if (item.photo && isDataUrl(item.photo)) {
            const uploadedUrls = await uploadImagesToServer([item.photo]);
            newItem.photo = uploadedUrls[0] || '';
          }
          results.push(newItem);
        }
        return results;
      };
      const ProcessEarthpitPhoto = async (items: earthpitItem[]) => {
        const results = [];
        for (const item of items) {
          if (
            !item.capacity &&
            !item.latitude &&
            !item.longitude &&
            !item.photo
          )
            continue;
          const newItem = { ...item };
          if (item.photo && isDataUrl(item.photo)) {
            const uploadedUrls = await uploadImagesToServer([item.photo]);
            newItem.photo = uploadedUrls[0] || '';
          }
          results.push(newItem);
        }
        return results;
      };

      const processRfmsFiltersPhotos = async (items: RFMSFiltersItem[]) => {
        const results = [];
        for (const item of items) {
          if (!item.type && !item.data?.make && !item.data?.serial) continue;
          const newItem = { ...item };
          if (newItem.data.photo && isDataUrl(newItem.data.photo)) {
            const uploadedUrls = await uploadImagesToServer([
              newItem.data.photo,
            ]);
            newItem.data.photo = uploadedUrls[0] || '';
          }
          results.push(newItem);
        }
        return results;
      };

      // Upload a video picked in this session and return its server path.
      const resolveVideo = async (value?: string) => {
        if (!isLocalVideo(value)) return value;
        const file = pendingVideos.current.get(value as string);
        if (!file) return '';
        const uploaded = await uploadVideosToServer([file]);
        return uploaded[0] || '';
      };
      const processVideos = async <T extends { video?: string }>(
        items: T[],
      ) => {
        const results: T[] = [];
        for (const item of items) {
          results.push(
            item.video !== undefined
              ? { ...item, video: await resolveVideo(item.video) }
              : item,
          );
        }
        return results;
      };

      const finalSmartRack = await processVideos(await processSmartRackPhotos(smartRack));
      const finalFdmsShelf = await processVideos(await processFdmsPhotos(fdmsShelf));
      const finalSFP10G = await processVideos(await processSFPPhotos(sfp10g));
      const finalSFP1G = await processVideos(await processSFPPhotos(sfp1g));
      const finalSFP100G = await processVideos(await processSFPPhotos(sfp100g));
      const finalExtraSfp = emptyExtraSfp();
      for (const { key } of EXTRA_SFP_FIELDS) {
        finalExtraSfp[key] = await processVideos(await processSFPPhotos(extraSfp[key]));
      }

      const finalPowerSystemWithMppt = await processVideos(
        await processEquipmentPhotos(powerSystemWithMppt),
      );
      const finalPowerSystemWithoutMppt = await processVideos(
        await processEquipmentPhotos(powerSystemWithoutMppt),
      );
      const finalMpptSolar1kw = await processVideos(
        await processEquipmentPhotos(mpptSolar1kw),
      );
      const finalIpMplsRouter = await processVideos(await processSmartRackPhotos(ipMplsRouter));
      const finalEarthpit = await processVideos(await ProcessEarthpitPhoto(earthpit));
      const finalRfmsFilters: RFMSFiltersItem[] = [];
      for (const item of await processRfmsFiltersPhotos(rfmsFilters)) {
        finalRfmsFilters.push(
          item.data?.video !== undefined
            ? { ...item, data: { ...item.data, video: (await resolveVideo(item.data.video)) || '' } }
            : item,
        );
      }

      let finalElectricityMeter: ElectricityMeterItem | null = null;
      if (electricityMeter.meter_no || electricityMeter.photo || electricityMeter.video) {
        let meterPhoto = electricityMeter.photo;
        if (meterPhoto && isDataUrl(meterPhoto)) {
          const uploadedUrls = await uploadImagesToServer([meterPhoto]);
          meterPhoto = uploadedUrls[0] || '';
        }
        finalElectricityMeter = {
          meter_no: electricityMeter.meter_no,
          photo: meterPhoto,
          ...(electricityMeter.video !== undefined
            ? { video: (await resolveVideo(electricityMeter.video)) || '' }
            : {}),
        };
      }

      const updatePayload = {
        id: parseInt(id || '0'),
        state_code: stateCode,
        district_code: districtCode,
        block_code: blockCode,
        gp_code: gpCode,
        gp_name: gpName,
        gp_latitude: gpLatitude,
        gp_longitude: gpLongitude,
        gp_photos: finalGpPhotos,
        smart_rack: finalSmartRack,
        fdms_shelf: finalFdmsShelf,
        ip_mpls_router: finalIpMplsRouter,
        sfp_10g_40: finalSFP10G,
        sfp_1g_10: finalSFP1G,
        sfp_10g_10: finalSFP100G,
        ...finalExtraSfp,
        RFMS_FILTERS: finalRfmsFilters,
        power_system_with_mppt: finalPowerSystemWithMppt,
        power_system_with_out_mppt: finalPowerSystemWithoutMppt,
        mppt_solar_1kw: finalMpptSolar1kw,
        equipment_photo: finalEquipmentPhotos,
        electricity_meter: finalElectricityMeter,
        earthpit: finalEarthpit,
        gp_contact: gpContact.name || gpContact.phone ? gpContact : null,
        key_person: keyPerson.name || keyPerson.phone ? keyPerson : null,
      };

      // Changed from PUT to POST
      const response = await axios.post(
        `${BASEURL}/update-gp-installation`,
        updatePayload,
      );

      if (response.data.status) {
        toast.success('GP installation updated successfully!');
        setTimeout(() => {
          navigate(`/installation/gp-detail/${id}`);
        }, 1500);
      } else {
        toast.error('Failed to update GP installation');
      }
    } catch (error: any) {
      console.error('Update error:', error);
      toast.error(
        error.response?.data?.message || 'Failed to update GP installation',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/installation/gp-detail/${id}`);
  };

  // Generic handlers for different equipment types
  const handleSmartRackChange = (
    index: number,
    field: keyof SmartRackItem,
    value: string,
  ) => {
    const updated = [...smartRack];
    updated[index] = { ...updated[index], [field]: value };
    setSmartRack(updated);
  };

  const handleEquipmentChange = (
    type: 'fdms' | 'router' | 'earthpit',
    index: number,
    field: keyof EquipmentItem | keyof earthpitItem,
    value: string,
  ) => {
    if (type === 'fdms') {
      const updated = [...fdmsShelf];
      updated[index] = { ...updated[index], [field]: value };
      setFdmsShelf(updated);
    } else if (type === 'router') {
      const updated = [...ipMplsRouter];
      updated[index] = { ...updated[index], [field]: value };
      setIpMplsRouter(updated);
    }  else if (type === 'earthpit') {
      const updated = [...earthpit];
      updated[index] = { ...updated[index], [field]: value };
      setEarthpit(updated);
    }
  };

  const handleElectricityMeterChange = (
    field: keyof ElectricityMeterItem,
    value: string,
  ) => {
    setElectricityMeter((prev) => ({ ...prev, [field]: value }));
  };

  const handlePowerSystemChange = (
    type: 'with_mppt' | 'without_mppt' | 'solar_1kw',
    index: number,
    field: keyof PowerSystemItem,
    value: string | boolean,
  ) => {
    if (type === 'with_mppt') {
      const updated = [...powerSystemWithMppt];
      updated[index] = { ...updated[index], [field]: value };
      setPowerSystemWithMppt(updated);
    } else if (type === 'without_mppt') {
      const updated = [...powerSystemWithoutMppt];
      updated[index] = { ...updated[index], [field]: value };
      setPowerSystemWithoutMppt(updated);
    } else if (type === 'solar_1kw') {
      const updated = [...mpptSolar1kw];
      updated[index] = { ...updated[index], [field]: value };
      setMpptSolar1kw(updated);
    }
  };

  const handleSFPChange = (
    type: '10g' | '1g' | '100g',
    index: number,
    field: keyof SFPItem,
    value: string,
  ) => {
    if (type === '10g') {
      const updated = [...sfp10g];
      updated[index] = { ...updated[index], [field]: value };
      setSfp10g(updated);
    } else if (type === '1g') {
      const updated = [...sfp1g];
      updated[index] = { ...updated[index], [field]: value };
      setSfp1g(updated);
    } else if (type === '100g') {
      const updated = [...sfp100g];
      updated[index] = { ...updated[index], [field]: value };
      setSfp100g(updated);
    }
  };

  const updateExtraSfp = (
    key: ExtraSfpKey,
    updater: (items: SFPItem[]) => SFPItem[],
  ) => {
    setExtraSfp((prev) => ({ ...prev, [key]: updater(prev[key]) }));
  };

  const handleExtraSfpChange = (
    key: ExtraSfpKey,
    index: number,
    field: keyof SFPItem,
    value: string,
  ) => {
    updateExtraSfp(key, (items) =>
      items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  };

  const addExtraSfpItem = (key: ExtraSfpKey) => {
    updateExtraSfp(key, (items) => [
      ...items,
      { make: '', serial_no: '', count: '', photo: '' },
    ]);
  };

  const removeExtraSfpItem = (key: ExtraSfpKey, index: number) => {
    updateExtraSfp(key, (items) => items.filter((_, i) => i !== index));
  };

  const triggerExtraSfpPhotoUpload = (key: ExtraSfpKey, index: number) => {
    setExtraSfpPhotoTarget({ key, index });
    extraSfpFileInput.current?.click();
  };

  const handleExtraSfpPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    const target = extraSfpPhotoTarget;
    if (!file || !target) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      handleExtraSfpChange(
        target.key,
        target.index,
        'photo',
        e.target?.result as string,
      );
      setExtraSfpPhotoTarget(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleContactChange = (
    type: 'gp' | 'key',
    field: keyof ContactInfo,
    value: string,
  ) => {
    if (type === 'gp') {
      setGpContact((prev) => ({ ...prev, [field]: value }));
    } else {
      setKeyPerson((prev) => ({ ...prev, [field]: value }));
    }
  };

  // Add/Remove handlers
  const addSmartRackItem = () => {
    setSmartRack([
      ...smartRack,
      { type: '', photo: '', make: '', serial_no: '' },
    ]);
  };

  const removeSmartRackItem = (index: number) => {
    setSmartRack(smartRack.filter((_, i) => i !== index));
  };

  const addEquipmentItem = (
    type: 'fdms' | 'router' | 'earthpit',
  ) => {
    const newItem = { make: '', type: '', model: '', serial_no: '', photo: '' };
    if (type === 'fdms') {
      setFdmsShelf([
        ...fdmsShelf,
        {
          make: '',
          type: '',
          model: '',
          serial_no: '',
          front_photo: '',
          left_photo: '',
          right_photo: '',
          qr_photo: '',
        } as any,
      ]);
      // setFdmsShelf([...fdmsShelf, newItem]);
    } else if (type === 'router') {
      setIpMplsRouter([
        ...ipMplsRouter,
        { make: '', type: '', serial_no: '', photo: '' },
      ]);
    } else if (type === 'earthpit') {
      setEarthpit([
        ...earthpit,
        { capacity: '', latitude: '', longitude: '', photo: '' },
      ]);
    }
  };

  const removeEquipmentItem = (
    type: 'fdms' | 'router' | 'earthpit',
    index: number,
  ) => {
    if (type === 'fdms') {
      setFdmsShelf(fdmsShelf.filter((_, i) => i !== index));
    } else if (type === 'router') {
      setIpMplsRouter(ipMplsRouter.filter((_, i) => i !== index));
    } else if (type === 'earthpit') {
      setEarthpit(earthpit.filter((_, i) => i !== index));
    }
  };

  const addPowerSystemItem = (
    type: 'with_mppt' | 'without_mppt' | 'solar_1kw',
  ) => {
    const newItem: PowerSystemItem = {
      make: '',
      photo: [],
      serial_no: '',
      available: false,
      battery_sno: '',
      solar_pannel_sno: '',
      ups_sno: '',
    };
    if (type === 'with_mppt') {
      setPowerSystemWithMppt([...powerSystemWithMppt, newItem]);
    } else if (type === 'without_mppt') {
      setPowerSystemWithoutMppt([...powerSystemWithoutMppt, newItem]);
    } else if (type === 'solar_1kw') {
      setMpptSolar1kw([...mpptSolar1kw, newItem]);
    }
  };

  const removePowerSystemItem = (
    type: 'with_mppt' | 'without_mppt' | 'solar_1kw',
    index: number,
  ) => {
    if (type === 'with_mppt') {
      setPowerSystemWithMppt(powerSystemWithMppt.filter((_, i) => i !== index));
    } else if (type === 'without_mppt') {
      setPowerSystemWithoutMppt(
        powerSystemWithoutMppt.filter((_, i) => i !== index),
      );
    } else if (type === 'solar_1kw') {
      setMpptSolar1kw(mpptSolar1kw.filter((_, i) => i !== index));
    }
  };

  const addSFPItem = (type: '10g' | '1g' | '100g') => {
    const newItem = {
      make: '',
      serial_no: '',
      count: '',
      photo: '',
    };
    if (type === '10g') {
      setSfp10g([...sfp10g, newItem]);
    } else if (type === '1g') {
      setSfp1g([...sfp1g, newItem]);
    } else if (type === '100g') {
      setSfp100g([...sfp100g, newItem]);
    }
  };

  const removeSFPItem = (type: '10g' | '1g' | '100g', index: number) => {
    if (type === '10g') {
      setSfp10g(sfp10g.filter((_, i) => i !== index));
    } else if (type === '1g') {
      setSfp1g(sfp1g.filter((_, i) => i !== index));
    } else if (type === '100g') {
      setSfp100g(sfp100g.filter((_, i) => i !== index));
    }
  };

  const addRFMSFiltersItem = () => {
    setRfmsFilters([
      ...rfmsFilters,
      { type: '', data: { make: '', photo: '', serial: '' } },
    ]);
  };

  const removeRFMSFiltersItem = (index: number) => {
    setRfmsFilters(rfmsFilters.filter((_, i) => i !== index));
  };

  const handleRFMSFiltersChange = (
    index: number,
    field: string,
    value: string,
  ) => {
    const updated = [...rfmsFilters];
    if (field === 'type') {
      updated[index] = { ...updated[index], type: value };
    } else if (field.startsWith('data.')) {
      const dataField = field.replace(
        'data.',
        '',
      ) as keyof RFMSFiltersItem['data'];
      updated[index] = {
        ...updated[index],
        data: { ...updated[index].data, [dataField]: value },
      };
    }
    setRfmsFilters(updated);
  };

  const triggerRfmsPhotoUpload = (index: number) => {
    setRfmsPhotoIndex(index);
    rfmsPhotoFileInput.current?.click();
  };

  const handleRfmsPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files || rfmsPhotoIndex === null) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const updated = [...rfmsFilters];
      updated[rfmsPhotoIndex] = {
        ...updated[rfmsPhotoIndex],
        data: { ...updated[rfmsPhotoIndex].data, photo: dataUrl },
      };
      setRfmsFilters(updated);
      setRfmsPhotoIndex(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handlePhotoAdd = (type: 'gp' | 'equipment', url: string) => {
    if (type === 'gp') {
      setGpPhotos([...gpPhotos, url]);
    } else {
      setEquipmentPhotos([...equipmentPhotos, url]);
    }
  };

  const handleFileUpload =
    (type: 'gp' | 'equipment') =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const files = event.target.files;
      if (!files) return;

      Array.from(files).forEach((file) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;
          if (type === 'gp') {
            setGpPhotos([...gpPhotos, dataUrl]);
          } else {
            setEquipmentPhotos([...equipmentPhotos, dataUrl]);
          }
        };
        reader.readAsDataURL(file);
      });

      event.target.value = '';
    };

  const triggerGpPhotoUpload = () => {
    gpPhotoFileInput.current?.click();
  };

  const triggerEquipmentPhotoUpload = () => {
    equipmentPhotoFileInput.current?.click();
  };
  const triggerEarthpitPhotoUpload = (index: number) => {
    setEarthpitPhotoIndex(index);
    earthpitFileInput.current?.click();
  };
  const triggerElectricityMeterPhotoUpload = () => {
    electricityMeterFileInput.current?.click();
  };
  const triggerSmartRackPhotoUpload = (index: number) => {
    setSmartRackPhotoIndex(index);
    smartRackFileInput.current?.click();
  };

  const triggerPowerSystemPhotoUpload = (type: string, index: number) => {
    setPowerSystemPhotoIndex({ type, index });
    powerSystemFileInput.current?.click();
  };

  const handleSmartRackPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files || smartRackPhotoIndex === null) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const updated = [...smartRack];
      updated[smartRackPhotoIndex] = {
        ...updated[smartRackPhotoIndex],
        photo: dataUrl,
      };
      setSmartRack(updated);
      setSmartRackPhotoIndex(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const triggerFdmsPhotoUpload = (
    index: number,
    photoType: 'front' | 'left' | 'right' | 'qr',
  ) => {
    setFdmsPhotoIndex(index);
    setFdmsPhotoType(photoType);
    if (photoType === 'front') fdmsFrontFileInput.current?.click();
    else if (photoType === 'left') fdmsLeftFileInput.current?.click();
    else if (photoType === 'right') fdmsRightFileInput.current?.click();
    else if (photoType === 'qr') fdmsQrFileInput.current?.click();
  };
  const handleFdmsPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
    photoType: 'front' | 'left' | 'right' | 'qr',
  ) => {
    const files = event.target.files;
    if (!files || fdmsPhotoIndex === null) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const updated = [...fdmsShelf];
      const photoField = `${photoType}_photo` as keyof EquipmentItem;
      updated[fdmsPhotoIndex] = {
        ...updated[fdmsPhotoIndex],
        [photoField]: dataUrl,
      };
      setFdmsShelf(updated);
      setFdmsPhotoIndex(null);
      setFdmsPhotoType(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const triggerSfp10gPhotoUpload = (index: number) => {
    setSfp10gPhotoIndex(index);
    sfp10gFileInput.current?.click();
  };
  const triggerSfp1gPhotoUpload = (index: number) => {
    setSfp1gPhotoIndex(index);
    sfp1gFileInput.current?.click();
  };
  const triggerSfp100gPhotoUpload = (index: number) => {
    setSfp100gPhotoIndex(index);
    sfp100gFileInput.current?.click();
  };
  const triggerRouterPhotoUpload = (index: number) => {
    setRouterPhotoIndex(index);
    routerFileInput.current?.click();
  };
  const handleRouterPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files || routerPhotoIndex === null) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const updated = [...ipMplsRouter];
      updated[routerPhotoIndex] = {
        ...updated[routerPhotoIndex],
        photo: dataUrl,
      };
      setIpMplsRouter(updated);
      setRouterPhotoIndex(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleEarthpitPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files || earthpitPhotoIndex === null) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const updated = [...earthpit];
      updated[earthpitPhotoIndex] = {
        ...updated[earthpitPhotoIndex],
        photo: dataUrl,
      };
      setEarthpit(updated);
      setEarthpitPhotoIndex(null);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleElectricityMeterPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setElectricityMeter((prev) => ({ ...prev, photo: dataUrl }));
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSFPPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
    type: '10g' | '1g' | '100g',
  ) => {
    const files = event.target.files;
    if (!files) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (type === '10g' && sfp10gPhotoIndex !== null) {
        const updated = [...sfp10g];
        updated[sfp10gPhotoIndex] = {
          ...updated[sfp10gPhotoIndex],
          photo: dataUrl,
        };
        setSfp10g(updated);
        setSfp10gPhotoIndex(null);
      } else if (type === '1g' && sfp1gPhotoIndex !== null) {
        const updated = [...sfp1g];
        updated[sfp1gPhotoIndex] = {
          ...updated[sfp1gPhotoIndex],
          photo: dataUrl,
        };
        setSfp1g(updated);
        setSfp1gPhotoIndex(null);
      } else if (type === '100g' && sfp100gPhotoIndex !== null) {
        const updated = [...sfp100g];
        updated[sfp100gPhotoIndex] = {
          ...updated[sfp100gPhotoIndex],
          photo: dataUrl,
        };
        setSfp100g(updated);
        setSfp100gPhotoIndex(null);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };
  const handlePowerSystemPhotoUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    if (!files || files.length === 0 || !powerSystemPhotoIndex) return;

    const { type, index } = powerSystemPhotoIndex;

    Promise.all(
      Array.from(files).map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target?.result as string);
            reader.readAsDataURL(file);
          }),
      ),
    ).then((dataUrls) => {
      if (type === 'with_mppt') {
        const updated = [...powerSystemWithMppt];
        updated[index] = {
          ...updated[index],
          photo: [...updated[index].photo, ...dataUrls],
        };
        setPowerSystemWithMppt(updated);
      } else if (type === 'without_mppt') {
        const updated = [...powerSystemWithoutMppt];
        updated[index] = {
          ...updated[index],
          photo: [...updated[index].photo, ...dataUrls],
        };
        setPowerSystemWithoutMppt(updated);
      } else if (type === 'solar_1kw') {
        const updated = [...mpptSolar1kw];
        updated[index] = {
          ...updated[index],
          photo: [...updated[index].photo, ...dataUrls],
        };
        setMpptSolar1kw(updated);
      }
      setPowerSystemPhotoIndex(null);
    });
    event.target.value = '';
  };

  const handlePowerSystemPhotoRemove = (
    type: 'with_mppt' | 'without_mppt' | 'solar_1kw',
    itemIndex: number,
    photoIndex: number,
  ) => {
    if (type === 'with_mppt') {
      const updated = [...powerSystemWithMppt];
      updated[itemIndex] = {
        ...updated[itemIndex],
        photo: updated[itemIndex].photo.filter((_, i) => i !== photoIndex),
      };
      setPowerSystemWithMppt(updated);
    } else if (type === 'without_mppt') {
      const updated = [...powerSystemWithoutMppt];
      updated[itemIndex] = {
        ...updated[itemIndex],
        photo: updated[itemIndex].photo.filter((_, i) => i !== photoIndex),
      };
      setPowerSystemWithoutMppt(updated);
    } else if (type === 'solar_1kw') {
      const updated = [...mpptSolar1kw];
      updated[itemIndex] = {
        ...updated[itemIndex],
        photo: updated[itemIndex].photo.filter((_, i) => i !== photoIndex),
      };
      setMpptSolar1kw(updated);
    }
  };

  const isDataUrl = (str: string): boolean => {
    return str.startsWith('data:image/');
  };

  const uploadImagesToServer = async (dataUrls: string[]) => {
    const files: File[] = [];

    for (const dataUrl of dataUrls) {
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const matches = dataUrl.match(/^data:image\/(\w+);base64,/);
      const extension = matches ? matches[1] : 'jpg';
      const fileName = `photo_${Date.now()}_${Math.random()}.${extension}`;
      const file = new File([blob], fileName, { type: `image/${extension}` });
      files.push(file);
    }

    if (files.length === 0) return [];

    const formData = new FormData();
    files.forEach((file) => {
      formData.append('images[]', file);
    });

    try {
      const response = await fetch(`${ViteBASEURL}/upload-image`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data = await response.json();
      return data.data?.images || [];
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  };

  const handlePhotoRemove = (type: 'gp' | 'equipment', index: number) => {
    if (type === 'gp') {
      setGpPhotos(gpPhotos.filter((_, i) => i !== index));
    } else {
      setEquipmentPhotos(equipmentPhotos.filter((_, i) => i !== index));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <span className="text-gray-600">Loading installation data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-lg text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Error Loading Data
          </h3>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => navigate('/installation')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Installation List
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <ToastContainer />

      <div className="container mx-auto px-1">
        <Header activeTab="installation" BackBut={true} />

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 mt-3">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Edit GP Installation
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  Complete editing for all GP installation data
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCancel}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-8">
            {/* Basic Information Section */}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Basic Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-not-allowed bg-gray-100"
                    placeholder="Enter state name"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    District
                  </label>
                  <input
                    type="text"
                    value={districtName}
                    onChange={(e) => setDistrictName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-not-allowed bg-gray-100"
                    placeholder="Enter district name"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Block Name
                  </label>
                  <input
                    type="text"
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-not-allowed bg-gray-100"
                    placeholder="Enter block name"
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    GP Name
                  </label>
                  <input
                    type="text"
                    value={gpName}
                    onChange={(e) => setGpName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-not-allowed bg-gray-100"
                    placeholder="Enter GP name"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Latitude
                  </label>
                  <input
                    type="text"
                    value={gpLatitude}
                    onChange={(e) => setGpLatitude(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-not-allowed bg-gray-100"
                    placeholder="Enter latitude"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Longitude
                  </label>
                  <input
                    type="text"
                    value={gpLongitude}
                    onChange={(e) => setGpLongitude(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-not-allowed bg-gray-100"
                    placeholder="Enter longitude"
                    readOnly
                  />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="border-t border-gray-200 pt-8">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Contact Information
              </h3>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* GP Contact */}
                <div>
                  <h4 className="text-md font-medium text-gray-800 mb-3">
                    GP Contact
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        value={gpContact.name}
                        onChange={(e) =>
                          handleContactChange('gp', 'name', e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter contact name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={gpContact.phone}
                        onChange={(e) =>
                          handleContactChange('gp', 'phone', e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter phone number"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={gpContact.email}
                        onChange={(e) =>
                          handleContactChange('gp', 'email', e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter email address"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={gpContact.designation}
                        onChange={(e) =>
                          handleContactChange(
                            'gp',
                            'designation',
                            e.target.value,
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter designation"
                      />
                    </div>
                  </div>
                </div>

                {/* Key Person */}
                <div>
                  <h4 className="text-md font-medium text-gray-800 mb-3">
                    Key Person
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        value={keyPerson.name}
                        onChange={(e) =>
                          handleContactChange('key', 'name', e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter key person name"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={keyPerson.phone}
                        onChange={(e) =>
                          handleContactChange('key', 'phone', e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter phone number"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={keyPerson.email}
                        onChange={(e) =>
                          handleContactChange('key', 'email', e.target.value)
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter email address"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={keyPerson.designation}
                        onChange={(e) =>
                          handleContactChange(
                            'key',
                            'designation',
                            e.target.value,
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter designation"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* GP Photos Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  GP Photos
                </h3>
                <button
                  onClick={triggerGpPhotoUpload}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Photo
                </button>
              </div>
              <input
                type="file"
                ref={gpPhotoFileInput}
                onChange={handleFileUpload('gp')}
                accept="image/*"
                multiple
                className="hidden"
              />

              {gpPhotos.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <ImageIcon className="h-8 w-8 mx-auto mb-2" />
                  <p>No GP photos added. Click "Add Photo" to add images.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {gpPhotos.map((photo, index) => (
                    <div key={index} className="relative group">
                      <div className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                        <img
                          src={
                            isDataUrl(photo) ? photo : `${ImgbaseUrl}/${photo}`
                          }
                          alt={`GP Photo ${index + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = photo;
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handlePhotoRemove('gp', index)}
                          className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Smart Rack Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Smart Rack Equipment
                </h3>
                <button
                  onClick={addSmartRackItem}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {smartRack.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No smart rack items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {smartRack.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          Smart Rack Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeSmartRackItem(index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Type
                          </label>
                          <input
                            type="text"
                            value={item.type}
                            onChange={(e) =>
                              handleSmartRackChange(
                                index,
                                'type',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter type"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handleSmartRackChange(
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handleSmartRackChange(
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.photo)
                                    ? item.photo
                                    : `${ImgbaseUrl}/${item.photo}`
                                }
                                alt="Smart Rack"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleSmartRackChange(index, 'photo', '')
                                }
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerSmartRackPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setSmartRack, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* FDMS Shelf Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  FDMS Shelf Equipment
                </h3>
                <button
                  onClick={() => addEquipmentItem('fdms')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {fdmsShelf.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No FDMS shelf items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {fdmsShelf.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          FDMS Shelf Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeEquipmentItem('fdms', index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'fdms',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Type
                          </label>
                          <input
                            type="text"
                            value={item.type}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'fdms',
                                index,
                                'type',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter type"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Model
                          </label>
                          <input
                            type="text"
                            value={item.model}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'fdms',
                                index,
                                'model',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter model"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'fdms',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-3">
                            Photos
                          </label>
                          <div className="grid grid-cols-2 gap-3">
                            {(['front', 'left', 'right', 'qr'] as const).map(
                              (photoType) => {
                                const photoField =
                                  `${photoType}_photo` as keyof EquipmentItem;
                                const photoValue = item[photoField] as string;
                                return (
                                  <div key={photoType}>
                                    <label className="block text-xs font-medium text-gray-600 mb-1 capitalize">
                                      {photoType} Photo
                                    </label>
                                    {photoValue ? (
                                      <div className="relative mb-1">
                                        <img
                                          src={
                                            isDataUrl(photoValue)
                                              ? photoValue
                                              : `${ImgbaseUrl}/${photoValue}`
                                          }
                                          alt={`${photoType} photo`}
                                          className="h-16 w-auto rounded-md border border-gray-200 object-cover"
                                          onError={(e) => {
                                            (e.target as HTMLImageElement).src =
                                              photoValue;
                                          }}
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleEquipmentChange(
                                              'fdms',
                                              index,
                                              photoField,
                                              '',
                                            )
                                          }
                                          className="absolute top-0 right-0 p-0.5 bg-red-500 text-white rounded-full hover:bg-red-600"
                                        >
                                          <X className="h-2 w-2" />
                                        </button>
                                      </div>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        triggerFdmsPhotoUpload(index, photoType)
                                      }
                                      className="w-full px-2 py-1 border border-gray-300 rounded-md text-xs text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-1"
                                    >
                                      <Upload className="h-3 w-3" />
                                      {photoValue ? 'Change' : 'Upload'}
                                    </button>
                                  </div>
                                );
                              },
                            )}
                          </div>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setFdmsShelf, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* IP MPLS Router Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  IP MPLS Router Equipment
                </h3>
                <button
                  onClick={() => addEquipmentItem('router')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {ipMplsRouter.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No IP MPLS router items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {ipMplsRouter.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          Router Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeEquipmentItem('router', index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'router',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Type
                          </label>
                          <input
                            type="text"
                            value={item.type}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'router',
                                index,
                                'type',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter type"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'router',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.photo)
                                    ? item.photo
                                    : `${ImgbaseUrl}/${item.photo}`
                                }
                                alt="IP MPLS Router"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleEquipmentChange(
                                    'router',
                                    index,
                                    'photo',
                                    '',
                                  )
                                }
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerRouterPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setIpMplsRouter, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SFP 10G Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  SFP 10G/40 Components
                </h3>
                <button
                  onClick={() => addSFPItem('10g')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {sfp10g.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No SFP 10G items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sfp10g.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          SFP 10G Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeSFPItem('10g', index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Count
                          </label>
                          <input
                            type="text"
                            value={item.count}
                            onChange={(e) =>
                              handleSFPChange(
                                '10g',
                                index,
                                'count',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter port count"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handleSFPChange(
                                '10g',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handleSFPChange(
                                '10g',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.photo)
                                    ? item.photo
                                    : `${ImgbaseUrl}/${item.photo}`
                                }
                                alt="SFP 10G/40"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...sfp10g];
                                  updated[index] = {
                                    ...updated[index],
                                    photo: '',
                                  };
                                  setSfp10g(updated);
                                }}
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerSfp10gPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setSfp10g, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* SFP 1G/10 Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  SFP 1G/10 Components
                </h3>
                <button
                  onClick={() => addSFPItem('1g')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {sfp1g.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No SFP 1G/10 items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sfp1g.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          SFP 1G/10 Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeSFPItem('1g', index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Count
                          </label>
                          <input
                            type="text"
                            value={item.count}
                            onChange={(e) =>
                              handleSFPChange(
                                '1g',
                                index,
                                'count',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter port count"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handleSFPChange(
                                '1g',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handleSFPChange(
                                '1g',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.photo)
                                    ? item.photo
                                    : `${ImgbaseUrl}/${item.photo}`
                                }
                                alt="SFP 1G/10"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...sfp1g];
                                  updated[index] = {
                                    ...updated[index],
                                    photo: '',
                                  };
                                  setSfp1g(updated);
                                }}
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerSfp1gPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setSfp1g, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* SFP 1G/10 Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  SFP 10G/10 Components
                </h3>
                <button
                  onClick={() => addSFPItem('100g')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {sfp100g.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No SFP 10G/10 items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sfp100g.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          SFP 10G/10 Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeSFPItem('100g', index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Count
                          </label>
                          <input
                            type="text"
                            value={item.count}
                            onChange={(e) =>
                              handleSFPChange(
                                '100g',
                                index,
                                'count',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter port count"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handleSFPChange(
                                '100g',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handleSFPChange(
                                '100g',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.photo)
                                    ? item.photo
                                    : `${ImgbaseUrl}/${item.photo}`
                                }
                                alt="SFP 10G/10"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...sfp100g];
                                  updated[index] = {
                                    ...updated[index],
                                    photo: '',
                                  };
                                  setSfp100g(updated);
                                }}
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerSfp100gPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setSfp100g, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {EXTRA_SFP_FIELDS.map(({ key, label }) => (
              <div key={key} className="border-t border-gray-200 pt-8">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {label} Components
                  </h3>
                  <button
                    onClick={() => addExtraSfpItem(key)}
                    className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Add Item
                  </button>
                </div>

                {extraSfp[key].length === 0 ? (
                  <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                    <p>No {label} items configured.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {extraSfp[key].map((item, index) => (
                      <div
                        key={index}
                        className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-medium text-gray-700">
                            {label} Item {index + 1}
                          </span>
                          <button
                            onClick={() => removeExtraSfpItem(key, index)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {(
                            [
                              ['count', 'Count', 'Enter port count'],
                              ['make', 'Make', 'Enter make'],
                              ['serial_no', 'Serial Number', 'Enter serial number'],
                            ] as const
                          ).map(([field, fieldLabel, placeholder]) => (
                            <div key={field}>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                {fieldLabel}
                              </label>
                              <input
                                type="text"
                                value={item[field] ?? ''}
                                onChange={(e) =>
                                  handleExtraSfpChange(
                                    key,
                                    index,
                                    field,
                                    e.target.value,
                                  )
                                }
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                placeholder={placeholder}
                              />
                            </div>
                          ))}
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Photo
                            </label>
                            {item.photo ? (
                              <div className="relative mb-2 inline-block">
                                <img
                                  src={
                                    isDataUrl(item.photo)
                                      ? item.photo
                                      : `${ImgbaseUrl}/${item.photo}`
                                  }
                                  alt={label}
                                  className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src =
                                      item.photo;
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleExtraSfpChange(key, index, 'photo', '')
                                  }
                                  className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => triggerExtraSfpPhotoUpload(key, index)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                            >
                              <Upload className="h-4 w-4" />
                              {item.photo ? 'Change Photo' : 'Upload Photo'}
                            </button>
                          </div>

                          <VideoField
                            value={item.video}
                            onPick={pickVideo}
                            onChange={(v) => 
                              setExtraSfp((prev) => ({
                                ...prev,
                                [key]: prev[key].map((it, i) =>
                                  i === index ? { ...it, video: v } : it,
                                ),
                              }))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Power System with MPPT Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Power System with MPPT
                </h3>
                <button
                  onClick={() => addPowerSystemItem('with_mppt')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {powerSystemWithMppt.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No power system with MPPT configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {powerSystemWithMppt.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          Power System Item {index + 1}
                        </span>
                        <button
                          onClick={() =>
                            removePowerSystemItem('with_mppt', index)
                          }
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Available
                          </label>
                          <input
                            type="checkbox"
                            checked={item.available || false}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'with_mppt',
                                index,
                                'available',
                                e.target.checked,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter type"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'with_mppt',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Battery Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.battery_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'with_mppt',
                                index,
                                'battery_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter battery serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Solar Panel Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.solar_pannel_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'with_mppt',
                                index,
                                'solar_pannel_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter solar panel serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            ups serial number
                          </label>
                          <input
                            type="text"
                            value={item.ups_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'with_mppt',
                                index,
                                'ups_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter ups serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'with_mppt',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div className="md:col-span-2 lg:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo.length > 0 ? (
                            <div className="flex flex-wrap gap-2 mb-2">
                              {item.photo.map((photo, photoIndex) => (
                                <div key={photoIndex} className="relative">
                                  <img
                                    src={
                                      isDataUrl(photo)
                                        ? photo
                                        : `${ImgbaseUrl}/${photo}`
                                    }
                                    alt="Power System"
                                    className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src =
                                        photo;
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePowerSystemPhotoRemove(
                                        'with_mppt',
                                        index,
                                        photoIndex,
                                      )
                                    }
                                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              triggerPowerSystemPhotoUpload('with_mppt', index)
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            Add Photo
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setPowerSystemWithMppt, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Power System with Out MPPT Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Power System with out MPPT
                </h3>
                <button
                  onClick={() => addPowerSystemItem('without_mppt')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {powerSystemWithoutMppt.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No power system without MPPT configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {powerSystemWithoutMppt.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          Power System Item {index + 1}
                        </span>
                        <button
                          onClick={() =>
                            removePowerSystemItem('without_mppt', index)
                          }
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Available
                          </label>
                          <input
                            type="checkbox"
                            checked={item.available || false}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'without_mppt',
                                index,
                                'available',
                                e.target.checked,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter type"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'without_mppt',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Battery Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.battery_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'without_mppt',
                                index,
                                'battery_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter battery serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Solar Panel Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.solar_pannel_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'without_mppt',
                                index,
                                'solar_pannel_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter solar panel serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            ups serial number
                          </label>
                          <input
                            type="text"
                            value={item.ups_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'without_mppt',
                                index,
                                'ups_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter ups serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'without_mppt',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div className="md:col-span-2 lg:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo.length > 0 ? (
                            <div className="flex flex-wrap gap-2 mb-2">
                              {item.photo.map((photo, photoIndex) => (
                                <div key={photoIndex} className="relative">
                                  <img
                                    src={
                                      isDataUrl(photo)
                                        ? photo
                                        : `${ImgbaseUrl}/${photo}`
                                    }
                                    alt="Power System"
                                    className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src =
                                        photo;
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePowerSystemPhotoRemove(
                                        'without_mppt',
                                        index,
                                        photoIndex,
                                      )
                                    }
                                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              triggerPowerSystemPhotoUpload(
                                'without_mppt',
                                index,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            Add Photo
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setPowerSystemWithoutMppt, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* mppt_solar_1kw */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Mppt Solar 1KW
                </h3>
                <button
                  onClick={() => addPowerSystemItem('solar_1kw')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {mpptSolar1kw.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No mppt solar 1kw configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {mpptSolar1kw.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          Power System Item {index + 1}
                        </span>
                        <button
                          onClick={() =>
                            removePowerSystemItem('solar_1kw', index)
                          }
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.make}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'solar_1kw',
                                index,
                                'make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Battery Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.battery_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'solar_1kw',
                                index,
                                'battery_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter battery serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Solar Panel Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.solar_pannel_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'solar_1kw',
                                index,
                                'solar_pannel_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter solar panel serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            ups serial number
                          </label>
                          <input
                            type="text"
                            value={item.ups_sno}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'solar_1kw',
                                index,
                                'ups_sno',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter ups serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial Number
                          </label>
                          <input
                            type="text"
                            value={item.serial_no}
                            onChange={(e) =>
                              handlePowerSystemChange(
                                'solar_1kw',
                                index,
                                'serial_no',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div className="md:col-span-2 lg:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo.length > 0 ? (
                            <div className="flex flex-wrap gap-2 mb-2">
                              {item.photo.map((photo, photoIndex) => (
                                <div key={photoIndex} className="relative">
                                  <img
                                    src={
                                      isDataUrl(photo)
                                        ? photo
                                        : `${ImgbaseUrl}/${photo}`
                                    }
                                    alt="Power System"
                                    className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src =
                                        photo;
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePowerSystemPhotoRemove(
                                        'solar_1kw',
                                        index,
                                        photoIndex,
                                      )
                                    }
                                    className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              triggerPowerSystemPhotoUpload('solar_1kw', index)
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            Add Photo
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setMpptSolar1kw, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          
            {/* Earthpit */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Earthpit
                </h3>
                <button
                  onClick={() => addEquipmentItem('earthpit')}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {earthpit.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No earthpit items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {earthpit.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          Earthpit Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeEquipmentItem('earthpit', index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            capacity
                          </label>
                          <input
                            type="text"
                            value={item.capacity}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'earthpit',
                                index,
                                'capacity',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter capacity"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Latitude
                          </label>
                          <input
                            type="text"
                            value={item.latitude}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'earthpit',
                                index,
                                'latitude',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter latitude"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Longitude
                          </label>
                          <input
                            type="text"
                            value={item.longitude}
                            onChange={(e) =>
                              handleEquipmentChange(
                                'earthpit',
                                index,
                                'longitude',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter longitude"
                          />
                        </div>

                        <div className="md:col-span-2 lg:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.photo)
                                    ? item.photo
                                    : `${ImgbaseUrl}/${item.photo}`
                                }
                                alt="Earthpit"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleEquipmentChange(
                                    'earthpit',
                                    index,
                                    'photo',
                                    '',
                                  )
                                }
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerEarthpitPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.video}
                          onPick={pickVideo}
                          onChange={(v) => setItemVideo(setEarthpit, index, v)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Electricity Meter Section */}
            <div className="border-t border-gray-200 pt-8">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Electricity Meter
              </h3>
              <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Meter No
                    </label>
                    <input
                      type="text"
                      value={electricityMeter.meter_no}
                      onChange={(e) =>
                        handleElectricityMeterChange('meter_no', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter meter number"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Photo
                    </label>
                    {electricityMeter.photo ? (
                      <div className="relative mb-2">
                        <img
                          src={
                            isDataUrl(electricityMeter.photo)
                              ? electricityMeter.photo
                              : `${ImgbaseUrl}/${electricityMeter.photo}`
                          }
                          alt="Electricity Meter"
                          className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              electricityMeter.photo;
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleElectricityMeterChange('photo', '')
                          }
                          className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={triggerElectricityMeterPhotoUpload}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      {electricityMeter.photo ? 'Change Photo' : 'Upload Photo'}
                    </button>
                  </div>
                  <VideoField
                    value={electricityMeter.video}
                    onPick={pickVideo}
                    onChange={(v) =>
                      setElectricityMeter((prev) => ({ ...prev, video: v }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* RFMS Filters Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  RFMS Filters
                </h3>
                <button
                  onClick={addRFMSFiltersItem}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Item
                </button>
              </div>

              {rfmsFilters.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p>No RFMS filter items configured.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {rfmsFilters.map((item, index) => (
                    <div
                      key={index}
                      className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-700">
                          RFMS Filter Item {index + 1}
                        </span>
                        <button
                          onClick={() => removeRFMSFiltersItem(index)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Type
                          </label>
                          <input
                            type="text"
                            value={item.type}
                            onChange={(e) =>
                              handleRFMSFiltersChange(
                                index,
                                'type',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter type (e.g., Staff Pass Filter)"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Make
                          </label>
                          <input
                            type="text"
                            value={item.data.make}
                            onChange={(e) =>
                              handleRFMSFiltersChange(
                                index,
                                'data.make',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter make"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Serial
                          </label>
                          <input
                            type="text"
                            value={item.data.serial}
                            onChange={(e) =>
                              handleRFMSFiltersChange(
                                index,
                                'data.serial',
                                e.target.value,
                              )
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter serial number"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Photo
                          </label>
                          {item.data.photo ? (
                            <div className="relative mb-2">
                              <img
                                src={
                                  isDataUrl(item.data.photo)
                                    ? item.data.photo
                                    : `${ImgbaseUrl}/${item.data.photo}`
                                }
                                alt="RFMS Filter"
                                className="h-20 w-auto rounded-md border border-gray-200 object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    item.data.photo;
                                }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleRFMSFiltersChange(
                                    index,
                                    'data.photo',
                                    '',
                                  )
                                }
                                className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => triggerRfmsPhotoUpload(index)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                          >
                            <Upload className="h-4 w-4" />
                            {item.data.photo ? 'Change Photo' : 'Upload Photo'}
                          </button>
                        </div>

                        <VideoField
                          value={item.data?.video}
                          onPick={pickVideo}
                          onChange={(v) =>
                            setRfmsFilters((prev) =>
                              prev.map((it, i) =>
                                i === index
                                  ? { ...it, data: { ...it.data, video: v } }
                                  : it,
                              ),
                            )
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Equipment Photos Section */}
            <div className="border-t border-gray-200 pt-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Electrical wiring Photos
                </h3>
                <button
                  onClick={triggerEquipmentPhotoUpload}
                  className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add Photo
                </button>
              </div>
              <input
                type="file"
                ref={equipmentPhotoFileInput}
                onChange={handleFileUpload('equipment')}
                accept="image/*"
                multiple
                className="hidden"
              />
              <input
                type="file"
                ref={smartRackFileInput}
                onChange={handleSmartRackPhotoUpload}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={powerSystemFileInput}
                onChange={handlePowerSystemPhotoUpload}
                accept="image/*"
                multiple
                className="hidden"
              />
              <input
                type="file"
                ref={fdmsFrontFileInput}
                onChange={(e) => handleFdmsPhotoUpload(e, 'front')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={fdmsLeftFileInput}
                onChange={(e) => handleFdmsPhotoUpload(e, 'left')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={fdmsRightFileInput}
                onChange={(e) => handleFdmsPhotoUpload(e, 'right')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={fdmsQrFileInput}
                onChange={(e) => handleFdmsPhotoUpload(e, 'qr')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={sfp100gFileInput}
                onChange={(e) => handleSFPPhotoUpload(e, '100g')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={sfp1gFileInput}
                onChange={(e) => handleSFPPhotoUpload(e, '1g')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={sfp10gFileInput}
                onChange={(e) => handleSFPPhotoUpload(e, '10g')}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={extraSfpFileInput}
                onChange={handleExtraSfpPhotoUpload}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={routerFileInput}
                onChange={handleRouterPhotoUpload}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={earthpitFileInput}
                onChange={handleEarthpitPhotoUpload}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={rfmsPhotoFileInput}
                onChange={handleRfmsPhotoUpload}
                accept="image/*"
                className="hidden"
              />
              <input
                type="file"
                ref={electricityMeterFileInput}
                onChange={handleElectricityMeterPhotoUpload}
                accept="image/*"
                className="hidden"
              />

              {equipmentPhotos.length === 0 ? (
                <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <ImageIcon className="h-8 w-8 mx-auto mb-2" />
                  <p>No equipment photos added.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {equipmentPhotos.map((photo, index) => (
                    <div key={index} className="relative group">
                      <div className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                        <img
                          src={
                            isDataUrl(photo) ? photo : `${ImgbaseUrl}/${photo}`
                          }
                          alt={`Equipment Photo ${index + 1}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = photo;
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handlePhotoRemove('equipment', index)}
                          className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GPInstallationEdit;
