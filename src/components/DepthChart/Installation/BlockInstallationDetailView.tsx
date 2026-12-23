import React, { useEffect, useState } from "react";
import axios from "axios";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import { getAuthHeaders, hasViewOnlyAccess } from "../../../utils/accessControl";
import { 
  MapPin, 
  Phone, 
  Check, 
  X, 
  Edit3, 
  Trash2,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  Server,
  Cable,
  Settings,
  Blocks
} from "lucide-react";
import { ErrorPage, LoadingPage } from "../../hooks/useActivities";
import { Header } from "../../Breadcrumbs/Header";
import { Label } from "recharts";

interface BlockInstallationDetail {
  id: number;
  user_id: number;
  state_code: string;
  district_code: string;
  block_code: string;
  block_name: string;
  block_latitude: string;
  block_longitude: string;
  block_photos: string[];
  smart_rack: any;
  fdms_shelf: any;
  ip_mpls_router: any;
  sfp_10g_40: any; // Changed from sfp_10g
  sfp_1g_10: any;  // Changed from sfp_1g
  sfp_10g_10: any; // Changed from sfp_100g
  rfms: any;
  RFMS_FILTERS: any;
  equipment_photo: string[];
  fiber_entry: any;
  splicing_photo: any;
  block_contacts: any;
  status?: string;
  created_at: string;
  updated_at: string;
  state_name?: string;
  district_name?: string;
  username: string;
  user_contact: string;
  electrical_wiring_photo:string;
  FWDM_Filter?:string;
  version?:string | '';
}

const BASEURL = import.meta.env.VITE_TraceAPI_URL;
const baseUrl = import.meta.env.VITE_Image_URL;

const BlockInstallationDetailView = () => {
  const [detail, setDetail] = useState<BlockInstallationDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const { id } = useParams();
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchDetails = async () => {
    try {
      const response = await axios.get(`${BASEURL}/get-block-installation`,{
        headers: getAuthHeaders()
      });
      if (response.data.status && response.data.data) {
        const foundRecord = response.data.data.find((item: BlockInstallationDetail) => item.id.toString() === id);
        if (foundRecord) {
          setDetail(foundRecord);
        } else {
          setError('Installation record not found');
        }
      } else {
        setError('No installation data found');
      }
    } catch (err: any) {
      setError(err.message || "Failed to fetch installation data");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this installation record?")) return;
    try {
      setActionLoading('delete');
      await axios.delete(`${BASEURL}/block-installation/${id}`);
      toast.success("Installation record deleted successfully.");
      window.history.back();
    } catch (error) {
      toast.error("Failed to delete installation record.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleEdit = async () => {
    navigate(`/installation/block-edit/${id}`);
  };

  const handleStatusUpdate = async (status: 'ACCEPT' | 'REJECT' | 'PENDING') => {
    if (!window.confirm(`Are you sure you want to ${status.toLowerCase()} this installation?`)) return;
    
    try {
      setActionLoading(status.toLowerCase());
      
      const response = await axios.post(`${BASEURL}/update-status`, {
        type: "block-installation",
        id: id,
        status: status
      });

      if (response.data.status) {
        toast.success(`Installation ${status.toLowerCase()}ed successfully.`);
        
        // Update local state to reflect the new status
        if (detail) {
          setDetail({
            ...detail,
            status: status
          });
        }
        
        // Optionally refresh the data
        await fetchDetails();
      } else {
        toast.error(response.data.message || `Failed to ${status.toLowerCase()} installation.`);
      }
    } catch (error: any) {
      console.error(`Error ${status.toLowerCase()}ing installation:`, error);
      toast.error(error.response?.data?.message || `Failed to ${status.toLowerCase()} installation.`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleAccept = () => handleStatusUpdate('ACCEPT');
  const handleReject = () => handleStatusUpdate('REJECT');
  const handlePending = () => handleStatusUpdate('PENDING');

  if (loading) {
    return <LoadingPage />;
  }

  if (error) {
    return <ErrorPage error={error} />;
  }

  const InfoCard = ({ title, icon: Icon, children, className = "" }: {
    title: string;
    icon: any;
    children: React.ReactNode;
    className?: string;
  }) => (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-300 ${className}`}>
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg">
          <Icon className="h-5 w-5 text-blue-600" />
        </div>
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      </div>
      {children}
    </div>
  );

  const ImageDisplay = ({ src, alt, title }: { src: string; alt: string; title: string }) => (
    <div className="mt-4">
      <h3 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
        <ImageIcon className="h-4 w-4" />
        {title}
      </h3>
      <div className="relative group cursor-pointer" onClick={() => setZoomImage(src)}>
        <div className="w-full h-48 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          <img
            src={src}
            alt={alt}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-all duration-300 rounded-lg flex items-center justify-center">
          <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-white p-2 rounded-full shadow-lg">
            <ImageIcon className="h-4 w-4 text-gray-600" />
          </div>
        </div>
      </div>
    </div>
  );

  const isVideoPath = (value: string) =>
    /\.(mp4|mov|webm|mkv|3gp|avi)(\?|$)/i.test(value);

  const VideoPlayer = ({ src }: { src: string }) => (
    <video
      src={src.startsWith('http') ? src : `${baseUrl}${src}`}
      controls
      className="mt-2 w-48 h-32 rounded-lg border border-gray-200 bg-black"
    />
  );

  const MultiImageDisplay = ({ photos, title }: { photos: string[] | string; title: string }) => {
    let photoArray: string[] = [];
    let video: string | null = null;

    let parsed: any = photos;
    if (typeof photos === 'string') {
      try {
        parsed = JSON.parse(photos);
      } catch (err) {
        parsed = photos;
      }
    }
    if (Array.isArray(parsed)) {
      photoArray = parsed;
    } else if (parsed && typeof parsed === 'object') {
      // New shape: { photos: [...], video: "..." }
      photoArray = Array.isArray(parsed.photos) ? parsed.photos : [];
      video = parsed.video || null;
    } else if (parsed) {
      photoArray = [parsed];
    }

    return (
      <div className="mt-4">
        <h3 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
          <ImageIcon className="h-4 w-4" />
          {title}
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {photoArray.map((photoUrl, index) => (
            <div
              key={index}
              className="relative group cursor-pointer"
              onClick={() => setZoomImage(`${baseUrl}${photoUrl}`)}
            >
              <div className="w-full h-32 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                <img
                  src={`${baseUrl}${photoUrl}`}
                  alt={`${title} ${index + 1}`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            </div>
          ))}
        </div>
        {video && (
          <div>
            <h4 className="text-xs font-medium text-gray-600 mt-3">Video</h4>
            <VideoPlayer src={video} />
          </div>
        )}
      </div>
    );
  };

  const DataRow = ({ label, value }: { label: string; value: string }) => (
    <div className="flex justify-between items-center py-2 border-b border-gray-50 last:border-b-0">
      <span className="text-sm text-gray-600 font-medium">{label}</span>
      <span className="text-sm text-gray-900 font-semibold">{value || 'N/A'}</span>
    </div>
  );
  const NoData = ({label,value}:{label:string;value:string}) =>(
     <div className="mb-4 mt-4">
        <h4 className="font-medium text-gray-700 mb-2">{label}</h4>
      
      <div className="text-center py-8 text-gray-400  bg-gray-50 rounded-lg">
        <Server className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">{value}</p>
      </div>
      </div>
  );

  const EquipmentDetails = ({ equipmentData, title, excludeFields = [] }: { 
  equipmentData: any; 
  title: string; 
  excludeFields?: string[];
}) => {
  if (!equipmentData) return null;

  let data: any = equipmentData;
  if (typeof equipmentData === 'string') {
    try {
      data = JSON.parse(equipmentData);
    } catch {
      return null;
    }
  }

  if (Array.isArray(data) && data.length === 0) return null;
  if (typeof data === 'object' && Object.keys(data).length === 0) return null;

  const renderValue = (key: string, value: any): React.ReactNode => {
  if (value === null || value === undefined || value === '') {
    return <span className="text-gray-400">N/A</span>;
  }
  
  // Handle nested objects - recursively display their properties
  if (typeof value === 'object' && !Array.isArray(value)) {
    return (
      <div className="space-y-1 ml-2">
        {Object.entries(value).map(([nestedKey, nestedValue]: [string, any]) => (
          <div key={nestedKey} className="flex justify-between items-start gap-2 text-xs">
            <span className="text-gray-500 capitalize">{nestedKey.replace(/_/g, ' ')}:</span>
            <div className="text-right">
              {renderValue(nestedKey, nestedValue)}
            </div>
          </div>
        ))}
      </div>
    );
  }
  
  // Handle arrays
  if (Array.isArray(value)) {
    return <span className="font-medium">{value.join(', ') || 'N/A'}</span>;
  }
  
  // Handle video paths
  if (typeof value === 'string' && isVideoPath(value)) {
    return <VideoPlayer src={value} />;
  }

  // Handle image paths
  if (typeof value === 'string' && (
    value.includes('.jpg') || 
    value.includes('.jpeg') || 
    value.includes('.png') || 
    value.includes('.gif') ||
    value.startsWith('http') && (value.includes('photo') || value.includes('image'))
  )) {
    return (
      <div className="mt-2">
        <div className="relative group cursor-pointer" onClick={() => setZoomImage(value.startsWith('http') ? value : `${baseUrl}${value}`)}>
          <div className="w-24 h-24 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
            <img
              src={value.startsWith('http') ? value : `${baseUrl}${value}`}
              alt={`${key} image`}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>
        </div>
      </div>
    );
  }
  
  // Handle primitive values (string, number, boolean)
  return <span className="font-medium">{String(value) || 'N/A'}</span>;
};

  const filterEntries = (obj: any) => {
    return Object.entries(obj).filter(([key]) => !excludeFields.includes(key));
  };

  const orderEntries = (entries: [string, any][]) => {
    const fieldOrder = ['front_photo', 'left_photo', 'make', 'manifold', 'right_photo', 'qr_photo'];
    
    return entries.sort((a, b) => {
      const indexA = fieldOrder.indexOf(a[0]);
      const indexB = fieldOrder.indexOf(b[0]);
      
      if (indexA !== -1 && indexB !== -1) {
        return indexA - indexB;
      }
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return 0;
    });
  };

  return (
    <div className="mb-4">
  <h4 className="font-medium text-gray-700 mb-2">{title}</h4>
  {Array.isArray(data) ? (
    data.map((item: any, index: number) => {
      // Create a modified item with updated count
      const modifiedItem = { ...item };
      if (modifiedItem.count) {
        modifiedItem.count = `${index + 1}/${modifiedItem.count}`;
      }
      
      return (
        <div key={index} className="bg-gray-50 p-3 rounded mb-2">
          {typeof modifiedItem === 'object' ? orderEntries(filterEntries(modifiedItem)).map(([key, value]) => (
            <div key={key} className="flex justify-between items-start text-sm mb-2 last:mb-0">
              <span className="text-gray-600 capitalize font-medium">{key.replace(/_/g, ' ')}:</span>
              <div className="text-right">
                {renderValue(key, value)}
              </div>
            </div>
          )) : (
            <div className="text-sm">
              <span className="font-medium">{modifiedItem}</span>
            </div>
          )}
        </div>
      );
    })
  ) : (
    <div className="bg-gray-50 p-3 rounded">
      {orderEntries(filterEntries(data)).map(([key, value]) => (
        <div key={key} className="flex justify-between items-start text-sm mb-2 last:mb-0">
          <span className="text-gray-600 capitalize font-medium">{key.replace(/_/g, ' ')}:</span>
          <div className="text-right">
            {renderValue(key, value)}
          </div>
        </div>
      ))}
    </div>
  )}
</div>
  );
};

  const ActionButton = ({ 
    onClick, 
    icon: Icon, 
    label, 
    variant = 'primary',
    loading = false,
    disabled = false
  }: {
    onClick: () => void;
    icon: any;
    label: string;
    variant?: 'primary' | 'success' | 'warning' | 'danger';
    loading?: boolean;
    disabled?: boolean;
  }) => {
    const variants = {
      primary: 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white',
      success: 'bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white',
      warning: 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white',
      danger: 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white'
    };

    return (
      <button
        onClick={onClick}
        disabled={loading || disabled}
        className={`${variants[variant]} px-6 py-3 rounded-lg font-medium shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Icon className="h-4 w-4" />
        )}
        {label}
      </button>
    );
  };

  const viewOnly = hasViewOnlyAccess();

  if (!detail) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="bg-white p-8 rounded-xl shadow-lg text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">No installation data available.</p>
        </div>
      </div>
    );
  }

  return (
    <>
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

      <div className="min-h-screen">
        <ToastContainer />

        <div className="container mx-auto px-1">
          {/* Header */}
          <Header activeTab="installation" BackBut={true} />
          
          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8 mb-8 mt-3">
            {/* Location Details */}
            <InfoCard title="Location Details" icon={MapPin}>
              <div className="space-y-1">
                {detail.state_name && <DataRow label="State" value={detail.state_name} />}
                {detail.district_name && <DataRow label="District" value={detail.district_name} />}
                <DataRow label="State Code" value={detail.state_code} />
                <DataRow label="District Code" value={detail.district_code} />
                <DataRow label="Block Code" value={detail.block_code} />
                <DataRow label="Block Name" value={detail.block_name} />
                <DataRow label="Latitude" value={detail.block_latitude} />
                <DataRow label="Longitude" value={detail.block_longitude} />
              </div>
              
              {detail.block_photos && detail.block_photos.length > 0 ? (
                <MultiImageDisplay photos={detail.block_photos} title="Block Photos" />
              ): (
                <NoData label="Block Photos" value = "Block Photos Not Available"/>
              )
                }
               {detail.electrical_wiring_photo ? (


                <MultiImageDisplay photos={detail.electrical_wiring_photo} title="Electrical Wiring" />


               ):(
                  <NoData label="Electrical Wiring Photos" value = "Electrical Wiring Photos Not Available"/>

               )}
             
            </InfoCard>

            {/* Equipment Information */}
            <InfoCard title="Equipment Information" icon={Server}>
              <div className="space-y-4">
                {detail.smart_rack != '[]'?(
                  <EquipmentDetails equipmentData={detail.smart_rack} title="Smart Rack" excludeFields={['type']} />
                ):(
                  <NoData label="Smart Rack" value = "Smart Rack Not Available"/>

                )}
                {detail.fdms_shelf != '[]' ? (
                  <EquipmentDetails equipmentData={detail.fdms_shelf} title="FDMS Shelf" excludeFields={['count']} />
                ):(
                  <NoData label="FDMS Shelf" value = " FDMS Shelf Not Available"/>

                )}
                {detail.ip_mpls_router ? (
                  <EquipmentDetails equipmentData={detail.ip_mpls_router} title="IP MPLS Router" />
                ):(
                  <NoData label="IP MPLS Router" value = " IP MPLS Router Not Available"/>

                )}
                {detail.rfms != "[]" ? (
                  <EquipmentDetails equipmentData={detail.rfms} title="RFMS" />
                ) : 
                  (
                  <NoData label="RFMS" value = "RFMS Not Available"/>

                  )
                }
                {detail.FWDM_Filter != "[]" ? (
                    <EquipmentDetails equipmentData={detail.FWDM_Filter} title="FWDM Filters" />

                ):(
                  <NoData label="FWDM Filters" value = "FWDM Filters Not Available"/>

                )}
              </div>

              {detail.equipment_photo && detail.equipment_photo.length > 0 ? (
                <MultiImageDisplay photos={detail.equipment_photo} title="Equipment Photos" />
              ):(
                  <NoData label="Equipment Photos" value = "Equipment Photos Not Available"/>

              )}
            </InfoCard>

            {/* Network Components */}
            <InfoCard title="Network Components" icon={Cable}>
              <div className="space-y-4">
                {detail.sfp_10g_40 != '[]' ? (
                  <EquipmentDetails equipmentData={detail.sfp_10g_40} title="SFP 10G/40" />
                ):(
                  <NoData label="SFP 10G/40" value = "SFP 10G/40 Not Available"/>

                )}
                {detail.sfp_1g_10 != '[]' ? (
                  <EquipmentDetails equipmentData={detail.sfp_1g_10} title="SFP 1G/10" />
                ):(
                  <NoData label="SFP 1G/10" value = "SFP 1G/10 Not Available"/>

                )}
                {detail.sfp_10g_10 != '[]'? (
                  <EquipmentDetails equipmentData={detail.sfp_10g_10} title="SFP 10G/10" />
                ):(
                  <NoData label="SFP 10G/10" value = "SFP 10G/10 Not Available"/>

                )}
                {!detail.sfp_10g_40 && !detail.sfp_1g_10 && !detail.sfp_10g_10 && (
                  <div className="text-center py-8 text-gray-400">
                    <Cable className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No network components data available</p>
                  </div>
                )}
              </div>
            </InfoCard>

            {/* Fiber & Splicing */}
            <InfoCard title="Fiber & Splicing" icon={Cable}>
              <div className="space-y-4">
                {detail.fiber_entry != '[]' ? (
                  <MultiImageDisplay photos={detail.fiber_entry} title="Fiber Entry" />
                ):(
                  <NoData label="Fiber Entry" value = "Fiber Entry Not Available"/>

                )}
                {detail.splicing_photo && detail.splicing_photo != '[]' ? (
                  <MultiImageDisplay photos={detail.splicing_photo} title="Splicing Photos" />
                ):(
                  <NoData label="Splicing Photos" value = "Splicing Photos Not Available"/>

                )}
                {!detail.fiber_entry && (!detail.splicing_photo || detail.splicing_photo.length === 0) && (
                  <div className="text-center py-8 text-gray-400">
                    <Cable className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No fiber/splicing data available</p>
                  </div>
                )}
              </div>
            </InfoCard>

            {/* Contact Information */}
            <InfoCard title="Contact Information" icon={Phone}>
              <div className="space-y-4">
                {detail.block_contacts && (
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">Block Contacts</h4>
                    <EquipmentDetails equipmentData={detail.block_contacts} title="" />
                  </div>
                )}
              </div>
            </InfoCard>

            {/* Installation Details */}
            <InfoCard title="Installation Details" icon={Settings}>
              <div className="space-y-1">
                {detail.status && (
                  <div className="flex justify-between items-center py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-600 font-medium">Status</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      detail.status === 'ACCEPT' 
                        ? 'bg-green-100 text-green-800 border border-green-200' 
                        : detail.status === 'REJECT'
                        ? 'bg-red-100 text-red-800 border border-red-200'
                        : 'bg-yellow-100 text-yellow-800 border border-yellow-200'
                    }`}>
                      {detail.status === 'ACCEPT' ? 'Accepted' : detail.status === 'REJECT' ? 'Rejected' : 'Pending'}
                    </span>
                  </div>
                )}
                <DataRow label="Installation ID" value={detail.id.toString()} />
                <DataRow label="Created At" value={new Date(detail.created_at).toLocaleString()} />
                <DataRow label="Updated At" value={new Date(detail.updated_at).toLocaleString()} />
                <DataRow label="Username" value={detail.username} />
                <DataRow label="Mobile Number" value={detail.user_contact} />
                  {detail.version && (
                <DataRow label="Version" value={detail.version.toString()} />
                )}
              </div>
              <Link
                target='_blank'
                to= {`/audit-logs?survey_id=${detail.block_code}`}
                className="flex-none h-10 px-4 py-2 text-sm font-medium text-blue-600 bg-white border border-gray-300 rounded-md hover:bg-gray-50 outline-none dark:bg-gray-700 dark:text-blue-400 dark:border-gray-600 dark:hover:bg-gray-600 whitespace-nowrap flex items-center gap-2"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  Logs
                </Link>
            </InfoCard>
          </div>

          {/* Action Buttons */}
          {!viewOnly && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Actions</h3>
              
              {/* Current Status Display */}
              {detail.status && (
                <div className="mb-4 p-3 rounded-lg bg-gray-50 text-center">
                  <span className="text-sm text-gray-600">Current Status: </span>
                  <span className={`font-semibold ${
                    detail.status === 'ACCEPT' ? 'text-green-600' : 
                    detail.status === 'REJECT' ? 'text-red-600' : 
                    'text-yellow-600'
                  }`}>
                    {detail.status === 'ACCEPT' ? 'Accepted' : detail.status === 'REJECT' ? 'Rejected' : 'Pending'}
                  </span>
                </div>
              )}
              
              <div className="flex flex-wrap gap-4 justify-center">
                   <ActionButton
                      onClick={handlePending}
                      icon={AlertCircle}
                      label={detail.status === 'PENDING' ? 'Pending' : 'Mark as Pending'}
                      variant="warning"
                      loading={actionLoading === 'pending'}
                      disabled={detail.status === 'PENDING'}
                    />
                {/* Accept Button */}
                <ActionButton
                  onClick={handleAccept}
                  icon={Check}
                  label={detail.status === 'ACCEPT' ? 'Accepted' : 'Accept Installation'}
                  variant="success"
                  loading={actionLoading === 'accept'}
                  disabled={detail.status === 'ACCEPT'}
                />
                
                {/* Reject Button */}
                <ActionButton
                  onClick={handleReject}
                  icon={X}
                  label={detail.status === 'REJECT' ? 'Rejected' : 'Reject Installation'}
                  variant="danger"
                  loading={actionLoading === 'reject'}
                  disabled={detail.status === 'REJECT'}
                />
                
                {/* Edit Button */}
                <ActionButton
                  onClick={handleEdit}
                  icon={Edit3}
                  label="Edit Installation"
                  variant="primary"
                />
                
                {/* Delete Button */}
                <ActionButton
                  onClick={handleDelete}
                  icon={Trash2}
                  label="Delete Installation"
                  variant="danger"
                  loading={actionLoading === 'delete'}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default BlockInstallationDetailView;