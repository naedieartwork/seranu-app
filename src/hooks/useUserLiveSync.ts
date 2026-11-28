import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { invalidateMajelisPartnersCache } from '../services/supabaseData';

export interface LiveDonationStatusPatch {
  status: string;
  is_public_report: boolean;
}

export interface LiveVerifiedToast {
  id: number;
  message: string;
}

export interface UserLiveSyncState {
  donationsSyncVersion: number;
  articlesSyncVersion: number;
  majelisSyncVersion: number;
  liveDonationUpdates: Record<string, LiveDonationStatusPatch>;
  verifiedToast: LiveVerifiedToast | null;
  dismissVerifiedToast: () => void;
}

const VERIFIED_TOAST_MESSAGE =
  'Alhamdulillah, pembayaran zakat/donasi Anda telah diverifikasi oleh pengurus.';

/**
 * Maintains a single lightweight Supabase Realtime channel ('user-live-sync')
 * listening to postgres_changes on zakat_and_donations, articles, majelis_events,
 * and majelis_partners. Cleans up via supabase.removeChannel(channel) on unmount.
 */
export function useUserLiveSync(authenticatedUserId?: string): UserLiveSyncState {
  const [donationsSyncVersion, setDonationsSyncVersion] = useState<number>(0);
  const [articlesSyncVersion, setArticlesSyncVersion] = useState<number>(0);
  const [majelisSyncVersion, setMajelisSyncVersion] = useState<number>(0);
  const [liveDonationUpdates, setLiveDonationUpdates] = useState<
    Record<string, LiveDonationStatusPatch>
  >({});
  const [verifiedToast, setVerifiedToast] = useState<LiveVerifiedToast | null>(null);

  const authUserIdRef = useRef<string | undefined>(authenticatedUserId);
  const notifiedVerifiedIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    authUserIdRef.current = authenticatedUserId;
    notifiedVerifiedIdsRef.current.clear();
  }, [authenticatedUserId]);

  const dismissVerifiedToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setVerifiedToast(null);
  }, []);

  const showVerifiedToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setVerifiedToast({
      id: Date.now(),
      message: VERIFIED_TOAST_MESSAGE
    });
    toastTimerRef.current = window.setTimeout(() => {
      setVerifiedToast(null);
      toastTimerRef.current = null;
    }, 7500);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const handleDonationChange = (payload: {
      eventType: string;
      new: Record<string, unknown>;
      old: Record<string, unknown>;
    }) => {
      const newRow = payload.new || {};
      const oldRow = payload.old || {};

      const recordId = newRow.id != null ? String(newRow.id) : '';
      const rowUserId = newRow.user_id != null ? String(newRow.user_id) : '';
      const newStatus = String(newRow.status || '').toLowerCase();
      const oldStatus = String(oldRow.status || '').toLowerCase();
      const isPublicReport = Boolean(newRow.is_public_report);
      const wasPublicReport = Boolean(oldRow.is_public_report);

      const currentUserId = authUserIdRef.current;
      const isOwnTransaction = Boolean(currentUserId && rowUserId && rowUserId === currentUserId);

      if (recordId && newStatus) {
        setLiveDonationUpdates(prev => ({
          ...prev,
          [recordId]: {
            status: newStatus,
            is_public_report: isPublicReport
          }
        }));
      }

      if (
        isOwnTransaction &&
        newStatus === 'verified' &&
        oldStatus !== 'verified' &&
        (!recordId || !notifiedVerifiedIdsRef.current.has(recordId))
      ) {
        if (recordId) {
          notifiedVerifiedIdsRef.current.add(recordId);
        }
        showVerifiedToast();
      }

      if (
        isOwnTransaction ||
        isPublicReport ||
        wasPublicReport ||
        newStatus === 'verified' ||
        oldStatus === 'verified'
      ) {
        setDonationsSyncVersion(v => v + 1);
      }
    };

    const channel = supabase
      .channel('user-live-sync')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'zakat_and_donations' },
        payload => {
          handleDonationChange({
            eventType: payload.eventType,
            new: (payload.new || {}) as Record<string, unknown>,
            old: (payload.old || {}) as Record<string, unknown>
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'zakat_and_donations' },
        payload => {
          handleDonationChange({
            eventType: payload.eventType,
            new: (payload.new || {}) as Record<string, unknown>,
            old: (payload.old || {}) as Record<string, unknown>
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'articles' },
        () => {
          setArticlesSyncVersion(v => v + 1);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'majelis_events' },
        () => {
          setMajelisSyncVersion(v => v + 1);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'majelis_partners' },
        () => {
          invalidateMajelisPartnersCache();
          setMajelisSyncVersion(v => v + 1);
        }
      )
      .subscribe();

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [showVerifiedToast]);

  return {
    donationsSyncVersion,
    articlesSyncVersion,
    majelisSyncVersion,
    liveDonationUpdates,
    verifiedToast,
    dismissVerifiedToast
  };
}
