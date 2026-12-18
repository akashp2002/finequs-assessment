import type { Review } from "./review";
import { shift } from "./clock";
export const outcomes = [
  "Answered",
  "No answer",
  "Call back",
  "Not interested",
] as const;
export type Outcome = (typeof outcomes)[number];
export type Entry = {
  review?: Review | null;
  outcome: Outcome;
  notes: string;
  at: string;
  follow: string;
};
export type Lead = {
  id: number;
  createdAt: string;
  name: string;
  phone: string;
  amount: string;
  source: string;
  interest: string;
  status: string;
  follow: string;
  history: Entry[];
};
export const blocked = (l: Lead) => blockedStatus(l.status);
export function displayTime(value: string, day: string) {
  if (!value) return "Not scheduled";
  const [date, time] = value.split("T");
  const hour = Number(time.slice(0, 2));
  return (
    (date === day
      ? "Today"
      : new Date(date + "T00:00Z").toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })) +
    ", " +
    (hour % 12 || 12) +
    time.slice(2) +
    (hour >= 12 ? " PM" : " AM")
  );
}
const names =
  "Aarav Sharma|Priya Nair|Rohan Mehta|Sneha Iyer|Vikram Singh|Ananya Rao|Kabir Kapoor|Meera Patel|Arjun Das|Nisha Verma|Kavya Menon|Rahul Gupta|Simran Kaur|Dev Bhat|Diya Shah|Aditya Sen|Riya Bose|Aryan Jain|Neha Joshi|Manish Kumar|Anjali Roy|Varun Reddy|Ishita Paul|Karan Yadav|Pooja Sinha|Aman Khan|Sana Ali|Raj Malhotra|Nikhil Pillai|Tara Kapoor|Reena Das|Harsh Rao|Pavan Jha|Ira Kale|Mehul Shah|Alia Joseph".split(
    "|",
  );
export function seed(now: string): Lead[] {
  const before = (days: number) => shift(now, -days * 1440).slice(0, 10);
  return names.map((name, id) => {
    const follow =
      id < 5
        ? shift(now, [-120, -90, -45, -15, 0][id])
        : id >= 29 && id < 32
          ? shift(now, [2, 60, 150][id - 29])
          : "";
    const status =
      id >= 34
        ? "Opted out"
        : id >= 32
          ? "Not interested"
          : follow
            ? "Call back"
            : id >= 17 && id < 29
              ? "New"
              : id >= 14
                ? "No answer"
                : "Answered";
    const interest = blockedStatus(status)
      ? "Cold"
      : status === "New"
        ? "New"
        : id === 1 || id === 3 || id === 7 || id >= 10
          ? "Warm"
          : "Hot";
    const notes =
      [
        "Interested in a personal loan for home renovation. Requested a callback at the agreed time to discuss documents.",
        "Asked about monthly payments and requested a call at the agreed time.",
        "Wants to discuss the application with family before deciding.",
        "Requested a call after the morning meeting.",
      ][id] ??
      (follow
        ? "Requested a scheduled callback."
        : blockedStatus(status)
          ? "Declined further contact."
          : status === "No answer"
            ? "Call went unanswered."
            : "Interested in learning more about the application process.");
    const history: Entry[] =
      status === "New"
        ? []
        : [
            {
              outcome:
                status === "Opted out" ? "Not interested" : (status as Outcome),
              notes,
              at: shift(now, id >= 8 && id <= 13 ? -id * 5 : -1600 - id * 8),
              follow,
            },
          ];
    if (!id)
      history.push(
        {
          outcome: "Answered",
          notes: "Confirmed the requested amount of ₹5 lakh.",
          at: before(2) + "T14:00",
          follow: "",
        },
        {
          outcome: "No answer",
          notes: "First attempt.",
          at: before(3) + "T12:00",
          follow: "",
        },
      );
    return {
      id,
      createdAt: shift(now, status === "New" ? -15 * id : -7200 - id * 13),
      name,
      phone: "+91 •••••• " + (4821 + id * 137),
      amount:
        "₹" +
        ([5, 3, 8, 2.5, 10, 6, 4, 7.5, 12][id % 9] * 100000).toLocaleString(
          "en-IN",
        ),
      source: ["Website", "Referral", "Facebook", "Google Ads"][id % 4],
      status,
      interest,
      follow,
      history,
    };
  });
}
function blockedStatus(status: string) {
  return ["Not interested", "Opted out"].includes(status);
}
