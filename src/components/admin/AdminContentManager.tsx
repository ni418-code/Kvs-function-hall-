import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import type {
  FacilityItem,
  OccasionItem,
  SectionVisibility,
  SiteConfig,
  TestimonialItem,
} from '../../types';
import {
  createTestimonial,
  deleteFacility,
  deleteOccasion,
  deleteTestimonial,
  saveFacility,
  saveOccasion,
  saveSiteConfig,
  updateTestimonial,
} from '../../lib/firestoreService';
import { uploadMediaFile } from './AdminMediaManager';
import { SafeImage } from '../SafeImage';

interface ConfigEditorProps {
  config: SiteConfig;
  token: string;
  firestoreReady: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export const AdminContentEditor: React.FC<ConfigEditorProps> = ({
  config,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save changes to the live database.', true);
      return;
    }
    setSaving(true);
    try {
      await saveSiteConfig(draft);
      onToast('Website content saved and live.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save content.', true);
    } finally {
      setSaving(false);
    }
  };

  const toggleSection = (key: keyof SectionVisibility) => {
    setDraft((prev) => ({
      ...prev,
      sectionVisibility: {
        ...prev.sectionVisibility,
        [key]: !prev.sectionVisibility[key],
      },
    }));
  };

  const sectionLabels: { key: keyof SectionVisibility; label: string }[] = [
    { key: 'about', label: 'About Us' },
    { key: 'whyChoose', label: 'Why Choose Us' },
    { key: 'occasions', label: 'Events & Occasions' },
    { key: 'facilities', label: 'Hall Facilities' },
    { key: 'gallery', label: 'Photo Gallery' },
    { key: 'videos', label: 'Video Gallery' },
    { key: 'testimonials', label: 'Testimonials' },
    { key: 'booking', label: 'Booking Enquiry Form' },
    { key: 'contact', label: 'Location & Contact' },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Brand, SEO & Hero Headings
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Website / Brand Name</label>
            <input
              type="text"
              required
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">SEO Page Title</label>
            <input
              type="text"
              value={draft.seoTitle}
              onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#C7CCD8] mb-1">SEO Meta Description</label>
            <textarea
              rows={2}
              value={draft.seoDescription}
              onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Hero Main Heading</label>
            <input
              type="text"
              required
              value={draft.heroHeading}
              onChange={(e) => setDraft({ ...draft, heroHeading: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Hero Supporting Text</label>
            <input
              type="text"
              value={draft.heroSubheading}
              onChange={(e) => setDraft({ ...draft, heroSubheading: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
        </div>
      </div>

      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">About Us & Footer</h2>
        <div>
          <label className="block text-xs text-[#C7CCD8] mb-1">About Section Heading</label>
          <input
            type="text"
            value={draft.aboutTitle}
            onChange={(e) => setDraft({ ...draft, aboutTitle: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C7CCD8] mb-1">Primary About Paragraph</label>
          <textarea
            rows={4}
            value={draft.aboutDescription}
            onChange={(e) => setDraft({ ...draft, aboutDescription: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C7CCD8] mb-1">Secondary About Paragraph</label>
          <textarea
            rows={3}
            value={draft.aboutSecondary}
            onChange={(e) => setDraft({ ...draft, aboutSecondary: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#C7CCD8] mb-1">Footer Tagline</label>
          <input
            type="text"
            value={draft.footerText}
            onChange={(e) => setDraft({ ...draft, footerText: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>
      </div>

      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Why Choose Us Section
        </h2>
        <div>
          <label className="block text-xs text-[#C7CCD8] mb-1">Section Heading</label>
          <input
            type="text"
            value={draft.whyChooseTitle}
            onChange={(e) => setDraft({ ...draft, whyChooseTitle: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(draft.whyChooseItems || []).map((item, idx) => (
            <div key={idx} className="bg-[#0D0F14] border border-[#2B3140] p-4 space-y-2.5">
              <label className="block text-xs text-[#E5C57B]">Highlight 0{idx + 1}</label>
              <input
                type="text"
                value={item.title}
                onChange={(e) => {
                  const next = [...draft.whyChooseItems];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setDraft({ ...draft, whyChooseItems: next });
                }}
                placeholder="Highlight title"
                className="w-full px-3 py-2 bg-[#14171F] border border-[#2B3140] text-sm text-[#F1EFEA]"
              />
              <textarea
                rows={2}
                value={item.description}
                onChange={(e) => {
                  const next = [...draft.whyChooseItems];
                  next[idx] = { ...next[idx], description: e.target.value };
                  setDraft({ ...draft, whyChooseItems: next });
                }}
                placeholder="Highlight description"
                className="w-full px-3 py-2 bg-[#14171F] border border-[#2B3140] text-xs text-[#C7CCD8]"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Show / Hide Website Sections
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sectionLabels.map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center justify-between gap-3 px-4 py-3 bg-[#0D0F14] border border-[#2B3140] cursor-pointer text-sm"
            >
              <span className="text-[#F1EFEA]">{label}</span>
              <input
                type="checkbox"
                checked={draft.sectionVisibility[key]}
                onChange={() => toggleSection(key)}
                className="accent-[#C9A24B] w-4 h-4"
              />
            </label>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save Website Content'}
        </button>
      </div>
    </form>
  );
};

export const AdminSettingsEditor: React.FC<ConfigEditorProps> = ({
  config,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save settings to the live database.', true);
      return;
    }
    setSaving(true);
    try {
      await saveSiteConfig(draft);
      onToast('Contact and website settings saved.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save settings.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Contact & Location Settings
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Phone Number</label>
            <input
              type="tel"
              required
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">WhatsApp Number (with country code)</label>
            <input
              type="tel"
              required
              value={draft.whatsapp}
              onChange={(e) => setDraft({ ...draft, whatsapp: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA] font-mono-tabular"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#C7CCD8] mb-1">Prefilled WhatsApp Message</label>
            <input
              type="text"
              value={draft.whatsappMessage}
              onChange={(e) => setDraft({ ...draft, whatsappMessage: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Email Address</label>
            <input
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Business / Visiting Timings</label>
            <input
              type="text"
              placeholder="e.g. Daily, 9:00 AM – 9:00 PM"
              value={draft.timings}
              onChange={(e) => setDraft({ ...draft, timings: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs text-[#C7CCD8] mb-1">Full Venue Address</label>
            <textarea
              rows={2}
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Google Maps Link</label>
            <input
              type="url"
              value={draft.mapsUrl}
              onChange={(e) => setDraft({ ...draft, mapsUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C7CCD8] mb-1">Google Maps Embed URL (optional)</label>
            <input
              type="url"
              placeholder="https://www.google.com/maps/embed?..."
              value={draft.mapsEmbedUrl}
              onChange={(e) => setDraft({ ...draft, mapsEmbedUrl: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
            />
          </div>
        </div>
      </div>

      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">Social Media Links</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="url"
            placeholder="Instagram URL"
            value={draft.socialLinks?.instagram || ''}
            onChange={(e) =>
              setDraft({ ...draft, socialLinks: { ...draft.socialLinks, instagram: e.target.value } })
            }
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <input
            type="url"
            placeholder="Facebook URL"
            value={draft.socialLinks?.facebook || ''}
            onChange={(e) =>
              setDraft({ ...draft, socialLinks: { ...draft.socialLinks, facebook: e.target.value } })
            }
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <input
            type="url"
            placeholder="YouTube Channel URL"
            value={draft.socialLinks?.youtube || ''}
            onChange={(e) =>
              setDraft({ ...draft, socialLinks: { ...draft.socialLinks, youtube: e.target.value } })
            }
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
};

export const AdminThemeEditor: React.FC<ConfigEditorProps> = ({
  config,
  token,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const handleUploadAsset = async (
    file: File,
    field: 'logoUrl' | 'heroImageUrl' | 'heroVideoUrl' | 'aboutImageUrl',
  ) => {
    setSaving(true);
    try {
      const url = await uploadMediaFile({ file, token });
      setDraft((prev) => ({ ...prev, [field]: url }));
      onToast('Uploaded asset ready — click Save Theme Settings to publish.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save theme changes to the live database.', true);
      return;
    }
    setSaving(true);
    try {
      await saveSiteConfig(draft);
      onToast('Theme & branding updated live.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save theme.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Logo, Banner & Background Media
        </h2>

        {(
          [
            { key: 'logoUrl', label: 'Website Logo URL', accept: 'image/*', previewImage: true },
            { key: 'heroImageUrl', label: 'Hero Banner Image URL', accept: 'image/*', previewImage: true },
            { key: 'heroVideoUrl', label: 'Hero Background Video URL (optional MP4)', accept: 'video/mp4,video/webm', previewImage: false },
            { key: 'aboutImageUrl', label: 'About Section Image URL', accept: 'image/*', previewImage: true },
          ] as const
        ).map(({ key, label, accept, previewImage }) => (
          <div key={key} className="space-y-2">
            <label className="block text-xs text-[#C7CCD8]">{label}</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={draft[key] || ''}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                placeholder="/uploads/... or https://..."
                className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
              />
              <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#C9A24B]/50 text-[#E5C57B] text-xs font-medium cursor-pointer hover:bg-[#C9A24B]/10 whitespace-nowrap shrink-0">
                <Upload className="w-3.5 h-3.5" />
                Upload
                <input
                  type="file"
                  accept={accept}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadAsset(f, key);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {previewImage && draft[key] && (
              <div className="w-48 h-24 overflow-hidden border border-[#2B3140] bg-[#0D0F14]">
                <SafeImage
                  src={draft[key]}
                  alt={label}
                  fallbackTitle={label}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Luxury Palette & Display Font
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              { key: 'primaryGold', label: 'Royal Gold' },
              { key: 'deepMaroon', label: 'Deep Maroon' },
              { key: 'ivoryBg', label: 'Ivory Background' },
              { key: 'champagneSurface', label: 'Champagne Surface' },
            ] as const
          ).map(({ key, label }) => (
            <div key={key}>
              <label className="block text-xs text-[#C7CCD8] mb-1.5">{label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.theme[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, [key]: e.target.value } })
                  }
                  className="w-10 h-10 bg-transparent border border-[#2B3140] cursor-pointer"
                />
                <input
                  type="text"
                  value={draft.theme[key]}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, [key]: e.target.value } })
                  }
                  className="flex-1 px-2.5 py-2 bg-[#0D0F14] border border-[#2B3140] text-xs font-mono-tabular text-[#F1EFEA]"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="max-w-xs">
          <label className="block text-xs text-[#C7CCD8] mb-1.5">Heading Display Font</label>
          <select
            value={draft.theme.displayFont}
            onChange={(e) =>
              setDraft({
                ...draft,
                theme: {
                  ...draft.theme,
                  displayFont: e.target.value as SiteConfig['theme']['displayFont'],
                },
              })
            }
            className="w-full px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          >
            <option value="Cormorant Garamond">Cormorant Garamond</option>
            <option value="Playfair Display">Playfair Display</option>
            <option value="Cinzel">Cinzel</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold gold-button disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save Theme Settings'}
        </button>
      </div>
    </form>
  );
};

interface FacilitiesAndMoreProps {
  facilities: FacilityItem[];
  occasions: OccasionItem[];
  testimonials: TestimonialItem[];
  firestoreReady: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export const AdminFacilitiesManager: React.FC<FacilitiesAndMoreProps> = ({
  facilities,
  occasions,
  testimonials,
  firestoreReady,
  onRefresh,
  onToast,
}) => {
  const [newFacName, setNewFacName] = useState('');
  const [newOccTitle, setNewOccTitle] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newEventType, setNewEventType] = useState('');
  const [newQuote, setNewQuote] = useState('');
  const [busy, setBusy] = useState(false);

  const requireDb = (): boolean => {
    if (!firestoreReady) {
      onToast('Click Connect Google Account above to save changes to the live database.', true);
      return false;
    }
    return true;
  };

  const handleSaveFacility = async (item: FacilityItem) => {
    if (!requireDb()) return;
    setBusy(true);
    try {
      await saveFacility(item);
      onToast(`${item.name} updated.`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleAddFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDb() || !newFacName.trim()) return;
    setBusy(true);
    try {
      await saveFacility({
        id: `fac_${Date.now()}`,
        name: newFacName.trim(),
        description: '',
        value: '',
        icon: 'Sparkles',
        confirmed: false,
        order: facilities.length + 1,
      });
      setNewFacName('');
      onToast('Facility added (mark Confirmed to display publicly).');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Add failed.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleAddOccasion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDb() || !newOccTitle.trim()) return;
    setBusy(true);
    try {
      await saveOccasion({
        id: `occ_${Date.now()}`,
        title: newOccTitle.trim(),
        description: '',
        imageUrl: '',
        enabled: true,
        order: occasions.length + 1,
      });
      setNewOccTitle('');
      onToast('Occasion added.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Add failed.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleAddTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDb() || !newClientName.trim() || !newQuote.trim()) return;
    setBusy(true);
    try {
      await createTestimonial({
        clientName: newClientName.trim(),
        eventType: newEventType.trim(),
        eventDate: new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
        quote: newQuote.trim(),
        published: true,
        order: testimonials.length + 1,
      });
      setNewClientName('');
      setNewEventType('');
      setNewQuote('');
      onToast('Testimonial published.');
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Add failed.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Confirmed Hall Facilities */}
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
            Hall Facilities & Amenities
          </h2>
          <p className="text-xs text-[#8E95A5] mt-1">
            Only facilities checked as Confirmed will appear on the live public website.
          </p>
        </div>

        <form onSubmit={handleAddFacility} className="flex gap-2">
          <input
            type="text"
            placeholder="Add new facility (e.g. Bridal Rooms)"
            value={newFacName}
            onChange={(e) => setNewFacName(e.target.value)}
            className="flex-1 px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold gold-button cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>

        <div className="space-y-3">
          {facilities.map((fac) => (
            <FacilityRow
              key={fac.id}
              item={fac}
              onSave={handleSaveFacility}
              onDelete={() => {
                if (!requireDb()) return;
                deleteFacility(fac.id).then(onRefresh);
              }}
            />
          ))}
        </div>
      </div>

      {/* Occasions */}
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Events & Celebrations
        </h2>
        <form onSubmit={handleAddOccasion} className="flex gap-2">
          <input
            type="text"
            placeholder="Add occasion type…"
            value={newOccTitle}
            onChange={(e) => setNewOccTitle(e.target.value)}
            className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold gold-button whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>
        <div className="space-y-2.5">
          {occasions.map((occ) => (
            <div
              key={occ.id}
              className="bg-[#0D0F14] border border-[#2B3140] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                {occ.imageUrl && (
                  <div className="w-16 h-11 overflow-hidden border border-[#2B3140] shrink-0">
                    <SafeImage src={occ.imageUrl} alt={occ.title} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F1EFEA]">{occ.title}</p>
                  {occ.description && <p className="text-xs text-[#8E95A5] mt-0.5">{occ.description}</p>}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-[#C7CCD8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={occ.enabled}
                    onChange={() => {
                      if (!requireDb()) return;
                      saveOccasion({ ...occ, enabled: !occ.enabled }).then(onRefresh);
                    }}
                    className="accent-[#C9A24B]"
                  />
                  Visible
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!requireDb()) return;
                    deleteOccasion(occ.id).then(onRefresh);
                  }}
                  className="text-[#8E95A5] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Testimonials */}
      <div className="bg-[#14171F] border border-[#262B38] p-6 space-y-5">
        <h2 className="font-display text-2xl font-semibold text-[#F6EFE2]">
          Customer Testimonials
        </h2>
        <form onSubmit={handleAddTestimonial} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Client / Family Name"
            value={newClientName}
            onChange={(e) => setNewClientName(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <input
            type="text"
            placeholder="Event Type (e.g. Wedding Reception)"
            value={newEventType}
            onChange={(e) => setNewEventType(e.target.value)}
            className="px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <textarea
            rows={2}
            placeholder="Verified customer quote…"
            value={newQuote}
            onChange={(e) => setNewQuote(e.target.value)}
            className="md:col-span-2 px-3.5 py-2.5 bg-[#0D0F14] border border-[#2B3140] text-sm text-[#F1EFEA]"
          />
          <button
            type="submit"
            disabled={busy}
            className="md:col-span-2 justify-self-end px-5 py-2.5 text-xs font-semibold gold-button cursor-pointer"
          >
            Publish Testimonial
          </button>
        </form>

        <div className="space-y-2.5">
          {testimonials.length === 0 ? (
            <p className="text-xs text-[#8E95A5] py-3">
              No testimonials published yet. Add verified customer feedback above to show it on the website.
            </p>
          ) : (
            testimonials.map((t) => (
              <div key={t.id} className="bg-[#0D0F14] border border-[#2B3140] p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm italic text-[#F1EFEA]">“{t.quote}”</p>
                  <p className="text-xs text-[#E5C57B] mt-1">
                    {t.clientName} {t.eventType ? `· ${t.eventType}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireDb()) return;
                      updateTestimonial({ ...t, published: !t.published }).then(onRefresh);
                    }}
                    className="text-xs text-[#C7CCD8] hover:text-[#E5C57B] cursor-pointer"
                  >
                    {t.published ? 'Hide' : 'Show'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!requireDb()) return;
                      deleteTestimonial(t.id).then(onRefresh);
                    }}
                    className="text-[#8E95A5] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const FacilityRow: React.FC<{
  item: FacilityItem;
  onSave: (item: FacilityItem) => Promise<void>;
  onDelete: () => void;
}> = ({ item, onSave, onDelete }) => {
  const [val, setVal] = useState(item.value);
  const [desc, setDesc] = useState(item.description);
  const [confirmed, setConfirmed] = useState(item.confirmed);

  return (
    <div className="bg-[#0D0F14] border border-[#2B3140] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-semibold text-[#F1EFEA]">{item.name}</span>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="accent-[#C9A24B]"
            />
            <span className={confirmed ? 'text-[#5ED393]' : 'text-[#8E95A5]'}>
              {confirmed ? 'Confirmed (Live)' : 'Hidden until confirmed'}
            </span>
          </label>
          <button
            type="button"
            onClick={onDelete}
            className="text-[#8E95A5] hover:text-[#F87171] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <input
          type="text"
          placeholder="Verified detail (e.g. 500 seating)"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="px-3 py-2 bg-[#14171F] border border-[#2B3140] text-xs text-[#F1EFEA]"
        />
        <input
          type="text"
          placeholder="Short description"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          className="px-3 py-2 bg-[#14171F] border border-[#2B3140] text-xs text-[#F1EFEA]"
        />
        <button
          type="button"
          onClick={() => onSave({ ...item, value: val, description: desc, confirmed })}
          className="px-4 py-2 text-xs font-semibold border border-[#C9A24B]/60 text-[#E5C57B] hover:bg-[#C9A24B]/10 cursor-pointer"
        >
          Save Facility
        </button>
      </div>
    </div>
  );
};
