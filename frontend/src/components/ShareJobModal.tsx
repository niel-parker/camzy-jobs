'use client';

import React, { useEffect, useState } from 'react';
import { Share2, Mail, Send, X, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ShareJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: {
    id: string;
    title: string;
    companyName?: string;
  } | null;
}

export const ShareJobModal: React.FC<ShareJobModalProps> = ({ isOpen, onClose, job }) => {
  const { sdk, user } = useTheme();

  const [friendEmail, setFriendEmail] = useState('');
  const [senderName, setSenderName] = useState('');
  const [personalNote, setPersonalNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (user && !senderName) {
      const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
      if (full) setSenderName(full);
    }
  }, [user, senderName]);

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
    }
  }, [isOpen, job?.id]);

  if (!isOpen || !job) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = friendEmail.trim();
    if (!cleanEmail) return;

    setLoading(true);
    setFeedback(null);

    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://jobs.camzytech.com';
      const jobUrl = `${origin}/jobs/${job.id}`;
      const fallbackSender = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '';

      const res = await sdk.shareJob({
        toEmail: cleanEmail,
        senderName: senderName.trim() || fallbackSender || 'A friend',
        jobTitle: job.title,
        companyName: job.companyName || 'Camzy Jobs Employer',
        jobUrl,
        personalNote: personalNote.trim() || undefined,
      });

      if (!res?.success) {
        setFeedback({
          type: 'error',
          message: res?.message || 'Failed to send job recommendation email.',
        });
        return;
      }

      setFeedback({
        type: 'success',
        message: res.message || `Job recommendation sent successfully to ${cleanEmail}!`,
      });
      setTimeout(() => {
        onClose();
        setFeedback(null);
        setFriendEmail('');
        setPersonalNote('');
      }, 1800);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to dispatch job email. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
      <div className="relative w-full max-w-md max-h-[90vh] my-auto flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
        <div className="flex-shrink-0 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <h3 className="text-base font-extrabold theme-text flex items-center gap-2 min-w-0 truncate">
            <Share2 className="w-5 h-5 text-indigo-500 flex-shrink-0" />
            <span className="truncate">Share Job with a Friend</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex-shrink-0 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border theme-border text-xs">
            <div className="font-bold theme-text truncate">{job.title}</div>
            {job.companyName && <div className="theme-muted text-[11px] truncate">{job.companyName}</div>}
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold theme-text mb-1">Friend&apos;s Email Address *</label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 theme-muted" />
                <input
                  type="email"
                  required
                  placeholder="friend@example.com"
                  value={friendEmail}
                  onChange={(e) => setFriendEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border theme-border theme-surface theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold theme-text mb-1">Your Name</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold theme-text mb-1">Personal Message / Note (Optional)</label>
              <textarea
                rows={2}
                placeholder="Hey, check out this job opening at Camzy Jobs!"
                value={personalNote}
                onChange={(e) => setPersonalNote(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface theme-text focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading || !friendEmail.trim()}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {loading ? 'Sending Email...' : 'Send Job Email'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
