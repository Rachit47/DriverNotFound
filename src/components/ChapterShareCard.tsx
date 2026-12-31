import { useState } from 'react';
import { Copy, Download, Check } from 'lucide-react';
import { downloadChapterCardPng } from '../utils/chapterCard.ts';
import { trackLocalEvent } from '../utils/localAnalytics.ts';
import { formatChapterShareText } from '../utils/shareText.ts';

interface ChapterShareCardProps {
  chapterNum: number;
  chapterTitle: string;
  unitsDone: number;
  totalUnits: number;
  learnerName?: string;
}

export function ChapterShareCard({
  chapterNum,
  chapterTitle,
  unitsDone,
  totalUnits,
  learnerName,
}: ChapterShareCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://drivernotfound.vercel.app';
    const text = formatChapterShareText({
      chapterNum,
      chapterTitle,
      unitsDone,
      totalUnits,
      url: `${origin}/academy/module-${chapterNum}`,
    });
    trackLocalEvent('share_clicked');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    trackLocalEvent('share_clicked');
    downloadChapterCardPng({ chapterNum, chapterTitle, unitsDone, totalUnits, learnerName });
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={handleDownload} className="dnf-btn dnf-btn-cyan !text-[12.5px]">
        <Download className="w-3.5 h-3.5" /> Save Chapter Card PNG
      </button>
      <button type="button" onClick={handleCopy} className="dnf-btn !text-[12.5px]">
        {copied ? <Check className="w-3.5 h-3.5 text-[#34d399]" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copied!' : 'Copy Summary'}
      </button>
    </div>
  );
}
