import type { MyBilling, WhyProMoment } from '@/lib/api/billing';
import { classTime, type LearnerClass } from '@/lib/api/classes';
import type { QuizTopicResult } from '@/lib/api/quiz';

/*
 * When the "Why Pro" screen opens by itself, and what it says. Each moment
 * comes once per learner; the server remembers which ones they have had
 * (backend: src/features/billing/why-pro.ts).
 */
export type WhyProOffer = {
  moment: WhyProMoment;
  title: string;
  text: string;
  // The subject the learner needs help with, to show its next class.
  subject?: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Between "do this first" and "you have got it": a teacher helps most here.
export const AVERAGE_FROM = 40;
export const AVERAGE_BELOW = 75;
export const STREAK_DAYS = 5;
export const EXAM_WITHIN_DAYS = 30;
// Too late for a month of classes to help.
const EXAM_AT_LEAST_DAYS = 3;

/**
 * True when this moment may be shown now. Two moments never come within a day
 * of each other, except the free limit, which answers something they pressed.
 */
export function canShowWhyPro(billing: MyBilling | undefined, moment: WhyProMoment, now = Date.now()) {
  if (!billing?.limited || !billing.whyPro || billing.whyPro.seen.includes(moment)) return false;
  const last = billing.whyPro.lastShownAt;
  return moment === 'free_limit' || !last || now - Date.parse(last) >= DAY_MS;
}

export function limitOffer(billing: MyBilling, utme: boolean): WhyProOffer {
  const { quizzesPerDay } = billing.limits;
  return utme
    ? { moment: 'free_limit', title: 'You have used this month’s free UTME paper', text: 'Your next free one comes next month. With Pro, take as many as you like.' }
    : {
        moment: 'free_limit',
        title: `You have used today’s ${quizzesPerDay} free quizzes`,
        text: `You get ${quizzesPerDay} more tomorrow. With Pro, practise as much as you like today.`,
      };
}

export function todayOffer(billing: MyBilling | undefined, streak: number, examDays: number | null, examName: string): WhyProOffer | null {
  if (streak >= STREAK_DAYS && canShowWhyPro(billing, 'streak')) {
    return { moment: 'streak', title: `A ${streak}-day streak. Well done!`, text: 'You have the habit. Add a live teacher to the work you are already doing.' };
  }
  if (examDays !== null && examDays <= EXAM_WITHIN_DAYS && examDays >= EXAM_AT_LEAST_DAYS && canShowWhyPro(billing, 'exam_near')) {
    return { moment: 'exam_near', title: `${examDays} days to ${examName}`, text: 'Here is what Pro adds to your last weeks of study.' };
  }
  return null;
}

export function resultOffer(scorePercent: number, topics: QuizTopicResult[], subjectOf: (topic: QuizTopicResult) => string): WhyProOffer | null {
  if (scorePercent < AVERAGE_FROM || scorePercent >= AVERAGE_BELOW) return null;
  // Where the most marks went, so one missed question does not decide it.
  const wrong = (topic: QuizTopicResult) => topic.attempted - topic.correct;
  const weakest = [...topics].sort((a, b) => wrong(b) - wrong(a) || a.accuracyPercent - b.accuracyPercent)[0];
  if (!weakest) return null;
  return {
    moment: 'average_result',
    title: 'You are close. A teacher can help.',
    text: `${weakest.name} cost you the most marks in this quiz. In a live class you can ask questions until it is clear.`,
    subject: subjectOf(weakest),
  };
}

/** The learner's next class in a subject, from the classes they can join. */
export function classFor(subject: string | undefined, classes: LearnerClass[]) {
  if (!subject) return null;
  const name = subject.trim().toLowerCase();
  const kind = name === 'mathematics' ? 'MATHS' : name === 'english' || name === 'use of english' ? 'ENGLISH' : null;
  return classes.find((row) => !row.cancelled && (kind ? row.kind === kind : row.subjectName.toLowerCase() === name)) ?? null;
}

/** "Wednesday at 6 pm" within the week, otherwise "Wed 16 Dec, 6 pm". */
export function classDay(startsAt: string, now = Date.now()) {
  if (Date.parse(startsAt) - now > 6 * DAY_MS) return classTime(startsAt);
  const date = new Date(startsAt);
  const day = date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Lagos' });
  const time = date.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(':00', '');
  return `${day} at ${time}`;
}
