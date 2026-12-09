import React, { useState, useEffect } from 'react';
import { X, Upload, Trash2, Eye, Download, RefreshCw, Droplets, Eraser } from 'lucide-react';
import {
  Activity,
  ImageUploadResponse,
  UpdatePhotosRequest,
  JointChamberData,
} from '../../types/survey';
import { addImageWatermark, removeWatermark } from '../Services/api';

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
    } catch (e) {
      console.error('Error parsing joint chamber data:', e);
      return null;
    }
  }
  return null;
};

interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  activity: Activity | null;
  baseUrl: string;
  onUpdate: () => void;
  linkName?: string;
}

interface ImageItem {
  id: string;
  url: string;
  isNew: boolean;
  isReplaced: boolean;
  file?: File;
  fieldName: string;
  originalIndex?: number;
  isVideo?: boolean;
}

const ImageModal: React.FC<ImageModalProps> = ({
  isOpen,
  onClose,
  activity,
  baseUrl,
  onUpdate,
  linkName,
}) => {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [watermarkingId, setWatermarkingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRemoving, setBulkRemoving] = useState(false);
  const [bulkAdding, setBulkAdding] = useState(false);
  const BASEURL = import.meta.env.VITE_API_BASE;
  const TraceBASEURL = import.meta.env.VITE_TraceAPI_URL;
  const ImgbaseUrl = import.meta.env.VITE_Image_URL;

  // Event type to photo field mapping with primary and secondary fields
  const eventPhotoFields: Record<
    string,
    {
      primary: keyof Activity;
      secondary?: keyof Activity;
      hasDuct?: boolean;
      hasOfc?: boolean;
      hasJointChamberData?: boolean;
    }
  > = {
    FPOI: { primary: 'fpoiPhotos' },
    DEPTH: { primary: 'depthPhoto' },
    JOINTCHAMBER: { primary: 'jointChamberPhotos', hasJointChamberData: true },
    MANHOLES: { primary: 'manholePhotos' },
    LANDMARK: { primary: 'landmarkPhotos' },
    KILOMETERSTONE: { primary: 'kilometerstonePhotos' },
    FIBERTURN: { primary: 'fiberTurnPhotos' },
    ROUTEINDICATOR: { primary: 'routeIndicatorPhotos' },
    STARTPIT: { primary: 'startPitPhotos' },
    ENDPIT: { primary: 'endPitPhotos', secondary: 'endPitDoc' },
    STARTSURVEY: { primary: 'startPointPhoto', secondary: 'vehicle_image' },
    ENDSURVEY: { primary: 'endPointPhoto' },
    ROADCROSSING: { primary: 'crossingPhotos' },
    HOLDSURVEY: { primary: 'holdPhotos' },
    BLOWING: { primary: 'blowingPhotos' },
    OFCBLOWING: { primary: 'blowingPhotos' },
    DUCT: { primary: 'start_duct', hasDuct: true },
    OFC: { primary: 'start_ofc', hasOfc: true },
    PIPE:{ primary: 'blowingPhotos' },
  };

  useEffect(() => {
    if (activity && isOpen) {
      loadExistingImages();
      setSelectedIds([]);
    }
  }, [activity, isOpen]);

  const loadExistingImages = () => {
    if (!activity) return;

    const fieldMapping = eventPhotoFields[activity.eventType];
    if (!fieldMapping) return;

    const imageItems: ImageItem[] = [];

    // Handle DUCT event specially - load start_duct and end_duct images
    if (fieldMapping.hasDuct) {
      const parseDuctData = (data: any): any[] => {
        if (!data) return [];
        if (Array.isArray(data)) return data;
        if (typeof data === 'string') {
          try {
            return JSON.parse(data);
          } catch {
            return [];
          }
        }
        return [];
      };

      // Load start duct images
      const startDuctData = parseDuctData(activity.start_duct);
      startDuctData.forEach((duct, ductIdx) => {
        if (duct.images && Array.isArray(duct.images)) {
          duct.images.forEach((imgUrl: string, imgIdx: number) => {
            if (imgUrl) {
              imageItems.push({
                id: `start-duct-${ductIdx}-${imgIdx}`,
                url: `${ImgbaseUrl}${imgUrl}`,
                isNew: false,
                isReplaced: false,
                fieldName: 'start_duct',
                originalIndex: imgIdx,
                isVideo: checkIsVideo(imgUrl),
              });
            }
          });
        }
      });

      // Load end duct images
      const endDuctData = parseDuctData(activity.end_duct);
      endDuctData.forEach((duct, ductIdx) => {
        if (duct.images && Array.isArray(duct.images)) {
          duct.images.forEach((imgUrl: string, imgIdx: number) => {
            if (imgUrl) {
              imageItems.push({
                id: `end-duct-${ductIdx}-${imgIdx}`,
                url: `${ImgbaseUrl}${imgUrl}`,
                isNew: false,
                isReplaced: false,
                fieldName: 'end_duct',
                originalIndex: imgIdx,
                isVideo: checkIsVideo(imgUrl),
              });
            }
          });
        }
      });
    } else if (fieldMapping.hasOfc) {
      const parseOfcData = (data: any): any => {
        if (!data) return {};
        if (typeof data === 'object') return data;
        if (typeof data === 'string') {
          try {
            return JSON.parse(data);
          } catch {
            return {};
          }
        }
        return {};
      };

      // Load start OFC images
      const startOfcData = parseOfcData(activity.start_ofc);
      if (startOfcData.images && Array.isArray(startOfcData.images)) {
        startOfcData.images.forEach((imgUrl: string, imgIdx: number) => {
          if (imgUrl) {
            imageItems.push({
              id: `start-ofc-${imgIdx}`,
              url: `${ImgbaseUrl}${imgUrl}`,
              isNew: false,
              isReplaced: false,
              fieldName: 'start_ofc',
              originalIndex: imgIdx,
              isVideo: checkIsVideo(imgUrl),
            });
          }
        });
      }

      // Load end OFC images
      const endOfcData = parseOfcData(activity.end_ofc);
      if (endOfcData.images && Array.isArray(endOfcData.images)) {
        endOfcData.images.forEach((imgUrl: string, imgIdx: number) => {
          if (imgUrl) {
            imageItems.push({
              id: `end-ofc-${imgIdx}`,
              url: `${ImgbaseUrl}${imgUrl}`,
              isNew: false,
              isReplaced: false,
              fieldName: 'end_ofc',
              originalIndex: imgIdx,
              isVideo: checkIsVideo(imgUrl),
            });
          }
        });
      }
    } else {
      // Load primary field images
      const primaryData = activity[fieldMapping.primary];
      if (
        primaryData &&
        typeof primaryData === 'string' &&
        primaryData.trim() !== ''
      ) {
        try {
          const urls = JSON.parse(primaryData);
          if (Array.isArray(urls)) {
            urls.forEach((url, index) => {
              imageItems.push({
                id: `primary-${index}`,
                url: `${ImgbaseUrl}${url}`,
                isNew: false,
                isReplaced: false,
                fieldName: fieldMapping.primary as string,
                originalIndex: index,
                isVideo: checkIsVideo(url),
              });
            });
          }
        } catch (e) {
          // Single image string
          imageItems.push({
            id: 'primary-0',
            url: `${ImgbaseUrl}${primaryData}`,
            isNew: false,
            isReplaced: false,
            fieldName: fieldMapping.primary as string,
            originalIndex: 0,
            isVideo: checkIsVideo(primaryData),
          });
        }
      }

      // Load secondary field images (for STARTSURVEY and ENDPIT)
      if (fieldMapping.secondary) {
        const secondaryData = activity[fieldMapping.secondary];
        if (
          secondaryData &&
          typeof secondaryData === 'string' &&
          secondaryData.trim() !== ''
        ) {
          imageItems.push({
            id: 'secondary-0',
            url: `${ImgbaseUrl}${secondaryData}`,
            isNew: false,
            isReplaced: false,
            fieldName: fieldMapping.secondary as string,
            originalIndex: 0,
            isVideo: checkIsVideo(secondaryData),
          });
        }
      }
    }

    // Load joint chamber point photos (pointA/pointB/pointC)
    if (fieldMapping.hasJointChamberData) {
      const jointChamberData = parseJointChamberData(activity.jointChamberData);
      if (jointChamberData) {
        JOINT_CHAMBER_POINT_KEYS.forEach((key) => {
          const photo = jointChamberData[key]?.photo;
          if (photo) {
            imageItems.push({
              id: `jointChamberData-${key}`,
              url: `${ImgbaseUrl}${photo}`,
              isNew: false,
              isReplaced: false,
              fieldName: `jointChamberData.${key}`,
              originalIndex: 0,
              isVideo: false,
            });
          }
        });
      }
    }

    // Some events other than DEPTH occasionally carry a depthPhoto value too.
    // Surface it for editing whenever it's present, regardless of event type.
    if (
      fieldMapping.primary !== 'depthPhoto' &&
      fieldMapping.secondary !== 'depthPhoto' &&
      activity.depthPhoto &&
      typeof activity.depthPhoto === 'string' &&
      activity.depthPhoto.trim() !== ''
    ) {
      const depthPhotoData = activity.depthPhoto;
      try {
        const urls = JSON.parse(depthPhotoData);
        if (Array.isArray(urls)) {
          urls.forEach((url, index) => {
            imageItems.push({
              id: `depthPhoto-${index}`,
              url: `${ImgbaseUrl}${url}`,
              isNew: false,
              isReplaced: false,
              fieldName: 'depthPhoto',
              originalIndex: index,
              isVideo: checkIsVideo(url),
            });
          });
        }
      } catch (e) {
        imageItems.push({
          id: 'depthPhoto-0',
          url: `${ImgbaseUrl}${depthPhotoData}`,
          isNew: false,
          isReplaced: false,
          fieldName: 'depthPhoto',
          originalIndex: 0,
          isVideo: checkIsVideo(depthPhotoData),
        });
      }
    }

    // Load video from activity.video field
    if (
      activity.video &&
      typeof activity.video === 'string' &&
      activity.video.trim() !== '' &&
      activity.video !== 'null'
    ) {
      imageItems.push({
        id: 'video-main',
        url: `${ImgbaseUrl}${activity.video}`,
        isNew: false,
        isReplaced: false,
        fieldName: 'video',
        originalIndex: 0,
        isVideo: true,
      });
    }

    // Load video from activity.videoDetails field
    if (activity.videoDetails) {
      let videoUrl: string | null = null;
      if (
        typeof activity.videoDetails === 'string' &&
        activity.videoDetails !== 'null'
      ) {
        try {
          const parsed = JSON.parse(activity.videoDetails);
          videoUrl = parsed?.videoUrl?.trim().replace(/(^"|"$)/g, '') || null;
        } catch {}
      } else if (
        typeof activity.videoDetails === 'object' &&
        activity.videoDetails !== null
      ) {
        videoUrl =
          (activity.videoDetails as any)?.videoUrl
            ?.trim()
            .replace(/(^"|"$)/g, '') || null;
      }
      if (videoUrl) {
        imageItems.push({
          id: 'video-details',
          url: `${ImgbaseUrl}${videoUrl}`,
          isNew: false,
          isReplaced: false,
          fieldName: 'videoDetails',
          originalIndex: 1,
          isVideo: true,
        });
      }
    }

    setImages(imageItems);
  };

  const handleFileSelect = (
    event: React.ChangeEvent<HTMLInputElement>,
    targetFieldName?: string,
  ) => {
    const files = event.target.files;
    if (!files || !activity) return;

    const fieldMapping = eventPhotoFields[activity.eventType];
    if (!fieldMapping) return;

    // Use targetFieldName if provided (for specific field uploads), otherwise use primary field
    const fieldName = targetFieldName || (fieldMapping.primary as string);

    Array.from(files).forEach((file, index) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const newImage: ImageItem = {
          id: `new-${Date.now()}-${index}`,
          url: e.target?.result as string,
          isNew: true,
          isReplaced: false,
          file,
          fieldName,
          isVideo: file.type.startsWith('video/'),
        };
        setImages((prev) => [...prev, newImage]);
      };
      reader.readAsDataURL(file);
    });

    // Clear the input
    event.target.value = '';
  };

  const removeImage = (imageId: string) => {
    setImages((prev) => prev.filter((img) => img.id !== imageId));
  };

  const replaceImage = (imageId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      setImages((prev) =>
        prev.map((img) =>
          img.id === imageId
            ? {
                ...img,
                url: e.target?.result as string,
                isNew: true,
                isReplaced: true,
                file,
                isVideo: file.type.startsWith('video/'),
              }
            : img,
        ),
      );
    };
    reader.readAsDataURL(file);
  };

  const uploadImages = async (files: File[]): Promise<string[]> => {
    const formData = new FormData();
    const imageFiles: File[] = [];
    const videoFiles: File[] = [];

    files.forEach((file) => {
      if (file.type.startsWith('video/')) {
        videoFiles.push(file);
      } else {
        imageFiles.push(file);
      }
    });

    imageFiles.forEach((file) => {
      formData.append('images[]', file);
    });
    videoFiles.forEach((file) => {
      formData.append('videos[]', file);
    });

    try {
      const response = await fetch(`${BASEURL}/upload-image`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data: ImageUploadResponse = await response.json();

      // Reconstruct URLs in original file order
      const allUrls: string[] = [];
      let imgIdx = 0;
      let vidIdx = 0;
      files.forEach((file) => {
        if (file.type.startsWith('video/')) {
          allUrls.push((data.data.videos || [])[vidIdx] || '');
          vidIdx++;
        } else {
          allUrls.push((data.data.images || [])[imgIdx] || '');
          imgIdx++;
        }
      });

      return allUrls;
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  };

  const updatePhotos = async (updateData: UpdatePhotosRequest) => {
    try {
      const response = await fetch(`${TraceBASEURL}/update-photos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        throw new Error('Update failed');
      }

      return await response.json();
    } catch (error) {
      console.error('Update error:', error);
      throw error;
    }
  };

  // Some events other than DEPTH occasionally carry a depthPhoto value too.
  // Persist edits to it alongside whatever the event's own primary field is.
  const applyExtraDepthPhoto = async (
    updateData: UpdatePhotosRequest,
    fieldMapping: { primary: keyof Activity },
  ) => {
    if (fieldMapping.primary === 'depthPhoto' || !activity?.depthPhoto) {
      return;
    }

    const depthPhotoImages = images.filter(
      (img) => img.fieldName === 'depthPhoto',
    );

    const newDepthPhotoFiles = depthPhotoImages
      .filter((img) => img.isNew && img.file)
      .map((img) => img.file!);

    let uploadedDepthPhotoUrls: string[] = [];
    if (newDepthPhotoFiles.length > 0) {
      uploadedDepthPhotoUrls = await uploadImages(newDepthPhotoFiles);
    }

    const finalDepthPhotoUrls: string[] = [];
    let uploadedIdx = 0;
    depthPhotoImages.forEach((img) => {
      if (img.isNew) {
        if (uploadedIdx < uploadedDepthPhotoUrls.length) {
          finalDepthPhotoUrls.push(uploadedDepthPhotoUrls[uploadedIdx]);
          uploadedIdx++;
        }
      } else {
        finalDepthPhotoUrls.push(img.url.replace(ImgbaseUrl, ''));
      }
    });

    updateData['depthPhoto'] =
      finalDepthPhotoUrls.length === 0
        ? ''
        : finalDepthPhotoUrls.length === 1
          ? finalDepthPhotoUrls[0]
          : JSON.stringify(finalDepthPhotoUrls);
  };

  const handleSave = async () => {
    if (!activity) return;

    setUploading(true);
    try {
      const fieldMapping = eventPhotoFields[activity.eventType];
      if (!fieldMapping) return;

      // Handle DUCT event specially
      if (fieldMapping.hasDuct) {
        const parseDuctData = (data: any): any[] => {
          if (!data) return [];
          if (Array.isArray(data)) return data;
          if (typeof data === 'string') {
            try {
              return JSON.parse(data);
            } catch {
              return [];
            }
          }
          return [];
        };

        // Get existing duct data
        const existingStartDuct = parseDuctData(activity.start_duct);
        const existingEndDuct = parseDuctData(activity.end_duct);

        // Get images by duct type
        const startDuctImages = images.filter(
          (img) => img.fieldName === 'start_duct',
        );
        const endDuctImages = images.filter(
          (img) => img.fieldName === 'end_duct',
        );

        // Upload new images
        const newStartDuctFiles = startDuctImages
          .filter((img) => img.isNew && img.file)
          .map((img) => img.file!);
        const newEndDuctFiles = endDuctImages
          .filter((img) => img.isNew && img.file)
          .map((img) => img.file!);

        let uploadedStartDuctUrls: string[] = [];
        let uploadedEndDuctUrls: string[] = [];

        if (newStartDuctFiles.length > 0) {
          uploadedStartDuctUrls = await uploadImages(newStartDuctFiles);
        }
        if (newEndDuctFiles.length > 0) {
          uploadedEndDuctUrls = await uploadImages(newEndDuctFiles);
        }

        // Build new start_duct data
        const newStartDuctImages: string[] = [];
        let uploadedIdx = 0;
        startDuctImages.forEach((img) => {
          if (img.isNew) {
            if (uploadedIdx < uploadedStartDuctUrls.length) {
              newStartDuctImages.push(uploadedStartDuctUrls[uploadedIdx]);
              uploadedIdx++;
            }
          } else {
            newStartDuctImages.push(img.url.replace(ImgbaseUrl, ''));
          }
        });

        // Build new end_duct data
        const newEndDuctImages: string[] = [];
        uploadedIdx = 0;
        endDuctImages.forEach((img) => {
          if (img.isNew) {
            if (uploadedIdx < uploadedEndDuctUrls.length) {
              newEndDuctImages.push(uploadedEndDuctUrls[uploadedIdx]);
              uploadedIdx++;
            }
          } else {
            newEndDuctImages.push(img.url.replace(ImgbaseUrl, ''));
          }
        });

        // Preserve existing duct structure with new images
        const updatedStartDuct = existingStartDuct.map((duct, idx) => ({
          coil_number: duct.coil_number || '',
          meter: duct.meter || '',
          images: idx === 0 ? newStartDuctImages : [],
        }));

        const updatedEndDuct = existingEndDuct.map((duct, idx) => ({
          coil_number: duct.coil_number || '',
          meter: duct.meter || '',
          images: idx === 0 ? newEndDuctImages : [],
        }));

        const updateData: UpdatePhotosRequest = {
          id: activity.id,
          start_duct: JSON.stringify(updatedStartDuct),
          end_duct: JSON.stringify(updatedEndDuct),
        };

        // Handle video field for DUCT events
        const simpleVideoItems = images.filter(
          (img) => img.fieldName === 'video',
        );
        if (simpleVideoItems.length > 0) {
          const newFiles = simpleVideoItems
            .filter((img) => img.isNew && img.file)
            .map((img) => img.file!);

          let uploadedUrls: string[] = [];
          if (newFiles.length > 0) {
            uploadedUrls = await uploadImages(newFiles);
          }

          let finalUrl = '';
          let uploadedIdx = 0;
          simpleVideoItems.forEach((img) => {
            if (img.isNew) {
              if (uploadedIdx < uploadedUrls.length) {
                finalUrl = uploadedUrls[uploadedIdx];
                uploadedIdx++;
              }
            } else {
              finalUrl = img.url.replace(ImgbaseUrl, '');
            }
          });

          updateData['video'] = finalUrl;
        } else {
          updateData['video'] = '';
        }

        const detailsVideoItems = images.filter(
          (img) => img.fieldName === 'videoDetails',
        );
        if (detailsVideoItems.length > 0) {
          const newFiles = detailsVideoItems
            .filter((img) => img.isNew && img.file)
            .map((img) => img.file!);

          let uploadedUrls: string[] = [];
          if (newFiles.length > 0) {
            uploadedUrls = await uploadImages(newFiles);
          }

          let finalUrl = '';
          let uploadedIdx = 0;
          detailsVideoItems.forEach((img) => {
            if (img.isNew) {
              if (uploadedIdx < uploadedUrls.length) {
                finalUrl = uploadedUrls[uploadedIdx];
                uploadedIdx++;
              }
            } else {
              finalUrl = img.url.replace(ImgbaseUrl, '');
            }
          });

          updateData['videoDetails'] = buildVideoDetails(finalUrl);
        } else {
          updateData['videoDetails'] = '';
        }

        await applyExtraDepthPhoto(updateData, fieldMapping);
        await updatePhotos(updateData);
        onUpdate();
        onClose();
        setUploading(false);
        return;
      }

      // Handle OFC event specially
      if (fieldMapping.hasOfc) {
        const parseOfcData = (data: any): any => {
          if (!data) return {};
          if (typeof data === 'object') return data;
          if (typeof data === 'string') {
            try {
              return JSON.parse(data);
            } catch {
              return {};
            }
          }
          return {};
        };

        // Get existing OFC data (to preserve cable_type/drum_number/meter)
        const existingStartOfc = parseOfcData(activity.start_ofc);
        const existingEndOfc = parseOfcData(activity.end_ofc);

        // Get images by OFC side
        const startOfcImages = images.filter(
          (img) => img.fieldName === 'start_ofc',
        );
        const endOfcImages = images.filter(
          (img) => img.fieldName === 'end_ofc',
        );

        // Upload new images
        const newStartOfcFiles = startOfcImages
          .filter((img) => img.isNew && img.file)
          .map((img) => img.file!);
        const newEndOfcFiles = endOfcImages
          .filter((img) => img.isNew && img.file)
          .map((img) => img.file!);

        let uploadedStartOfcUrls: string[] = [];
        let uploadedEndOfcUrls: string[] = [];

        if (newStartOfcFiles.length > 0) {
          uploadedStartOfcUrls = await uploadImages(newStartOfcFiles);
        }
        if (newEndOfcFiles.length > 0) {
          uploadedEndOfcUrls = await uploadImages(newEndOfcFiles);
        }

        // Build new start_ofc images list
        const newStartOfcImages: string[] = [];
        let uploadedIdx = 0;
        startOfcImages.forEach((img) => {
          if (img.isNew) {
            if (uploadedIdx < uploadedStartOfcUrls.length) {
              newStartOfcImages.push(uploadedStartOfcUrls[uploadedIdx]);
              uploadedIdx++;
            }
          } else {
            newStartOfcImages.push(img.url.replace(ImgbaseUrl, ''));
          }
        });

        // Build new end_ofc images list
        const newEndOfcImages: string[] = [];
        uploadedIdx = 0;
        endOfcImages.forEach((img) => {
          if (img.isNew) {
            if (uploadedIdx < uploadedEndOfcUrls.length) {
              newEndOfcImages.push(uploadedEndOfcUrls[uploadedIdx]);
              uploadedIdx++;
            }
          } else {
            newEndOfcImages.push(img.url.replace(ImgbaseUrl, ''));
          }
        });

        // Preserve existing cable_type/drum_number/meter, replace only images
        const updatedStartOfc = {
          ...existingStartOfc,
          images: newStartOfcImages,
        };
        const updatedEndOfc = {
          ...existingEndOfc,
          images: newEndOfcImages,
        };

        const updateData: UpdatePhotosRequest = {
          id: activity.id,
          start_ofc: JSON.stringify(updatedStartOfc),
          end_ofc: JSON.stringify(updatedEndOfc),
        };

        await applyExtraDepthPhoto(updateData, fieldMapping);
        await updatePhotos(updateData);
        onUpdate();
        onClose();
        setUploading(false);
        return;
      }

      // Group images by field
      const primaryImages = images.filter(
        (img) => img.fieldName === fieldMapping.primary,
      );
      const secondaryImages = images.filter(
        (img) => img.fieldName === fieldMapping.secondary,
      );

      // Upload new images (including replaced ones)
      const newPrimaryFiles = primaryImages
        .filter((img) => img.isNew && img.file)
        .map((img) => img.file!);
      const newSecondaryFiles = secondaryImages
        .filter((img) => img.isNew && img.file)
        .map((img) => img.file!);

      let uploadedPrimaryUrls: string[] = [];
      let uploadedSecondaryUrls: string[] = [];

      if (newPrimaryFiles.length > 0) {
        uploadedPrimaryUrls = await uploadImages(newPrimaryFiles);
      }

      if (newSecondaryFiles.length > 0) {
        uploadedSecondaryUrls = await uploadImages(newSecondaryFiles);
      }

      // Process primary field images
      const finalPrimaryUrls: string[] = [];
      let uploadedPrimaryIndex = 0;

      primaryImages.forEach((img) => {
        if (img.isNew) {
          // Use uploaded URL for new/replaced images
          if (uploadedPrimaryIndex < uploadedPrimaryUrls.length) {
            finalPrimaryUrls.push(uploadedPrimaryUrls[uploadedPrimaryIndex]);
            uploadedPrimaryIndex++;
          }
        } else {
          // Keep existing URL (remove baseUrl prefix)
          finalPrimaryUrls.push(img.url.replace(baseUrl, ''));
        }
      });

      // Process secondary field images
      const finalSecondaryUrls: string[] = [];
      let uploadedSecondaryIndex = 0;

      secondaryImages.forEach((img) => {
        if (img.isNew) {
          // Use uploaded URL for new/replaced images
          if (uploadedSecondaryIndex < uploadedSecondaryUrls.length) {
            finalSecondaryUrls.push(
              uploadedSecondaryUrls[uploadedSecondaryIndex],
            );
            uploadedSecondaryIndex++;
          }
        } else {
          // Keep existing URL (remove baseUrl prefix)
          finalSecondaryUrls.push(img.url.replace(baseUrl, ''));
        }
      });

      // Prepare update data
      const updateData: UpdatePhotosRequest = {
        id: activity.id,
      };

      // Handle primary field
      // These events always store photos as a JSON array, even for one image
      const alwaysArray = activity.eventType === 'ROUTEINDICATOR';
      if (finalPrimaryUrls.length > 0) {
        updateData[fieldMapping.primary as string] =
          finalPrimaryUrls.length === 1 && !alwaysArray
            ? finalPrimaryUrls[0]
            : JSON.stringify(finalPrimaryUrls);
      } else {
        // If no images, send empty string or null
        updateData[fieldMapping.primary as string] = '';
      }

      // Handle secondary field
      if (fieldMapping.secondary) {
        if (finalSecondaryUrls.length > 0) {
          updateData[fieldMapping.secondary as string] = finalSecondaryUrls[0];
        } else {
          updateData[fieldMapping.secondary as string] = '';
        }
      }

      // Handle joint chamber point photos (pointA/pointB/pointC)
      if (fieldMapping.hasJointChamberData) {
        const existingJointChamberData =
          parseJointChamberData(activity.jointChamberData) || {};

        const pointImagesByKey = JOINT_CHAMBER_POINT_KEYS.map((key) => ({
          key,
          images: images.filter(
            (img) => img.fieldName === `jointChamberData.${key}`,
          ),
        }));

        const newPointFiles = pointImagesByKey.flatMap(({ images }) =>
          images.filter((img) => img.isNew && img.file).map((img) => img.file!),
        );

        let uploadedPointUrls: string[] = [];
        if (newPointFiles.length > 0) {
          uploadedPointUrls = await uploadImages(newPointFiles);
        }

        let uploadedPointIdx = 0;
        const updatedJointChamberData: JointChamberData = {
          ...existingJointChamberData,
        };
        pointImagesByKey.forEach(({ key, images: pointImages }) => {
          let photoPath = '';
          if (pointImages.length > 0) {
            const img = pointImages[0];
            if (img.isNew) {
              photoPath = uploadedPointUrls[uploadedPointIdx] || '';
              uploadedPointIdx++;
            } else {
              photoPath = img.url.replace(ImgbaseUrl, '');
            }
          }
          updatedJointChamberData[key] = {
            ...(existingJointChamberData[key] || {}),
            photo: photoPath,
          };
        });

        updateData['jointChamberData'] = JSON.stringify(
          updatedJointChamberData,
        );
      }

      // Handle video field (activity.video)
      const simpleVideoItems = images.filter(
        (img) => img.fieldName === 'video',
      );
      if (simpleVideoItems.length > 0) {
        const newFiles = simpleVideoItems
          .filter((img) => img.isNew && img.file)
          .map((img) => img.file!);

        let uploadedUrls: string[] = [];
        if (newFiles.length > 0) {
          uploadedUrls = await uploadImages(newFiles);
        }

        let finalUrl = '';
        let uploadedIdx = 0;
        simpleVideoItems.forEach((img) => {
          if (img.isNew) {
            if (uploadedIdx < uploadedUrls.length) {
              finalUrl = uploadedUrls[uploadedIdx];
              uploadedIdx++;
            }
          } else {
            finalUrl = img.url.replace(ImgbaseUrl, '');
          }
        });

        updateData['video'] = finalUrl;
      } else {
        updateData['video'] = '';
      }

      // Handle videoDetails field (activity.videoDetails)
      const detailsVideoItems = images.filter(
        (img) => img.fieldName === 'videoDetails',
      );
      if (detailsVideoItems.length > 0) {
        const newFiles = detailsVideoItems
          .filter((img) => img.isNew && img.file)
          .map((img) => img.file!);

        let uploadedUrls: string[] = [];
        if (newFiles.length > 0) {
          uploadedUrls = await uploadImages(newFiles);
        }

        let finalUrl = '';
        let uploadedIdx = 0;
        detailsVideoItems.forEach((img) => {
          if (img.isNew) {
            if (uploadedIdx < uploadedUrls.length) {
              finalUrl = uploadedUrls[uploadedIdx];
              uploadedIdx++;
            }
          } else {
            finalUrl = img.url.replace(ImgbaseUrl, '');
          }
        });

        updateData['videoDetails'] = buildVideoDetails(finalUrl);
      } else {
        updateData['videoDetails'] = '';
      }

      await applyExtraDepthPhoto(updateData, fieldMapping);

      // Update photos
      await updatePhotos(updateData);
      onUpdate();
      onClose();
    } catch (error) {
      console.error('Save error:', error);
      alert('Failed to save images. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const isDocument = (url: string) => {
    const extension = url.split('.').pop()?.toLowerCase();
    return extension && ['pdf', 'doc', 'docx', 'txt'].includes(extension);
  };

  // Mirrors UGConstView's getLatLongForEvent — the coordinate field lives on
  // a different Activity property depending on eventType.
  const getEventLatLong = (row: Activity): string | null => {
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
      case 'PIPE':
        return row.blowingLatLong;
      case 'ROUTEFEATURE':
        return row.routeFeatureLatLong;
      default:
        return null;
    }
  };

  const handleAddWatermark = async (imagePath: string, imageId: string) => {
    if (!activity) return;
    if (!window.confirm('Add watermark to this image?')) return;

    const latLong = getEventLatLong(activity);
    const [latitude, longitude] = latLong
      ? latLong.split(',').map((v) => v.trim())
      : ['', ''];

    setWatermarkingId(imageId);
    try {
      await addImageWatermark({
        imagePath,
        latitude,
        longitude,
        linkName: linkName || '',
        createdTime: activity.created_time || activity.created_at || '',
      });

      onUpdate();
    } catch (error) {
      console.error('Watermark error:', error);
      alert('Failed to add watermark. Please try again.');
    } finally {
      setWatermarkingId(null);
      onClose();
    }
  };

  const handleRemoveWatermark = async (imagePath: string, imageId: string) => {
    if (!window.confirm('Remove watermark from this image?')) return;

    setWatermarkingId(imageId);
    try {
      await removeWatermark(imagePath);
      onUpdate();
    } catch (error) {
      console.error('Remove watermark error:', error);
      alert('Failed to remove watermark. Please try again.');
    } finally {
      setWatermarkingId(null);
      onClose();
    }
  };

  const isWatermarkSelectable = (img: ImageItem) => !img.isNew && !img.isVideo;

  const selectableImages = images.filter(isWatermarkSelectable);
  const selectedCount = selectableImages.filter((img) =>
    selectedIds.includes(img.id),
  ).length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.length === selectableImages.length
        ? []
        : selectableImages.map((img) => img.id),
    );
  };

  const handleBulkRemoveWatermark = async () => {
    const imagePaths = images
      .filter((img) => selectedIds.includes(img.id))
      .map((img) => img.url.replace(ImgbaseUrl, ''));
    if (imagePaths.length === 0) return;
    if (
      !window.confirm(
        `Remove watermark from ${imagePaths.length} selected image(s)?`,
      )
    )
      return;

    setBulkRemoving(true);
    try {
      await removeWatermark(imagePaths);
      setSelectedIds([]);
      onUpdate();
      onClose();
    } catch (error) {
      console.error('Remove watermark error:', error);
      alert('Failed to remove watermark. Please try again.');
    } finally {
      setBulkRemoving(false);
    }
  };

  const handleBulkAddWatermark = async () => {
    if (!activity) return;
    const imagePaths = images
      .filter((img) => selectedIds.includes(img.id))
      .map((img) => img.url.replace(ImgbaseUrl, ''));
    if (imagePaths.length === 0) return;
    if (
      !window.confirm(`Add watermark to ${imagePaths.length} selected image(s)?`)
    )
      return;

    const latLong = getEventLatLong(activity);
    const [latitude, longitude] = latLong
      ? latLong.split(',').map((v) => v.trim())
      : ['', ''];

    setBulkAdding(true);
    try {
      await addImageWatermark(
        imagePaths.map((imagePath) => ({
          imagePath,
          latitude,
          longitude,
          linkName: linkName || '',
          createdTime: activity.created_time || activity.created_at || '',
        })),
      );
      setSelectedIds([]);
      onUpdate();
      onClose();
    } catch (error) {
      console.error('Watermark error:', error);
      alert('Failed to add watermark. Please try again.');
    } finally {
      setBulkAdding(false);
    }
  };

  const renderSelectCheckbox = (img: ImageItem) =>
    isWatermarkSelectable(img) ? (
      <input
        type="checkbox"
        checked={selectedIds.includes(img.id)}
        onChange={() => toggleSelect(img.id)}
        className="absolute top-2 left-2 z-10 w-4 h-4 cursor-pointer accent-blue-600"
        title="Select for watermark removal"
      />
    ) : null;

  const buildVideoDetails = (videoUrl: string): string => {
    let existing: Record<string, any> = {};
    if (activity?.videoDetails) {
      if (typeof activity.videoDetails === 'string') {
        try {
          existing = JSON.parse(activity.videoDetails);
        } catch {}
      } else if (typeof activity.videoDetails === 'object') {
        existing = { ...(activity.videoDetails as any) };
      }
    }
    existing.videoUrl = videoUrl;
    return JSON.stringify(existing);
  };

  const checkIsVideo = (url: string) => {
    if (url.startsWith('data:video/')) return true;
    const extension = url.split('.').pop()?.toLowerCase();
    return ['mp4', 'webm', 'ogg', 'mov', 'avi', 'mkv'].includes(
      extension || '',
    );
  };

  const getFieldDisplayName = (fieldName: string) => {
    const fieldNames: Record<string, string> = {
      startPointPhoto: 'Start Point Photo',
      vehicle_image: 'Vehicle Image',
      endPitPhotos: 'End Pit Photos',
      endPitDoc: 'End Pit Document',
      fpoiPhotos: 'FPOI Photos',
      depthPhoto: 'Depth Photo',
      jointChamberPhotos: 'Joint Chamber Photos',
      manholePhotos: 'Manhole Photos',
      landmarkPhotos: 'Landmark Photos',
      kilometerstonePhotos: 'Kilometer Stone Photos',
      fiberTurnPhotos: 'Fiber Turn Photos',
      routeIndicatorPhotos: 'Route Indicator Photos',
      startPitPhotos: 'Start Pit Photos',
      endPointPhoto: 'End Point Photo',
      crossingPhotos: 'Crossing Photos',
      start_duct: 'Start Duct Images',
      end_duct: 'End Duct Images',
      start_ofc: 'Start OFC Images',
      end_ofc: 'End OFC Images',
    };
    return fieldNames[fieldName] || fieldName;
  };

  if (!isOpen || !activity) return null;

  const fieldMapping = eventPhotoFields[activity.eventType];
  const hasSecondaryField = fieldMapping?.secondary;

  // Group images by field for display
  const primaryImages = images.filter(
    (img) => img.fieldName === fieldMapping?.primary,
  );
  const secondaryImages = images.filter(
    (img) => img.fieldName === fieldMapping?.secondary,
  );
  const videoImages = images.filter(
    (img) => img.fieldName === 'video' || img.fieldName === 'videoDetails',
  );
  const showExtraDepthPhoto =
    fieldMapping?.primary !== 'depthPhoto' && !!activity.depthPhoto;
  const depthPhotoImages = images.filter(
    (img) => img.fieldName === 'depthPhoto',
  );
  const jointChamberPointsData = fieldMapping?.hasJointChamberData
    ? parseJointChamberData(activity.jointChamberData)
    : null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl max-h-[90vh] overflow-y-auto w-full">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-semibold">
            Manage Files - {activity.eventType}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6">
          {selectableImages.length > 0 && (
            <div className="flex justify-between items-center mb-4 p-3 bg-gray-50 border rounded-md">
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedCount === selectableImages.length}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 accent-blue-600"
                />
                Select All ({selectedCount}/{selectableImages.length})
              </label>
              <div className="flex gap-2">
              <button
                onClick={handleBulkAddWatermark}
                disabled={selectedCount === 0 || bulkAdding || bulkRemoving}
                className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-teal-600 rounded-md hover:bg-teal-700 disabled:bg-teal-300 transition-colors"
              >
                <Droplets size={14} />
                {bulkAdding ? 'Adding...' : 'Add Watermark'}
              </button>
              <button
                onClick={handleBulkRemoveWatermark}
                disabled={selectedCount === 0 || bulkRemoving || bulkAdding}
                className="flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-red-600 rounded-md hover:bg-red-700 disabled:bg-red-300 transition-colors"
              >
                <Eraser size={14} />
                {bulkRemoving ? 'Removing...' : 'Remove Watermark'}
              </button>
              </div>
            </div>
          )}

          {/* DUCT Event - Special handling for start_duct and end_duct */}
          {fieldMapping?.hasDuct && (
            <div className="mb-8">
              {/* Start Duct Section */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-800">
                    Start Duct
                  </h3>
                  <label className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer transition-colors">
                    <Upload size={16} className="inline mr-2" />
                    Add Images
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'start_duct')}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {images
                    .filter((img) => img.fieldName === 'start_duct')
                    .map((image, index) => (
                      <div
                        key={image.id}
                        className="relative group border rounded-lg overflow-hidden"
                      >
                        {renderSelectCheckbox(image)}
                        {image.isVideo ? (
                          <video
                            src={image.url}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                            controls
                          />
                        ) : (
                          <img
                            src={image.url}
                            alt={`Start Duct image ${index + 1}`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                          />
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => setPreviewImage(image.url)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Preview"
                            >
                              <Eye size={16} />
                            </button>
                            <label
                              className="p-2 bg-white rounded-full hover:bg-gray-100 cursor-pointer"
                              title="Replace"
                            >
                              <RefreshCw size={16} />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) replaceImage(image.id, file);
                                }}
                              />
                            </label>
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleAddWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Add Watermark"
                              >
                                <Droplets size={16} />
                              </button>
                            )}
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleRemoveWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Remove Watermark"
                              >
                                <Eraser size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => removeImage(image.id)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="p-2 bg-gray-50">
                          <p className="text-xs text-gray-600">
                            Start Duct #{index + 1}
                            {image.isReplaced && (
                              <span className="text-orange-600 ml-1">
                                (Replaced)
                              </span>
                            )}
                            {image.isNew && !image.isReplaced && (
                              <span className="text-green-600 ml-1">(New)</span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  {images.filter((img) => img.fieldName === 'start_duct')
                    .length === 0 && (
                    <div className="col-span-full text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                      <Upload
                        size={48}
                        className="mx-auto mb-4 text-gray-400"
                      />
                      <p className="text-gray-500">
                        No files found for Start Duct
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* End Duct Section */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-800">
                    End Duct
                  </h3>
                  <label className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 cursor-pointer transition-colors">
                    <Upload size={16} className="inline mr-2" />
                    Add Images
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'end_duct')}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {images
                    .filter((img) => img.fieldName === 'end_duct')
                    .map((image, index) => (
                      <div
                        key={image.id}
                        className="relative group border rounded-lg overflow-hidden"
                      >
                        {renderSelectCheckbox(image)}
                        {image.isVideo ? (
                          <video
                            src={image.url}
                            title={`End Duct video ${index + 1}`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                            controls
                          />
                        ) : (
                          <img
                            src={image.url}
                            alt={`End Duct image ${index + 1}`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                          />
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => setPreviewImage(image.url)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Preview"
                            >
                              <Eye size={16} />
                            </button>
                            <label
                              className="p-2 bg-white rounded-full hover:bg-gray-100 cursor-pointer"
                              title="Replace"
                            >
                              <RefreshCw size={16} />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) replaceImage(image.id, file);
                                }}
                              />
                            </label>
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleAddWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Add Watermark"
                              >
                                <Droplets size={16} />
                              </button>
                            )}
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleRemoveWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Remove Watermark"
                              >
                                <Eraser size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => removeImage(image.id)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="p-2 bg-gray-50">
                          <p className="text-xs text-gray-600">
                            End Duct #{index + 1}
                            {image.isReplaced && (
                              <span className="text-orange-600 ml-1">
                                (Replaced)
                              </span>
                            )}
                            {image.isNew && !image.isReplaced && (
                              <span className="text-green-600 ml-1">(New)</span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  {images.filter((img) => img.fieldName === 'end_duct')
                    .length === 0 && (
                    <div className="col-span-full text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                      <Upload
                        size={48}
                        className="mx-auto mb-4 text-gray-400"
                      />
                      <p className="text-gray-500">
                        No files found for End Duct
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* OFC Event - Special handling for start_ofc and end_ofc */}
          {fieldMapping?.hasOfc && (
            <div className="mb-8">
              {/* Start OFC Section */}
              <div className="mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-800">
                    Start OFC
                  </h3>
                  <label className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer transition-colors">
                    <Upload size={16} className="inline mr-2" />
                    Add Images
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'start_ofc')}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {images
                    .filter((img) => img.fieldName === 'start_ofc')
                    .map((image, index) => (
                      <div
                        key={image.id}
                        className="relative group border rounded-lg overflow-hidden"
                      >
                        {renderSelectCheckbox(image)}
                        {image.isVideo ? (
                          <video
                            src={image.url}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                            controls
                          />
                        ) : (
                          <img
                            src={image.url}
                            alt={`Start OFC image ${index + 1}`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                          />
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => setPreviewImage(image.url)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Preview"
                            >
                              <Eye size={16} />
                            </button>
                            <label
                              className="p-2 bg-white rounded-full hover:bg-gray-100 cursor-pointer"
                              title="Replace"
                            >
                              <RefreshCw size={16} />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) replaceImage(image.id, file);
                                }}
                              />
                            </label>
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleAddWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Add Watermark"
                              >
                                <Droplets size={16} />
                              </button>
                            )}
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleRemoveWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Remove Watermark"
                              >
                                <Eraser size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => removeImage(image.id)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="p-2 bg-gray-50">
                          <p className="text-xs text-gray-600">
                            Start OFC #{index + 1}
                            {image.isReplaced && (
                              <span className="text-orange-600 ml-1">
                                (Replaced)
                              </span>
                            )}
                            {image.isNew && !image.isReplaced && (
                              <span className="text-green-600 ml-1">(New)</span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  {images.filter((img) => img.fieldName === 'start_ofc')
                    .length === 0 && (
                    <div className="col-span-full text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                      <Upload
                        size={48}
                        className="mx-auto mb-4 text-gray-400"
                      />
                      <p className="text-gray-500">
                        No files found for Start OFC
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* End OFC Section */}
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-800">
                    End OFC
                  </h3>
                  <label className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 cursor-pointer transition-colors">
                    <Upload size={16} className="inline mr-2" />
                    Add Images
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'end_ofc')}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {images
                    .filter((img) => img.fieldName === 'end_ofc')
                    .map((image, index) => (
                      <div
                        key={image.id}
                        className="relative group border rounded-lg overflow-hidden"
                      >
                        {renderSelectCheckbox(image)}
                        {image.isVideo ? (
                          <video
                            src={image.url}
                            title={`End OFC video ${index + 1}`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                            controls
                          />
                        ) : (
                          <img
                            src={image.url}
                            alt={`End OFC image ${index + 1}`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(image.url)}
                          />
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => setPreviewImage(image.url)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Preview"
                            >
                              <Eye size={16} />
                            </button>
                            <label
                              className="p-2 bg-white rounded-full hover:bg-gray-100 cursor-pointer"
                              title="Replace"
                            >
                              <RefreshCw size={16} />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) replaceImage(image.id, file);
                                }}
                              />
                            </label>
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleAddWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Add Watermark"
                              >
                                <Droplets size={16} />
                              </button>
                            )}
                            {!image.isVideo && !image.isNew && (
                              <button
                                onClick={() =>
                                  handleRemoveWatermark(
                                    image.url.replace(ImgbaseUrl, ''),
                                    image.id,
                                  )
                                }
                                disabled={watermarkingId === image.id}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 disabled:opacity-50"
                                title="Remove Watermark"
                              >
                                <Eraser size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => removeImage(image.id)}
                              className="p-2 bg-white rounded-full hover:bg-gray-100"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                        <div className="p-2 bg-gray-50">
                          <p className="text-xs text-gray-600">
                            End OFC #{index + 1}
                            {image.isReplaced && (
                              <span className="text-orange-600 ml-1">
                                (Replaced)
                              </span>
                            )}
                            {image.isNew && !image.isReplaced && (
                              <span className="text-green-600 ml-1">(New)</span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  {images.filter((img) => img.fieldName === 'end_ofc')
                    .length === 0 && (
                    <div className="col-span-full text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                      <Upload
                        size={48}
                        className="mx-auto mb-4 text-gray-400"
                      />
                      <p className="text-gray-500">
                        No files found for End OFC
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Primary Field Section */}
          {!fieldMapping?.hasDuct && !fieldMapping?.hasOfc && fieldMapping?.primary && (
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-800">
                  {getFieldDisplayName(fieldMapping.primary as string)}
                </h3>
                <label className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer transition-colors">
                  <Upload size={16} className="inline mr-2" />
                  Add Images
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleFileSelect(e, fieldMapping.primary as string)
                    }
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {primaryImages.map((image, index) => (
                  <div
                    key={image.id}
                    className="relative group border rounded-lg overflow-hidden"
                  >
                    {renderSelectCheckbox(image)}
                    {isDocument(image.url) ? (
                      <div className="h-48 bg-gray-100 flex items-center justify-center">
                        <div className="text-center">
                          <Download
                            size={48}
                            className="mx-auto mb-2 text-gray-400"
                          />
                          <p className="text-sm text-gray-600">Document</p>
                          <a
                            href={image.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-800 text-sm underline"
                          >
                            View/Download
                          </a>
                        </div>
                      </div>
                    ) : image.isVideo ? (
                      <video
                        src={image.url}
                        title={`${activity.eventType} video ${index + 1}`}
                        className="w-full h-48 object-cover cursor-pointer"
                        onClick={() => setPreviewImage(image.url)}
                        controls
                      />
                    ) : (
                      <img
                        src={image.url}
                        alt={`${activity.eventType} image ${index + 1}`}
                        className="w-full h-48 object-cover cursor-pointer"
                        onClick={() => setPreviewImage(image.url)}
                      />
                    )}

                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setPreviewImage(image.url)}
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                          title="Preview"
                        >
                          <Eye size={16} />
                        </button>
                        <label
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                          title="Replace"
                        >
                          <RefreshCw size={16} />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) replaceImage(image.id, file);
                            }}
                          />
                        </label>
                        {!image.isVideo && !isDocument(image.url) && !image.isNew && (
                          <button
                            onClick={() =>
                              handleAddWatermark(
                                image.url.replace(ImgbaseUrl, ''),
                                image.id,
                              )
                            }
                            disabled={watermarkingId === image.id}
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                            title="Add Watermark"
                          >
                            <Droplets size={16} />
                          </button>
                        )}
                        {!image.isVideo && !isDocument(image.url) && !image.isNew && (
                          <button
                            onClick={() =>
                              handleRemoveWatermark(
                                image.url.replace(ImgbaseUrl, ''),
                                image.id,
                              )
                            }
                            disabled={watermarkingId === image.id}
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                            title="Remove Watermark"
                          >
                            <Eraser size={16} />
                          </button>
                        )}
                        <button
                          onClick={() => removeImage(image.id)}
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="p-2 bg-gray-50">
                      <p className="text-xs text-gray-600 truncate">
                        {getFieldDisplayName(image.fieldName)} #{index + 1}
                        {image.isReplaced && (
                          <span className="text-orange-600 ml-1">
                            (Replaced)
                          </span>
                        )}
                        {image.isNew && !image.isReplaced && (
                          <span className="text-green-600 ml-1">(New)</span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {primaryImages.length === 0 && (
                <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                  <Upload size={48} className="mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-500">
                    No files found for{' '}
                    {getFieldDisplayName(fieldMapping.primary as string)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Joint Chamber Point Photos Section - pointA/pointB/pointC */}
          {fieldMapping?.hasJointChamberData && (
            <div className="mb-8">
              <h3 className="text-lg font-medium text-gray-800 mb-4">
                Joint Chamber Point Photos
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {JOINT_CHAMBER_POINT_KEYS.map((key) => {
                  const fieldName = `jointChamberData.${key}`;
                  const pointImage = images.find(
                    (img) => img.fieldName === fieldName,
                  );
                  const pointData = jointChamberPointsData?.[key];
                  const label = JOINT_CHAMBER_POINT_LABELS[key];

                  return (
                    <div
                      key={key}
                      className="border rounded-lg overflow-hidden"
                    >
                      <div className="px-3 py-2 bg-gray-50 border-b flex justify-between items-center">
                        <span className="text-sm font-medium text-gray-700 truncate">
                          {label}
                          {pointData?.structureName
                            ? ` - ${pointData.structureName}`
                            : ''}
                        </span>
                        <label className="text-blue-600 hover:text-blue-800 cursor-pointer text-xs whitespace-nowrap ml-2">
                          <Upload size={14} className="inline mr-1" />
                          {pointImage ? 'Replace' : 'Add'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              if (pointImage) {
                                replaceImage(pointImage.id, file);
                              } else {
                                handleFileSelect(e, fieldName);
                              }
                            }}
                          />
                        </label>
                      </div>

                      {pointImage ? (
                        <div className="relative group">
                          {renderSelectCheckbox(pointImage)}
                          <img
                            src={pointImage.url}
                            alt={`${label} photo`}
                            className="w-full h-48 object-cover cursor-pointer"
                            onClick={() => setPreviewImage(pointImage.url)}
                          />
                          <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => setPreviewImage(pointImage.url)}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                                title="Preview"
                              >
                                <Eye size={16} />
                              </button>
                              {!pointImage.isNew && (
                                <button
                                  onClick={() =>
                                    handleAddWatermark(
                                      pointImage.url.replace(ImgbaseUrl, ''),
                                      pointImage.id,
                                    )
                                  }
                                  disabled={watermarkingId === pointImage.id}
                                  className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                                  title="Add Watermark"
                                >
                                  <Droplets size={16} />
                                </button>
                              )}
                              {!pointImage.isNew && (
                                <button
                                  onClick={() =>
                                    handleRemoveWatermark(
                                      pointImage.url.replace(ImgbaseUrl, ''),
                                      pointImage.id,
                                    )
                                  }
                                  disabled={watermarkingId === pointImage.id}
                                  className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                                  title="Remove Watermark"
                                >
                                  <Eraser size={16} />
                                </button>
                              )}
                              <button
                                onClick={() => removeImage(pointImage.id)}
                                className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                                title="Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>
                          {(pointImage.isReplaced ||
                            (pointImage.isNew && !pointImage.isReplaced)) && (
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-xs font-medium bg-white/90">
                              {pointImage.isReplaced ? (
                                <span className="text-orange-600">
                                  Replaced
                                </span>
                              ) : (
                                <span className="text-green-600">New</span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
                          No photo
                        </div>
                      )}

                      <div className="px-3 py-2 text-xs text-gray-500 border-t">
                        Distance: {pointData?.distance || '-'}
                        <br />
                        Lat/Long:{' '}
                        {pointData?.latitude != null &&
                        pointData?.longitude != null
                          ? `${pointData.latitude}, ${pointData.longitude}`
                          : '-'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Videos Section */}
          {!fieldMapping?.hasDuct && !fieldMapping?.hasOfc && (
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-800">Videos</h3>
                {videoImages.length === 0 && (
                  <label className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 cursor-pointer transition-colors">
                    <Upload size={16} className="inline mr-2" />
                    Add Video
                    <input
                      type="file"
                      multiple
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => handleFileSelect(e, 'video')}
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {videoImages.map((image, index) => (
                  <div
                    key={image.id}
                    className="relative group border rounded-lg overflow-hidden"
                  >
                    {renderSelectCheckbox(image)}
                    <video
                      src={image.url}
                      title={`Video ${index + 1}`}
                      className="w-full h-48 object-cover cursor-pointer"
                      onClick={() => setPreviewImage(image.url)}
                      controls
                    />

                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setPreviewImage(image.url)}
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                          title="Preview"
                        >
                          <Eye size={16} />
                        </button>
                        <label
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                          title="Replace"
                        >
                          <RefreshCw size={16} />
                          <input
                            type="file"
                            accept="video/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) replaceImage(image.id, file);
                            }}
                          />
                        </label>
                        <button
                          onClick={() => removeImage(image.id)}
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="p-2 bg-gray-50">
                      <p className="text-xs text-gray-600 truncate">
                        Video #{index + 1}
                        {image.isReplaced && (
                          <span className="text-orange-600 ml-1">
                            (Replaced)
                          </span>
                        )}
                        {image.isNew && !image.isReplaced && (
                          <span className="text-green-600 ml-1">(New)</span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {videoImages.length === 0 && (
                <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                  <Upload size={48} className="mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-500">No videos found</p>
                </div>
              )}
            </div>
          )}

          {/* Secondary Field Section */}
          {!fieldMapping?.hasDuct &&
            hasSecondaryField &&
            fieldMapping.secondary && (
              <div className="mb-8">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-gray-800">
                    {getFieldDisplayName(fieldMapping.secondary as string)}
                  </h3>
                  <label className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 cursor-pointer transition-colors">
                    <Upload size={16} className="inline mr-2" />
                    Add{' '}
                    {fieldMapping.secondary === 'endPitDoc'
                      ? 'Document'
                      : 'Image'}
                    <input
                      type="file"
                      accept={
                        fieldMapping.secondary === 'endPitDoc'
                          ? '.pdf,.doc,.docx,.txt'
                          : 'image/*'
                      }
                      className="hidden"
                      onChange={(e) =>
                        handleFileSelect(e, fieldMapping.secondary as string)
                      }
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {secondaryImages.map((image, index) => (
                    <div
                      key={image.id}
                      className="relative group border rounded-lg overflow-hidden"
                    >
                      {renderSelectCheckbox(image)}
                      {isDocument(image.url) ? (
                        <div className="h-48 bg-gray-100 flex items-center justify-center">
                          <div className="text-center">
                            <Download
                              size={48}
                              className="mx-auto mb-2 text-gray-400"
                            />
                            <p className="text-sm text-gray-600">Document</p>
                            <a
                              href={image.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 text-sm underline"
                            >
                              View/Download
                            </a>
                          </div>
                        </div>
                      ) : image.isVideo ? (
                        <video
                          src={image.url}
                          title={`${fieldMapping.secondary} video ${index + 1}`}
                          className="w-full h-48 object-cover cursor-pointer"
                          onClick={() => setPreviewImage(image.url)}
                          controls
                        />
                      ) : (
                        <img
                          src={image.url}
                          alt={`${fieldMapping.secondary} ${index + 1}`}
                          className="w-full h-48 object-cover cursor-pointer"
                          onClick={() => setPreviewImage(image.url)}
                        />
                      )}

                      <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => setPreviewImage(image.url)}
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                            title="Preview"
                          >
                            <Eye size={16} />
                          </button>
                          <label
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                            title="Replace"
                          >
                            <RefreshCw size={16} />
                            <input
                              type="file"
                              accept={
                                fieldMapping.secondary === 'endPitDoc'
                                  ? '.pdf,.doc,.docx,.txt'
                                  : 'image/*'
                              }
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) replaceImage(image.id, file);
                              }}
                            />
                          </label>
                          {!image.isVideo && !isDocument(image.url) && !image.isNew && (
                            <button
                              onClick={() =>
                                handleAddWatermark(
                                  image.url.replace(ImgbaseUrl, ''),
                                  image.id,
                                )
                              }
                              disabled={watermarkingId === image.id}
                              className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                              title="Add Watermark"
                            >
                              <Droplets size={16} />
                            </button>
                          )}
                          {!image.isVideo && !isDocument(image.url) && !image.isNew && (
                            <button
                              onClick={() =>
                                handleRemoveWatermark(
                                  image.url.replace(ImgbaseUrl, ''),
                                  image.id,
                                )
                              }
                              disabled={watermarkingId === image.id}
                              className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                              title="Remove Watermark"
                            >
                              <Eraser size={16} />
                            </button>
                          )}
                          <button
                            onClick={() => removeImage(image.id)}
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <div className="p-2 bg-gray-50">
                        <p className="text-xs text-gray-600 truncate">
                          {getFieldDisplayName(image.fieldName)}
                          {image.isReplaced && (
                            <span className="text-orange-600 ml-1">
                              (Replaced)
                            </span>
                          )}
                          {image.isNew && !image.isReplaced && (
                            <span className="text-green-600 ml-1">(New)</span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {secondaryImages.length === 0 && (
                  <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                    <Upload size={48} className="mx-auto mb-4 text-gray-400" />
                    <p className="text-gray-500">
                      No{' '}
                      {fieldMapping.secondary === 'endPitDoc'
                        ? 'document'
                        : 'files'}{' '}
                      found for{' '}
                      {getFieldDisplayName(fieldMapping.secondary as string)}
                    </p>
                  </div>
                )}
              </div>
            )}

          {/* Extra Depth Photo Section - shown for non-DEPTH events that also carry a depthPhoto value */}
          {showExtraDepthPhoto && (
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-800">
                  Depth Photo
                </h3>
                <label className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer transition-colors">
                  <Upload size={16} className="inline mr-2" />
                  Add Images
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'depthPhoto')}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {depthPhotoImages.map((image, index) => (
                  <div
                    key={image.id}
                    className="relative group border rounded-lg overflow-hidden"
                  >
                    {renderSelectCheckbox(image)}
                    {image.isVideo ? (
                      <video
                        src={image.url}
                        title={`Depth Photo video ${index + 1}`}
                        className="w-full h-48 object-cover cursor-pointer"
                        onClick={() => setPreviewImage(image.url)}
                        controls
                      />
                    ) : (
                      <img
                        src={image.url}
                        alt={`Depth Photo ${index + 1}`}
                        className="w-full h-48 object-cover cursor-pointer"
                        onClick={() => setPreviewImage(image.url)}
                      />
                    )}

                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setPreviewImage(image.url)}
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                          title="Preview"
                        >
                          <Eye size={16} />
                        </button>
                        <label
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                          title="Replace"
                        >
                          <RefreshCw size={16} />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) replaceImage(image.id, file);
                            }}
                          />
                        </label>
                        {!image.isVideo && !image.isNew && (
                          <button
                            onClick={() =>
                              handleAddWatermark(
                                image.url.replace(ImgbaseUrl, ''),
                                image.id,
                              )
                            }
                            disabled={watermarkingId === image.id}
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                            title="Add Watermark"
                          >
                            <Droplets size={16} />
                          </button>
                        )}
                        {!image.isVideo && !image.isNew && (
                          <button
                            onClick={() =>
                              handleRemoveWatermark(
                                image.url.replace(ImgbaseUrl, ''),
                                image.id,
                              )
                            }
                            disabled={watermarkingId === image.id}
                            className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors disabled:opacity-50"
                            title="Remove Watermark"
                          >
                            <Eraser size={16} />
                          </button>
                        )}
                        <button
                          onClick={() => removeImage(image.id)}
                          className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="p-2 bg-gray-50">
                      <p className="text-xs text-gray-600 truncate">
                        Depth Photo #{index + 1}
                        {image.isReplaced && (
                          <span className="text-orange-600 ml-1">
                            (Replaced)
                          </span>
                        )}
                        {image.isNew && !image.isReplaced && (
                          <span className="text-green-600 ml-1">(New)</span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {depthPhotoImages.length === 0 && (
                <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                  <Upload size={48} className="mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-500">No files found for Depth Photo</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-3 p-6 border-t bg-gray-50">
          <button
            onClick={onClose}
            className="px-6 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={uploading}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
          >
            {uploading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Image/Video Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-80 z-50"
          onClick={() => setPreviewImage(null)}
        >
          {checkIsVideo(previewImage) ? (
            <video
              src={previewImage}
              className="max-w-full max-h-full p-4 rounded-lg"
              controls
              autoPlay
            />
          ) : (
            <img
              src={previewImage}
              alt="Preview"
              className="max-w-full max-h-full p-4 rounded-lg"
            />
          )}
        </div>
      )}
    </div>
  );
};

export default ImageModal;
