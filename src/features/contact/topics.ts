export const CONTACT_TOPICS = [
  "Book a walkthrough",
  "Product question",
  "Partnership",
  "Something else",
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number];
