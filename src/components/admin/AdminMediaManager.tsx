import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Film,
  Link2,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  GALLERY_CATEGORIES,
  type GalleryCategory,
  type GalleryItem,
  type VideoItem,
} from '../../types';
import {
  createGalleryItem,
  createVideoItem,
  deleteGalleryItem,
  deleteVideoItem,
  updateGalleryItem,
  updateVideoItem,
} from '../../lib/firestoreService';
import { getYouTubeThumbnail, isSafeMediaUrl } from '../../lib/utils';
import { SafeImage } from '../SafeImage';

interface MediaUploadHelperOptions {
  file: File;
  token: string;
}

export async function uploadMediaFile({ file, token }: MediaUploadHelperOptions): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Upload failed.');
  }
  return data.url as string;
}

async function tryDeleteUploadedFile(url: string, token: string): Promise<void> {
  if (!url.startsWith('/uploads/')) return;
  const filename = url.replace('/uploads/', '');
  await fetch(`/api/upload/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}

interface ImageManagerProps {
  items: GalleryItem[];
  token: string;
  firestoreReady: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export const AdminImageManager: React.FC<ImageManagerProps> = ({
  items,
  token,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GalleryCategory>('Function Hall');
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to upload and publish photos.', true);
      e.target.value = '';
      return;
    }
    setBusy(true);
    let uploadedCount = 0;
    try {
      for (const file of files) {
        if (file.size > 10 * 1024 * 1024) {
          onToast(`${file.name} exceeds 10 MB image limit.`, true);
          continue;
        }
        const url = await uploadMediaFile({ file, token });
        const cleanTitle =
          (title.trim() && files.length === 1 ? title.trim() : file.name.replace(/\.[^.]+$/, ''))
            .replace(/[_-]+/g, ' ')
            .slice(0, 120);
        await createGalleryItem({
          title: cleanTitle,
          description: description.trim(),
          category,
          imageUrl: url,
          altText: cleanTitle,
          order: items.length + uploadedCount + 1,
          published: true,
        });
        uploadedCount += 1;
      }
      if (uploadedCount > 0) {
        onToast(`${uploadedCount} image${uploadedCount > 1 ? 's' : ''} uploaded and published.`);
        setTitle('');
        setDescription('');
        await onRefresh();
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Image upload failed.', true);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleAddByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to add gallery images.', true);
      return;
    }
    if (!isSafeMediaUrl(imageUrl)) {
      onToast('Please enter a valid http/https image URL.', true);
      return;
    }
    if (!title.trim()) {
      onToast('Please enter an image title.', true);
      return;
    }
    setBusy(true);
    try {
      await createGalleryItem({
        title: title.trim(),
        description: description.trim(),
        category,
        imageUrl: imageUrl.trim(),
        altText: title.trim(),
        order: items.length + 1,
        published: true,
      });
      setTitle('');
      setDescription('');
      setImageUrl('');
      onToast('Image added and published.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add image.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save image updates.', true);
      return;
    }
    setBusy(true);
    try {
      await updateGalleryItem(editing);
      setEditing(null);
      onToast('Image details updated.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (item: GalleryItem) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to change visibility.', true);
      return;
    }
    try {
      await updateGalleryItem({ ...item, published: !item.published });
      onToast(item.published ? 'Image hidden from live site.' : 'Image published.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Toggle failed.', true);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to reorder gallery photos.', true);
      return;
    }
    const swapIdx = index + delta;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const a = items[index];
    const b = items[swapIdx];
    try {
      await Promise.all([
        updateGalleryItem({ ...a, order: swapIdx + 1 }),
        updateGalleryItem({ ...b, order: index + 1 }),
      ]);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reorder failed.', true);
    }
  };

  const handleDelete = async (item: GalleryItem) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to delete gallery photos.', true);
      return;
    }
    try {
      await deleteGalleryItem(item.id);
      await tryDeleteUploadedFile(item.imageUrl, token);
      onToast('Image deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Upload or Add Gallery Photos
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Photo title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as GalleryCategory)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
          >
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#262B38]">
          <label className="flex items-center justify-center gap-2.5 px-4 py-3 border border-dashed border-[#C9A24B]/60 bg-[#C9A24B]/5 text-[#E5C57B] text-sm font-medium cursor-pointer hover:bg-[#C9A24B]/10 transition-colors">
            <Upload className="w-4 h-4" />
            <span>{busy ? 'Uploading…' : 'Upload from Device (JPG, PNG, WEBP)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={busy}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <form onSubmit={handleAddByUrl} className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                type="url"
                placeholder="Or paste image URL (https://...)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full pl-9 pr-3 py-3 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] focus:outline-none focus:border-[#C9A24B]"
              />
              <Link2 className="w-4 h-4 text-[#8E95A5] absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-3 text-sm font-semibold gold-button whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              Add URL
            </button>
          </form>
        </div>
      </div>

      {/* Gallery Items Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item, idx) => (
          <div key={item.id} className="bg-[#14171F] border border-[#262B38] overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-[#0D0F14] overflow-hidden">
              <SafeImage
                src={item.imageUrl}
                alt={item.altText || item.title}
                fallbackTitle={item.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs text-[#E5C57B]">
                  {item.category} · {item.published ? 'Published' : 'Hidden'}
                </p>
                <h3 className="text-sm font-semibold text-[#F1EFEA] mt-0.5">{item.title}</h3>
                {item.description && (
                  <p className="text-xs text-[#8E95A5] mt-1 line-clamp-2">{item.description}</p>
                )}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#262B38]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move up"
                    className="p-1.5 text-[#A3A8B5] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === items.length - 1}
                    aria-label="Move down"
                    className="p-1.5 text-[#A3A8B5] hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(item)}
                    aria-label={item.published ? 'Hide image' : 'Publish image'}
                    className="p-1.5 text-[#A3A8B5] hover:text-[#E5C57B] cursor-pointer"
                  >
                    {item.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...item })}
                    aria-label="Edit image"
                    className="p-1.5 text-[#A3A8B5] hover:text-[#E5C57B] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    aria-label="Delete image"
                    className="p-1.5 text-[#A3A8B5] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#14171F] border border-[#2B3140] max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#F6EFE2]">Edit Image</h3>
            <input
              type="text"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="Title"
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <select
              value={editing.category}
              onChange={(e) => setEditing({ ...editing, category: e.target.value as GalleryCategory })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            >
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <textarea
              rows={3}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              placeholder="Description"
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <input
              type="text"
              value={editing.altText}
              onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
              placeholder="SEO Alt text"
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs text-[#C7CCD8] border border-[#2B3140] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={busy}
                className="px-5 py-2 text-xs font-semibold gold-button cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface VideoManagerProps {
  items: VideoItem[];
  token: string;
  firestoreReady: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export const AdminVideoManager: React.FC<VideoManagerProps> = ({
  items,
  token,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoType, setVideoType] = useState<'youtube' | 'url'>('youtube');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<VideoItem | null>(null);

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to upload and publish videos.', true);
      e.target.value = '';
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      onToast('Video must be 50 MB or smaller.', true);
      e.target.value = '';
      return;
    }
    setBusy(true);
    try {
      const url = await uploadMediaFile({ file, token });
      const cleanTitle = (title.trim() || file.name.replace(/\.[^.]+$/, '')).slice(0, 120);
      await createVideoItem({
        title: cleanTitle,
        description: description.trim(),
        videoType: 'upload',
        videoUrl: url,
        thumbnailUrl: thumbnailUrl.trim(),
        order: items.length + 1,
        published: true,
      });
      setTitle('');
      setDescription('');
      setThumbnailUrl('');
      onToast('Video uploaded and published.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Video upload failed.', true);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to add videos to the live site.', true);
      return;
    }
    if (!title.trim() || !isSafeMediaUrl(videoUrl)) {
      onToast('Enter a valid video title and URL.', true);
      return;
    }
    const autoThumb =
      thumbnailUrl.trim() || (videoType === 'youtube' ? getYouTubeThumbnail(videoUrl) : '');
    setBusy(true);
    try {
      await createVideoItem({
        title: title.trim(),
        description: description.trim(),
        videoType,
        videoUrl: videoUrl.trim(),
        thumbnailUrl: autoThumb,
        order: items.length + 1,
        published: true,
      });
      setTitle('');
      setDescription('');
      setVideoUrl('');
      setThumbnailUrl('');
      onToast('Video published to gallery.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not save video.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (video: VideoItem) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to delete videos.', true);
      return;
    }
    try {
      await deleteVideoItem(video.id);
      if (video.videoType === 'upload') {
        await tryDeleteUploadedFile(video.videoUrl, token);
      }
      onToast('Video deleted.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  const handleTogglePublish = async (video: VideoItem) => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to change video visibility.', true);
      return;
    }
    try {
      await updateVideoItem({ ...video, published: !video.published });
      onToast(video.published ? 'Video hidden from live site.' : 'Video published.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Toggle failed.', true);
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save video updates.', true);
      return;
    }
    setBusy(true);
    try {
      await updateVideoItem(editing);
      setEditing(null);
      onToast('Video updated.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Add or Upload Venue Videos
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Video title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <input
            type="url"
            placeholder="Thumbnail URL (optional)"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#262B38]">
          <label className="flex items-center justify-center gap-2.5 px-4 py-3 border border-dashed border-[#C9A24B]/60 bg-[#C9A24B]/5 text-[#E5C57B] text-sm font-medium cursor-pointer hover:bg-[#C9A24B]/10 transition-colors">
            <Upload className="w-4 h-4" />
            <span>{busy ? 'Uploading video…' : 'Upload MP4 / WEBM (max 50 MB)'}</span>
            <input
              type="file"
              accept="video/mp4,video/webm"
              disabled={busy}
              onChange={handleVideoFileUpload}
              className="hidden"
            />
          </label>

          <form onSubmit={handleAddLink} className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={videoType}
              onChange={(e) => setVideoType(e.target.value as 'youtube' | 'url')}
              className="px-3 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            >
              <option value="youtube">YouTube</option>
              <option value="url">Video URL</option>
            </select>
            <input
              type="url"
              placeholder={
                videoType === 'youtube'
                  ? 'https://www.youtube.com/watch?v=...'
                  : 'https://example.com/video.mp4'
              }
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="flex-1 min-w-0 px-3 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-sm font-semibold gold-button whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add Video
            </button>
          </form>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-[#14171F] border border-[#262B38] p-10 text-center text-sm text-[#8E95A5]">
          No videos uploaded yet. Upload an MP4 clip or add a YouTube link above to display it on the live site.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((vid) => {
            const thumb =
              vid.thumbnailUrl ||
              (vid.videoType === 'youtube' ? getYouTubeThumbnail(vid.videoUrl) : '');
            return (
              <div key={vid.id} className="bg-[#14171F] border border-[#262B38] overflow-hidden">
                <div className="aspect-video bg-[#0D0F14] flex items-center justify-center overflow-hidden">
                  {thumb && isSafeMediaUrl(thumb) ? (
                    <SafeImage src={thumb} alt={vid.title} className="w-full h-full object-cover" />
                  ) : (
                    <Film className="w-8 h-8 text-[#8E95A5]" />
                  )}
                </div>
                <div className="p-4 space-y-3">
                  <div>
                    <p className="text-xs text-[#E5C57B]">
                      {vid.videoType} · {vid.published ? 'Published' : 'Hidden'}
                    </p>
                    <h3 className="text-sm font-semibold text-[#F1EFEA] mt-0.5">{vid.title}</h3>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#262B38]">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(vid)}
                      className="p-1.5 text-[#A3A8B5] hover:text-[#E5C57B] cursor-pointer"
                    >
                      {vid.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing({ ...vid })}
                      className="p-1.5 text-[#A3A8B5] hover:text-[#E5C57B] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(vid)}
                      className="p-1.5 text-[#A3A8B5] hover:text-[#F87171] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#14171F] border border-[#2B3140] max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-2xl font-semibold text-[#F6EFE2]">Edit Video</h3>
            <input
              type="text"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <textarea
              rows={3}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <input
              type="url"
              placeholder="Thumbnail URL"
              value={editing.thumbnailUrl}
              onChange={(e) => setEditing({ ...editing, thumbnailUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs text-[#C7CCD8] border border-[#2B3140] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-5 py-2 text-xs font-semibold gold-button cursor-pointer"
              >
                Save Video
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
