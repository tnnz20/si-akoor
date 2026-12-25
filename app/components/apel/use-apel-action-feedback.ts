import { useEffect, useRef } from 'react';

import type { FetcherWithComponents } from 'react-router';
import { toast } from 'sonner';

import type { ApelActionData, ApelActionIntent } from '@/types/apel';

interface UseApelActionFeedbackOptions {
  fetcher: FetcherWithComponents<ApelActionData>;
  intent: ApelActionIntent;
  errorTitle: string;
  onSuccess?: (result: Extract<ApelActionData, { ok: true }>) => void;
}

/**
 * Triggers Sonner feedback and optional success callbacks when an apel fetcher settles.
 */
export function useApelActionFeedback({
  fetcher,
  intent,
  errorTitle,
  onSuccess,
}: UseApelActionFeedbackOptions): void {
  const prevStateRef = useRef(fetcher.state);

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== intent) return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onSuccess?.(fetcher.data);
      } else {
        toast.error(errorTitle, { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, intent, errorTitle, onSuccess]);
}
