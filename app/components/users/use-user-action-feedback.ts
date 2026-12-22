import { useEffect, useRef } from 'react';

import type { UserActionData, UserActionIntent } from '@/schema/user-management';
import type { FetcherWithComponents } from 'react-router';
import { toast } from 'sonner';

interface UseUserActionFeedbackOptions {
  fetcher: FetcherWithComponents<UserActionData>;
  intent: UserActionIntent;
  errorTitle: string;
  onSuccess: () => void;
}

/**
 * Triggers Sonner feedback and success callbacks when a user-management fetcher settles.
 */
export function useUserActionFeedback({
  fetcher,
  intent,
  errorTitle,
  onSuccess,
}: UseUserActionFeedbackOptions): void {
  const prevStateRef = useRef(fetcher.state);

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.intent !== intent) return;
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message);
        onSuccess();
      } else {
        toast.error(errorTitle, { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data, intent, errorTitle, onSuccess]);
}
