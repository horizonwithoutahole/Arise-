import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import {
  BADGE_CATALOG,
  getAvatarOption,
  getLevelProgress,
  getRankFromXp,
  HunterProfile,
} from '../lib/systemEngine';
import { AnimatedModalShell, IconActionButton, TactileButton } from './MotionPrimitives';

interface SocialShareModalProps {
  open: boolean;
  onClose: () => void;
  profile: HunterProfile;
  isCloudSignedIn: boolean;
  onPublishCard: () => Promise<string | null>;
}

export const SocialShareModal: React.FC<SocialShareModalProps> = ({
  open,
  onClose,
  profile,
  isCloudSignedIn,
  onPublishCard,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const rank = getRankFromXp(profile.totalXp);
  const levelData = getLevelProgress(profile.totalXp);
  const avatar = getAvatarOption(profile.avatarId);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 960;
    const h = 540;
    canvas.width = w;
    canvas.height = h;

    const drawCard = (bgImg?: HTMLImageElement, avatarImg?: HTMLImageElement) => {
      ctx.fillStyle = '#050711';
      ctx.fillRect(0, 0, w, h);

      if (bgImg) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        const scale = Math.max(w / bgImg.width, h / bgImg.height);
        const bw = bgImg.width * scale;
        const bh = bgImg.height * scale;
        ctx.drawImage(bgImg, (w - bw) / 2, (h - bh) / 2, bw, bh);
        ctx.restore();
      }

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, 'rgba(5, 7, 17, 0.9)');
      grad.addColorStop(0.55, 'rgba(13, 18, 42, 0.78)');
      grad.addColorStop(1, 'rgba(34, 15, 58, 0.72)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Dual-tone blue-to-purple frame
      const borderGrad = ctx.createLinearGradient(0, 0, w, h);
      borderGrad.addColorStop(0, 'rgba(56, 189, 248, 0.65)');
      borderGrad.addColorStop(1, 'rgba(168, 85, 247, 0.65)');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      // Avatar Box
      ctx.save();
      ctx.fillStyle = 'rgba(14, 20, 44, 0.95)';
      ctx.fillRect(56, 56, 136, 136);
      if (avatarImg) {
        ctx.drawImage(avatarImg, 56, 56, 136, 136);
      }
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(56, 56, 136, 136);
      ctx.restore();

      // Hunter Name, Title & Rank
      ctx.textAlign = 'left';
      ctx.fillStyle = '#C084FC';
      ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(profile.equippedTitle, 218, 86);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 40px Outfit, sans-serif';
      ctx.fillText(profile.displayName.slice(0, 22), 218, 134);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText(`${rank.rank}-Rank (${rank.title})  ·  Level ${levelData.level}`, 218, 172);

      // XP Bar with Blue -> Neon Purple Gradient
      const barX = 56;
      const barY = 232;
      const barW = w - 112;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.fillRect(barX, barY, barW, 16);
      const xpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      xpGrad.addColorStop(0, '#2563EB');
      xpGrad.addColorStop(0.5, '#38BDF8');
      xpGrad.addColorStop(1, '#A855F7');
      ctx.fillStyle = xpGrad;
      ctx.fillRect(barX, barY, Math.max(12, (barW * levelData.progressPercent) / 100), 16);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText(
        `XP Progress: ${levelData.xpIntoLevel.toLocaleString()} / ${levelData.xpForThisLevel.toLocaleString()} (${levelData.progressPercent}%)`,
        barX,
        274
      );

      // 4 Stat Columns
      const stats = [
        { label: 'Total XP', value: profile.totalXp.toLocaleString() },
        { label: 'Active Streak', value: `${profile.currentStreak}d` },
        { label: 'Best Streak', value: `${profile.longestStreak}d` },
        { label: 'Quests Cleared', value: String(profile.tasksCompleted) },
      ];
      const colW = (w - 112) / 4;
      stats.forEach((st, i) => {
        const sx = 56 + i * colW;
        ctx.fillStyle = '#94A3B8';
        ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(st.label, sx, 338);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 32px "JetBrains Mono", monospace';
        ctx.fillText(st.value, sx, 380);
      });

      const badgeNames = BADGE_CATALOG.filter((b) =>
        profile.unlockedBadgeIds.includes(b.id)
      ).map((b) => b.name);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        badgeNames.length > 0
          ? `Badges (${badgeNames.length}): ${badgeNames.slice(0, 4).join(' · ')}`
          : 'Badges: Complete quests to unlock your first emblem',
        56,
        452
      );

      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Arise System', 56, 488);
    };

    let bgLoaded: HTMLImageElement | undefined;
    let avatarLoaded: HTMLImageElement | undefined;
    let remaining = 2;

    const tryRender = () => {
      remaining -= 1;
      if (remaining <= 0) {
        drawCard(bgLoaded, avatarLoaded);
      }
    };

    const bgImg = new Image();
    bgImg.crossOrigin = 'anonymous';
    bgImg.onload = () => {
      bgLoaded = bgImg;
      tryRender();
    };
    bgImg.onerror = () => tryRender();
    bgImg.src = '/src/assets/images/system_gate_backdrop_1796310546730.jpg';

    const avImg = new Image();
    avImg.crossOrigin = 'anonymous';
    avImg.onload = () => {
      avatarLoaded = avImg;
      tryRender();
    };
    avImg.onerror = () => tryRender();
    avImg.src = avatar.imagePath;
  }, [open, profile, rank, levelData, avatar.imagePath]);

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `arise-rank-${rank.rank.toLowerCase()}-card.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handlePublishAndCopy = async () => {
    setPublishing(true);
    try {
      let url = window.location.origin;
      if (isCloudSignedIn) {
        const cardId = await onPublishCard();
        if (cardId) {
          url = `${window.location.origin}/?hunter=${encodeURIComponent(cardId)}`;
        }
      }
      setShareUrl(url);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } finally {
      setPublishing(false);
    }
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current) return;
    const shareText = `${profile.displayName} reached ${rank.rank}-Rank (Level ${levelData.level}) with a ${profile.currentStreak}-day streak on Arise System.`;

    if (navigator.share) {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvasRef.current?.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob && navigator.canShare) {
          const file = new File([blob], 'arise-hunter-card.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Arise System Hunter Card',
              text: shareText,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: 'Arise System Hunter Card',
          text: shareText,
          url: shareUrl || window.location.origin,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleDownloadPng();
    }
  };

  return (
    <AnimatedModalShell
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      ariaLabel="Share Hunter Status Card"
    >
      <div className="w-full max-h-[92dvh] overflow-y-auto overscroll-contain system-panel-active rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-safe-sheet space-y-5">
        <div className="md:hidden w-10 h-1 rounded-full bg-slate-700/80 mx-auto -mt-1.5 mb-1" aria-hidden="true" />
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-100">Share Hunter Status Card</h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Export your rank card image or publish a live link to share with friends.
            </p>
          </div>
          <IconActionButton
            kick="spin"
            onClick={onClose}
            aria-label="Close share modal"
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 shrink-0"
          >
            <X className="w-5 h-5" />
          </IconActionButton>
        </div>

        <div className="rounded-xl overflow-hidden border border-purple-500/35 bg-[#050711]">
          <canvas
            ref={canvasRef}
            className="w-full h-auto block"
            aria-label="Generated Hunter Status Card preview"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <TactileButton
              lift
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl system-btn-primary font-semibold text-sm transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Card</span>
            </TactileButton>

            <TactileButton
              onClick={handleNativeShare}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-purple-400/35 bg-purple-500/10 text-purple-200 font-semibold text-sm hover:bg-purple-500/20 transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </TactileButton>
          </div>

          <TactileButton
            disabled={publishing}
            onClick={handlePublishAndCopy}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:border-sky-400/50 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-sky-400" /> : <Copy className="w-4 h-4" />}
            <span>
              {copied
                ? 'Link Copied'
                : isCloudSignedIn
                  ? 'Publish & Copy Link'
                  : 'Copy App Link'}
            </span>
          </TactileButton>
        </div>

        {shareUrl && (
          <p className="text-xs text-slate-400 font-mono truncate">
            Share URL: {shareUrl}
          </p>
        )}
      </div>
    </AnimatedModalShell>
  );
};
