import React, { useState, useRef } from 'react';
import { 
  X, 
  Upload, 
  DollarSign, 
  ShieldCheck, 
  Plus, 
  Trash2, 
  Check,
  AlertCircle,
  Camera,
  Image as ImageIcon,
  UploadCloud,
  RefreshCw,
  Link as LinkIcon,
  Sparkles
} from 'lucide-react';
import { RentalItem, CategoryType, ItemCondition, DeliveryMethod, UserAccount } from '../types/rental';
import { LOCAL_IMAGES, resolveImageUrl, handleItemImageError } from '../utils/imageAssets';

interface AddItemModalProps {
  currentUser: UserAccount | null;
  onClose: () => void;
  onAddItem: (item: RentalItem) => Promise<void> | void;
  onUpdateItem?: (itemId: string, updates: Partial<RentalItem>) => Promise<void> | void;
  editingItem?: RentalItem | null;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}

// Preset equipment photos for fast selection if user doesn't have a local file
const SAMPLE_GEAR_PHOTOS = [
  {
    name: 'Sony Mirrorless Camera',
    category: 'Cameras & Optics',
    url: LOCAL_IMAGES.sonyCamera,
  },
  {
    name: 'Laser 4K Projector',
    category: 'Projectors & AV',
    url: LOCAL_IMAGES.laserProjector,
  },
  {
    name: 'Expedition Alpine Tent',
    category: 'Camping & Outdoor',
    url: LOCAL_IMAGES.campingGear,
  },
  {
    name: 'DJI 4K Drone',
    category: 'Drones & Tech',
    url: 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Heavy Duty Power Drill',
    category: 'Power Tools',
    url: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Pro Audio Sound Setup',
    category: 'Event & Audio',
    url: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
  },
];

export const AddItemModal: React.FC<AddItemModalProps> = ({
  currentUser,
  onClose,
  onAddItem,
  onUpdateItem,
  editingItem = null,
  onOpenAuth,
}) => {
  const isEditMode = Boolean(editingItem);
  const [title, setTitle] = useState(editingItem?.title || '');
  const [category, setCategory] = useState<CategoryType>(editingItem?.category || 'Cameras & Optics');
  const [dailyPrice, setDailyPrice] = useState<number>(editingItem?.dailyPrice ?? 5000); // PKR
  const [weeklyPrice, setWeeklyPrice] = useState<number>(editingItem?.weeklyPrice ?? 25000); // PKR
  const [securityDeposit, setSecurityDeposit] = useState<number>(editingItem?.securityDeposit ?? 20000); // PKR
  const [condition, setCondition] = useState<ItemCondition>(editingItem?.condition || 'Excellent');
  const [deliveryOption, setDeliveryOption] = useState<DeliveryMethod>(editingItem?.deliveryOption || 'Both Available');
  const [deliveryFee, setDeliveryFee] = useState<number>(editingItem?.deliveryFee ?? 600); // PKR
  const [description, setDescription] = useState(editingItem?.description || '');
  const [location, setLocation] = useState(editingItem?.location || currentUser?.city || 'Gulberg III, Lahore');
  const [city, setCity] = useState(editingItem?.city || currentUser?.city?.split(',')[0] || 'Lahore');
  const [availability, setAvailability] = useState<'Available' | 'Rented' | 'Reserved'>(editingItem?.availability || 'Available');
  const [instantBooking, setInstantBooking] = useState<boolean>(editingItem ? editingItem.instantBooking : true);
  const [conditionRules, setConditionRules] = useState<string[]>(
    editingItem?.rentalConditions && editingItem.rentalConditions.length > 0
      ? editingItem.rentalConditions
      : [
          'Original Pakistani CNIC required during physical handoff',
          'Return equipment clean and batteries charged to at least 50%',
        ]
  );
  const [newRule, setNewRule] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Photo upload states (up to 4 photos: photos[0] = Cover, photos[1..3] = additionalImages)
  const initialPhotos = editingItem
    ? Array.from(
        new Set(
          [editingItem.imageUrl, ...(editingItem.additionalImages || [])].filter(
            (u) => typeof u === 'string' && u.trim().length > 0
          )
        )
      ).slice(0, 4)
    : [SAMPLE_GEAR_PHOTOS[0].url];

  const [photos, setPhotos] = useState<string[]>(initialPhotos);
  const [hasCustomPhotos, setHasCustomPhotos] = useState<boolean>(Boolean(editingItem));
  const [photoSource, setPhotoSource] = useState<'upload' | 'url' | 'samples'>('upload');
  const [urlInput, setUrlInput] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!currentUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-4 border border-slate-200">
          <h3 className="text-base font-bold text-slate-900">Sign In Required to List Gear</h3>
          <p className="text-xs text-slate-500">
            Please sign in or create an owner account to list your equipment on RentMate Pakistan.
          </p>
          <div className="flex gap-2 justify-center">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenAuth('signin');
              }}
              className="px-5 py-2 text-xs font-bold bg-[#08101E] text-white rounded-lg"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const compressImageFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('Please select valid image files (PNG, JPG, WEBP).'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        reject(new Error('Each image must be under 10MB.'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const rawUrl = event.target?.result;
        if (typeof rawUrl !== 'string') {
          reject(new Error('Failed to read image file.'));
          return;
        }

        const img = new Image();
        img.onload = () => {
          const encodeScaled = (maxDim: number, quality: number): string => {
            let width = img.width;
            let height = img.height;
            if (width > maxDim || height > maxDim) {
              if (width >= height) {
                height = Math.max(1, Math.round((height * maxDim) / width));
                width = maxDim;
              } else {
                width = Math.max(1, Math.round((width * maxDim) / height));
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return '';
            ctx.drawImage(img, 0, 0, width, height);
            return canvas.toDataURL('image/jpeg', quality);
          };

          let compressed = encodeScaled(700, 0.68);
          if (!compressed) {
            resolve(rawUrl.slice(0, 120000));
            return;
          }
          if (compressed.length > 115000) {
            compressed = encodeScaled(600, 0.55);
          }
          if (compressed.length > 115000) {
            compressed = encodeScaled(460, 0.45);
          }
          if (compressed.length > 130000) {
            reject(new Error('One of the photos is too large after compression. Please try a smaller photo or link.'));
            return;
          }
          resolve(compressed);
        };
        img.onerror = () => reject(new Error('Unable to process this image. Please try JPG or PNG.'));
        img.src = rawUrl;
      };
      reader.onerror = () => reject(new Error('Failed to read photo file.'));
      reader.readAsDataURL(file);
    });
  };

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const incomingFiles = Array.from(fileList);
    if (incomingFiles.length === 0) return;

    const currentBase = hasCustomPhotos ? photos : [];
    const remainingSlots = 4 - currentBase.length;
    if (remainingSlots <= 0) {
      setUploadError('Maximum 4 photos allowed per listing. Remove a photo first to add another.');
      return;
    }

    const filesToProcess = incomingFiles.slice(0, remainingSlots);
    const results: string[] = [];
    for (const file of filesToProcess) {
      try {
        const dataUrl = await compressImageFile(file);
        results.push(dataUrl);
      } catch (err: any) {
        setUploadError(err?.message || 'Unable to process selected image.');
      }
    }

    if (results.length > 0) {
      setPhotos([...currentBase, ...results].slice(0, 4));
      setHasCustomPhotos(true);
      if (incomingFiles.length > remainingSlots) {
        setUploadError(`Added ${results.length} photo(s). Up to 4 photos are allowed per listing.`);
      }
    }
  };

  // Handle local file selection (supports multi-select up to 4 photos)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processSelectedFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processSelectedFiles(e.dataTransfer.files);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setUploadError(null);
    const currentBase = hasCustomPhotos ? photos : [];
    if (currentBase.length >= 4) {
      setUploadError('Maximum 4 photos allowed per listing. Remove one first to add a new URL.');
      return;
    }
    if (!currentBase.includes(trimmed)) {
      setPhotos([...currentBase, trimmed].slice(0, 4));
    }
    setHasCustomPhotos(true);
    setUrlInput('');
  };

  const handleToggleSamplePhoto = (url: string) => {
    setUploadError(null);
    const currentBase = hasCustomPhotos ? photos : [];
    if (currentBase.includes(url)) {
      const next = currentBase.filter((p) => p !== url);
      setPhotos(next.length > 0 ? next : [SAMPLE_GEAR_PHOTOS[0].url]);
      setHasCustomPhotos(next.length > 0);
      return;
    }
    if (currentBase.length >= 4) {
      setUploadError('Maximum 4 photos selected. Click a selected photo to remove it first.');
      return;
    }
    setPhotos([...currentBase, url].slice(0, 4));
    setHasCustomPhotos(true);
  };

  const handleRemovePhoto = (indexToRemove: number) => {
    const next = photos.filter((_, idx) => idx !== indexToRemove);
    setPhotos(next);
    if (next.length === 0) {
      setHasCustomPhotos(false);
    }
  };

  const handleSetCoverPhoto = (indexToPromote: number) => {
    if (indexToPromote <= 0 || indexToPromote >= photos.length) return;
    const chosen = photos[indexToPromote];
    const rest = photos.filter((_, idx) => idx !== indexToPromote);
    setPhotos([chosen, ...rest]);
  };

  const handleAddRule = () => {
    if (newRule.trim() && conditionRules.length < 10) {
      setConditionRules([...conditionRules, newRule.trim().slice(0, 250)]);
      setNewRule('');
    }
  };

  const handleRemoveRule = (index: number) => {
    setConditionRules(conditionRules.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      setUploadError('Equipment title must be at least 3 characters.');
      return;
    }

    const coverImage = photos[0] || SAMPLE_GEAR_PHOTOS[0].url;
    const extraImages = photos.slice(1, 4);

    setUploadError(null);
    setIsSaving(true);
    try {
      if (isEditMode && editingItem && onUpdateItem) {
        await onUpdateItem(editingItem.id, {
          title: cleanTitle.slice(0, 160),
          category,
          description: (description || 'High-performance gear maintained in pristine working condition.').slice(0, 1500),
          dailyPrice: Number(dailyPrice),
          weeklyPrice: Number(weeklyPrice),
          securityDeposit: Number(securityDeposit),
          imageUrl: coverImage,
          additionalImages: extraImages,
          location: (location || 'Gulberg III, Lahore').slice(0, 120),
          city: (city || 'Lahore').slice(0, 60),
          condition,
          deliveryOption,
          deliveryFee: deliveryOption !== 'Self Pickup' ? Number(deliveryFee) : 0,
          rentalConditions: conditionRules.slice(0, 10),
          availability,
          instantBooking,
        });
      } else {
        const newItem: RentalItem = {
          id: `item-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
          title: cleanTitle.slice(0, 160),
          category,
          description: (description || 'High-performance gear maintained in pristine working condition.').slice(0, 1500),
          dailyPrice: Number(dailyPrice),
          weeklyPrice: Number(weeklyPrice),
          securityDeposit: Number(securityDeposit),
          imageUrl: coverImage,
          additionalImages: extraImages,
          location: (location || 'Gulberg III, Lahore').slice(0, 120),
          city: (city || 'Lahore').slice(0, 60),
          condition,
          deliveryOption,
          deliveryFee: deliveryOption !== 'Self Pickup' ? Number(deliveryFee) : 0,
          rating: 5.0,
          reviewCount: 0,
          ownerId: currentUser.id,
          ownerName: currentUser.name.slice(0, 100),
          ownerAvatar: currentUser.avatar || '',
          ownerRating: currentUser.rating,
          ownerResponseTime: '< 30 mins',
          isOwnerVerified: currentUser.isIdentityVerified,
          rentalConditions: conditionRules.slice(0, 10),
          features: ['Includes protective carry case', 'Fully tested and sanitized'],
          availability: 'Available',
          instantBooking,
        };
        await onAddItem(newItem);
      }
      onClose();
    } catch (err: any) {
      setUploadError(err?.message || 'Unable to save equipment listing. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#08101E] text-white">
          <div>
            <h2 className="text-base font-bold text-white">
              {isEditMode ? 'Edit Rental Listing (Pakistan)' : 'List an Item for Rent (Pakistan)'}
            </h2>
            <p className="text-xs text-slate-300">Earn monthly income in PKR with RentMate Escrow Protection.</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 flex-1 text-slate-800 text-xs">
          
          {/* PHOTO UPLOAD SECTION (Up to 4 Photos) */}
          <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-sky-600" />
                  <span>Upload Equipment Photos (Up to 4) *</span>
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Add up to 4 clear photos from different angles to build renter trust.
                </p>
              </div>

              {/* Mode switch */}
              <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPhotoSource('upload')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    photoSource === 'upload' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Upload Files
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoSource('samples')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    photoSource === 'samples' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sample Gear
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoSource('url')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    photoSource === 'url' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Photo URL
                </button>
              </div>
            </div>

            {/* Upload from Device / Drag & Drop */}
            {photoSource === 'upload' && (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-sky-500 bg-sky-50/80 scale-[1.01]'
                      : 'border-slate-300 hover:border-sky-400 bg-white hover:bg-slate-50/50'
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-sky-50 text-sky-600 mx-auto flex items-center justify-center mb-1.5">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-slate-800 text-xs">
                    Click to select 1–4 photos or drag and drop here
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    PNG, JPG, WEBP up to 10MB each ({hasCustomPhotos ? photos.length : 0}/4 uploaded)
                  </p>
                </div>
              </div>
            )}

            {/* Quick Sample Gear Presets */}
            {photoSource === 'samples' && (
              <div className="space-y-2">
                <span className="text-[11px] font-medium text-slate-500 block">
                  Click up to 4 equipment photos to include in your listing:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SAMPLE_GEAR_PHOTOS.map((sample, idx) => {
                    const isSelected = hasCustomPhotos ? photos.includes(sample.url) : photos[0] === sample.url;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleToggleSamplePhoto(sample.url)}
                        className={`relative group rounded-lg overflow-hidden border text-left p-1.5 transition-all ${
                          isSelected
                            ? 'border-sky-600 ring-2 ring-sky-500/30 bg-sky-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <img
                          src={sample.url}
                          alt={sample.name}
                          onError={(e) => handleItemImageError(e, sample.category)}
                          className="w-full h-16 object-cover rounded-md mb-1.5"
                        />
                        <span className="block font-semibold text-[11px] text-slate-800 truncate">
                          {sample.name}
                        </span>
                        <span className="block text-[10px] text-slate-400 truncate">
                          {sample.category}
                        </span>
                        {isSelected && (
                          <div className="absolute top-2 right-2 bg-sky-600 text-white rounded-full p-0.5 shadow-sm">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Web Image URL Option */}
            {photoSource === 'url' && (
              <div className="space-y-2">
                <span className="text-[11px] font-medium text-slate-500 block">
                  Paste a direct link to add a photo (up to 4 total):
                </span>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-2.5 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyUrl}
                    className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-lg text-xs"
                  >
                    + Add Photo
                  </button>
                </div>
              </div>
            )}

            {uploadError && (
              <p className="text-[11px] text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{uploadError}</span>
              </p>
            )}

            {/* 4-Slot Photo Preview Strip */}
            <div className="pt-1 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                <span>Selected Photos ({photos.length}/4)</span>
                {photos.length > 1 && <span>Click &quot;Cover&quot; on any photo to make it primary</span>}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {photos.map((photo, idx) => (
                  <div
                    key={idx}
                    className="relative group bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
                  >
                    <img
                      src={resolveImageUrl(photo, category)}
                      alt={`Listing photo ${idx + 1}`}
                      className="w-full h-24 object-cover"
                      onError={(e) => handleItemImageError(e, category)}
                    />
                    <div className="p-1.5 flex items-center justify-between gap-1 bg-white border-t border-slate-100">
                      {idx === 0 ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          Cover
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCoverPhoto(idx)}
                          className="text-[10px] font-semibold text-sky-700 hover:underline"
                        >
                          Set Cover
                        </button>
                      )}
                      {photos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          title="Remove photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {photos.length < 4 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoSource('upload');
                      setTimeout(() => fileInputRef.current?.click(), 0);
                    }}
                    className="h-full min-h-[116px] border-2 border-dashed border-slate-300 hover:border-sky-400 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-sky-600 bg-white/70 transition-colors p-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="text-[10px] font-semibold">Add Photo</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                Equipment Title & Model *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sony Alpha a7 IV + 24-70mm G Master Lens"
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:ring-2 focus:ring-sky-500 font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryType)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
                >
                  <option value="Cameras & Optics">Cameras & Optics</option>
                  <option value="Projectors & AV">Projectors & AV</option>
                  <option value="Camping & Outdoor">Camping & Outdoor</option>
                  <option value="Power Tools">Power Tools</option>
                  <option value="Event & Audio">Event & Audio</option>
                  <option value="Drones & Tech">Drones & Tech</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Item Condition *
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ItemCondition)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
                >
                  <option value="Like New">Like New (Mint condition)</option>
                  <option value="Excellent">Excellent (Minor signs of use)</option>
                  <option value="Good">Good (100% functional)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Pricing & Deposit in PKR */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <span className="font-bold text-slate-700 uppercase tracking-wider block">
              Rental Pricing & Security Deposit (PKR)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="block text-slate-500 mb-1">Daily Rate (Rs.) *</span>
                <input
                  type="number"
                  min="500"
                  required
                  value={dailyPrice}
                  onChange={(e) => setDailyPrice(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-mono tabular-nums font-bold"
                />
              </div>

              <div>
                <span className="block text-slate-500 mb-1">Weekly Rate (Rs.) *</span>
                <input
                  type="number"
                  min="2000"
                  required
                  value={weeklyPrice}
                  onChange={(e) => setWeeklyPrice(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-mono tabular-nums font-bold"
                />
              </div>

              <div>
                <span className="block text-slate-500 mb-1">Refundable Deposit (Rs.) *</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-mono tabular-nums font-bold text-sky-800"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Deposits are held safely in RentMate Escrow and released upon return verification.</span>
            </p>
          </div>

          {/* Delivery & Pickup Settings in Pakistan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                City in Pakistan *
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
              >
                <option value="Karachi">Karachi</option>
                <option value="Lahore">Lahore</option>
                <option value="Islamabad">Islamabad</option>
                <option value="Rawalpindi">Rawalpindi</option>
                <option value="Peshawar">Peshawar</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                Neighborhood / Pickup Address
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
                placeholder="e.g. DHA Phase 5, Karachi"
              />
            </div>
          </div>

          {isEditMode && (
            <div>
              <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
                Listing Availability Status
              </label>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as 'Available' | 'Rented' | 'Reserved')}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
              >
                <option value="Available">Available</option>
                <option value="Reserved">Reserved</option>
                <option value="Rented">Rented</option>
              </select>
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider mb-1">
              Item Description & Inclusions
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail what is included (cases, extra batteries, memory cards), condition notes, and precautions..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          {/* Owner Rental Conditions & Rules */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-700 uppercase tracking-wider">
              Rental Conditions / Rules
            </label>

            <div className="space-y-1.5">
              {conditionRules.map((rule, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-slate-700">• {rule}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveRule(idx)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
                placeholder="Add rule (e.g. Original CNIC required at pickup)"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddRule();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleAddRule}
                className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-lg"
              >
                + Add Rule
              </button>
            </div>
          </div>

          {/* Instant Booking Toggle */}
          <label className="flex items-center justify-between p-3 bg-sky-50/70 border border-sky-100 rounded-xl cursor-pointer">
            <div>
              <span className="font-bold text-sky-950 block">Enable Instant Booking</span>
              <span className="text-[11px] text-slate-600">
                Verified renters who accept your conditions can book immediately without manual approval.
              </span>
            </div>
            <input
              type="checkbox"
              checked={instantBooking}
              onChange={(e) => setInstantBooking(e.target.checked)}
              className="w-4 h-4 text-sky-600 rounded"
            />
          </label>

          {/* Modal Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:text-slate-900 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#08101E] hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-xl transition-colors shadow-sm"
            >
              {isSaving
                ? isEditMode
                  ? 'Saving Changes...'
                  : 'Publishing...'
                : isEditMode
                ? 'Save Listing Changes'
                : 'Publish Rental Listing (PKR)'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
