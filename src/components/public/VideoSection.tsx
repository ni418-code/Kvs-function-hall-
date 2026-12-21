import React, { useState } from 'react';
import { Film, Play, X } from 'lucide-react';
import type { VideoItem } from '../../types';
import { extractYouTubeId, getYouTubeThumbnail, isSafeMediaUrl } from '../../lib/utils';
import { SafeImage } from '../SafeImage';

interface VideoSectionProps {
  videos: VideoItem[];
}

export const VideoSection: React.FC<VideoSectionProps> = ({ videos }) => {
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  return (
    <section id="videos" className="py-20 md:py-28 bg-[#F4ECE0] border-t border-[#E6DAC6]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="mb-10">
          <p className="text-xs font-medium tracking-[0.18em] text-[#8E6A2C] mb-3">
            Video Gallery
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold text-[#380D12]"
            style={{ textWrap: 'balance' }}
          >
            Venue Highlights & Celebrations
          </h2>
        </div>

        {videos.length === 0 ? (
          <div className="border border-[#DFD1BC] bg-[#FAF7F2]/80 px-8 py-12 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-full bg-[#4A1219]/10 text-[#4A1219] flex items-center justify-center shrink-0">
                <Film className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <div>
                <h3 className="font-display text-2xl font-medium text-[#380D12]">
                  Venue Walkthrough Videos Coming Soon
                </h3>
                <p className="text-sm text-[#6B5650] mt-1 max-w-xl">
                  Event films, stage reveals, and venue walkthrough clips uploaded by our team will be featured right here.
                </p>
              </div>
            </div>
            <a
              href="#booking"
              className="px-5 py-2.5 text-sm font-medium bg-[#4A1219] text-[#FAF7F2] hover:bg-[#380D12] transition-colors whitespace-nowrap shrink-0"
            >
              Schedule a Visit
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {videos.map((video) => {
              const thumb =
                video.thumbnailUrl ||
                (video.videoType === 'youtube' ? getYouTubeThumbnail(video.videoUrl) : '');

              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setActiveVideo(video)}
                  className="group bg-white border border-[#E5DAC8] overflow-hidden text-left cursor-pointer hover:border-[#B88A3B] transition-colors"
                >
                  <div className="relative aspect-video bg-[#2E0B10] overflow-hidden">
                    {thumb && isSafeMediaUrl(thumb) ? (
                      <SafeImage
                        src={thumb}
                        alt={video.title}
                        fallbackTitle={video.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#380D12] to-[#1D0709] text-[#E5C57B]">
                        <Film className="w-10 h-10 opacity-70" strokeWidth={1.4} />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/35 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                      <span className="w-14 h-14 rounded-full gold-button flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[#8E6A2C] mb-1">
                      {video.videoType === 'youtube'
                        ? 'YouTube Film'
                        : video.videoType === 'upload'
                        ? 'Venue Video'
                        : 'Featured Clip'}
                    </p>
                    <h3 className="font-display text-2xl font-medium text-[#380D12] leading-snug">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-sm text-[#6B5650] mt-1.5 line-clamp-2">
                        {video.description}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-[#140507]/95 flex items-center justify-center p-4 sm:p-8 animate-kvs-fade"
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
          onClick={() => setActiveVideo(null)}
        >
          <button
            type="button"
            onClick={() => setActiveVideo(null)}
            aria-label="Close video player"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-11 h-11 rounded-full bg-white/10 text-[#FAF7F2] hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="max-w-4xl w-full bg-[#1C0709] border border-[#C9A24B]/30 overflow-hidden animate-kvs-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-video bg-black">
              {activeVideo.videoType === 'youtube' ? (
                (() => {
                  const ytId = extractYouTubeId(activeVideo.videoUrl);
                  if (!ytId) {
                    return (
                      <div className="w-full h-full flex items-center justify-center text-[#FAF7F2] text-sm p-6">
                        This YouTube link could not be embedded.
                      </div>
                    );
                  }
                  return (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  );
                })()
              ) : isSafeMediaUrl(activeVideo.videoUrl) ? (
                <video
                  src={activeVideo.videoUrl}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full h-full"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#FAF7F2] text-sm p-6">
                  Video URL is unavailable.
                </div>
              )}
            </div>
            <div className="p-5 text-[#FAF7F2]">
              <h3 className="font-display text-2xl font-medium">{activeVideo.title}</h3>
              {activeVideo.description && (
                <p className="text-sm text-[#E8DFD1]/80 mt-1">{activeVideo.description}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
