import type { Channel, Wording } from '@/lib/api/messages';

export const BY_LEVEL = 'by_level';

export type Template = Wording & { destination: string; channels?: Channel[] };
export const BLANK: Template = { title: '', body: '', cta: 'Open', destination: 'today' };

// A ready message for each group; the admin can change every word.
export const TEMPLATES: Record<string, Template> = {
  no_quiz: {
    title: '{first_name}, find your weak topics in 3 minutes',
    body: 'Answer 10 questions and see which topics to fix first before your exam.',
    cta: 'Start now',
    destination: 'today',
  },
  came_once: {
    title: 'Pick up where you stopped, {first_name}',
    body: 'Your weakest topic is {weakest_topic}. Five questions today will start to fix it.',
    cta: 'Try 5 questions',
    destination: 'weakest_topic',
  },
  inactive: {
    title: '5 quick questions to get back on track',
    body: 'Hi {first_name}, start again with {weakest_topic}. It takes about five minutes.',
    cta: 'Start',
    destination: 'weakest_topic',
  },
  locked_out: {
    title: 'Having trouble signing in?',
    body: 'Hi {first_name}, reset your password and carry on where you stopped.',
    cta: 'Reset password',
    destination: 'reset_password',
    channels: ['email'],
  },
  pro_ending: {
    title: 'Your Pro plan ends this week',
    body: 'Hi {first_name}, renew to keep your live classes and unlimited practice.',
    cta: 'Renew Pro',
    destination: 'plan',
  },
  leads: {
    title: 'See which topics to fix before your exam',
    body: 'Hi {first_name}, your free DoLearnn account takes a minute to open. Answer 10 questions and see where to start.',
    cta: 'Sign up free',
    destination: 'register',
    channels: ['email'],
  },
  [BY_LEVEL]: {
    title: '{first_name}, your next topic is ready',
    body: 'Work on {weakest_topic} today. Five questions take about five minutes.',
    cta: 'Start',
    destination: 'weakest_topic',
  },
};
