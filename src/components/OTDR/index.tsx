import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Download, FileText, Upload, X, Activity } from 'lucide-react';
import { StateData, District, Block } from '../../types/survey';
import { getAuthHeaders } from '../../utils/accessControl';
import SearchableSelect from '../Forms/SearchableSelect';

const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;

const CABLE_TYPES = ['24F', '48F'] as const;
type CableType = (typeof CABLE_TYPES)[number];

const getFileNameFromDisposition = (disposition?: string): string | null => {
  if (!disposition) return null;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf8) return decodeURIComponent(utf8[1].trim().replace(/"/g, ''));
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : null;
};

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

function OTDRPage() {
  const [states, setStates] = useState<StateData[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);

  const [stateCode, setStateCode] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [blockCode, setBlockCode] = useState('');
  const [cableType, setCableType] = useState<CableType>('24F');
  const [files, setFiles] = useState<File[]>([]);

  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingBlocks, setLoadingBlocks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedState = states.find((s) => String(s.state_code) === stateCode);
  const selectedDistrict = districts.find(
    (d) => String(d.district_code) === districtCode,
  );
  const selectedBlock = blocks.find((b) => String(b.block_code) === blockCode);

  useEffect(() => {
    const fetchStates = async () => {
      try {
        setLoadingStates(true);
        const res = await fetch(`${TraceBASEURL}/states`, {
          headers: getAuthHeaders(),
        });
        if (!res.ok) throw new Error('Failed to fetch states');
        const result = await res.json();
        setStates(result.success ? result.data : []);
      } catch (e) {
        console.error('Error fetching states:', e);
      } finally {
        setLoadingStates(false);
      }
    };
    fetchStates();
  }, []);

  useEffect(() => {
    setDistricts([]);
    if (!selectedState) return;
    const fetchDistricts = async () => {
      try {
        setLoadingDistricts(true);
        const res = await fetch(
          `${TraceBASEURL}/districtsdata?state_code=${selectedState.state_id}`,
          { headers: getAuthHeaders() },
        );
        if (!res.ok) throw new Error('Failed to fetch districts');
        setDistricts((await res.json()) || []);
      } catch (e) {
        console.error('Error fetching districts:', e);
      } finally {
        setLoadingDistricts(false);
      }
    };
    fetchDistricts();
  }, [selectedState?.state_id]);

  useEffect(() => {
    setBlocks([]);
    if (!selectedDistrict) return;
    const fetchBlocks = async () => {
      try {
        setLoadingBlocks(true);
        const res = await fetch(
          `${TraceBASEURL}/blocksdata?district_code=${selectedDistrict.district_id}`,
          { headers: getAuthHeaders() },
        );
        if (!res.ok) throw new Error('Failed to fetch blocks');
        setBlocks((await res.json()) || []);
      } catch (e) {
        console.error('Error fetching blocks:', e);
      } finally {
        setLoadingBlocks(false);
      }
    };
    fetchBlocks();
  }, [selectedDistrict?.district_id]);

  const handleStateChange = (value: string) => {
    setStateCode(value);
    setDistrictCode('');
    setBlockCode('');
  };

  const handleDistrictChange = (value: string) => {
    setDistrictCode(value);
    setBlockCode('');
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const pdfs = Array.from(list).filter(
      (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name),
    );
    if (pdfs.length < list.length) {
      setError('Only PDF files are allowed. Non-PDF files were skipped.');
    } else {
      setError(null);
    }
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}_${f.size}`));
      return [...prev, ...pdfs.filter((f) => !existing.has(`${f.name}_${f.size}`))];
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) =>
    setFiles((prev) => prev.filter((_, i) => i !== index));

  const canSubmit =
    !!selectedState && !!selectedDistrict && !!selectedBlock && files.length > 0;

  const handleDownload = async () => {
    if (!canSubmit || !selectedState || !selectedDistrict || !selectedBlock) {
      setError('Select state, district, block and at least one PDF file.');
      return;
    }
    setError(null);
    setSuccess(null);

    const formData = new FormData();
    files.forEach((f) => formData.append('pdfs', f));
    formData.append('state', selectedState.state_name);
    formData.append('district', selectedDistrict.district_name);
    formData.append('block', selectedBlock.block_name);
    formData.append('cable_type', cableType);

    try {
      setSubmitting(true);
      // Content-Type (with boundary) is set by the browser for FormData.
      const res = await axios.post(`${TraceBASEURL}/otdr/pdf-to-excel`, formData, {
        headers: getAuthHeaders(),
        responseType: 'blob',
      });

      const blob: Blob = res.data;
      // The API may answer with a JSON error even on 200.
      if (blob.type.includes('application/json')) {
        const json = JSON.parse(await blob.text());
        throw new Error(json.message || json.error || 'Conversion failed');
      }

      const fileName =
        getFileNameFromDisposition(res.headers['content-disposition']) ||
        `OTDR_${selectedBlock.block_name}_${cableType}.xlsx`;

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setSuccess(`Downloaded ${fileName}`);
    } catch (e: any) {
      let message = e?.message || 'Failed to download OTDR Excel';
      const data = e?.response?.data;
      if (data instanceof Blob) {
        try {
          const json = JSON.parse(await data.text());
          message = json.message || json.error || message;
        } catch {
          /* not JSON */
        }
      }
      console.error('OTDR download error:', e);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200 px-7 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-blue-400">
              <Activity className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">OTDR</h1>
              <p className="text-sm text-gray-600">
                Convert OTDR PDF reports to Excel
              </p>
            </div>
          </div>
          <nav>
            <ol className="flex items-center gap-2">
              <li>
                <Link className="font-medium" to="/dashboard">
                  Dashboard /
                </Link>
              </li>
              <li className="font-medium text-primary">OTDR</li>
            </ol>
          </nav>
        </div>
      </header>

      <div className="p-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-6">
          <h2 className="text-lg font-semibold text-gray-900">Download OTDR</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                State <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                value={stateCode}
                onChange={handleStateChange}
                disabled={loadingStates || submitting}
                options={states.map((s) => ({
                  value: String(s.state_code),
                  label: s.state_name,
                }))}
                placeholder={loadingStates ? 'Loading...' : 'Select State'}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                District <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                value={districtCode}
                onChange={handleDistrictChange}
                disabled={!selectedState || loadingDistricts || submitting}
                options={districts.map((d) => ({
                  value: String(d.district_code),
                  label: d.district_name,
                }))}
                placeholder={loadingDistricts ? 'Loading...' : 'Select District'}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Block <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                value={blockCode}
                onChange={setBlockCode}
                disabled={!selectedDistrict || loadingBlocks || submitting}
                options={blocks.map((b) => ({
                  value: String(b.block_code),
                  label: b.block_name,
                }))}
                placeholder={loadingBlocks ? 'Loading...' : 'Select Block'}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cable Type <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                {CABLE_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    disabled={submitting}
                    onClick={() => setCableType(type)}
                    className={`flex-1 h-10 rounded-md border text-sm font-medium transition-colors ${
                      cableType === type
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              OTDR PDF Files <span className="text-red-500">*</span>
            </label>
            <div
              onClick={() => !submitting && fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!submitting) addFiles(e.dataTransfer.files);
              }}
              className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-lg p-8 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
            >
              <Upload className="h-8 w-8 text-gray-400" />
              <p className="text-sm text-gray-600">
                Click to select or drag &amp; drop PDF files (multiple allowed)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                className="hidden"
                onChange={(e) => addFiles(e.target.files)}
              />
            </div>

            {files.length > 0 && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-600">
                    {files.length} file{files.length > 1 ? 's' : ''} selected
                  </span>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setFiles([])}
                    className="text-sm text-red-600 hover:underline disabled:opacity-50"
                  >
                    Clear all
                  </button>
                </div>
                <ul className="divide-y divide-gray-100 border border-gray-200 rounded-md max-h-64 overflow-y-auto">
                  {files.map((f, i) => (
                    <li
                      key={`${f.name}_${f.size}`}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-red-500 flex-shrink-0" />
                        <span className="truncate">{f.name}</span>
                        <span className="text-gray-400 flex-shrink-0">
                          ({formatSize(f.size)})
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => removeFile(i)}
                        className="text-gray-400 hover:text-red-600 disabled:opacity-50"
                        aria-label={`Remove ${f.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-md bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-md bg-green-50 border border-green-200 px-4 py-2 text-sm text-green-700">
              {success}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!canSubmit || submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download OTDR
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OTDRPage;
