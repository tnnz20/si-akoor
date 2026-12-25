import { useEffect, useRef, useState } from 'react';

import { extractSurveyFieldErrors, surveySchema } from '@/schema/survey';
import { data, useFetcher } from 'react-router';
import { toast } from 'sonner';

import { createSurveyResponse, getEmployeeRecentSurveys } from '@/lib/surveys.server';

import { authUserContext, requireRoleMiddleware } from '@/middleware/auth.server';

import { SurveyForm, type SurveyFormSubmitPayload } from '@/components/survey/survey-form';

import type { SurveyActionData } from '@/types/survey';

import { DASHBOARD_LINKS } from '@/constants/navigation';

import type { Route } from './+types/survey';

export const middleware: Route.MiddlewareFunction[] = [requireRoleMiddleware(['employee'])];

export async function loader({ context }: Route.LoaderArgs) {
  const currentUser = context.get(authUserContext);
  const recentResponses = await getEmployeeRecentSurveys(currentUser.id);
  return { recentResponses };
}

export async function action({ request, context }: Route.ActionArgs) {
  const formData = await request.formData();
  const parsed = surveySchema.safeParse({
    rating: formData.get('rating') ?? '',
    aspects: formData.getAll('aspects').map((item) => String(item)),
    comment: String(formData.get('comment') ?? ''),
  });

  if (!parsed.success) {
    return data<SurveyActionData>(
      {
        ok: false,
        error: 'Mohon periksa kembali isian formulir survei Anda.',
        fieldErrors: extractSurveyFieldErrors(parsed.error),
      },
      { status: 400 }
    );
  }

  const currentUser = context.get(authUserContext);
  const created = await createSurveyResponse(currentUser.id, parsed.data);

  return data<SurveyActionData>(
    {
      ok: true,
      message: 'Survei kepuasan berhasil dikirim.',
      response: created,
    },
    { status: 201 }
  );
}

export const meta: Route.MetaFunction = () => [
  { title: `${DASHBOARD_LINKS.survey.label} — Si Akoor` },
];

export default function EmployeeSurvey({ loaderData }: Route.ComponentProps) {
  const fetcher = useFetcher<SurveyActionData>();
  const [dismissedResponseId, setDismissedResponseId] = useState<string | null>(null);
  const prevStateRef = useRef(fetcher.state);

  const isSubmitting = fetcher.state !== 'idle';
  const settledData = fetcher.state === 'idle' ? fetcher.data : undefined;
  const submittedResponse =
    settledData?.ok && settledData.response.id !== dismissedResponseId
      ? settledData.response
      : null;
  const serverFieldErrors = settledData && !settledData.ok ? (settledData.fieldErrors ?? {}) : {};

  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = fetcher.state;

    if (prevState !== 'idle' && fetcher.state === 'idle' && fetcher.data) {
      if (fetcher.data.ok) {
        toast.success(fetcher.data.message, {
          description: 'Terima kasih telah membantu evaluasi layanan Sekretariat DPRD.',
        });
      } else {
        toast.error('Gagal mengirim survei.', { description: fetcher.data.error });
      }
    }
  }, [fetcher.state, fetcher.data]);

  function handleSubmit(payload: SurveyFormSubmitPayload) {
    const formData = new FormData();
    formData.set('rating', payload.rating);
    for (const aspect of payload.aspects) {
      formData.append('aspects', aspect);
    }
    formData.set('comment', payload.comment);
    void fetcher.submit(formData, { method: 'post' });
  }

  return (
    <SurveyForm
      key={dismissedResponseId ?? 'initial'}
      recentResponses={loaderData.recentResponses}
      isSubmitting={isSubmitting}
      submittedResponse={submittedResponse}
      serverFieldErrors={serverFieldErrors}
      onSubmit={handleSubmit}
      onSubmitAnother={() => {
        if (submittedResponse) {
          setDismissedResponseId(submittedResponse.id);
        }
      }}
    />
  );
}
