// Eligibility rules are evaluated here. Pure functions only: a result and its reasons.
export * from './programs.ts';
export * from './rules.ts';
export * from './household.ts';
export { QUESTIONS, SENSITIVE_TOPICS, isSensitive, TOPICS, type Question, type TopicId, type Words, answerWhenNotApplicable, topicState } from './questions.ts';
export { WORKED_OUT } from './labels.ts';
